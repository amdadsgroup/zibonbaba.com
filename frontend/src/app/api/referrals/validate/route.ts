import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/rateLimit';

export async function GET(request: Request) {
  const rateLimitRes = checkRateLimit(request, 'referral-validate', { limit: 20, windowSeconds: 60 });
  if (rateLimitRes) return rateLimitRes;

  try {
    const { searchParams } = new URL(request.url);
    const rawCode = searchParams.get('code') || '';
    const code = rawCode.trim().toUpperCase();

    const policy = await prisma.commissionPolicy.findUnique({
      where: { policyKey: 'DEFAULT' },
      select: { referralCodeRequired: true }
    });

    if (!code) {
      return NextResponse.json({
        success: true,
        valid: false,
        required: Boolean(policy?.referralCodeRequired),
        message: policy?.referralCodeRequired
          ? 'A valid referral code is required for registration.'
          : 'Referral code is optional.'
      });
    }

    const referrer = await prisma.user.findUnique({
      where: { referralCode: code },
      select: {
        id: true,
        status: true,
        profile: { select: { fullName: true } },
        hierarchyMembership: {
          select: {
            memberCode: true,
            status: true,
            position: { select: { name: true, code: true } }
          }
        }
      }
    });

    if (!referrer || referrer.status === 'SUSPENDED' || referrer.status === 'BLOCKED') {
      return NextResponse.json(
        {
          success: true,
          valid: false,
          required: Boolean(policy?.referralCodeRequired),
          message: 'Invalid or inactive referral code.'
        },
        { status: 200 }
      );
    }

    // Mask referrer name for privacy (e.g., "Rahim A.")
    const fullName = referrer.profile?.fullName || 'Zibonbaba Member';
    const parts = fullName.trim().split(/\s+/);
    const maskedName =
      parts.length > 1 ? `${parts[0]} ${parts[1][0].toUpperCase()}.` : parts[0];

    return NextResponse.json({
      success: true,
      valid: true,
      required: Boolean(policy?.referralCodeRequired),
      code,
      referrer: {
        displayName: maskedName,
        position: referrer.hierarchyMembership?.position?.name || 'Member'
      }
    });
  } catch (err: any) {
    console.error('Referral Validate Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
