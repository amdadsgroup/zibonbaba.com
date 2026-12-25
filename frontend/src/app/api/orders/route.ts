import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import jwt from 'jsonwebtoken';
import { getAuthUser, logAdminAction } from '@/lib/auth';
import { sendNotification } from '@/lib/services/eventBus';
import { checkRateLimit } from '@/lib/rateLimit';
import { communicationService } from '@/lib/services/communicationService';
import { resolveProductImages } from '@/lib/services/productImageService';
import { ensureOrderMemo } from '@/lib/services/orderMemoService';
import { invalidatePublicCatalogCache, privateNoStoreHeaders } from '@/lib/cache';

export async function POST(req: Request) {
  // 1. Rate limiting check
  const rateLimitResponse = checkRateLimit(req, 'orders', { limit: 15, windowSeconds: 60 });
  if (rateLimitResponse) return rateLimitResponse;

  const user = await getAuthUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized. Please sign in to place an order.' }, { status: 401 });

  try {
    const body = await req.json();
    const {
      items,
      shippingAddress,
      paymentMethod,
      paymentMethodConfigId,
      manualPayment,
      idempotencyKey
    } = body;
    if (!items || items.length === 0) {
      return NextResponse.json({ error: 'Shopping cart items cannot be empty.' }, { status: 400 });
    }

    // Resolve dynamic payment method configuration if provided
    let resolvedMethodConfig: any = null;
    if (paymentMethodConfigId) {
      resolvedMethodConfig = await prisma.paymentMethodConfig.findUnique({
        where: { id: String(paymentMethodConfigId) }
      });
      if (!resolvedMethodConfig || !resolvedMethodConfig.isActive) {
        return NextResponse.json(
          { error: 'Selected payment method is no longer active. Please choose another payment method.' },
          { status: 400 }
        );
      }
    } else if (paymentMethod) {
      resolvedMethodConfig = await prisma.paymentMethodConfig.findFirst({
        where: {
          isActive: true,
          OR: [
            { code: { equals: String(paymentMethod), mode: 'insensitive' } },
            { provider: { equals: String(paymentMethod), mode: 'insensitive' } },
            { type: { equals: String(paymentMethod).toUpperCase() } }
          ]
        },
        orderBy: { displayOrder: 'asc' }
      });
    }

    // Validate duplicate Transaction ID upfront if customer submitted manual payment at checkout
    const submittedTxnId = manualPayment?.transactionId
      ? String(manualPayment.transactionId).trim()
      : '';
    const submittedSender = manualPayment?.senderAccountNumber
      ? String(manualPayment.senderAccountNumber).trim()
      : '';
    const submittedAmount = manualPayment?.amountSent ? Number(manualPayment.amountSent) : null;

    if (submittedTxnId) {
      const existingTxn = await prisma.manualPaymentSubmission.findFirst({
        where: {
          transactionId: { equals: submittedTxnId, mode: 'insensitive' },
          status: { in: ['SUBMITTED', 'UNDER_VERIFICATION', 'APPROVED'] }
        }
      });
      if (existingTxn) {
        return NextResponse.json(
          { error: 'This Transaction ID has already been used for another order.' },
          { status: 409 }
        );
      }
    }

    const customerId = user.id;

    // 2. Idempotency Check: prevent double-clicks within 15 seconds for identical user
    const recentDuplicate = await prisma.order.findFirst({
      where: {
        customerId,
        createdAt: { gte: new Date(Date.now() - 15 * 1000) }
      },
      include: { store: true, items: true },
      orderBy: { createdAt: 'desc' }
    });

    if (recentDuplicate && recentDuplicate.items.length === items.length) {
      return NextResponse.json({
        success: true,
        orders: [recentDuplicate],
        orderId: recentDuplicate.id,
        total: recentDuplicate.total,
        message: 'Order already processed successfully (idempotent submission).'
      }, { status: 200 });
    }

    const createdOrders = await prisma.$transaction(async (tx) => {
      // 1. Group items by their storeId
      const storeItemsMap = new Map<string, Array<{ dbVariant: any; quantity: number }>>();

      for (const item of items) {
        const sku = item.product?.sku;
        if (!sku) continue;

        const dbVariant = await tx.productVariant.findUnique({
          where: { sku },
          include: {
            product: { include: { store: true } },
            inventory: true
          }
        });

        if (!dbVariant) {
          throw new Error(`Product SKU ${sku} is no longer available.`);
        }

        const requestedQty = item.quantity || 1;
        const primaryInv = dbVariant.inventory[0];
        if (primaryInv && primaryInv.quantity < requestedQty) {
          throw new Error(`Insufficient stock for ${dbVariant.product.name}. Available: ${primaryInv.quantity}`);
        }

        // Deduct inventory
        if (primaryInv) {
          await tx.inventory.update({
            where: { id: primaryInv.id },
            data: { quantity: Math.max(0, primaryInv.quantity - requestedQty) }
          });
        }

        const storeId = dbVariant.product.storeId;
        if (!storeItemsMap.has(storeId)) {
          storeItemsMap.set(storeId, []);
        }
        storeItemsMap.get(storeId)!.push({ dbVariant, quantity: requestedQty });
      }

      if (storeItemsMap.size === 0) {
        throw new Error('No valid products found in order payload.');
      }

      const ordersList = [];

      // 2. Create dedicated Order record for each store
      for (const [storeId, storeItems] of Array.from(storeItemsMap.entries())) {
        let subTotal = 0;
        const orderItemsData = [];

        for (const sItem of storeItems) {
          const itemTotal = sItem.dbVariant.price * sItem.quantity;
          subTotal += itemTotal;

          orderItemsData.push({
            variantId: sItem.dbVariant.id,
            quantity: sItem.quantity,
            price: sItem.dbVariant.price
          });
        }

        const tax = Math.round(subTotal * 0.05);
        const shipping = 60.0; // ৳60 standard delivery
        const total = subTotal + tax + shipping;

        const order = await tx.order.create({
          data: {
            customerId,
            storeId,
            source: 'ONLINE',
            subTotal,
            tax,
            discount: 0.0,
            total,
            status: 'PENDING',
            items: {
              create: orderItemsData
            }
          },
          include: {
            store: true,
            items: { include: { variant: { include: { product: true } } } }
          }
        });

        // Record Payment & Snapshot (Manual or COD) strictly inside transaction — NEVER auto-paid
        const isCod =
          resolvedMethodConfig?.type === 'COD' ||
          (!resolvedMethodConfig && String(paymentMethod || 'COD').toUpperCase() === 'COD');
        const effectiveMethod = resolvedMethodConfig
          ? resolvedMethodConfig.provider.toUpperCase()
          : String(paymentMethod || 'COD').toUpperCase();
        const effectiveProvider = resolvedMethodConfig?.name || effectiveMethod;

        const createdPayment = await tx.payment.create({
          data: {
            idempotencyKey: `ORD-PAY-${order.id}`,
            orderId: order.id,
            userId: customerId,
            method: effectiveMethod,
            provider: effectiveProvider,
            amount: total,
            currency: 'BDT',
            status: 'PENDING',
            verifiedServerSide: false
          }
        });

        if (isCod) {
          await tx.codCollectionRecord.create({
            data: {
              orderId: order.id,
              amountDue: total,
              amountCollected: 0,
              collectionStatus: 'PENDING'
            }
          });
        } else if (resolvedMethodConfig && resolvedMethodConfig.type === 'MANUAL') {
          const hasSubmission = Boolean(submittedTxnId && submittedSender);
          const sub = await tx.manualPaymentSubmission.create({
            data: {
              orderId: order.id,
              paymentId: createdPayment.id,
              userId: customerId,
              paymentMethodConfigId: resolvedMethodConfig.id,
              snapshotMethodName: resolvedMethodConfig.name,
              snapshotProvider: resolvedMethodConfig.provider,
              snapshotAccountNumber: resolvedMethodConfig.accountNumber,
              snapshotAccountType: resolvedMethodConfig.accountType,
              snapshotAccountHolder: resolvedMethodConfig.accountHolderName,
              snapshotOrderAmount: total,
              paymentReference: `ZB-PAY-${order.id.slice(0, 8).toUpperCase()}`,
              senderAccountNumber: hasSubmission ? submittedSender : null,
              transactionId: hasSubmission ? submittedTxnId : null,
              amountSent: hasSubmission && submittedAmount && submittedAmount > 0 ? submittedAmount : hasSubmission ? total : null,
              status: hasSubmission ? 'SUBMITTED' : 'AWAITING_PAYMENT',
              submittedAt: hasSubmission ? new Date() : null
            }
          });

          if (hasSubmission) {
            await tx.paymentVerificationLog.create({
              data: {
                submissionId: sub.id,
                previousStatus: 'AWAITING_PAYMENT',
                newStatus: 'SUBMITTED',
                verifiedById: customerId,
                verifiedByName: user.email,
                internalNotes: 'Customer submitted manual payment details at checkout.'
              }
            });
          }
        }

        ordersList.push(order);
      }

      return ordersList;
    });

    await logAdminAction(customerId, `ORDER_ONLINE_PLACED: OrdersCount=${createdOrders.length}`);

    // Create multi-vendor pickup tasks and notifications for customer & merchant stores
    for (const order of createdOrders) {
      // 0. Ensure vendor-specific pickup task exists (additive & safe)
      try {
        await prisma.deliveryPickupTask.upsert({
          where: { orderId_storeId: { orderId: order.id, storeId: order.storeId } },
          create: {
            orderId: order.id,
            storeId: order.storeId,
            status: 'PENDING'
          },
          update: {}
        });
      } catch (pickupErr) {
        console.warn('DeliveryPickupTask sync notice:', pickupErr);
      }

      // 0b. Ensure unique Order Memo record exists automatically on order creation
      try {
        await ensureOrderMemo(order.id, customerId);
      } catch (memoErr) {
        console.warn('OrderMemo auto-generation notice:', memoErr);
      }

      // 1. Notify Customer
      await sendNotification({
        userId: customerId,
        title: 'Order Placed Successfully! 🛍️',
        body: `Your order (#${order.id.substring(0, 8).toUpperCase()}) with ${order.store?.name || 'Seller'} has been received!`,
        type: 'SUCCESS',
        priority: 'HIGH',
        module: 'MARKETPLACE',
        link: `/tracking?orderId=${order.id}`
      });

      // 2. Notify Seller Store Owner
      if (order.store?.ownerId) {
        await sendNotification({
          userId: order.store.ownerId,
          title: 'New Store Order Received! 📦',
          body: `New order #${order.id.substring(0, 8).toUpperCase()} for ৳${order.total.toLocaleString()} is ready to pack!`,
          type: 'INFO',
          priority: 'HIGH',
          module: 'ERP',
          link: '/seller/orders'
        });
      }
    }

    // 3. Dispatch transactional Email and SMS confirmation
    if (createdOrders.length > 0 && user.email) {
      communicationService.sendOrderConfirmation(
        user.email,
        (body as any).phone || null,
        createdOrders[0]
      ).catch(() => {});
    }

    invalidatePublicCatalogCache();

    return NextResponse.json({
      success: true,
      orders: createdOrders,
      orderId: createdOrders[0].id,
      total: createdOrders.reduce((sum, o) => sum + o.total, 0),
      message: 'Order recorded to database successfully!'
    }, { status: 201 });

  } catch (err: any) {
    console.error('Order Placement API Error:', err);
    return NextResponse.json({ error: err.message || 'Failed to place order.' }, { status: 400 });
  }
}

export async function GET(req: Request) {
  const startedAt = Date.now();
  const user = await getAuthUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { searchParams } = new URL(req.url);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50', 10) || 50));
    const role = user.role;
    let dbOrders;

    if (role === 'ADMIN' || role === 'MANAGER') {
      dbOrders = await prisma.order.findMany({
        take: limit,
        include: {
          customer: { select: { email: true, profile: { select: { fullName: true } } } },
          store: { select: { name: true } },
          items: { include: { variant: { include: { product: { include: { images: { orderBy: { sortOrder: 'asc' } } } } } } } }
        },
        orderBy: { createdAt: 'desc' }
      });
    } else if (role === 'VENDOR_ADMIN' || role === 'SELLER') {
      const store = await prisma.store.findFirst({ where: { ownerId: user.id }, select: { id: true } });
      if (!store) return NextResponse.json({ orders: [] }, { headers: privateNoStoreHeaders(Date.now() - startedAt) });

      dbOrders = await prisma.order.findMany({
        where: { storeId: store.id },
        take: limit,
        include: {
          customer: { select: { email: true, profile: { select: { fullName: true } } } },
          store: { select: { name: true } },
          items: { include: { variant: { include: { product: { include: { images: { orderBy: { sortOrder: 'asc' } } } } } } } }
        },
        orderBy: { createdAt: 'desc' }
      });
    } else {
      dbOrders = await prisma.order.findMany({
        where: { customerId: user.id },
        take: limit,
        include: {
          store: { select: { name: true } },
          items: { include: { variant: { include: { product: { include: { images: { orderBy: { sortOrder: 'asc' } } } } } } } }
        },
        orderBy: { createdAt: 'desc' }
      });
    }

    const formattedOrders = dbOrders.map((o: any) => {
      const cartItems = o.items.map((it: any) => {
        const resolved = resolveProductImages({
          id: it.variant?.product?.id,
          name: it.variant?.product?.name,
          images: it.variant?.product?.images || [],
          variants: it.variant ? [{ attributes: it.variant.attributes }] : []
        });
        return {
          product: {
            id: it.variant?.product?.id || it.id,
            name: it.variant?.product?.name || 'Product Item',
            price: it.price,
            sku: it.variant?.sku || 'SKU',
            image: resolved.primaryImage,
            images: resolved.images
          },
          quantity: it.quantity
        };
      });

      return {
        id: o.id,
        date: o.createdAt.toISOString().split('T')[0],
        items: cartItems,
        total: o.total,
        subTotal: o.subTotal,
        status: o.status,
        source: o.source,
        storeName: o.store?.name || 'Zibonbaba Store',
        customerName: o.customer?.profile?.fullName || o.customer?.email || 'Marketplace Customer'
      };
    });

    return NextResponse.json(
      { orders: formattedOrders },
      { headers: privateNoStoreHeaders(Date.now() - startedAt) }
    );
  } catch (err: any) {
    console.error('Orders GET API Error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
