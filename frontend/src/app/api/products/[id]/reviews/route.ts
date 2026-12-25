import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser } from '@/lib/auth';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const reviews = await prisma.review.findMany({
      where: { productId: id, isApproved: true },
      orderBy: { createdAt: 'desc' },
      take: 50
    });

    const avgRating =
      reviews.length > 0
        ? Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length) * 10) / 10
        : null;

    return NextResponse.json({
      success: true,
      averageRating: avgRating,
      count: reviews.length,
      reviews: reviews.map((r) => ({
        id: r.id,
        user: r.name,
        role: r.role,
        rating: r.rating,
        comment: r.comment,
        date: r.createdAt.toISOString().split('T')[0]
      }))
    });
  } catch (err: any) {
    console.error('Product Reviews GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: 'Please sign in to submit a product review.' }, { status: 401 });
    }

    const { id } = await params;
    const product = await prisma.product.findUnique({ where: { id }, select: { id: true } });
    if (!product) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }

    const body = await request.json();
    const rating = Math.min(5, Math.max(1, parseInt(body.rating, 10) || 5));
    const comment = String(body.comment || '').trim();
    if (comment.length < 3) {
      return NextResponse.json({ error: 'Review comment must be at least 3 characters.' }, { status: 400 });
    }

    const profile = await prisma.profile.findUnique({ where: { userId: user.id } });
    const displayName = profile?.fullName || user.email.split('@')[0];

    const created = await prisma.review.create({
      data: {
        userId: user.id,
        productId: id,
        name: displayName,
        role: 'Verified Buyer',
        rating,
        comment,
        isApproved: true,
        isFeatured: false
      }
    });

    return NextResponse.json(
      {
        success: true,
        review: {
          id: created.id,
          user: created.name,
          role: created.role,
          rating: created.rating,
          comment: created.comment,
          date: created.createdAt.toISOString().split('T')[0]
        }
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('Product Reviews POST Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
