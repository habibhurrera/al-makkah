import { NextResponse, type NextRequest } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { listingChanged } from '@/server/listing-changed';
import { prisma } from '@/lib/db';
import { requireAdmin, NotAuthorizedError, writeAuditLog } from '@/server/auth';
import { ACCEPTED_VIDEO_TYPES, BUCKET, mediaObjectPath } from '@/lib/storage';
import { fileListSchema } from '@/lib/validation/files';
import { describeStoredFile } from '@/server/services/media-upload';
import { signUploads } from '@/server/services/signed-upload';

/**
 * Admin upload of the agency's own photos and video onto a listing.
 *
 * Two steps, because the bytes cannot pass through here (see src/lib/upload.ts):
 *   sign    returns an upload link for each file
 *   finish  checks one file arrived, makes its thumbnail, adds it to the gallery
 *
 * Files go straight into the PUBLIC media bucket, which is exactly why this
 * route is admin-only and re-checks authorization itself on both steps rather
 * than relying on the proxy.
 */
export const maxDuration = 60;

const bodySchema = z.discriminatedUnion('step', [
  z.object({ step: z.literal('sign'), propertyId: z.cuid(), files: fileListSchema.min(1, 'No files selected.') }),
  z.object({
    step: z.literal('finish'),
    propertyId: z.cuid(),
    path: z.string().regex(/^[a-z0-9]+\/[0-9a-f-]{36}\.[a-z0-9]{1,5}$/),
    type: z.string(),
  }),
]);

export async function POST(request: NextRequest) {
  let admin;
  try {
    admin = await requireAdmin();
  } catch (error) {
    if (error instanceof NotAuthorizedError) {
      return NextResponse.json({ message: 'Not authorized.' }, { status: 403 });
    }
    throw error;
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: parsed.error.issues[0].message }, { status: 400 });
  }
  const body = parsed.data;

  const property = await prisma.property.findUnique({
    where: { id: body.propertyId },
    select: { id: true, slug: true },
  });
  if (!property) {
    return NextResponse.json({ message: 'Property not found.' }, { status: 404 });
  }

  if (body.step === 'sign') {
    const uploads = await signUploads(
      BUCKET.media,
      body.files.map((file) => mediaObjectPath(property.id, file.name)),
    );
    return NextResponse.json({ uploads });
  }

  // A link is only ever signed inside the listing's own folder. Checked again
  // so one listing's upload cannot be attached to another.
  if (!body.path.startsWith(`${property.id}/`)) {
    return NextResponse.json({ message: 'That file belongs to another listing.' }, { status: 400 });
  }

  const alreadyThere = await prisma.propertyMedia.findFirst({
    where: { storagePath: body.path },
    select: { id: true },
  });
  if (alreadyThere) return NextResponse.json({ ok: true });

  const stored = await describeStoredFile({
    propertyId: property.id,
    storagePath: body.path,
    mimeType: body.type,
    kind: ACCEPTED_VIDEO_TYPES.includes(body.type) ? 'VIDEO' : 'IMAGE',
  });
  if (!stored) {
    return NextResponse.json({ message: 'The file did not arrive.' }, { status: 400 });
  }

  const last = await prisma.propertyMedia.aggregate({
    where: { propertyId: property.id },
    _max: { sortOrder: true },
  });

  await prisma.propertyMedia.create({
    data: {
      propertyId: property.id,
      kind: stored.kind,
      storagePath: stored.storagePath,
      thumbnailPath: stored.thumbnailPath,
      width: stored.width,
      height: stored.height,
      mimeType: stored.mimeType,
      byteSize: stored.byteSize,
      sortOrder: (last._max.sortOrder ?? -1) + 1,
      uploadStatus: 'READY',
    },
  });

  await writeAuditLog({
    actorId: admin.adminId,
    action: 'media.upload',
    entityType: 'Property',
    entityId: property.id,
    after: { path: stored.storagePath },
  });

  revalidatePath(`/admin/properties/${property.id}/media`);
  listingChanged(property.slug);

  return NextResponse.json({ ok: true });
}
