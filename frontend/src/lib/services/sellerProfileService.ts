import { prisma } from '@/lib/prisma';

export interface SectionCompletion {
  key: string;
  label: string;
  completed: boolean;
  filledCount: number;
  totalCount: number;
  missingFields: string[];
}

export interface ProfileCompletionReport {
  percentage: number;
  completedSections: number;
  totalSections: number;
  sections: SectionCompletion[];
  missingRequired: string[];
}

function hasVal(v: unknown): boolean {
  return typeof v === 'string' ? v.trim().length > 0 : Boolean(v);
}

/**
 * Computes genuine profile completion metrics strictly from actual saved fields & uploaded documents.
 */
export function calculateSellerProfileCompletion(
  profile: any,
  store: any,
  documents: Array<{ documentType: string; status: string }> = []
): ProfileCompletionReport {
  const sections: SectionCompletion[] = [];

  // 1. Personal Information
  const personalChecks: Array<[string, boolean]> = [
    ['Full Name', hasVal(profile?.fullName)],
    ['Primary Phone Number', hasVal(profile?.primaryPhone)],
    ['Email Address', hasVal(profile?.email)]
  ];
  sections.push(buildSection('personal', 'Personal Information', personalChecks));

  // 2. Business Information
  const businessChecks: Array<[string, boolean]> = [
    ['Business Name', hasVal(profile?.businessName || store?.name)],
    ['Business Type', hasVal(profile?.businessType)],
    ['Business Category', hasVal(profile?.businessCategory)],
    ['Business Description', hasVal(profile?.businessDescription || store?.description)]
  ];
  sections.push(buildSection('business', 'Business Information', businessChecks));

  // 3. Contact Information
  const contactChecks: Array<[string, boolean]> = [
    ['Store Contact Phone', hasVal(profile?.storeContactPhone || profile?.primaryPhone)],
    ['Store Contact Email', hasVal(profile?.storeContactEmail || profile?.email)]
  ];
  sections.push(buildSection('contact', 'Contact Information', contactChecks));

  // 4. Business Location
  const locationChecks: Array<[string, boolean]> = [
    ['Division', hasVal(profile?.division)],
    ['District', hasVal(profile?.district)],
    ['Upazila / Thana', hasVal(profile?.upazila)],
    ['Full Address', hasVal(profile?.fullAddress || profile?.storeAddress)]
  ];
  sections.push(buildSection('location', 'Business Location', locationChecks));

  // 5. Store Branding
  const brandingChecks: Array<[string, boolean]> = [
    ['Store Logo', hasVal(profile?.logoUrl || store?.logo)],
    ['Store Cover / Banner', hasVal(profile?.coverImageUrl || profile?.bannerUrl || store?.banner)]
  ];
  sections.push(buildSection('branding', 'Store Branding', brandingChecks));

  // 6. Required Documents
  const hasIdentityDoc = documents.some(
    (d) => d.documentType === 'IDENTITY_DOCUMENT' && d.status !== 'REJECTED'
  );
  const hasBusinessDoc = documents.some(
    (d) =>
      (d.documentType === 'TRADE_LICENSE' || d.documentType === 'BUSINESS_REGISTRATION') &&
      d.status !== 'REJECTED'
  );
  const docChecks: Array<[string, boolean]> = [
    ['Identity Verification Document', hasIdentityDoc],
    ['Trade License / Business Registration', hasBusinessDoc]
  ];
  sections.push(buildSection('documents', 'Required Documents', docChecks));

  const totalFields = sections.reduce((sum, s) => sum + s.totalCount, 0);
  const filledFields = sections.reduce((sum, s) => sum + s.filledCount, 0);
  const percentage = totalFields > 0 ? Math.round((filledFields / totalFields) * 100) : 0;
  const completedSections = sections.filter((s) => s.completed).length;
  const missingRequired = sections.flatMap((s) => s.missingFields);

  return {
    percentage,
    completedSections,
    totalSections: sections.length,
    sections,
    missingRequired
  };
}

function buildSection(
  key: string,
  label: string,
  checks: Array<[string, boolean]>
): SectionCompletion {
  const filledCount = checks.filter(([, ok]) => ok).length;
  const missingFields = checks.filter(([, ok]) => !ok).map(([name]) => name);
  return {
    key,
    label,
    completed: filledCount === checks.length,
    filledCount,
    totalCount: checks.length,
    missingFields
  };
}

/**
 * Ensures a SellerBusinessProfile row exists for a Store, pre-populating only actual existing Store/User values.
 */
export async function ensureSellerBusinessProfile(storeId: string) {
  const existing = await prisma.sellerBusinessProfile.findUnique({
    where: { storeId },
    include: { documents: { orderBy: { createdAt: 'desc' } } }
  });
  if (existing) return existing;

  const store = await prisma.store.findUnique({
    where: { id: storeId },
    include: {
      owner: {
        include: { profile: true }
      },
      documents: true
    }
  });
  if (!store) return null;

  const seedData = {
    storeId: store.id,
    userId: store.ownerId,
    fullName: store.owner?.profile?.fullName || null,
    primaryPhone: store.owner?.phone || null,
    email: store.owner?.email || null,
    businessName: store.name,
    businessDescription: store.description || null,
    logoUrl: store.logo || null,
    bannerUrl: store.banner || null,
    storeContactPhone: store.owner?.phone || null,
    storeContactEmail: store.owner?.email || null,
    verificationStatus: store.isApproved ? 'APPROVED' : 'INCOMPLETE'
  };

  const completion = calculateSellerProfileCompletion(seedData, store, store.documents);

  try {
    return await prisma.sellerBusinessProfile.create({
      data: {
        ...seedData,
        completionPercent: completion.percentage
      },
      include: { documents: { orderBy: { createdAt: 'desc' } } }
    });
  } catch (err: any) {
    if (err?.code === 'P2002') {
      return prisma.sellerBusinessProfile.findUnique({
        where: { storeId },
        include: { documents: { orderBy: { createdAt: 'desc' } } }
      });
    }
    throw err;
  }
}
