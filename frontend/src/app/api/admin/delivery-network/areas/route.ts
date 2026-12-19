import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminRole, logAdminAction } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const auth = await requireAdminRole(request, [
      'SUPER_ADMIN',
      'ADMIN',
      'OPERATIONS_MANAGER',
      'DELIVERY_MANAGER'
    ]);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const [areas, policies] = await Promise.all([
      prisma.deliveryArea.findMany({
        include: {
          areaManager: {
            select: {
              id: true,
              email: true,
              phone: true,
              profile: { select: { fullName: true } }
            }
          }
        },
        orderBy: [{ division: 'asc' }, { district: 'asc' }, { name: 'asc' }]
      }),
      prisma.deliveryCompensationPolicy.findMany({
        orderBy: { createdAt: 'desc' }
      })
    ]);

    return NextResponse.json({ success: true, areas, policies });
  } catch (err: any) {
    console.error('Delivery Areas GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdminRole(request, ['SUPER_ADMIN', 'ADMIN', 'OPERATIONS_MANAGER']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();

    if (body.resource === 'policy') {
      const { name, targetRole, compensationType, fixedAmount, percentageRate, areaId, isActive, notes } = body;
      if (!name || !targetRole) {
        return NextResponse.json({ error: 'name and targetRole are required.' }, { status: 400 });
      }
      const policy = await prisma.deliveryCompensationPolicy.create({
        data: {
          name: String(name).trim(),
          targetRole: String(targetRole).toUpperCase(),
          compensationType: compensationType || 'PER_DELIVERY',
          fixedAmount: Number(fixedAmount ?? 0),
          percentageRate: Number(percentageRate ?? 0),
          areaId: areaId || null,
          isActive: Boolean(isActive),
          notes: notes || null,
          updatedById: auth.user?.id || null
        }
      });
      await logAdminAction(auth.user?.id || null, `Created delivery compensation policy ${policy.name}`);
      return NextResponse.json({ success: true, policy }, { status: 201 });
    }

    const { name, code, division, district, upazila, zone, deliveryCharge, codChargeRate, areaManagerId } = body;
    if (!name || !code || !division || !district) {
      return NextResponse.json(
        { error: 'name, code, division, and district are required.' },
        { status: 400 }
      );
    }

    const area = await prisma.deliveryArea.create({
      data: {
        name: String(name).trim(),
        code: String(code).trim().toUpperCase(),
        division: String(division).trim(),
        district: String(district).trim(),
        upazila: upazila ? String(upazila).trim() : null,
        zone: zone ? String(zone).trim() : null,
        deliveryCharge: Number(deliveryCharge ?? 60),
        codChargeRate: Number(codChargeRate ?? 1.0),
        areaManagerId: areaManagerId || null
      }
    });

    await logAdminAction(auth.user?.id || null, `Created delivery area ${area.code} (${area.district})`);
    return NextResponse.json({ success: true, area }, { status: 201 });
  } catch (err: any) {
    console.error('Delivery Areas POST Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
