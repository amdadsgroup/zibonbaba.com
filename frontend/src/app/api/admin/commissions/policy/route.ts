import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminRole, requireAdminPermission, logAdminAction } from '@/lib/auth';
import {
  getActiveCommissionPolicy,
  previewCommissionCalculation
} from '@/lib/services/commissionEngine';

export async function GET(request: Request) {
  try {
    const auth = await requireAdminRole(request);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const policy = await getActiveCommissionPolicy();
    const positions = await prisma.hierarchyPosition.findMany({
      where: { isActive: true },
      orderBy: { levelOrder: 'asc' }
    });

    return NextResponse.json({ success: true, policy, positions });
  } catch (err: any) {
    console.error('Commission Policy GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdminPermission(request, 'manage:commissions', ['ADMIN']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();

    // Preview mode: pure simulation without modifying policy
    if (body.mode === 'preview') {
      const positions = await prisma.hierarchyPosition.findMany({
        where: { isActive: true, isEligibleForCommission: true },
        orderBy: { levelOrder: 'asc' }
      });

      const uplineRates =
        body.uplineRates ||
        positions.map((p, idx) => ({
          positionCode: p.code,
          positionName: p.name,
          ratePercent: Number(p.globalCommissionRate),
          levelDistance: idx
        }));

      const preview = previewCommissionCalculation({
        orderSubtotal: Number(body.orderSubtotal ?? 10000),
        shippingFee: Number(body.shippingFee ?? 60),
        tax: Number(body.tax ?? 0),
        vendorCommissionRate: Number(body.vendorCommissionRate ?? 10),
        uplineRates,
        calculationBasis: body.calculationBasis || 'ITEM_SUBTOTAL',
        calculationOrder: body.calculationOrder || 'VENDOR_THEN_HIERARCHY',
        hierarchyDeductedFrom: body.hierarchyDeductedFrom || 'PENDING_APPROVAL',
        deliveryFee: Number(body.deliveryFee ?? 120)
      });

      return NextResponse.json({ success: true, preview });
    }

    // Update policy
    const {
      calculationBasis,
      calculationOrder,
      hierarchyDeductedFrom,
      referralCodeRequired,
      maxUplineLevels,
      liveSettlementEnabled,
      notes
    } = body;

    if (liveSettlementEnabled === true && hierarchyDeductedFrom === 'PENDING_APPROVAL') {
      return NextResponse.json(
        {
          error:
            'Cannot enable live settlement while hierarchyDeductedFrom is PENDING_APPROVAL. Explicitly approve the deduction source first.'
        },
        { status: 400 }
      );
    }

    const policy = await prisma.commissionPolicy.upsert({
      where: { policyKey: 'DEFAULT' },
      create: {
        policyKey: 'DEFAULT',
        calculationBasis: calculationBasis || 'ITEM_SUBTOTAL',
        calculationOrder: calculationOrder || 'VENDOR_THEN_HIERARCHY',
        hierarchyDeductedFrom: hierarchyDeductedFrom || 'PENDING_APPROVAL',
        referralCodeRequired: Boolean(referralCodeRequired),
        maxUplineLevels: Number(maxUplineLevels ?? 10),
        liveSettlementEnabled: Boolean(liveSettlementEnabled),
        approvedById: liveSettlementEnabled ? auth.user?.id || null : null,
        approvedAt: liveSettlementEnabled ? new Date() : null,
        notes: notes || null
      },
      update: {
        ...(calculationBasis ? { calculationBasis } : {}),
        ...(calculationOrder ? { calculationOrder } : {}),
        ...(hierarchyDeductedFrom ? { hierarchyDeductedFrom } : {}),
        ...(referralCodeRequired !== undefined ? { referralCodeRequired: Boolean(referralCodeRequired) } : {}),
        ...(maxUplineLevels !== undefined ? { maxUplineLevels: Number(maxUplineLevels) } : {}),
        ...(liveSettlementEnabled !== undefined
          ? {
              liveSettlementEnabled: Boolean(liveSettlementEnabled),
              approvedById: liveSettlementEnabled ? auth.user?.id || null : null,
              approvedAt: liveSettlementEnabled ? new Date() : null
            }
          : {}),
        ...(notes !== undefined ? { notes } : {})
      }
    });

    await logAdminAction(
      auth.user?.id || null,
      `Updated CommissionPolicy [basis=${policy.calculationBasis}, source=${policy.hierarchyDeductedFrom}, live=${policy.liveSettlementEnabled}]`
    );

    return NextResponse.json({ success: true, policy });
  } catch (err: any) {
    console.error('Commission Policy POST Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
