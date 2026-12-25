import { prisma } from '@/lib/prisma';

export interface PaymentMethodDTO {
  id: string;
  code: string;
  name: string;
  provider: string;
  type: 'MANUAL' | 'COD';
  accountNumber: string | null;
  accountHolderName: string | null;
  accountType: string | null;
  instructions: string | null;
  logoUrl: string | null;
  isActive: boolean;
  isDefault: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

/**
 * Ensures at least Cash on Delivery (COD) exists when the PaymentMethodConfig table is empty.
 * Never hardcodes any example receiving numbers for manual payment methods.
 */
export async function ensureDefaultCodMethod() {
  const count = await prisma.paymentMethodConfig.count();
  if (count > 0) return;

  try {
    await prisma.paymentMethodConfig.create({
      data: {
        code: 'COD_STANDARD',
        name: 'Cash on Delivery',
        provider: 'COD',
        type: 'COD',
        accountNumber: null,
        accountHolderName: null,
        accountType: 'Cash',
        instructions: 'Pay in cash directly to the delivery rider when your order arrives.',
        logoUrl: null,
        isActive: true,
        isDefault: true,
        displayOrder: 100
      }
    });
  } catch (err: any) {
    if (err?.code !== 'P2002') throw err;
  }
}

export function slugifyPaymentCode(name: string, provider: string): string {
  const base = `${provider}_${name}`
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${base || 'PAY'}_${suffix}`;
}

export function formatPaymentMethod(m: any): PaymentMethodDTO {
  return {
    id: m.id,
    code: m.code,
    name: m.name,
    provider: m.provider,
    type: (m.type === 'COD' ? 'COD' : 'MANUAL') as 'MANUAL' | 'COD',
    accountNumber: m.accountNumber || null,
    accountHolderName: m.accountHolderName || null,
    accountType: m.accountType || null,
    instructions: m.instructions || null,
    logoUrl: m.logoUrl || null,
    isActive: Boolean(m.isActive),
    isDefault: Boolean(m.isDefault),
    displayOrder: Number(m.displayOrder || 0),
    createdAt: m.createdAt instanceof Date ? m.createdAt.toISOString() : String(m.createdAt),
    updatedAt: m.updatedAt instanceof Date ? m.updatedAt.toISOString() : String(m.updatedAt)
  };
}
