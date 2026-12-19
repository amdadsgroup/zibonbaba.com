import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser } from '@/lib/auth';
import { getActiveCommissionPolicy, roundMoney } from '@/lib/services/commissionEngine';

export async function GET(request: Request) {
  try {
    const authUser = await getAuthUser(request);
    if (!authUser) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const [userRecord, hierarchyMember, policy] = await Promise.all([
      prisma.user.findUnique({
        where: { id: authUser.id },
        select: {
          id: true,
          email: true,
          phone: true,
          role: true,
          status: true,
          referralCode: true,
          createdAt: true,
          profile: {
            select: {
              fullName: true,
              avatarUrl: true
            }
          }
        }
      }),
      prisma.hierarchyMember.findUnique({
        where: { userId: authUser.id },
        include: {
          position: true,
          parent: {
            include: {
              position: { select: { code: true, name: true, levelOrder: true } },
              user: {
                select: {
                  email: true,
                  referralCode: true,
                  profile: { select: { fullName: true } }
                }
              }
            }
          },
          children: {
            include: {
              position: { select: { code: true, name: true, levelOrder: true } },
              user: {
                select: {
                  email: true,
                  phone: true,
                  referralCode: true,
                  status: true,
                  profile: { select: { fullName: true } }
                }
              }
            },
            orderBy: { joinedAt: 'desc' },
            take: 100
          }
        }
      }),
      getActiveCommissionPolicy()
    ]);

    if (!userRecord) {
      return NextResponse.json({ error: 'User account not found.' }, { status: 404 });
    }

    let commissionRecords: any[] = [];
    let referralCount = 0;

    if (hierarchyMember) {
      const [records, referrals] = await Promise.all([
        prisma.hierarchyCommissionRecord.findMany({
          where: { memberId: hierarchyMember.id },
          include: {
            position: { select: { code: true, name: true } }
          },
          orderBy: { createdAt: 'desc' },
          take: 100
        }),
        prisma.referralAttribution.count({
          where: { referrerUserId: authUser.id }
        })
      ]);
      commissionRecords = records;
      referralCount = referrals;
    } else {
      referralCount = await prisma.referralAttribution.count({
        where: { referrerUserId: authUser.id }
      });
    }

    const pendingCommission = roundMoney(
      commissionRecords
        .filter((r) => r.status === 'PENDING')
        .reduce((sum, r) => sum + Number(r.commissionAmount), 0)
    );
    const approvedCommission = roundMoney(
      commissionRecords
        .filter((r) => r.status === 'APPROVED' || r.status === 'PAYABLE')
        .reduce((sum, r) => sum + Number(r.commissionAmount), 0)
    );
    const paidCommission = roundMoney(
      commissionRecords
        .filter((r) => r.status === 'PAID')
        .reduce((sum, r) => sum + Number(r.commissionAmount), 0)
    );
    const reversedCommission = roundMoney(
      commissionRecords
        .filter((r) => r.status === 'REVERSED' || r.status === 'CANCELLED')
        .reduce((sum, r) => sum + Number(r.commissionAmount), 0)
    );

    return NextResponse.json({
      success: true,
      user: {
        id: userRecord.id,
        fullName: userRecord.profile?.fullName || userRecord.email.split('@')[0],
        email: userRecord.email,
        phone: userRecord.phone,
        role: userRecord.role,
        status: userRecord.status,
        referralCode: userRecord.referralCode,
        joinedAt: userRecord.createdAt
      },
      policy: {
        liveSettlementEnabled: policy.liveSettlementEnabled,
        calculationBasis: policy.calculationBasis,
        eligibilityEvent: policy.eligibilityEvent
      },
      member: hierarchyMember
        ? {
            id: hierarchyMember.id,
            memberCode: hierarchyMember.memberCode,
            status: hierarchyMember.status,
            joinedAt: hierarchyMember.joinedAt,
            position: {
              id: hierarchyMember.position.id,
              code: hierarchyMember.position.code,
              name: hierarchyMember.position.name,
              levelOrder: hierarchyMember.position.levelOrder,
              globalCommissionRate: Number(hierarchyMember.position.globalCommissionRate),
              isEligibleForCommission: hierarchyMember.position.isEligibleForCommission
            },
            upline: hierarchyMember.parent
              ? {
                  id: hierarchyMember.parent.id,
                  memberCode: hierarchyMember.parent.memberCode,
                  fullName:
                    hierarchyMember.parent.user.profile?.fullName ||
                    hierarchyMember.parent.user.email,
                  positionName: hierarchyMember.parent.position.name,
                  positionCode: hierarchyMember.parent.position.code
                }
              : null,
            downline: hierarchyMember.children.map((child) => ({
              id: child.id,
              memberCode: child.memberCode,
              fullName: child.user.profile?.fullName || child.user.email,
              email: child.user.email,
              phone: child.user.phone || '—',
              positionName: child.position.name,
              positionCode: child.position.code,
              status: child.status,
              joinedAt: child.joinedAt
            }))
          }
        : null,
      summary: {
        directDownlineCount: hierarchyMember ? hierarchyMember.children.length : 0,
        referralCount,
        totalRecords: commissionRecords.length,
        pendingCommission,
        approvedCommission,
        paidCommission,
        reversedCommission
      },
      commissionRecords: commissionRecords.map((r) => ({
        id: r.id,
        orderId: r.orderId,
        levelDistance: r.levelDistance,
        positionName: r.position?.name || 'Member',
        calculationBasis: r.calculationBasis,
        baseAmount: Number(r.baseAmount),
        appliedRate: Number(r.appliedRate),
        commissionAmount: Number(r.commissionAmount),
        currency: r.currency,
        status: r.status,
        createdAt: r.createdAt
      }))
    });
  } catch (err: any) {
    console.error('Member Dashboard GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
