import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminRole, requireAdminPermission, logAdminAction } from '@/lib/auth';
import {
  generateTransactionId,
  getActiveCommissionPolicy,
  roundMoney
} from '@/lib/services/commissionEngine';

const ALLOWED_CATEGORIES = ['VENDOR', 'HIERARCHY', 'RESELLER', 'DELIVERY'];

const CATEGORY_TO_LEDGER: Record<string, string> = {
  VENDOR: 'VENDOR_EARNINGS',
  HIERARCHY: 'HIERARCHY_COMMISSION',
  RESELLER: 'RESELLER_EARNINGS',
  DELIVERY: 'DELIVERY_EARNINGS'
};

const VALID_TRANSITIONS: Record<string, string[]> = {
  DRAFT: ['PENDING_APPROVAL', 'REJECTED'],
  PENDING_APPROVAL: ['APPROVED', 'REJECTED'],
  APPROVED: ['PAID', 'REJECTED'],
  PAID: [],
  REJECTED: []
};

export async function GET(request: Request) {
  try {
    const auth = await requireAdminRole(request, [
      'ADMIN',
      'FINANCE_ADMIN',
      'ACCOUNTANT'
    ]);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category');
    const status = searchParams.get('status');

    const where: any = {};
    if (category && category !== 'ALL') where.category = category.toUpperCase();
    if (status && status !== 'ALL') where.status = status.toUpperCase();

    const batches = await prisma.settlementBatch.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100
    });

    return NextResponse.json({ success: true, batches });
  } catch (err: any) {
    console.error('Settlement Batches GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdminPermission(request, 'manage:settlements', ['ADMIN', 'FINANCE_ADMIN']);
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const category = String(body.category || '').toUpperCase();
    if (!ALLOWED_CATEGORIES.includes(category)) {
      return NextResponse.json(
        { error: `Invalid category. Must be one of: ${ALLOWED_CATEGORIES.join(', ')}` },
        { status: 400 }
      );
    }

    if (category === 'HIERARCHY') {
      const policy = await getActiveCommissionPolicy();
      if (!policy.liveSettlementEnabled) {
        return NextResponse.json(
          {
            error:
              'Hierarchy commission settlement is disabled until Platform Administrator approves CommissionPolicy.liveSettlementEnabled.'
          },
          { status: 400 }
        );
      }
    }

    const ledgerCategory = CATEGORY_TO_LEDGER[category];

    const batch = await prisma.$transaction(async (tx) => {
      const eligibleEntries = await tx.financialLedgerEntry.findMany({
        where: {
          ledgerCategory,
          status: 'APPROVED',
          settlementBatchId: null
        },
        take: 500
      });

      if (eligibleEntries.length === 0) {
        throw new Error(`No APPROVED unsettled ledger entries found for ${category}.`);
      }

      const totalAmount = roundMoney(
        eligibleEntries.reduce((sum, e) => sum + Number(e.amount), 0)
      );

      const created = await tx.settlementBatch.create({
        data: {
          batchCode: generateTransactionId(`SET-${category.slice(0, 3)}`),
          category,
          totalAmount,
          entryCount: eligibleEntries.length,
          currency: 'BDT',
          status: 'DRAFT',
          notes: body.notes ? String(body.notes).trim() : null,
          createdById: auth.user!.id
        }
      });

      await tx.financialLedgerEntry.updateMany({
        where: { id: { in: eligibleEntries.map((e) => e.id) } },
        data: { settlementBatchId: created.id }
      });

      return created;
    });

    await logAdminAction(
      auth.user.id,
      `Created settlement batch ${batch.batchCode} (${batch.category}, ${batch.entryCount} entries, ${batch.totalAmount} BDT)`
    );

    return NextResponse.json({ success: true, batch }, { status: 201 });
  } catch (err: any) {
    console.error('Settlement Batches POST Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireAdminPermission(request, 'manage:settlements', ['ADMIN', 'FINANCE_ADMIN']);
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const { id, targetStatus, notes } = body;
    const nextStatus = String(targetStatus || '').toUpperCase();

    if (!id || !nextStatus) {
      return NextResponse.json({ error: 'id and targetStatus are required.' }, { status: 400 });
    }

    const existing = await prisma.settlementBatch.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Settlement batch not found.' }, { status: 404 });
    }

    const allowedNext = VALID_TRANSITIONS[existing.status] || [];
    if (!allowedNext.includes(nextStatus)) {
      return NextResponse.json(
        { error: `Invalid transition from ${existing.status} to ${nextStatus}.` },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const b = await tx.settlementBatch.update({
        where: { id },
        data: {
          status: nextStatus,
          ...(notes !== undefined ? { notes: String(notes).trim() } : {}),
          ...(nextStatus === 'APPROVED'
            ? { approvedById: auth.user!.id, approvedAt: new Date() }
            : {}),
          ...(nextStatus === 'PAID' ? { paidAt: new Date() } : {})
        }
      });

      if (nextStatus === 'PAID') {
        await tx.financialLedgerEntry.updateMany({
          where: { settlementBatchId: id },
          data: { status: 'SETTLED', settledAt: new Date() }
        });
      } else if (nextStatus === 'REJECTED') {
        await tx.financialLedgerEntry.updateMany({
          where: { settlementBatchId: id },
          data: { settlementBatchId: null }
        });
      }

      return b;
    });

    await logAdminAction(
      auth.user.id,
      `Transitioned settlement batch ${updated.batchCode} from ${existing.status} to ${nextStatus}`
    );

    return NextResponse.json({ success: true, batch: updated });
  } catch (err: any) {
    console.error('Settlement Batches PATCH Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
