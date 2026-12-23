import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { sellerSubmissionSchema } from '@/lib/validation/public';
import { fileListSchema } from '@/lib/validation/files';
import { clientIp, rateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { BUCKET, submissionObjectPath } from '@/lib/storage';
import { signUploads } from '@/server/services/signed-upload';
import { notifyNewLead } from '@/server/services/notify';

/**
 * Public property submission.
 *
 * A submission NEVER becomes a Property and NEVER becomes publicly visible.
 * It lands in SellerSubmission with status SUBMITTED, and only an admin can
 * convert it into a listing.
 *
 * This request carries the details and a description of the files, not the
 * files. The response includes one upload link per file, each signed for a path
 * chosen here inside the PRIVATE submissions bucket. The browser never holds
 * storage credentials, and the uploader's filename is never used as a path.
 */
export async function POST(request: NextRequest) {
  const ip = clientIp(request.headers);
  const limit = await rateLimit(`submission:${ip}`, RATE_LIMITS.sellerSubmission);

  if (!limit.allowed) {
    return NextResponse.json(
      { message: 'You have sent several properties recently. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } },
    );
  }

  let payload: { fields?: unknown; files?: unknown };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ message: 'Invalid request.' }, { status: 400 });
  }

  const parsed = sellerSubmissionSchema.safeParse(payload?.fields);

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'form');
      if (key === 'website') {
        return NextResponse.json({ message: 'Could not submit.' }, { status: 400 });
      }
      fieldErrors[key] ??= issue.message;
    }
    return NextResponse.json(
      { message: 'Please check the highlighted fields.', fieldErrors },
      { status: 400 },
    );
  }

  const files = fileListSchema.safeParse(payload.files ?? []);
  if (!files.success) {
    return NextResponse.json({ message: files.error.issues[0].message }, { status: 400 });
  }

  // The honeypot is validated then dropped; it is never stored.
  const { website, area, areaId, ...data } = parsed.data;
  void website;

  try {
    // A supplied area must actually exist; anything else is discarded rather
    // than stored as an invalid reference.
    const knownArea =
      area || areaId
        ? await prisma.area.findFirst({
            where: { isActive: true, ...(area ? { slug: area } : { id: areaId }) },
            select: { id: true },
          })
        : null;

    const submission = await prisma.sellerSubmission.create({
      data: {
        ...data,
        areaId: knownArea?.id,
        mediaPaths: [],
        // status defaults to SUBMITTED. There is no way to set it from here.
      },
      select: { id: true },
    });

    const reference = submission.id.slice(-8).toUpperCase();

    // Storage trouble must not cost the submission itself: the details are
    // already saved, and the agency can ask for photos.
    let uploads: { path: string; url: string | null }[] = [];
    if (files.data.length > 0) {
      try {
        uploads = await signUploads(
          BUCKET.submissions,
          files.data.map((file) => submissionObjectPath(submission.id, file.name)),
        );
        // Recorded now, before anything is sent, so photos are not lost if the
        // visitor closes the page halfway. The files endpoint trims the list
        // to what really arrived.
        await prisma.sellerSubmission.update({
          where: { id: submission.id },
          data: { mediaPaths: uploads.map((upload) => upload.path) },
        });
      } catch (error) {
        console.error('[submission] could not prepare uploads', error);
        uploads = [];
      }
    }

    // Stored first, notified second. A mail failure never costs a submission.
    await notifyNewLead({
      kind: 'SELL',
      name: data.sellerName,
      phone: data.sellerPhone,
      email: data.sellerEmail,
      message: data.description,
      propertyRef: reference,
    });

    return NextResponse.json({ id: submission.id, reference, uploads }, { status: 201 });
  } catch (error) {
    console.error('[submission] could not save', error);
    return NextResponse.json(
      {
        message:
          'We could not save your property just now. Nothing you typed is lost, so please try again in a few minutes.',
      },
      { status: 503 },
    );
  }
}
