import { NextResponse } from 'next/server';
import { requireAdminPermission, logAdminAction } from '@/lib/auth';
import { getOrderMemoData } from '@/lib/services/orderMemoService';
import { generateOrderMemoPdf } from '@/lib/services/orderMemoPdfService';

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

    const memo = await getOrderMemoData(id.trim(), {
      generatedById: auth.user.id,
      trackDownload: true
    });

    if (!memo) {
      return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    }

    const pdfBytes = await generateOrderMemoPdf(memo);
    const safeOrderId = memo.order.id.replace(/[^a-zA-Z0-9_-]/g, '');
    const filename = `Zibonbaba-Memo-${safeOrderId}.pdf`;

    await logAdminAction(
      auth.user.id,
      `ORDER_MEMO_PDF_DOWNLOADED: Order ${memo.order.shortCode} (${memo.memoNumber})`
    );

    const { searchParams } = new URL(request.url);
    const inline = searchParams.get('inline') === '1';

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${filename}"`,
        'Content-Length': String(pdfBytes.byteLength),
        'Cache-Control': 'no-store, private',
        'X-Content-Type-Options': 'nosniff'
      }
    });
  } catch (err: any) {
    console.error('Admin Order Memo PDF Error:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to generate order memo PDF.' },
      { status: 500 }
    );
  }
}
