import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminPermission, logAdminAction } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const auth = await requireAdminPermission(request, 'view:tickets', [
      'ADMIN',
      'MANAGER',
      'CUSTOMER_SUPPORT',
      'SUPPORT_AGENT'
    ]);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const where: any = {};
    if (status && status !== 'ALL') where.status = status.toUpperCase();

    const tickets = await prisma.supportTicket.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        creator: {
          select: { id: true, email: true, phone: true, profile: { select: { fullName: true } } }
        },
        assignee: {
          select: { id: true, email: true, profile: { select: { fullName: true } } }
        },
        messages: {
          orderBy: { createdAt: 'asc' },
          take: 20
        }
      }
    });

    return NextResponse.json({
      success: true,
      tickets: tickets.map((t) => ({
        id: t.id,
        subject: t.subject,
        description: t.description,
        category: t.category,
        priority: t.priority,
        status: t.status,
        customerName: t.creator?.profile?.fullName || t.creator?.email || 'Customer',
        customerEmail: t.creator?.email || '',
        assigneeName: t.assignee?.profile?.fullName || t.assignee?.email || null,
        messagesCount: t.messages.length,
        messages: t.messages,
        createdAt: t.createdAt.toISOString(),
        updatedAt: t.updatedAt.toISOString()
      }))
    });
  } catch (err: any) {
    console.error('Admin Tickets GET Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireAdminPermission(request, 'manage:tickets', [
      'ADMIN',
      'MANAGER',
      'CUSTOMER_SUPPORT',
      'SUPPORT_AGENT'
    ]);
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const { ticketId, status, assigneeId, replyMessage } = body;

    if (!ticketId) {
      return NextResponse.json({ error: 'ticketId is required.' }, { status: 400 });
    }

    const existing = await prisma.supportTicket.findUnique({ where: { id: ticketId } });
    if (!existing) {
      return NextResponse.json({ error: 'Support ticket not found.' }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      if (status || assigneeId !== undefined) {
        await tx.supportTicket.update({
          where: { id: ticketId },
          data: {
            ...(status ? { status: String(status).toUpperCase() } : {}),
            ...(assigneeId !== undefined ? { assigneeId: assigneeId || null } : {})
          }
        });
      }

      if (replyMessage && String(replyMessage).trim()) {
        await tx.ticketMessage.create({
          data: {
            ticketId,
            senderId: auth.user!.id,
            body: String(replyMessage).trim(),
            isStaff: true
          }
        });
      }
    });

    await logAdminAction(
      auth.user.id,
      `TICKET_UPDATED: Ticket=${ticketId}${status ? ` status=${status}` : ''}${replyMessage ? ' [replied]' : ''}`
    );

    return NextResponse.json({ success: true, message: 'Ticket updated successfully.' });
  } catch (err: any) {
    console.error('Admin Tickets PATCH Error:', err);
    return NextResponse.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
