import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminRole, requireAdminPermission, logAdminAction } from '@/lib/auth';
import { CUSTOMER_CARE } from '@/lib/constants/customerCare';

const CMS_KEY = 'CMS_WEBSITE_CONFIG';

const DEFAULT_CMS_CONFIG = {
  homepageSections: [
    { key: 'hero_banner', label: 'Hero Campaign Banner', enabled: true, order: 1 },
    { key: 'category_discovery', label: 'Shop by Category Grid', enabled: true, order: 2 },
    { key: 'flash_deals', label: 'Flash Deals & Hot Picks', enabled: true, order: 3 },
    { key: 'trending_catalog', label: 'Trending & New Arrivals Catalog', enabled: true, order: 4 },
    { key: 'featured_stores', label: 'Featured Verified Shops', enabled: true, order: 5 },
    { key: 'trust_benefits', label: 'Marketplace Trust & Customer Care Strip', enabled: true, order: 6 }
  ],
  headerAnnouncement: '',
  footerTagline: 'Zibonbaba.com — Verified Multi-Vendor Marketplace across Bangladesh',
  customerCarePhone: CUSTOMER_CARE.phoneDisplay,
  customerCareWhatsapp: CUSTOMER_CARE.whatsappUrl,
  customerCareEmail: CUSTOMER_CARE.email,
  seo: {
    metaTitle: 'Zibonbaba.com — Multi-Vendor Marketplace Bangladesh',
    metaDescription: 'Shop verified sellers across Bangladesh with secure payments, live order tracking, and nationwide delivery.',
    metaKeywords: 'Zibonbaba, Bangladesh marketplace, multi-vendor ecommerce, online shopping Dhaka'
  },
  socialLinks: {
    facebook: '',
    instagram: '',
    youtube: '',
    linkedin: ''
  },
  staticPages: {
    about: 'Zibonbaba.com connects verified multi-vendor sellers, resellers, delivery partners, and customers across Bangladesh.',
    contact: `For assistance call ${CUSTOMER_CARE.phoneDisplay} or email ${CUSTOMER_CARE.email}.`,
    privacyPolicy: 'We protect user privacy and secure all personal and payment information under strict access controls.',
    termsConditions: 'All marketplace buyers, sellers, resellers, and delivery partners agree to operate in compliance with Zibonbaba policies.',
    returnPolicy: 'Eligible items may be returned within 7 days of delivery in original condition subject to verification.',
    faq: 'Use Order Tracking to check shipment status or contact Customer Care at 01834424723.'
  }
};

export async function GET(request: Request) {
  try {
    const auth = await requireAdminRole(request);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const row = await prisma.platformSetting.findUnique({ where: { key: CMS_KEY } });
    const parsed = row ? JSON.parse(row.value) : {};

    return NextResponse.json({
      success: true,
      persisted: Boolean(row),
      updatedAt: row?.updatedAt || null,
      cms: {
        ...DEFAULT_CMS_CONFIG,
        ...parsed,
        seo: { ...DEFAULT_CMS_CONFIG.seo, ...(parsed.seo || {}) },
        socialLinks: { ...DEFAULT_CMS_CONFIG.socialLinks, ...(parsed.socialLinks || {}) },
        staticPages: { ...DEFAULT_CMS_CONFIG.staticPages, ...(parsed.staticPages || {}) }
      }
    });
  } catch (err: any) {
    console.error('Admin CMS GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdminPermission(request, 'manage:cms', ['ADMIN', 'MARKETING']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const existing = await prisma.platformSetting.findUnique({ where: { key: CMS_KEY } });
    const current = existing ? JSON.parse(existing.value) : DEFAULT_CMS_CONFIG;

    const merged = {
      ...DEFAULT_CMS_CONFIG,
      ...current,
      ...body,
      seo: { ...DEFAULT_CMS_CONFIG.seo, ...(current.seo || {}), ...(body.seo || {}) },
      socialLinks: {
        ...DEFAULT_CMS_CONFIG.socialLinks,
        ...(current.socialLinks || {}),
        ...(body.socialLinks || {})
      },
      staticPages: {
        ...DEFAULT_CMS_CONFIG.staticPages,
        ...(current.staticPages || {}),
        ...(body.staticPages || {})
      }
    };

    const saved = await prisma.platformSetting.upsert({
      where: { key: CMS_KEY },
      create: {
        key: CMS_KEY,
        value: JSON.stringify(merged),
        group: 'CMS',
        description: 'Website CMS, homepage sections, SEO, and static page content',
        updatedById: auth.user?.id || null
      },
      update: {
        value: JSON.stringify(merged),
        updatedById: auth.user?.id || null
      }
    });

    await logAdminAction(
      auth.user?.id || null,
      'CMS_UPDATED: Updated website homepage sections, static pages, and SEO metadata'
    );

    return NextResponse.json({
      success: true,
      persisted: true,
      updatedAt: saved.updatedAt,
      cms: merged
    });
  } catch (err: any) {
    console.error('Admin CMS POST Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
