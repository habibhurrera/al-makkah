import {
  ACCEPTED_IMAGE_TYPES,
  ACCEPTED_VIDEO_TYPES,
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
} from '@/lib/storage';

/**
 * Browser-side uploads.
 *
 * Files go straight from the visitor's device to storage, using a link our
 * server signs for one exact path. They cannot go through our own API: the
 * host rejects request bodies over 4.5 MB before any of our code runs, and one
 * phone photo is often larger than that.
 */

export const ACCEPT_ATTRIBUTE = [...ACCEPTED_IMAGE_TYPES, ...ACCEPTED_VIDEO_TYPES].join(',');

export type SignedUpload = { path: string; url: string };

export function describeFile(file: File) {
  return { name: file.name.slice(0, 200), type: file.type, size: file.size };
}

/** Returns what is wrong with a file, or null when it can be sent. */
export function fileProblem(file: File): string | null {
  const isVideo = ACCEPTED_VIDEO_TYPES.includes(file.type);
  if (!isVideo && !ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    return `${file.name} is not a photo or video we can use. Send JPG, PNG, WebP, MP4, MOV or WebM.`;
  }
  const cap = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if (file.size > cap) {
    return `${file.name} is larger than ${cap / 1_048_576} MB.`;
  }
  return null;
}

/** Long enough on the longest side for a full-screen photo. */
const LONGEST_SIDE = 2400;

/**
 * Shrinks a photo on the device before it is sent.
 *
 * A 6 MB original becomes well under 1 MB, which is the difference between an
 * upload that finishes on mobile data and one that does not. Redrawing it also
 * leaves behind the GPS position the phone wrote into the file. If anything
 * goes wrong the original is sent instead.
 */
export async function shrinkPhoto(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || typeof createImageBitmap !== 'function') return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, LONGEST_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext('2d');
    if (!context) return file;
    // JPEG has no transparency; without this a see-through PNG turns black.
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.84),
    );
    if (!blob) return file;
    // Keep an already-small original, unless it was scaled down.
    if (scale === 1 && file.type === 'image/jpeg' && blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]*$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

/** Sends one file. Resolves to whether it arrived; never throws. */
export function putFile(
  url: string,
  file: File,
  onProgress?: (fraction: number) => void,
): Promise<boolean> {
  return new Promise((resolve) => {
    // XMLHttpRequest rather than fetch: it is the only one that reports how
    // much of an upload has been sent.
    const request = new XMLHttpRequest();
    request.open('PUT', url);
    request.setRequestHeader('Content-Type', file.type);
    request.setRequestHeader('x-upsert', 'false');
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(event.loaded / event.total);
    };
    request.onload = () => resolve(request.status >= 200 && request.status < 300);
    request.onerror = () => resolve(false);
    request.onabort = () => resolve(false);
    request.send(file);
  });
}
