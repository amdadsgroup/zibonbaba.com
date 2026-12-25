import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminRole, requireAdminPermission, logAdminAction } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const auth = await requireAdminRole(request);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const reviews = await prisma.review.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100
    });

    const productIds = reviews.map((r) => r.productId).filter(Boolean) as string[];
    const products =
      productIds.length > 0
        ? await prisma.product.findMany({
            where: { id: { in: productIds } },
            select: { id: true, name: true, store: { select: { name: true } } }
          })
        : [];
    const prodMap = new Map(products.map((p) => [p.id, p]));

    const formatted = reviews.map((r) => {
      const prod = r.productId ? prodMap.get(r.productId) : null;
      return {
        id: r.id,
        customerName: r.name,
        productName: prod?.name || 'Marketplace Review',
        vendorName: prod?.store?.name || 'Zibonbaba',
        rating: r.rating,
        comment: r.comment,
        status: r.isApproved ? 'APPROVED' : 'HIDDEN',
        isApproved: r.isApproved,
        isFeatured: r.isFeatured,
        date: r.createdAt.toISOString()
      };
    });

    return NextResponse.json({ success: true, reviews: formatted });
  } catch (err: any) {
    console.error('Admin Reviews GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireAdminPermission(request, 'edit:products', ['ADMIN', 'MANAGER']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const { id, isApproved, isFeatured } = body;
    if (!id) {
      return NextResponse.json({ error: 'Review id is required.' }, { status: 400 });
    }

    const updated = await prisma.review.update({
      where: { id },
      data: {
        ...(isApproved !== undefined ? { isApproved: Boolean(isApproved) } : {}),
        ...(isFeatured !== undefined ? { isFeatured: Boolean(isFeatured) } : {})
      }
    });

    await logAdminAction(
      auth.user?.id || null,
      `REVIEW_MODERATED: Review=${id}, approved=${updated.isApproved}, featured=${updated.isFeatured}`
    );

    return NextResponse.json({ success: true, review: updated });
  } catch (err: any) {
    console.error('Admin Reviews PATCH Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await requireAdminPermission(request, 'delete:products', ['ADMIN']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Review id is required.' }, { status: 400 });
    }

    await prisma.review.delete({ where: { id } });
    await logAdminAction(auth.user?.id || null, `REVIEW_DELETED: Review=${id}`);

    return NextResponse.json({ success: true, message: 'Review deleted.' });
  } catch (err: any) {
    console.error('Admin Reviews DELETE Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
