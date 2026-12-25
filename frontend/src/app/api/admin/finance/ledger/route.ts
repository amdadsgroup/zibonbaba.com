import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminRole, requireAdminPermission, logAdminAction } from '@/lib/auth';
import { generateTransactionId, roundMoney } from '@/lib/services/commissionEngine';

export async function GET(request: Request) {
  try {
    const auth = await requireAdminRole(request, ['ADMIN', 'FINANCE_ADMIN', 'ACCOUNTANT']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category');
    const status = searchParams.get('status');
    const storeId = searchParams.get('storeId');
    const limit = Math.min(200, Number(searchParams.get('limit') || 50));

    const where: any = {};
    if (category && category !== 'ALL') where.ledgerCategory = category;
    if (status && status !== 'ALL') where.status = status;
    if (storeId) where.storeId = storeId;

    const entries = await prisma.financialLedgerEntry.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit
    });

    const allCategories = await prisma.financialLedgerEntry.groupBy({
      by: ['ledgerCategory', 'entryType'],
      _sum: { amount: true },
      _count: { id: true }
    });

    const summary: Record<string, { credits: number; debits: number; net: number; count: number }> = {};
    for (const row of allCategories) {
      const cat = row.ledgerCategory;
      if (!summary[cat]) summary[cat] = { credits: 0, debits: 0, net: 0, count: 0 };
      const amt = Number(row._sum.amount || 0);
      if (row.entryType === 'CREDIT') summary[cat].credits += amt;
      else summary[cat].debits += amt;
      summary[cat].net = roundMoney(summary[cat].credits - summary[cat].debits);
      summary[cat].count += row._count.id;
    }

    return NextResponse.json({ success: true, entries, summary });
  } catch (err: any) {
    console.error('Finance Ledger GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdminPermission(request, 'manage:finance', ['ADMIN', 'FINANCE_ADMIN']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const { ledgerCategory, entryType, amount, userId, storeId, orderId, adjustmentReason, reversalOfId } = body;

    if (!ledgerCategory || !entryType || !amount || !adjustmentReason) {
      return NextResponse.json(
        { error: 'ledgerCategory, entryType, amount, and adjustmentReason are required.' },
        { status: 400 }
      );
    }

    const rounded = roundMoney(Number(amount));
    if (rounded <= 0) {
      return NextResponse.json({ error: 'Amount must be greater than zero.' }, { status: 400 });
    }

    const idempotencyKey = `manual:${auth.user!.id}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;

    const entry = await prisma.financialLedgerEntry.create({
      data: {
        transactionId: generateTransactionId('ADJ'),
        idempotencyKey,
        ledgerCategory: String(ledgerCategory).toUpperCase(),
        entryType: String(entryType).toUpperCase() === 'DEBIT' ? 'DEBIT' : 'CREDIT',
        amount: rounded,
        userId: userId || null,
        storeId: storeId || null,
        orderId: orderId || null,
        reversalOfId: reversalOfId || null,
        adjustmentReason: String(adjustmentReason).trim(),
        status: 'APPROVED',
        createdById: auth.user!.id
      }
    });

    await logAdminAction(
      auth.user?.id || null,
      `Created manual ledger adjustment ${entry.transactionId} (${entry.ledgerCategory} ${entry.entryType} ${rounded} BDT)`
    );

    return NextResponse.json({ success: true, entry }, { status: 201 });
  } catch (err: any) {
    console.error('Finance Ledger POST Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
