import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminRole, requireAdminPermission, logAdminAction } from '@/lib/auth';
import { CUSTOMER_CARE } from '@/lib/constants/customerCare';

const DEFAULT_PLATFORM_SETTINGS = {
  platformName: 'Zibonbaba.com',
  supportPhone: CUSTOMER_CARE.phoneDisplay,
  supportEmail: CUSTOMER_CARE.email,
  currency: 'BDT',
  currencySymbol: '৳',
  shippingCost: 60,
  outsideDhakaFee: 120,
  freeShippingThreshold: 2000,
  courierPartner: 'PATHAO',
  globalVAT: 7.5,
  platformCommission: 10.0,
  minWithdrawalAmount: 1000,
  payoutSchedule: 'WEEKLY',
  autoApproveSellers: false,
  maintenanceMode: false,
  referralCodeRequired: false,
  securityPolicy: {
    minPasswordLength: 8,
    maxFailedLogins: 5,
    sessionMaxAgeDays: 7,
    enforce2FaAdmins: true
  },
  smtp: {
    host: 'smtp.zibonbaba.com',
    port: 587,
    user: 'notifications@zibonbaba.com'
  },
  notifications: {
    smsGatewayEnabled: true,
    smsProvider: 'GREENWEB',
    emailNotificationEnabled: true
  },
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

    const parsed = dbRow ? JSON.parse(dbRow.value) : {};
    const mergedSettings = {
      ...DEFAULT_PLATFORM_SETTINGS,
      ...parsed,
      securityPolicy: {
        ...DEFAULT_PLATFORM_SETTINGS.securityPolicy,
        ...(parsed.securityPolicy || {})
      },
      smtp: {
        ...DEFAULT_PLATFORM_SETTINGS.smtp,
        ...(parsed.smtp || {})
      },
      notifications: {
        ...DEFAULT_PLATFORM_SETTINGS.notifications,
        ...(parsed.notifications || {})
      },
      gateways: {
        ...DEFAULT_PLATFORM_SETTINGS.gateways,
        ...(parsed.gateways || {})
      }
    };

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
    const auth = await requireAdminPermission(request, 'manage:settings', ['ADMIN']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();

    const existing = await prisma.platformSetting.findUnique({
      where: { key: 'GLOBAL_PLATFORM_CONFIG' }
    });

    const currentParsed = existing ? JSON.parse(existing.value) : {};
    const current = { ...DEFAULT_PLATFORM_SETTINGS, ...currentParsed };

    const updated = {
      ...current,
      ...body,
      securityPolicy: {
        ...current.securityPolicy,
        ...(body.securityPolicy || {})
      },
      smtp: {
        ...current.smtp,
        ...(body.smtp || {})
      },
      notifications: {
        ...current.notifications,
        ...(body.notifications || {})
      },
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
      'SETTINGS_UPDATED: Updated persistent platform global configuration settings'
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
