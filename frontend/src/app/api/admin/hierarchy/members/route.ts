import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminRole, requireAdminPermission, logAdminAction } from '@/lib/auth';
import { wouldCreateHierarchyCycle } from '@/lib/services/commissionEngine';

function generateMemberCode(): string {
  const num = Math.floor(10000 + Math.random() * 89999);
  return `ZBHM${num}`;
}

export async function GET(request: Request) {
  try {
    const auth = await requireAdminRole(request);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const positionId = searchParams.get('positionId');

    const members = await prisma.hierarchyMember.findMany({
      where: positionId ? { positionId } : undefined,
      include: {
        user: {
          select: {
            id: true,
            email: true,
            phone: true,
            referralCode: true,
            status: true,
            profile: { select: { fullName: true } }
          }
        },
        position: true,
        parent: {
          select: {
            id: true,
            memberCode: true,
            user: { select: { email: true, profile: { select: { fullName: true } } } },
            position: { select: { code: true, name: true } }
          }
        },
        _count: { select: { children: true, commissionRecords: true } }
      },
      orderBy: [{ position: { levelOrder: 'desc' } }, { createdAt: 'desc' }]
    });

    return NextResponse.json({ success: true, members });
  } catch (err: any) {
    console.error('Hierarchy Members GET Error:', err);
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
    const { userId, positionId, parentId } = body;

    if (!userId || !positionId) {
      return NextResponse.json({ error: 'userId and positionId are required.' }, { status: 400 });
    }

    const existing = await prisma.hierarchyMember.findUnique({ where: { userId } });
    if (existing) {
      return NextResponse.json({ error: 'User is already enrolled in the hierarchy.' }, { status: 409 });
    }

    let memberCode = generateMemberCode();
    let tries = 0;
    while ((await prisma.hierarchyMember.findUnique({ where: { memberCode } })) && tries < 5) {
      memberCode = generateMemberCode();
      tries += 1;
    }

    const member = await prisma.hierarchyMember.create({
      data: {
        memberCode,
        userId,
        positionId,
        parentId: parentId || null,
        status: 'ACTIVE'
      },
      include: { position: true, user: { select: { email: true, profile: { select: { fullName: true } } } } }
    });

    await logAdminAction(
      auth.user?.id || null,
      `Enrolled hierarchy member ${member.memberCode} (${member.position.code})`
    );

    return NextResponse.json({ success: true, member }, { status: 201 });
  } catch (err: any) {
    console.error('Hierarchy Members POST Error:', err);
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
    const { id, parentId, positionId, status, reason } = body;

    if (!id) {
      return NextResponse.json({ error: 'Member id is required.' }, { status: 400 });
    }

    const existing = await prisma.hierarchyMember.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Hierarchy member not found.' }, { status: 404 });
    }

    if (parentId !== undefined && parentId !== existing.parentId) {
      const createsCycle = await wouldCreateHierarchyCycle(id, parentId || null);
      if (createsCycle) {
        return NextResponse.json(
          { error: 'Invalid transfer: assigning this upline would create a circular hierarchy relationship.' },
          { status: 400 }
        );
      }
    }

    const isTransfer =
      (parentId !== undefined && parentId !== existing.parentId) ||
      (positionId !== undefined && positionId !== existing.positionId);

    if (isTransfer && (!reason || String(reason).trim().length < 5)) {
      return NextResponse.json(
        { error: 'An authorization reason (min 5 chars) is required for hierarchy transfers.' },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const m = await tx.hierarchyMember.update({
        where: { id },
        data: {
          parentId: parentId !== undefined ? parentId || null : existing.parentId,
          positionId: positionId !== undefined ? positionId : existing.positionId,
          status: status ? String(status).toUpperCase() : existing.status
        },
        include: { position: true }
      });

      if (isTransfer) {
        await tx.hierarchyTransferLog.create({
          data: {
            memberId: id,
            previousParentId: existing.parentId,
            newParentId: m.parentId,
            previousPositionId: existing.positionId,
            newPositionId: m.positionId,
            reason: String(reason).trim(),
            authorizedById: auth.user!.id
          }
        });
      }

      return m;
    });

    await logAdminAction(
      auth.user?.id || null,
      `Updated hierarchy member ${updated.memberCode}${isTransfer ? ' [TRANSFERRED]' : ''}`
    );

    return NextResponse.json({ success: true, member: updated });
  } catch (err: any) {
    console.error('Hierarchy Members PATCH Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
