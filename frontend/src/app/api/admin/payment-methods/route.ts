import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminPermission, logAdminAction } from '@/lib/auth';
import {
  ensureDefaultCodMethod,
  formatPaymentMethod,
  slugifyPaymentCode
} from '@/lib/services/paymentConfigService';

export async function GET(request: Request) {
  try {
    const auth = await requireAdminPermission(request, 'view:payments', [
      'ADMIN',
      'FINANCE_ADMIN',
      'ACCOUNTANT'
    ]);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    await ensureDefaultCodMethod();

    const methods = await prisma.paymentMethodConfig.findMany({
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }]
    });

    return NextResponse.json({
      success: true,
      methods: methods.map(formatPaymentMethod)
    });
  } catch (err: any) {
    console.error('Admin Payment Methods GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdminPermission(request, 'manage:payments', ['ADMIN', 'FINANCE_ADMIN']);
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: auth.status || 401 });
    }

    const body = await request.json();
    const name = String(body.name || '').trim();
    const provider = String(body.provider || '').trim();
    const type = String(body.type || 'MANUAL').toUpperCase() === 'COD' ? 'COD' : 'MANUAL';
    const accountNumber = body.accountNumber ? String(body.accountNumber).trim() : null;
    const accountHolderName = body.accountHolderName ? String(body.accountHolderName).trim() : null;
    const accountType = body.accountType ? String(body.accountType).trim() : type === 'COD' ? 'Cash' : 'Personal';
    const instructions = body.instructions ? String(body.instructions).trim() : null;
    const logoUrl = body.logoUrl ? String(body.logoUrl).trim() : null;
    const isActive = body.isActive !== undefined ? Boolean(body.isActive) : true;
    const isDefault = Boolean(body.isDefault);
    const displayOrder = Number.isFinite(Number(body.displayOrder)) ? Number(body.displayOrder) : 10;

    if (!name || !provider) {
      return NextResponse.json(
        { error: 'Payment method name and provider are required.' },
        { status: 400 }
      );
    }

    if (type === 'MANUAL' && !accountNumber) {
      return NextResponse.json(
        { error: 'Receiving account number is required for manual payment methods.' },
        { status: 400 }
      );
    }

    const code = body.code
      ? String(body.code).trim().toUpperCase().replace(/[^A-Z0-9_]+/g, '_')
      : slugifyPaymentCode(name, provider);

    const created = await prisma.$transaction(async (tx) => {
      if (isDefault) {
        await tx.paymentMethodConfig.updateMany({
          where: { isDefault: true },
          data: { isDefault: false }
        });
      }

      return tx.paymentMethodConfig.create({
        data: {
          code,
          name,
          provider,
          type,
          accountNumber,
          accountHolderName,
          accountType,
          instructions,
          logoUrl,
          isActive,
          isDefault,
          displayOrder,
          createdById: auth.user!.id,
          updatedById: auth.user!.id
        }
      });
    });

    await logAdminAction(
      auth.user.id,
      `PAYMENT_METHOD_CREATED: ${created.name} (${created.provider}, ${created.type}, active=${created.isActive})`
    );

    return NextResponse.json(
      {
        success: true,
        message: `Payment method "${created.name}" created successfully.`,
        method: formatPaymentMethod(created)
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('Admin Payment Methods POST Error:', err);
    if (err?.code === 'P2002') {
      return NextResponse.json(
        { error: 'A payment method with this code already exists.' },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
