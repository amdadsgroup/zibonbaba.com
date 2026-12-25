import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminPermission, logAdminAction } from '@/lib/auth';
import { formatPaymentMethod } from '@/lib/services/paymentConfigService';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminPermission(request, 'manage:payments', ['ADMIN', 'FINANCE_ADMIN']);
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: auth.status || 401 });
    }

    const { id } = await params;
    const existing = await prisma.paymentMethodConfig.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Payment method not found.' }, { status: 404 });
    }

    const body = await request.json();
    const updateData: any = { updatedById: auth.user.id };

    if (body.name !== undefined) updateData.name = String(body.name).trim();
    if (body.provider !== undefined) updateData.provider = String(body.provider).trim();
    if (body.type !== undefined) {
      updateData.type = String(body.type).toUpperCase() === 'COD' ? 'COD' : 'MANUAL';
    }
    if (body.accountNumber !== undefined) {
      updateData.accountNumber = body.accountNumber ? String(body.accountNumber).trim() : null;
    }
    if (body.accountHolderName !== undefined) {
      updateData.accountHolderName = body.accountHolderName ? String(body.accountHolderName).trim() : null;
    }
    if (body.accountType !== undefined) {
      updateData.accountType = body.accountType ? String(body.accountType).trim() : null;
    }
    if (body.instructions !== undefined) {
      updateData.instructions = body.instructions ? String(body.instructions).trim() : null;
    }
    if (body.logoUrl !== undefined) {
      updateData.logoUrl = body.logoUrl ? String(body.logoUrl).trim() : null;
    }
    if (body.isActive !== undefined) updateData.isActive = Boolean(body.isActive);
    if (body.isDefault !== undefined) updateData.isDefault = Boolean(body.isDefault);
    if (body.displayOrder !== undefined && Number.isFinite(Number(body.displayOrder))) {
      updateData.displayOrder = Number(body.displayOrder);
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (updateData.isDefault === true) {
        await tx.paymentMethodConfig.updateMany({
          where: { id: { not: id }, isDefault: true },
          data: { isDefault: false }
        });
      }

      return tx.paymentMethodConfig.update({
        where: { id },
        data: updateData
      });
    });

    await logAdminAction(
      auth.user.id,
      `PAYMENT_METHOD_UPDATED: ${updated.name} (id=${updated.id}, active=${updated.isActive}, default=${updated.isDefault})`
    );

    return NextResponse.json({
      success: true,
      message: `Payment method "${updated.name}" updated successfully.`,
      method: formatPaymentMethod(updated)
    });
  } catch (err: any) {
    console.error('Admin Payment Method PATCH Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminPermission(request, 'manage:payments', ['ADMIN', 'FINANCE_ADMIN']);
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: auth.status || 401 });
    }

    const { id } = await params;
    const existing = await prisma.paymentMethodConfig.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Payment method not found.' }, { status: 404 });
    }

    // Historical submissions keep their immutable snapshots via onDelete: SetNull
    await prisma.paymentMethodConfig.delete({ where: { id } });

    await logAdminAction(
      auth.user.id,
      `PAYMENT_METHOD_DELETED: ${existing.name} (${existing.provider}, id=${existing.id})`
    );

    return NextResponse.json({
      success: true,
      message: `Payment method "${existing.name}" deleted. Historical order payment snapshots remain preserved.`
    });
  } catch (err: any) {
    console.error('Admin Payment Method DELETE Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
