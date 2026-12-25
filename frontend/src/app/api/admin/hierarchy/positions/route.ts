import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminRole, requireAdminPermission, logAdminAction } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const auth = await requireAdminRole(request);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const positions = await prisma.hierarchyPosition.findMany({
      orderBy: { levelOrder: 'asc' },
      include: {
        _count: { select: { members: true, commissionRecords: true } },
        rateHistory: { orderBy: { createdAt: 'desc' }, take: 5 }
      }
    });

    return NextResponse.json({ success: true, positions });
  } catch (err: any) {
    console.error('Hierarchy Positions GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdminPermission(request, 'manage:hierarchy', ['ADMIN']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const { code, name, levelOrder, globalCommissionRate, description, isEligibleForCommission = true } = body;

    if (!code || !name || levelOrder === undefined) {
      return NextResponse.json({ error: 'code, name, and levelOrder are required.' }, { status: 400 });
    }

    const rate = Number(globalCommissionRate ?? 0);
    if (Number.isNaN(rate) || rate < 0 || rate > 100) {
      return NextResponse.json({ error: 'globalCommissionRate must be between 0 and 100.' }, { status: 400 });
    }

    const normalizedCode = String(code).trim().toUpperCase().replace(/\s+/g, '_');

    const position = await prisma.hierarchyPosition.create({
      data: {
        code: normalizedCode,
        name: String(name).trim(),
        levelOrder: Number(levelOrder),
        globalCommissionRate: rate,
        isEligibleForCommission: Boolean(isEligibleForCommission),
        description: description ? String(description).trim() : null
      }
    });

    await prisma.hierarchyCommissionHistory.create({
      data: {
        positionId: position.id,
        previousRate: 0,
        newRate: rate,
        reason: 'Initial global position creation',
        changedById: auth.user?.id || null
      }
    });

    await logAdminAction(
      auth.user?.id || null,
      `Created hierarchy position ${position.code} (${position.name}) with global rate ${rate}%`
    );

    return NextResponse.json({ success: true, position }, { status: 201 });
  } catch (err: any) {
    console.error('Hierarchy Positions POST Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireAdminPermission(request, 'manage:hierarchy', ['ADMIN']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const {
      id,
      name,
      levelOrder,
      globalCommissionRate,
      isActive,
      isEligibleForCommission,
      scheduledRate,
      scheduledEffectiveAt,
      reason
    } = body;

    if (!id) {
      return NextResponse.json({ error: 'Position id is required.' }, { status: 400 });
    }

    const existing = await prisma.hierarchyPosition.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Hierarchy position not found.' }, { status: 404 });
    }

    const updateData: any = {};
    if (name !== undefined) updateData.name = String(name).trim();
    if (levelOrder !== undefined) updateData.levelOrder = Number(levelOrder);
    if (isActive !== undefined) updateData.isActive = Boolean(isActive);
    if (isEligibleForCommission !== undefined) updateData.isEligibleForCommission = Boolean(isEligibleForCommission);

    if (scheduledRate !== undefined) {
      updateData.scheduledRate = scheduledRate === null ? null : Number(scheduledRate);
      updateData.scheduledEffectiveAt = scheduledEffectiveAt ? new Date(scheduledEffectiveAt) : null;
    }

    let rateChanged = false;
    if (globalCommissionRate !== undefined) {
      const nextRate = Number(globalCommissionRate);
      if (Number.isNaN(nextRate) || nextRate < 0 || nextRate > 100) {
        return NextResponse.json({ error: 'globalCommissionRate must be between 0 and 100.' }, { status: 400 });
      }
      if (nextRate !== Number(existing.globalCommissionRate)) {
        updateData.globalCommissionRate = nextRate;
        rateChanged = true;
      }
    }

    const updated = await prisma.hierarchyPosition.update({
      where: { id },
      data: updateData
    });

    if (rateChanged) {
      await prisma.hierarchyCommissionHistory.create({
        data: {
          positionId: id,
          previousRate: existing.globalCommissionRate,
          newRate: Number(globalCommissionRate),
          reason: reason ? String(reason) : 'Global position rate updated by Platform Administrator',
          changedById: auth.user?.id || null
        }
      });
    }

    await logAdminAction(
      auth.user?.id || null,
      `Updated global hierarchy position ${updated.code} [rate: ${updated.globalCommissionRate}%, active: ${updated.isActive}]`
    );

    return NextResponse.json({ success: true, position: updated });
  } catch (err: any) {
    console.error('Hierarchy Positions PATCH Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
