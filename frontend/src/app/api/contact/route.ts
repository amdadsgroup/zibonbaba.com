import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim();
    const subject = String(body.subject || 'General Support').trim();
    const message = String(body.message || '').trim();

    if (!name || !email || !message) {
      return NextResponse.json(
        { error: 'Full name, email address, and message are required.' },
        { status: 400 }
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json({ error: 'Please provide a valid email address.' }, { status: 400 });
    }

    const auth = await getAuthUser(request);
    const ipAddress =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      request.headers.get('x-real-ip') ||
      null;

    // If authenticated, create a genuine SupportTicket linked to the user
    if (auth?.id) {
      const ticket = await prisma.supportTicket.create({
        data: {
          creatorId: auth.id,
          subject: subject.slice(0, 140),
          description: message.slice(0, 4000),
          priority: 'NORMAL',
          status: 'OPEN'
        }
      });

      await prisma.auditLog.create({
        data: {
          userId: auth.id,
          action: `CONTACT_TICKET_CREATED: TicketId=${ticket.id} Subject=${subject.slice(0, 80)}`,
          ipAddress
        }
      });

      return NextResponse.json(
        { success: true, ticketId: ticket.id, message: 'Your support ticket has been recorded.' },
        { status: 201 }
      );
    }

    // For unauthenticated visitors, persist the inquiry in AuditLog so admins can review it
    const inquiryRecord = await prisma.auditLog.create({
      data: {
        userId: null,
        action: `PUBLIC_CONTACT_INQUIRY: From=${name.slice(0, 60)} <${email.slice(0, 100)}> | Subject=${subject.slice(0, 80)} | Message=${message.slice(0, 400)}`,
        ipAddress
      }
    });

    return NextResponse.json(
      {
        success: true,
        referenceId: inquiryRecord.id,
        message: 'Your inquiry has been logged with our support operations team.'
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('Contact inquiry error:', err);
    return NextResponse.json(
      { error: 'Unable to submit your inquiry right now. Please try again.' },
      { status: 500 }
    );
  }
}
