import { prisma } from '@/lib/prisma';
import { CUSTOMER_CARE } from '@/lib/constants/customerCare';

export interface OrderMemoLineItem {
  id: string;
  productName: string;
  sku: string;
  variantSummary: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface OrderMemoPaymentEntry {
  id: string;
  method: string;
  provider: string;
  status: string;
  amount: number;
  gatewayTransactionId: string | null;
  verifiedAt: string | null;
  createdAt: string;
}

export interface OrderMemoData {
  memoId: string;
  memoNumber: string;
  memoGeneratedAt: string;
  downloadCount: number;
  printCount: number;
  business: {
    name: string;
    logoPath: string;
    phone: string;
    email: string;
    website: string;
    address: string | null;
    supportHours: string;
  };
  order: {
    id: string;
    shortCode: string;
    createdAt: string;
    updatedAt: string;
    status: string;
    source: string;
    storeName: string;
    branchName: string | null;
  };
  customer: {
    id: string | null;
    name: string;
    phone: string | null;
    email: string | null;
    customerAddress: string | null;
    deliveryAddress: string | null;
    isDeliveryAddressDifferent: boolean;
  };
  items: OrderMemoLineItem[];
  financials: {
    currency: string;
    currencySymbol: string;
    subTotal: number;
    discount: number;
    deliveryCharge: number;
    tax: number;
    otherCharges: number;
    grandTotal: number;
    paymentMethod: string;
    paymentStatus: 'PAID' | 'PARTIALLY_PAID' | 'PENDING' | 'FAILED' | 'REFUNDED';
    amountPaid: number;
    outstandingBalance: number;
    payments: OrderMemoPaymentEntry[];
  };
}

function roundMoney(value: number): number {
  return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
}

function formatAddressParts(parts: Array<string | null | undefined>): string | null {
  const cleaned = parts
    .map((p) => (typeof p === 'string' ? p.trim() : ''))
    .filter((p) => p.length > 0);
  return cleaned.length > 0 ? cleaned.join(', ') : null;
}

function parseVariantSummary(rawAttributes?: string | null): string | null {
  if (!rawAttributes) return null;
  try {
    const parsed = JSON.parse(rawAttributes);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const ignoredKeys = new Set(['image', 'images', 'img', 'thumbnail', 'url', 'photo']);
    const entries = Object.entries(parsed)
      .filter(([k, v]) => {
        if (ignoredKeys.has(k.toLowerCase())) return false;
        if (v === null || v === undefined) return false;
        const str = String(v).trim();
        return str.length > 0 && !str.startsWith('http://') && !str.startsWith('https://') && !str.startsWith('data:');
      })
      .map(([k, v]) => `${k}: ${String(v).trim()}`);
    return entries.length > 0 ? entries.join(' • ') : null;
  } catch {
    return null;
  }
}

async function getBusinessConfig() {
  let parsed: Record<string, any> = {};
  try {
    const row = await prisma.platformSetting.findUnique({
      where: { key: 'GLOBAL_PLATFORM_CONFIG' }
    });
    if (row?.value) {
      parsed = JSON.parse(row.value);
    }
  } catch (err) {
    console.warn('OrderMemo: failed to read GLOBAL_PLATFORM_CONFIG, using defaults:', err);
  }

  const configuredAddress =
    typeof parsed.businessAddress === 'string' && parsed.businessAddress.trim().length > 0
      ? parsed.businessAddress.trim()
      : typeof parsed.address === 'string' && parsed.address.trim().length > 0
        ? parsed.address.trim()
        : null;

  return {
    name: parsed.platformName || 'Zibonbaba.com',
    logoPath: '/icon.svg',
    phone: parsed.supportPhone || CUSTOMER_CARE.phoneDisplay,
    email: parsed.supportEmail || CUSTOMER_CARE.email,
    website: 'https://zibonbaba.com',
    address: configuredAddress,
    supportHours: CUSTOMER_CARE.hours,
    currency: parsed.currency || 'BDT',
    currencySymbol: parsed.currencySymbol || '৳'
  };
}

function formatDateCompact(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

/**
 * Ensures a unique, persistent OrderMemo record exists for an Order.
 * Safe against concurrent requests and never duplicates memo numbers or modifies order/payment state.
 */
export async function ensureOrderMemo(orderId: string, generatedById?: string | null) {
  const existing = await prisma.orderMemo.findUnique({
    where: { orderId }
  });
  if (existing) return existing;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      createdAt: true,
      subTotal: true,
      tax: true,
      discount: true,
      total: true,
      status: true
    }
  });

  if (!order) {
    return null;
  }

  const datePart = formatDateCompact(order.createdAt);
  const prefix = `ZB-MEMO-${datePart}-`;

  const existingCountForDate = await prisma.orderMemo.count({
    where: { memoNumber: { startsWith: prefix } }
  });

  const initialSnapshot = JSON.stringify({
    orderId: order.id,
    orderCreatedAt: order.createdAt.toISOString(),
    subTotal: order.subTotal,
    tax: order.tax,
    discount: order.discount,
    total: order.total,
    statusAtGeneration: order.status
  });

  for (let attempt = 0; attempt < 10; attempt++) {
    const seq = String(existingCountForDate + 1 + attempt).padStart(4, '0');
    const candidateMemoNumber = `${prefix}${seq}`;

    try {
      return await prisma.orderMemo.create({
        data: {
          orderId: order.id,
          memoNumber: candidateMemoNumber,
          generatedById: generatedById || null,
          snapshotJson: initialSnapshot
        }
      });
    } catch (err: any) {
      if (err?.code === 'P2002') {
        // Check if another concurrent request already created the memo for this orderId
        const raced = await prisma.orderMemo.findUnique({ where: { orderId } });
        if (raced) return raced;
        // Otherwise memoNumber collided; retry next sequence
        continue;
      }
      throw err;
    }
  }

  // Fallback deterministic unique memo number if 10 sequential attempts collided
  const fallbackNumber = `${prefix}${order.id.slice(0, 6).toUpperCase()}`;
  return prisma.orderMemo.upsert({
    where: { orderId: order.id },
    create: {
      orderId: order.id,
      memoNumber: fallbackNumber,
      generatedById: generatedById || null,
      snapshotJson: initialSnapshot
    },
    update: {}
  });
}

/**
 * Fetches complete, live order memo data directly from persisted Order, OrderItem,
 * Customer/Address, Store, DeliveryAssignment, ResellerOrder, Payment, and PlatformSetting records.
 */
export async function getOrderMemoData(
  orderId: string,
  options?: {
    generatedById?: string | null;
    trackDownload?: boolean;
    trackPrint?: boolean;
  }
): Promise<OrderMemoData | null> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      customer: {
        select: {
          id: true,
          email: true,
          phone: true,
          profile: { select: { fullName: true } },
          addresses: {
            orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }]
          }
        }
      },
      store: {
        select: {
          id: true,
          name: true
        }
      },
      branch: {
        select: {
          id: true,
          name: true,
          city: true
        }
      },
      items: {
        include: {
          variant: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true
                }
              }
            }
          }
        }
      },
      payments: {
        include: {
          refunds: true
        },
        orderBy: { createdAt: 'desc' }
      },
      resellerOrder: true,
      deliveryAssignment: true,
      memo: true
    }
  });

  if (!order) return null;

  let memo = order.memo;
  if (!memo) {
    memo = await ensureOrderMemo(order.id, options?.generatedById);
  }
  if (!memo) return null;

  if (options?.trackDownload || options?.trackPrint) {
    memo = await prisma.orderMemo.update({
      where: { id: memo.id },
      data: {
        ...(options.trackDownload
          ? { lastDownloadedAt: new Date(), downloadCount: { increment: 1 } }
          : {}),
        ...(options.trackPrint
          ? { lastPrintedAt: new Date(), printCount: { increment: 1 } }
          : {})
      }
    });
  }

  const business = await getBusinessConfig();

  // Customer & Delivery Address resolution from actual saved records
  const defaultAddr = order.customer?.addresses?.[0] || null;
  const formattedCustomerAddress = defaultAddr
    ? formatAddressParts([
        defaultAddr.addressLine1,
        defaultAddr.addressLine2,
        defaultAddr.city,
        defaultAddr.state,
        defaultAddr.postalCode,
        defaultAddr.country
      ])
    : null;

  const formattedResellerDeliveryAddress = order.resellerOrder
    ? formatAddressParts([
        order.resellerOrder.shippingAddress,
        order.resellerOrder.upazila,
        order.resellerOrder.district
      ])
    : null;

  const customerName =
    order.resellerOrder?.customerName ||
    order.customer?.profile?.fullName ||
    defaultAddr?.fullName ||
    order.customer?.email?.split('@')[0] ||
    'Guest Customer';

  const customerPhone =
    order.resellerOrder?.customerPhone ||
    order.customer?.phone ||
    defaultAddr?.phone ||
    null;

  const customerEmail = order.customer?.email || null;

  const deliveryAddress = formattedResellerDeliveryAddress || formattedCustomerAddress;
  const isDeliveryAddressDifferent = Boolean(
    formattedCustomerAddress &&
      deliveryAddress &&
      formattedCustomerAddress.toLowerCase() !== deliveryAddress.toLowerCase()
  );

  // Items
  const items: OrderMemoLineItem[] = order.items.map((item) => {
    const unitPrice = roundMoney(item.price);
    const quantity = Number(item.quantity || 0);
    return {
      id: item.id,
      productName: item.variant?.product?.name || 'Product Item',
      sku: item.variant?.sku || 'N/A',
      variantSummary: parseVariantSummary(item.variant?.attributes),
      quantity,
      unitPrice,
      lineTotal: roundMoney(unitPrice * quantity)
    };
  });

  // Financial Summary — strictly derived from persisted Order & Payment records
  const subTotal = roundMoney(order.subTotal);
  const discount = roundMoney(order.discount);
  const tax = roundMoney(order.tax);
  const grandTotal = roundMoney(order.total);

  const residualAfterSubTaxDisc = roundMoney(grandTotal - (subTotal - discount + tax));

  let deliveryCharge = 0;
  if (order.resellerOrder && Number(order.resellerOrder.deliveryFee) > 0) {
    deliveryCharge = roundMoney(Number(order.resellerOrder.deliveryFee));
  } else if (
    order.deliveryAssignment &&
    Number(order.deliveryAssignment.deliveryFee) > 0 &&
    residualAfterSubTaxDisc >= Number(order.deliveryAssignment.deliveryFee)
  ) {
    deliveryCharge = roundMoney(Number(order.deliveryAssignment.deliveryFee));
  } else if (residualAfterSubTaxDisc > 0) {
    deliveryCharge = residualAfterSubTaxDisc;
  }

  const rawOtherCharges = roundMoney(grandTotal - (subTotal - discount + tax + deliveryCharge));
  const otherCharges = Math.abs(rawOtherCharges) >= 0.01 ? rawOtherCharges : 0;

  // Payment Summary — read-only from actual Payment & DeliveryAssignment records
  const paymentEntries: OrderMemoPaymentEntry[] = order.payments.map((p) => ({
    id: p.id,
    method: p.method,
    provider: p.provider,
    status: p.status,
    amount: roundMoney(Number(p.amount)),
    gatewayTransactionId: p.gatewayTransactionId || null,
    verifiedAt: p.verifiedAt ? p.verifiedAt.toISOString() : null,
    createdAt: p.createdAt.toISOString()
  }));

  const primaryPayment =
    order.payments.find((p) => p.status === 'VERIFIED' || p.status === 'PAID') ||
    order.payments[0] ||
    null;

  const paymentMethod = primaryPayment?.method || 'COD';

  let verifiedPaidSum = 0;
  let processedRefundSum = 0;
  for (const p of order.payments) {
    const st = p.status.toUpperCase();
    if (st === 'VERIFIED' || st === 'PAID' || st === 'PARTIALLY_REFUNDED') {
      verifiedPaidSum += Number(p.amount);
    }
    if (Array.isArray(p.refunds)) {
      for (const r of p.refunds) {
        if (r.status === 'PROCESSED') {
          processedRefundSum += Number(r.amount);
        }
      }
    }
  }

  // If COD was collected by rider and no verified gateway payment exists, reflect collected COD
  if (verifiedPaidSum === 0 && order.deliveryAssignment?.codCollected) {
    verifiedPaidSum =
      Number(order.deliveryAssignment.codAmount) > 0
        ? Number(order.deliveryAssignment.codAmount)
        : grandTotal;
  }

  const amountPaid = Math.max(0, roundMoney(verifiedPaidSum - processedRefundSum));

  let paymentStatus: 'PAID' | 'PARTIALLY_PAID' | 'PENDING' | 'FAILED' | 'REFUNDED' = 'PENDING';
  if (
    order.status === 'REFUNDED' ||
    (order.payments.length > 0 && order.payments.every((p) => p.status === 'REFUNDED'))
  ) {
    paymentStatus = 'REFUNDED';
  } else if (amountPaid >= grandTotal && grandTotal > 0) {
    paymentStatus = 'PAID';
  } else if (amountPaid > 0 && amountPaid < grandTotal) {
    paymentStatus = 'PARTIALLY_PAID';
  } else if (primaryPayment && primaryPayment.status === 'FAILED') {
    paymentStatus = 'FAILED';
  } else {
    paymentStatus = 'PENDING';
  }

  const outstandingBalance =
    order.status === 'CANCELLED' || order.status === 'REFUNDED'
      ? 0
      : Math.max(0, roundMoney(grandTotal - amountPaid));

  return {
    memoId: memo.id,
    memoNumber: memo.memoNumber,
    memoGeneratedAt: memo.generatedAt.toISOString(),
    downloadCount: memo.downloadCount,
    printCount: memo.printCount,
    business: {
      name: business.name,
      logoPath: business.logoPath,
      phone: business.phone,
      email: business.email,
      website: business.website,
      address: business.address,
      supportHours: business.supportHours
    },
    order: {
      id: order.id,
      shortCode: `#${order.id.slice(0, 8).toUpperCase()}`,
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
      status: order.status,
      source: order.source,
      storeName: order.store?.name || 'Zibonbaba Direct',
      branchName: order.branch?.name || null
    },
    customer: {
      id: order.customer?.id || null,
      name: customerName,
      phone: customerPhone,
      email: customerEmail,
      customerAddress: formattedCustomerAddress,
      deliveryAddress,
      isDeliveryAddressDifferent
    },
    items,
    financials: {
      currency: business.currency,
      currencySymbol: business.currencySymbol,
      subTotal,
      discount,
      deliveryCharge,
      tax,
      otherCharges,
      grandTotal,
      paymentMethod,
      paymentStatus,
      amountPaid,
      outstandingBalance,
      payments: paymentEntries
    }
  };
}
