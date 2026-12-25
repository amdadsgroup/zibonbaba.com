import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminRole, requireAdminPermission, logAdminAction } from '@/lib/auth';

const BANNERS_KEY = 'HOMEPAGE_BANNERS';
const CAMPAIGNS_KEY = 'MARKETING_CAMPAIGNS';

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
      await logAdminAction(auth.user?.id || null, `COUPON_CREATED: ${code} (${discount}%)`);
      return NextResponse.json({ success: true, coupon: created }, { status: 201 });
    }

    if (type === 'BANNER') {
      const title = String(body.title || '').trim();
      const image = String(body.image || '').trim();
      if (!title || !image) {
        return NextResponse.json({ error: 'Banner title and image URL are required.' }, { status: 400 });
      }
      const current = await readSettingArray<any>(BANNERS_KEY);
      const newBanner = {
        id: `ban_${Date.now()}`,
        title,
        desc: String(body.desc || '').trim(),
        image,
        ctaText: String(body.ctaText || 'Explore').trim(),
        targetUrl: String(body.targetUrl || '/product').trim(),
        sortOrder: current.length + 1,
        status: 'ACTIVE',
        createdAt: new Date().toISOString()
      };
      const next = [...current, newBanner];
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
      await logAdminAction(auth.user?.id || null, `HOMEPAGE_BANNER_CREATED: "${title}"`);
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
    await logAdminAction(auth.user?.id || null, `${type}_DELETED: ${id}`);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Admin Marketing DELETE Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
