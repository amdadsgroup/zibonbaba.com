import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminRole, logAdminAction } from '@/lib/auth';
import { CUSTOMER_CARE } from '@/lib/constants/customerCare';

const DEFAULT_PLATFORM_SETTINGS = {
  platformName: 'Zibonbaba Multi-Vendor Enterprise',
  supportPhone: CUSTOMER_CARE.phoneDisplay,
  supportEmail: CUSTOMER_CARE.email,
  currency: 'BDT',
  currencySymbol: '৳',
  shippingCost: 60,
  freeShippingThreshold: 2000,
  globalVAT: 7.5,
  platformCommission: 10.0,
  minWithdrawalAmount: 1000,
  autoApproveSellers: false,
  maintenanceMode: false,
  referralCodeRequired: false,
  gateways: {
    SSLCommerz: true,
    bKash: true,
    Nagad: true,
    Rocket: true,
    Stripe: true,
    PayPal: false,
    CashOnDelivery: true
  }
};

export async function GET(request: Request) {
  try {
    const auth = await requireAdminRole(request);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const dbRow = await prisma.platformSetting.findUnique({
      where: { key: 'GLOBAL_PLATFORM_CONFIG' }
    });

    const mergedSettings = dbRow
      ? {
          ...DEFAULT_PLATFORM_SETTINGS,
          ...JSON.parse(dbRow.value),
          gateways: {
            ...DEFAULT_PLATFORM_SETTINGS.gateways,
            ...(JSON.parse(dbRow.value).gateways || {})
          }
        }
      : DEFAULT_PLATFORM_SETTINGS;

    return NextResponse.json({
      success: true,
      persisted: Boolean(dbRow),
      settings: mergedSettings
    });
  } catch (err: any) {
    console.error('Admin Settings GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdminRole(request, ['SUPER_ADMIN', 'ADMIN']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();

    const existing = await prisma.platformSetting.findUnique({
      where: { key: 'GLOBAL_PLATFORM_CONFIG' }
    });

    const current = existing
      ? { ...DEFAULT_PLATFORM_SETTINGS, ...JSON.parse(existing.value) }
      : DEFAULT_PLATFORM_SETTINGS;

    const updated = {
      ...current,
      ...body,
      gateways: {
        ...current.gateways,
        ...(body.gateways || {})
      }
    };

    await prisma.platformSetting.upsert({
      where: { key: 'GLOBAL_PLATFORM_CONFIG' },
      create: {
        key: 'GLOBAL_PLATFORM_CONFIG',
        value: JSON.stringify(updated),
        group: 'GENERAL',
        description: 'Global platform configuration for Zibonbaba.com',
        updatedById: auth.user?.id || null
      },
      update: {
        value: JSON.stringify(updated),
        updatedById: auth.user?.id || null
      }
    });

    await logAdminAction(
      auth.user?.id || null,
      'Updated persistent platform global configuration settings'
    );

    return NextResponse.json({
      success: true,
      persisted: true,
      message: 'Platform settings saved to database successfully.',
      settings: updated
    });
  } catch (err: any) {
    console.error('Admin Settings POST Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
