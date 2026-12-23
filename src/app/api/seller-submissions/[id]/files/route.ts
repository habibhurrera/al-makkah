import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { clientIp, rateLimit } from '@/lib/rate-limit';
import { BUCKET } from '@/lib/storage';
import { pathsThatArrived } from '@/server/services/signed-upload';

/**
 * Called once the browser has finished uploading.
 *
 * It takes no list of files from the caller. It looks in the submission's own
 * folder and keeps the planned paths that are really there, so the worst a
 * stranger could do with an id is make the record more accurate.
 */
export async function POST(
  request: NextRequest,
  { params }: RouteContext<'/api/seller-submissions/[id]/files'>,
) {
  const limit = await rateLimit(`submission-files:${clientIp(request.headers)}`, {
    limit: 30,
    windowMs: 60 * 60 * 1000,
  });
  if (!limit.allowed) {
    return NextResponse.json({ message: 'Too many requests.' }, { status: 429 });
  }

  const id = z.cuid().safeParse((await params).id);
  if (!id.success) return NextResponse.json({ message: 'Not found.' }, { status: 404 });

  try {
    const submission = await prisma.sellerSubmission.findFirst({
      where: {
        id: id.data,
        status: 'SUBMITTED',
        createdAt: { gte: new Date(Date.now() - 2 * 60 * 60 * 1000) },
      },
      select: { mediaPaths: true },
    });
    if (!submission) return NextResponse.json({ message: 'Not found.' }, { status: 404 });

    const arrived = await pathsThatArrived(BUCKET.submissions, id.data, submission.mediaPaths);
    await prisma.sellerSubmission.update({
      where: { id: id.data },
      data: { mediaPaths: arrived },
    });
    return NextResponse.json({ received: arrived.length });
  } catch (error) {
    console.error('[submission] could not confirm files', error);
    return NextResponse.json({ message: 'Could not confirm the files.' }, { status: 503 });
  }
}
