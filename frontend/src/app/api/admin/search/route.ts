import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminRole } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const auth = await requireAdminRole(request);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const q = (searchParams.get('q') || '').trim();
    if (!q || q.length < 2) {
      return NextResponse.json({
        success: true,
        results: { users: [], stores: [], products: [], orders: [], payments: [], tickets: [] }
      });
    }

    const [users, stores, products, orders, payments, tickets] = await Promise.all([
      prisma.user.findMany({
        where: {
          OR: [
            { email: { contains: q, mode: 'insensitive' } },
            { phone: { contains: q, mode: 'insensitive' } },
            { profile: { fullName: { contains: q, mode: 'insensitive' } } }
          ]
        },
        include: { profile: { select: { fullName: true } } },
        take: 6,
        orderBy: { createdAt: 'desc' }
      }),
      prisma.store.findMany({
        where: {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { owner: { email: { contains: q, mode: 'insensitive' } } }
          ]
        },
        include: {
          owner: { select: { email: true } },
          _count: { select: { products: true } }
        },
        take: 6,
        orderBy: { createdAt: 'desc' }
      }),
      prisma.product.findMany({
        where: {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { variants: { some: { sku: { contains: q, mode: 'insensitive' } } } }
          ]
        },
        include: {
          category: { select: { name: true } },
          store: { select: { name: true } }
        },
        take: 6,
        orderBy: { createdAt: 'desc' }
      }),
      prisma.order.findMany({
        where: {
          OR: [
            { id: { contains: q, mode: 'insensitive' } },
            { customer: { email: { contains: q, mode: 'insensitive' } } },
            { store: { name: { contains: q, mode: 'insensitive' } } }
          ]
        },
        include: {
          customer: { select: { email: true } },
          store: { select: { name: true } }
        },
        take: 6,
        orderBy: { createdAt: 'desc' }
      }),
      prisma.payment.findMany({
        where: {
          OR: [
            { id: { contains: q, mode: 'insensitive' } },
            { idempotencyKey: { contains: q, mode: 'insensitive' } },
            { orderId: { contains: q, mode: 'insensitive' } },
            { method: { contains: q, mode: 'insensitive' } }
          ]
        },
        take: 6,
        orderBy: { createdAt: 'desc' }
      }),
      prisma.supportTicket.findMany({
        where: {
          OR: [
            { subject: { contains: q, mode: 'insensitive' } },
            { description: { contains: q, mode: 'insensitive' } },
            { creator: { email: { contains: q, mode: 'insensitive' } } }
          ]
        },
        include: { creator: { select: { email: true } } },
        take: 6,
        orderBy: { createdAt: 'desc' }
      })
    ]);

    return NextResponse.json({
      success: true,
      results: {
        users: users.map((u) => ({
          id: u.id,
          title: u.profile?.fullName || u.email,
          subtitle: `${u.email} • ${u.role} • ${u.status}`,
          role: u.role,
          href: `/admin/users/${u.id}`,
          module:
            u.role === 'CUSTOMER'
              ? 'customers'
              : u.role === 'RESELLER'
              ? 'resellers'
              : u.role === 'DELIVERY_MAN' || u.role === 'DELIVERY_MANAGER'
              ? 'delivery-men'
              : 'admin-users'
        })),
        stores: stores.map((s) => ({
          id: s.id,
          title: s.name,
          subtitle: `${s.owner?.email || 'Store'} • ${s._count.products} products • ${s.isApproved ? 'Approved' : 'Pending'}`,
          module: 'vendors'
        })),
        products: products.map((p) => ({
          id: p.id,
          title: p.name,
          subtitle: `${p.category?.name || 'General'} • ৳${p.basePrice} • ${p.store?.name || 'Merchant'}`,
          module: 'products'
        })),
        orders: orders.map((o) => ({
          id: o.id,
          title: `Order #${o.id.slice(0, 8).toUpperCase()}`,
          subtitle: `${o.customer?.email || 'Customer'} • ৳${o.total} • ${o.status}`,
          module: 'orders'
        })),
        payments: payments.map((p) => ({
          id: p.id,
          title: p.idempotencyKey || `Payment #${p.id.slice(0, 8).toUpperCase()}`,
          subtitle: `${p.method} • ৳${Number(p.amount)} • ${p.status}`,
          module: 'payments'
        })),
        tickets: tickets.map((t) => ({
          id: t.id,
          title: t.subject,
          subtitle: `${t.creator?.email || 'User'} • ${t.priority} • ${t.status}`,
          module: 'support'
        }))
      }
    });
  } catch (err: any) {
    console.error('Admin Global Search Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
