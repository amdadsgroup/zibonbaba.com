import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminRole, requireAdminPermission, logAdminAction } from '@/lib/auth';
import { invalidatePublicCatalogCache } from '@/lib/cache';

const BANNERS_KEY = 'HOMEPAGE_BANNERS';
const CAMPAIGNS_KEY = 'MARKETING_CAMPAIGNS';

function isSafeBannerUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  return trimmed.startsWith('https://') || trimmed.startsWith('http://') || trimmed.startsWith('/');
}

function sanitizeTargetUrl(url: unknown): string {
  const trimmed = String(url || '/product').trim();
  if (!trimmed) return '/product';
  if (trimmed.startsWith('/') || trimmed.startsWith('#') || trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return '/product';
}

async function readSettingArray<T>(key: string): Promise<T[]> {
  const row = await prisma.platformSetting.findUnique({ where: { key } });
  if (!row) return [];
  try {
    const parsed = JSON.parse(row.value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function GET(request: Request) {
  try {
    const auth = await requireAdminRole(request);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const [coupons, banners, campaigns] = await Promise.all([
      prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } }),
      readSettingArray(BANNERS_KEY),
      readSettingArray(CAMPAIGNS_KEY)
    ]);

    return NextResponse.json({
      success: true,
      coupons,
      banners,
      campaigns
    });
  } catch (err: any) {
    console.error('Admin Marketing GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdminPermission(request, 'manage:marketing', ['ADMIN', 'MARKETING']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const { type } = body;

    if (type === 'COUPON') {
      const code = String(body.code || '').trim().toUpperCase();
      const discount = parseFloat(body.discount);
      const expiry = String(body.expiry || '').trim();
      if (!code || Number.isNaN(discount) || discount <= 0 || discount > 100 || !expiry) {
        return NextResponse.json(
          { error: 'Valid code, discount (1-100%), and expiry date are required.' },
          { status: 400 }
        );
      }
      const created = await prisma.coupon.create({
        data: { code, discount, expiry, active: true }
      });
      invalidatePublicCatalogCache();
      await logAdminAction(auth.user?.id || null, `COUPON_CREATED: ${code} (${discount}%)`);
      return NextResponse.json({ success: true, coupon: created }, { status: 201 });
    }

    if (type === 'BANNER') {
      const title = String(body.title || '').trim();
      const desktopImage = String(body.desktopImage || body.image || '').trim();
      const mobileImage = String(body.mobileImage || '').trim();
      if (!title || !isSafeBannerUrl(desktopImage)) {
        return NextResponse.json(
          { error: 'Banner title and a valid permanent image URL are required.' },
          { status: 400 }
        );
      }
      if (mobileImage && !isSafeBannerUrl(mobileImage)) {
        return NextResponse.json({ error: 'Mobile banner image URL is invalid.' }, { status: 400 });
      }
      const placement = body.placement === 'secondary' ? 'secondary' : 'hero';
      const status = body.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE';
      const current = await readSettingArray<any>(BANNERS_KEY);
      const parsedOrder = Number(body.sortOrder);
      const newBanner = {
        id: `ban_${Date.now()}`,
        title,
        desc: String(body.desc || '').trim(),
        badge: String(body.badge || '').trim(),
        image: desktopImage,
        desktopImage,
        mobileImage: mobileImage || desktopImage,
        ctaText: String(body.ctaText || 'Explore').trim(),
        targetUrl: sanitizeTargetUrl(body.targetUrl),
        cat: String(body.cat || '').trim(),
        placement,
        sortOrder: Number.isFinite(parsedOrder) && parsedOrder > 0 ? parsedOrder : current.length + 1,
        status,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      const next = [...current, newBanner].sort((a, b) => (a.sortOrder || 99) - (b.sortOrder || 99));
      await prisma.platformSetting.upsert({
        where: { key: BANNERS_KEY },
        create: {
          key: BANNERS_KEY,
          value: JSON.stringify(next),
          group: 'GENERAL',
          description: 'Managed Homepage Banners',
          updatedById: auth.user?.id || null
        },
        update: {
          value: JSON.stringify(next),
          updatedById: auth.user?.id || null
        }
      });
      invalidatePublicCatalogCache();
      await logAdminAction(auth.user?.id || null, `HOMEPAGE_BANNER_CREATED: "${title}" (${placement})`);
      return NextResponse.json({ success: true, banner: newBanner }, { status: 201 });
    }

    if (type === 'CAMPAIGN') {
      const title = String(body.title || '').trim();
      const discountValue = parseFloat(body.discountValue || '0');
      if (!title) {
        return NextResponse.json({ error: 'Campaign title is required.' }, { status: 400 });
      }
      const current = await readSettingArray<any>(CAMPAIGNS_KEY);
      const newCampaign = {
        id: `cmp_${Date.now()}`,
        title,
        type: body.campaignType || 'CAMPAIGN',
        discountType: body.discountType || 'PERCENT',
        discountValue: Number.isNaN(discountValue) ? 0 : discountValue,
        startDate: String(body.startDate || new Date().toISOString().slice(0, 10)),
        endDate: String(body.endDate || new Date().toISOString().slice(0, 10)),
        targetCategory: body.targetCategory || 'Sitewide',
        status: body.status || 'ACTIVE',
        createdAt: new Date().toISOString()
      };
      const next = [newCampaign, ...current];
      await prisma.platformSetting.upsert({
        where: { key: CAMPAIGNS_KEY },
        create: {
          key: CAMPAIGNS_KEY,
          value: JSON.stringify(next),
          group: 'GENERAL',
          description: 'Managed Marketing Campaigns',
          updatedById: auth.user?.id || null
        },
        update: {
          value: JSON.stringify(next),
          updatedById: auth.user?.id || null
        }
      });
      await logAdminAction(auth.user?.id || null, `CAMPAIGN_CREATED: "${title}"`);
      return NextResponse.json({ success: true, campaign: newCampaign }, { status: 201 });
    }

    return NextResponse.json({ error: 'Invalid marketing entity type.' }, { status: 400 });
  } catch (err: any) {
    console.error('Admin Marketing POST Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const auth = await requireAdminPermission(request, 'manage:marketing', ['ADMIN', 'MARKETING']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const { type, id } = body;

    if (type !== 'BANNER' || !id) {
      return NextResponse.json({ error: 'Valid banner id is required for update.' }, { status: 400 });
    }

    const current = await readSettingArray<any>(BANNERS_KEY);
    const existingIndex = current.findIndex((item) => item.id === id);
    if (existingIndex === -1) {
      return NextResponse.json({ error: 'Banner not found.' }, { status: 404 });
    }

    const existing = current[existingIndex];
    const nextDesktopImage =
      body.desktopImage !== undefined || body.image !== undefined
        ? String(body.desktopImage || body.image || '').trim()
        : existing.desktopImage || existing.image;

    if (!isSafeBannerUrl(nextDesktopImage)) {
      return NextResponse.json({ error: 'A valid permanent desktop banner image URL is required.' }, { status: 400 });
    }

    const nextMobileImageRaw =
      body.mobileImage !== undefined ? String(body.mobileImage || '').trim() : existing.mobileImage || '';
    if (nextMobileImageRaw && !isSafeBannerUrl(nextMobileImageRaw)) {
      return NextResponse.json({ error: 'Mobile banner image URL is invalid.' }, { status: 400 });
    }

    const nextTitle = body.title !== undefined ? String(body.title).trim() : existing.title;
    if (!nextTitle) {
      return NextResponse.json({ error: 'Banner title cannot be empty.' }, { status: 400 });
    }

    const parsedOrder = body.sortOrder !== undefined ? Number(body.sortOrder) : existing.sortOrder;

    const updatedBanner = {
      ...existing,
      title: nextTitle,
      desc: body.desc !== undefined ? String(body.desc).trim() : existing.desc || '',
      badge: body.badge !== undefined ? String(body.badge).trim() : existing.badge || '',
      image: nextDesktopImage,
      desktopImage: nextDesktopImage,
      mobileImage: nextMobileImageRaw || nextDesktopImage,
      ctaText: body.ctaText !== undefined ? String(body.ctaText).trim() || 'Explore' : existing.ctaText || 'Explore',
      targetUrl: body.targetUrl !== undefined ? sanitizeTargetUrl(body.targetUrl) : existing.targetUrl || '/product',
      cat: body.cat !== undefined ? String(body.cat).trim() : existing.cat || '',
      placement:
        body.placement === 'secondary' || body.placement === 'hero'
          ? body.placement
          : existing.placement || 'hero',
      sortOrder: Number.isFinite(parsedOrder) && parsedOrder > 0 ? parsedOrder : existing.sortOrder || existingIndex + 1,
      status: body.status === 'INACTIVE' ? 'INACTIVE' : body.status === 'ACTIVE' ? 'ACTIVE' : existing.status || 'ACTIVE',
      updatedAt: new Date().toISOString()
    };

    const next = [...current];
    next[existingIndex] = updatedBanner;
    next.sort((a, b) => (a.sortOrder || 99) - (b.sortOrder || 99));

    await prisma.platformSetting.upsert({
      where: { key: BANNERS_KEY },
      create: {
        key: BANNERS_KEY,
        value: JSON.stringify(next),
        group: 'GENERAL',
        description: 'Managed Homepage Banners',
        updatedById: auth.user?.id || null
      },
      update: {
        value: JSON.stringify(next),
        updatedById: auth.user?.id || null
      }
    });

    invalidatePublicCatalogCache();
    await logAdminAction(auth.user?.id || null, `HOMEPAGE_BANNER_UPDATED: "${updatedBanner.title}" (${updatedBanner.id})`);
    return NextResponse.json({ success: true, banner: updatedBanner });
  } catch (err: any) {
    console.error('Admin Marketing PUT Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await requireAdminPermission(request, 'manage:marketing', ['ADMIN', 'MARKETING']);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type');
    const id = searchParams.get('id');
    if (!type || !id) {
      return NextResponse.json({ error: 'type and id query params are required.' }, { status: 400 });
    }

    if (type === 'COUPON') {
      await prisma.coupon.delete({ where: { id } });
      invalidatePublicCatalogCache();
      await logAdminAction(auth.user?.id || null, `COUPON_DELETED: ${id}`);
      return NextResponse.json({ success: true });
    }

    const key = type === 'BANNER' ? BANNERS_KEY : type === 'CAMPAIGN' ? CAMPAIGNS_KEY : null;
    if (!key) {
      return NextResponse.json({ error: 'Invalid type.' }, { status: 400 });
    }

    const current = await readSettingArray<any>(key);
    const next = current.filter((item) => item.id !== id);
    await prisma.platformSetting.upsert({
      where: { key },
      create: { key, value: JSON.stringify(next), group: 'GENERAL', updatedById: auth.user?.id || null },
      update: { value: JSON.stringify(next), updatedById: auth.user?.id || null }
    });
    invalidatePublicCatalogCache();
    await logAdminAction(auth.user?.id || null, `${type}_DELETED: ${id}`);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Admin Marketing DELETE Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
