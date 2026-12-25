import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { prisma } from '@/lib/prisma';
import { getAuthUser } from '@/lib/auth';
import { ADMIN_ROLES, normalizeRole } from '@/lib/constants/roles';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const { id } = await params;
    const doc = await prisma.sellerDocument.findUnique({
      where: { id },
      include: { store: { select: { ownerId: true } } }
    });

    if (!doc) {
      return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
    }

    const isAdmin = ADMIN_ROLES.includes(normalizeRole(user.role));
    const isOwner = doc.store?.ownerId === user.id || doc.uploadedById === user.id;

    if (!isAdmin && !isOwner) {
      return NextResponse.json(
        { error: 'Access denied. Private verification documents are strictly protected.' },
        { status: 403 }
      );
    }

    const root = path.resolve(process.cwd(), '.private-storage', 'seller-docs');
    const resolvedPath = path.resolve(root, doc.storageKey);
    if (!resolvedPath.startsWith(root) || !fs.existsSync(resolvedPath)) {
      return NextResponse.json({ error: 'Stored document file is unavailable.' }, { status: 404 });
    }

    const bytes = fs.readFileSync(resolvedPath);
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        'Content-Type': doc.mimeType,
        'Content-Disposition': `inline; filename="${doc.fileName}"`,
        'Cache-Control': 'no-store, private',
        'X-Content-Type-Options': 'nosniff'
      }
    });
  } catch (err: any) {
    console.error('Private Seller Document GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
