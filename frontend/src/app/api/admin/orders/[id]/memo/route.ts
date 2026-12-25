import { NextResponse } from 'next/server';
import { requireAdminPermission, logAdminAction } from '@/lib/auth';
import { getOrderMemoData } from '@/lib/services/orderMemoService';

const MEMO_ALLOWED_FALLBACK_ROLES = [
  'ADMIN',
  'OPERATIONS_MANAGER',
  'MANAGER',
  'FINANCE_ADMIN',
  'ACCOUNTANT',
  'CUSTOMER_SUPPORT',
  'SUPPORT_AGENT',
  'WAREHOUSE_MANAGER',
  'DELIVERY_MANAGER',
  'AREA_MANAGER'
];

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminPermission(request, 'view:orders', MEMO_ALLOWED_FALLBACK_ROLES);
    if (auth.error || !auth.user) {
      return NextResponse.json(
        { error: auth.error || 'Unauthorized' },
        { status: auth.status || 401 }
      );
    }

    const { id } = await params;
    if (!id || id.trim().length === 0) {
      return NextResponse.json({ error: 'Order ID is required.' }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const trackPrint = searchParams.get('trackPrint') === '1';

    const memo = await getOrderMemoData(id.trim(), {
      generatedById: auth.user.id,
      trackPrint
    });

    if (!memo) {
      return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    }

    if (trackPrint) {
      await logAdminAction(
        auth.user.id,
        `ORDER_MEMO_PRINTED: Order ${memo.order.shortCode} (${memo.memoNumber})`
      );
    }

    return NextResponse.json(
      { success: true, memo },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store, private'
        }
      }
    );
  } catch (err: any) {
    console.error('Admin Get Order Memo Error:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to load order memo.' },
      { status: 500 }
    );
  }
}
