import { z } from 'zod';
import {
  ACCEPTED_IMAGE_TYPES,
  ACCEPTED_VIDEO_TYPES,
  MAX_FILES_PER_SUBMISSION,
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
} from '@/lib/storage';

/**
 * What a browser says it is about to upload.
 *
 * Checked before any upload link is signed. The storage bucket enforces its own
 * size and type limits when the bytes arrive, so a client that lies here gains
 * nothing except a rejected upload.
 */
export const fileDescriptionSchema = z
  .object({
    name: z.string().min(1).max(200),
    type: z.enum([...ACCEPTED_IMAGE_TYPES, ...ACCEPTED_VIDEO_TYPES] as [string, ...string[]], {
      error: 'Only photos (JPG, PNG, WebP) and video (MP4, MOV, WebM) are accepted.',
    }),
    size: z.number().int().positive(),
  })
  .refine(
    ({ type, size }) =>
      size <= (ACCEPTED_VIDEO_TYPES.includes(type) ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES),
    { error: `Photos can be up to ${MAX_IMAGE_BYTES / 1_048_576} MB and video up to ${MAX_VIDEO_BYTES / 1_048_576} MB.` },
  );

export const fileListSchema = z
  .array(fileDescriptionSchema)
  .max(MAX_FILES_PER_SUBMISSION, `Send up to ${MAX_FILES_PER_SUBMISSION} files.`);
