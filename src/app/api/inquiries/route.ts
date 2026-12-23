import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { contactInquirySchema, viewingRequestSchema } from '@/lib/validation/public';
import { clientIp, rateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { notifyNewLead } from '@/server/services/notify';

/**
 * Public enquiry endpoint.
 *
 * Order matters: rate limit, then validate, then write. The schema has no field
 * for status or handledBy, so a caller cannot set them - only the columns it
 * defines reach the database.
 */
export async function POST(request: NextRequest) {
  const ip = clientIp(request.headers);
  const limit = await rateLimit(`inquiry:${ip}`, RATE_LIMITS.inquiry);

  if (!limit.allowed) {
    return NextResponse.json(
      { message: 'Too many enquiries. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } },
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ message: 'Invalid request.' }, { status: 400 });
  }

  const isViewing = (payload as { kind?: unknown } | null)?.kind === 'VIEWING';
  const parsed = isViewing
    ? viewingRequestSchema.safeParse(payload)
    : contactInquirySchema.safeParse(payload);

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'form');
      // A tripped honeypot looks like an ordinary validation failure, so a bot
      // learns nothing about why it was rejected.
      if (key === 'website') {
        return NextResponse.json({ message: 'Could not send.' }, { status: 400 });
      }
      fieldErrors[key] ??= issue.message;
    }
    return NextResponse.json(
      { message: 'Please check the highlighted fields.', fieldErrors },
      { status: 400 },
    );
  }

  // The honeypot is validated then dropped; it is never stored.
  const { website, propertyId, ...data } = parsed.data;
  void website;
  const preferredVisitAt = 'preferredVisitAt' in data ? data.preferredVisitAt : undefined;

  const lead = {
    kind: data.kind,
    name: data.name,
    phone: data.phone,
    email: data.email,
    message: data.message,
  };

  try {
    // A referenced property must exist and be published, otherwise the link is
    // dropped rather than storing a dangling or probing reference.
    let linkedPropertyId: string | undefined;
    let linkedPropertyRef: string | null = null;
    if (propertyId) {
      const property = await prisma.property.findFirst({
        where: { id: propertyId, status: 'PUBLISHED' },
        select: { id: true, refNo: true },
      });
      linkedPropertyId = property?.id;
      linkedPropertyRef = property?.refNo ?? null;
    }

    await prisma.inquiry.create({
      data: {
        ...lead,
        preferredVisitAt,
        propertyId: linkedPropertyId,
        sourcePath: request.headers.get('referer')?.slice(0, 500),
      },
    });

    // The lead is stored. Notification is a convenience on top and cannot
    // fail the request - notifyNewLead swallows its own errors and returns
    // 'skipped' when no provider is configured.
    await notifyNewLead({ ...lead, propertyRef: linkedPropertyRef });

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    console.error('[enquiry] could not save', error);

    // The database is down, but a person is waiting. If email is configured
    // the lead still reaches the agency, and only then do we say it did.
    const delivered = await notifyNewLead({
      ...lead,
      message: [lead.message, 'NOT SAVED: the database was unavailable. This email is the only copy.']
        .filter(Boolean)
        .join('\n\n'),
    });
    if (delivered === 'sent') return NextResponse.json({ ok: true }, { status: 201 });

    return NextResponse.json(
      {
        message:
          'We could not send your message just now. Nothing you typed is lost, so please try again in a few minutes.',
      },
      { status: 503 },
    );
  }
}
