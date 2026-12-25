/**
 * Zibonbaba.com — Decimal-Safe Commission & Financial Ledger Engine
 *
 * Financial Guarantees:
 *  - All monetary math uses integer paisa (×100) to prevent floating-point drift.
 *  - Vendor commission rates are strictly isolated per Store.
 *  - Hierarchy commission rates are globally consistent per HierarchyPosition.
 *  - Delivery compensation is maintained in a separate ledger category.
 *  - Live financial settlement respects CommissionPolicy.liveSettlementEnabled
 *    (disabled by default until Platform Administrator approves the policy).
 *  - Every ledger entry has a unique idempotencyKey and is immutable.
 *    Reversals create offsetting entries rather than deleting finalized records.
 */

import { prisma } from '@/lib/prisma';

export type LedgerCategory =
  | 'PLATFORM_REVENUE'
  | 'VENDOR_COMMISSION'
  | 'VENDOR_EARNINGS'
  | 'HIERARCHY_COMMISSION'
  | 'RESELLER_EARNINGS'
  | 'DELIVERY_EARNINGS'
  | 'REFUND_ADJUSTMENT'
  | 'PAYOUT_SETTLEMENT';

export type CalculationBasis =
  | 'ITEM_SUBTOTAL'
  | 'ORDER_TOTAL_EX_SHIPPING'
  | 'NET_AFTER_VENDOR_COMMISSION';

export type CalculationOrder = 'VENDOR_THEN_HIERARCHY' | 'INDEPENDENT';
export type HierarchyDeductionSource = 'PLATFORM_MARGIN' | 'VENDOR_SHARE' | 'PENDING_APPROVAL';

/** Round to 2 decimal places using integer paisa math. */
export function roundMoney(amount: number): number {
  return Math.round((Number(amount) + Number.EPSILON) * 100) / 100;
}

/** Calculate percentage safely: amount * (ratePercent / 100), rounded to 2 dp. */
export function calculatePercent(amount: number, ratePercent: number): number {
  const paisa = Math.round(Number(amount) * 100);
  const basisPoints = Math.round(Number(ratePercent) * 10000); // 4 decimals on %
  const resultPaisa = Math.round((paisa * basisPoints) / 1_000_000);
  return resultPaisa / 100;
}

export interface PolicyPreviewInput {
  orderSubtotal: number;
  shippingFee?: number;
  tax?: number;
  vendorCommissionRate: number;
  uplineRates: Array<{
    positionCode: string;
    positionName: string;
    ratePercent: number;
    levelDistance: number;
  }>;
  calculationBasis: CalculationBasis;
  calculationOrder: CalculationOrder;
  hierarchyDeductedFrom: HierarchyDeductionSource;
  deliveryFee?: number;
}

export interface PolicyPreviewResult {
  orderSubtotal: number;
  orderTotal: number;
  vendorCommissionRate: number;
  vendorCommissionAmount: number;
  hierarchyBaseAmount: number;
  hierarchyCommissions: Array<{
    positionCode: string;
    positionName: string;
    levelDistance: number;
    appliedRate: number;
    commissionAmount: number;
  }>;
  totalHierarchyCommission: number;
  vendorNetEarnings: number;
  platformGrossCommission: number;
  platformNetRevenue: number;
  deliveryFee: number;
  policyApprovedForLive: boolean;
  warnings: string[];
}

/**
 * Pure preview calculation for Platform Administrator Commission Policy verification.
 * Never mutates the database or silently deducts one commission from another.
 */
export function previewCommissionCalculation(input: PolicyPreviewInput): PolicyPreviewResult {
  const subtotal = roundMoney(input.orderSubtotal);
  const shipping = roundMoney(input.shippingFee || 0);
  const tax = roundMoney(input.tax || 0);
  const orderTotal = roundMoney(subtotal + shipping + tax);
  const deliveryFee = roundMoney(input.deliveryFee || 0);

  const vendorCommissionAmount = calculatePercent(subtotal, input.vendorCommissionRate);

  let hierarchyBaseAmount = subtotal;
  if (input.calculationBasis === 'ORDER_TOTAL_EX_SHIPPING') {
    hierarchyBaseAmount = roundMoney(subtotal + tax);
  } else if (
    input.calculationBasis === 'NET_AFTER_VENDOR_COMMISSION' ||
    input.calculationOrder === 'VENDOR_THEN_HIERARCHY'
  ) {
    hierarchyBaseAmount = roundMoney(Math.max(0, subtotal - vendorCommissionAmount));
  }

  const hierarchyCommissions = input.uplineRates.map((u) => ({
    positionCode: u.positionCode,
    positionName: u.positionName,
    levelDistance: u.levelDistance,
    appliedRate: Number(u.ratePercent),
    commissionAmount: calculatePercent(hierarchyBaseAmount, u.ratePercent)
  }));

  const totalHierarchyCommission = roundMoney(
    hierarchyCommissions.reduce((sum, item) => sum + item.commissionAmount, 0)
  );

  const warnings: string[] = [];
  let vendorNetEarnings = roundMoney(subtotal - vendorCommissionAmount);
  let platformNetRevenue = vendorCommissionAmount;

  if (input.hierarchyDeductedFrom === 'PLATFORM_MARGIN') {
    platformNetRevenue = roundMoney(vendorCommissionAmount - totalHierarchyCommission);
    if (platformNetRevenue < 0) {
      warnings.push(
        `Total hierarchy commission (${totalHierarchyCommission} BDT) exceeds vendor platform commission (${vendorCommissionAmount} BDT).`
      );
    }
  } else if (input.hierarchyDeductedFrom === 'VENDOR_SHARE') {
    vendorNetEarnings = roundMoney(subtotal - vendorCommissionAmount - totalHierarchyCommission);
    if (vendorNetEarnings < 0) {
      warnings.push('Vendor net earnings would become negative under this policy.');
    }
  } else {
    warnings.push(
      'Hierarchy deduction source is PENDING_APPROVAL. Live settlement must remain disabled until Platform Administrator approves.'
    );
  }

  return {
    orderSubtotal: subtotal,
    orderTotal,
    vendorCommissionRate: input.vendorCommissionRate,
    vendorCommissionAmount,
    hierarchyBaseAmount,
    hierarchyCommissions,
    totalHierarchyCommission,
    vendorNetEarnings,
    platformGrossCommission: vendorCommissionAmount,
    platformNetRevenue,
    deliveryFee,
    policyApprovedForLive: input.hierarchyDeductedFrom !== 'PENDING_APPROVAL',
    warnings
  };
}

/** Generate a deterministic-format unique transaction ID for ledger entries. */
export function generateTransactionId(prefix = 'TXN'): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `${prefix}-${ts}-${rand}`;
}

/**
 * Detects whether assigning `proposedParentId` as the parent of `memberId`
 * would introduce a direct or indirect circular hierarchy (e.g., A -> B -> C -> A).
 */
export async function wouldCreateHierarchyCycle(
  memberId: string,
  proposedParentId: string | null | undefined,
  maxDepth = 50
): Promise<boolean> {
  if (!proposedParentId) return false;
  if (memberId === proposedParentId) return true;

  const visited = new Set<string>([memberId]);
  let currentId: string | null = proposedParentId;
  let steps = 0;

  while (currentId && steps < maxDepth) {
    if (visited.has(currentId)) return true;
    visited.add(currentId);

    const node: { parentId: string | null } | null = await prisma.hierarchyMember.findUnique({
      where: { id: currentId },
      select: { parentId: true }
    });

    if (!node) return false;
    currentId = node.parentId;
    steps += 1;
  }

  return false;
}

/**
 * Retrieve the active CommissionPolicy from DB (or safe default with liveSettlementEnabled = false).
 */
export async function getActiveCommissionPolicy() {
  const policy = await prisma.commissionPolicy.findUnique({
    where: { policyKey: 'DEFAULT' }
  });
  if (policy) return policy;

  return {
    id: 'default-unapproved',
    policyKey: 'DEFAULT',
    calculationBasis: 'ITEM_SUBTOTAL',
    calculationOrder: 'VENDOR_THEN_HIERARCHY',
    hierarchyDeductedFrom: 'PENDING_APPROVAL',
    referralCodeRequired: false,
    maxUplineLevels: 10,
    liveSettlementEnabled: false,
    approvedById: null,
    approvedAt: null,
    notes: 'Default unapproved policy. Platform Administrator approval required before live settlement.'
  };
}

/**
 * Walk the hierarchy upline starting from a user (or direct referrer user).
 * Does NOT hardcode hierarchy depth; respects policy.maxUplineLevels.
 */
export async function resolveUplineChain(startUserId: string, maxLevels = 10) {
  const startMember = await prisma.hierarchyMember.findUnique({
    where: { userId: startUserId },
    include: { position: true }
  });

  if (!startMember) return [];

  const chain: Array<{
    memberId: string;
    memberCode: string;
    userId: string;
    positionId: string;
    positionCode: string;
    positionName: string;
    levelDistance: number;
    globalCommissionRate: number;
  }> = [];

  const visited = new Set<string>([startMember.id]);
  let currentParentId = startMember.parentId;
  let distance = 1;

  // Include the direct referring member if they are active & eligible
  if (
    startMember.status === 'ACTIVE' &&
    startMember.position.isActive &&
    startMember.position.isEligibleForCommission &&
    Number(startMember.position.globalCommissionRate) > 0
  ) {
    chain.push({
      memberId: startMember.id,
      memberCode: startMember.memberCode,
      userId: startMember.userId,
      positionId: startMember.position.id,
      positionCode: startMember.position.code,
      positionName: startMember.position.name,
      levelDistance: 0,
      globalCommissionRate: Number(startMember.position.globalCommissionRate)
    });
  }

  while (currentParentId && distance <= maxLevels) {
    if (visited.has(currentParentId)) break; // Cycle guard
    visited.add(currentParentId);

    const parent = await prisma.hierarchyMember.findUnique({
      where: { id: currentParentId },
      include: { position: true }
    });

    if (!parent) break;

    if (
      parent.status === 'ACTIVE' &&
      parent.position.isActive &&
      parent.position.isEligibleForCommission &&
      Number(parent.position.globalCommissionRate) > 0
    ) {
      chain.push({
        memberId: parent.id,
        memberCode: parent.memberCode,
        userId: parent.userId,
        positionId: parent.position.id,
        positionCode: parent.position.code,
        positionName: parent.position.name,
        levelDistance: distance,
        globalCommissionRate: Number(parent.position.globalCommissionRate)
      });
    }

    currentParentId = parent.parentId;
    distance += 1;
  }

  return chain;
}

/**
 * Record idempotent commission & ledger entries for a qualifying delivered order.
 * Entries remain PENDING if policy.liveSettlementEnabled is false.
 */
export async function recordOrderFinancialLedgers(orderId: string, createdById?: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      store: true,
      resellerOrder: true,
      deliveryAssignment: true,
      referralAttribution: true
    }
  });

  if (!order) {
    throw new Error(`Order ${orderId} not found.`);
  }

  const policy = await getActiveCommissionPolicy();
  const entryStatus = policy.liveSettlementEnabled ? 'APPROVED' : 'PENDING';

  const subtotal = roundMoney(order.subTotal || order.total);
  const vendorRate = Number(order.store?.commissionRate ?? 10.0);
  const vendorCommission = calculatePercent(subtotal, vendorRate);
  const vendorNetEarnings = roundMoney(Math.max(0, subtotal - vendorCommission));

  const createdEntries: string[] = [];

  await prisma.$transaction(async (tx) => {
    const safeCreateLedger = async (data: {
      idempotencyKey: string;
      ledgerCategory: LedgerCategory;
      entryType: 'CREDIT' | 'DEBIT';
      userId?: string | null;
      storeId?: string | null;
      calculationBasis?: string;
      appliedRate?: number;
      amount: number;
      adjustmentReason?: string;
    }) => {
      if (data.amount <= 0) return;
      const existing = await tx.financialLedgerEntry.findUnique({
        where: { idempotencyKey: data.idempotencyKey }
      });
      if (existing) return;

      const entry = await tx.financialLedgerEntry.create({
        data: {
          transactionId: generateTransactionId(data.ledgerCategory.slice(0, 4)),
          idempotencyKey: data.idempotencyKey,
          ledgerCategory: data.ledgerCategory,
          orderId: order.id,
          userId: data.userId || null,
          storeId: data.storeId || null,
          entryType: data.entryType,
          calculationBasis: data.calculationBasis || null,
          appliedRate: data.appliedRate ?? null,
          amount: data.amount,
          currency: 'BDT',
          status: entryStatus,
          adjustmentReason: data.adjustmentReason || null,
          createdById: createdById || null
        }
      });
      createdEntries.push(entry.id);
    };

    // 1. Vendor Platform Commission Ledger
    await safeCreateLedger({
      idempotencyKey: `order:${order.id}:vendor_commission`,
      ledgerCategory: 'VENDOR_COMMISSION',
      entryType: 'CREDIT',
      storeId: order.storeId,
      userId: order.store?.ownerId,
      calculationBasis: 'ITEM_SUBTOTAL',
      appliedRate: vendorRate,
      amount: vendorCommission
    });

    // 2. Vendor Earnings Ledger
    await safeCreateLedger({
      idempotencyKey: `order:${order.id}:vendor_earnings`,
      ledgerCategory: 'VENDOR_EARNINGS',
      entryType: 'CREDIT',
      storeId: order.storeId,
      userId: order.store?.ownerId,
      calculationBasis: 'NET_AFTER_VENDOR_COMMISSION',
      amount: vendorNetEarnings
    });

    // 3. Platform Revenue Ledger (gross platform commission before hierarchy payout)
    await safeCreateLedger({
      idempotencyKey: `order:${order.id}:platform_revenue`,
      ledgerCategory: 'PLATFORM_REVENUE',
      entryType: 'CREDIT',
      storeId: order.storeId,
      appliedRate: vendorRate,
      amount: vendorCommission
    });

    // 4. Reseller Earnings Ledger (if applicable)
    if (order.resellerOrder && order.resellerOrder.resellerProfit > 0) {
      await safeCreateLedger({
        idempotencyKey: `order:${order.id}:reseller_earnings`,
        ledgerCategory: 'RESELLER_EARNINGS',
        entryType: 'CREDIT',
        userId: order.resellerOrder.resellerId,
        storeId: order.storeId,
        amount: roundMoney(order.resellerOrder.resellerProfit)
      });
    }

    // 5. Delivery Earnings Ledger (if applicable)
    if (order.deliveryAssignment && order.deliveryAssignment.deliveryFee > 0) {
      await safeCreateLedger({
        idempotencyKey: `order:${order.id}:delivery_earnings`,
        ledgerCategory: 'DELIVERY_EARNINGS',
        entryType: 'CREDIT',
        userId: order.deliveryAssignment.deliveryManId,
        storeId: order.storeId,
        amount: roundMoney(order.deliveryAssignment.deliveryFee)
      });
    }

    // 6. Hierarchy Multi-Level Commission Ledger (from referral attribution)
    if (order.referralAttribution && !order.referralAttribution.isFlaggedFraud) {
      const upline = await resolveUplineChain(
        order.referralAttribution.referrerUserId,
        policy.maxUplineLevels
      );

      let hierarchyBase = subtotal;
      if (policy.calculationBasis === 'ORDER_TOTAL_EX_SHIPPING') {
        hierarchyBase = roundMoney(subtotal + (order.tax || 0));
      } else if (
        policy.calculationBasis === 'NET_AFTER_VENDOR_COMMISSION' ||
        policy.calculationOrder === 'VENDOR_THEN_HIERARCHY'
      ) {
        hierarchyBase = roundMoney(Math.max(0, subtotal - vendorCommission));
      }

      for (const u of upline) {
        const commAmount = calculatePercent(hierarchyBase, u.globalCommissionRate);
        if (commAmount <= 0) continue;

        const idemKey = `order:${order.id}:hierarchy:${u.memberId}`;
        const existingRec = await tx.hierarchyCommissionRecord.findUnique({
          where: { idempotencyKey: idemKey }
        });

        if (!existingRec) {
          await tx.hierarchyCommissionRecord.create({
            data: {
              idempotencyKey: idemKey,
              orderId: order.id,
              memberId: u.memberId,
              positionId: u.positionId,
              levelDistance: u.levelDistance,
              calculationBasis: policy.calculationBasis,
              baseAmount: hierarchyBase,
              appliedRate: u.globalCommissionRate,
              commissionAmount: commAmount,
              currency: 'BDT',
              status: entryStatus
            }
          });
        }

        await safeCreateLedger({
          idempotencyKey: `ledger:${idemKey}`,
          ledgerCategory: 'HIERARCHY_COMMISSION',
          entryType: 'CREDIT',
          userId: u.userId,
          storeId: order.storeId,
          calculationBasis: policy.calculationBasis,
          appliedRate: u.globalCommissionRate,
          amount: commAmount,
          adjustmentReason: `${u.positionName} (level ${u.levelDistance}) global rate ${u.globalCommissionRate}%`
        });
      }
    }
  });

  return {
    orderId: order.id,
    policyLiveEnabled: policy.liveSettlementEnabled,
    entryStatus,
    createdCount: createdEntries.length
  };
}

/**
 * Reverse all finalized/pending commission and ledger entries for a refunded/cancelled order.
 * Never deletes records — creates immutable offsetting REVERSAL entries.
 */
export async function reverseOrderFinancialLedgers(
  orderId: string,
  reason: string,
  reversedById?: string
) {
  const existingEntries = await prisma.financialLedgerEntry.findMany({
    where: {
      orderId,
      status: { in: ['PENDING', 'APPROVED', 'SETTLED'] },
      reversalOfId: null
    }
  });

  let reversedCount = 0;

  await prisma.$transaction(async (tx) => {
    for (const entry of existingEntries) {
      const idemKey = `reversal:${entry.id}`;
      const alreadyReversed = await tx.financialLedgerEntry.findUnique({
        where: { idempotencyKey: idemKey }
      });
      if (alreadyReversed) continue;

      await tx.financialLedgerEntry.create({
        data: {
          transactionId: generateTransactionId('REV'),
          idempotencyKey: idemKey,
          ledgerCategory: 'REFUND_ADJUSTMENT',
          orderId,
          orderItemId: entry.orderItemId,
          userId: entry.userId,
          storeId: entry.storeId,
          entryType: entry.entryType === 'CREDIT' ? 'DEBIT' : 'CREDIT',
          calculationBasis: entry.calculationBasis,
          appliedRate: entry.appliedRate,
          amount: entry.amount,
          currency: entry.currency,
          status: 'APPROVED',
          reversalOfId: entry.id,
          adjustmentReason: `Reversal of ${entry.transactionId}: ${reason}`,
          createdById: reversedById || null
        }
      });

      await tx.financialLedgerEntry.update({
        where: { id: entry.id },
        data: { status: 'REVERSED' }
      });

      reversedCount += 1;
    }

    await tx.hierarchyCommissionRecord.updateMany({
      where: {
        orderId,
        status: { in: ['PENDING', 'APPROVED', 'PAYABLE'] }
      },
      data: {
        status: 'REVERSED',
        reversalReason: reason
      }
    });
  });

  return { orderId, reversedCount };
}
