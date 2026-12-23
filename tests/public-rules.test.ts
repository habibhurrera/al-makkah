import { describe, expect, it } from 'vitest';
import { lightInHyderabad } from '@/lib/daylight';
import { isSampleRef, SAMPLE_REF_PREFIX } from '@/lib/samples';
import { BRAND } from '@/lib/brand';
import { fileDescriptionSchema, fileListSchema } from '@/lib/validation/files';
import { MAX_FILES_PER_SUBMISSION, MAX_IMAGE_BYTES, MAX_VIDEO_BYTES } from '@/lib/storage';

describe('the light in the hero', () => {
  // Hyderabad is UTC+5, so 07:00 there is 02:00 UTC.
  const at = (utc: string) => lightInHyderabad(new Date(`2026-06-01T${utc}:00Z`));

  it('follows the clock in Hyderabad, not the visitor', () => {
    expect(at('02:00')).toBe('day');
    expect(at('11:59')).toBe('day');
    expect(at('12:00')).toBe('dusk');
    expect(at('14:00')).toBe('night');
    expect(at('00:44')).toBe('night');
    expect(at('00:45')).toBe('dusk');
  });

  it('crosses midnight UTC without a gap', () => {
    expect(at('23:30')).toBe('night');
    expect(at('19:00')).toBe('night');
  });
});

describe('sample listings', () => {
  it('are recognised by their reference', () => {
    expect(isSampleRef('DEMO-001')).toBe(true);
    expect(isSampleRef('AMK-1001')).toBe(false);
  });

  it('can never share a prefix with real listings', () => {
    expect(`${BRAND.refPrefix}-`.startsWith(SAMPLE_REF_PREFIX)).toBe(false);
  });
});

describe('files offered for upload', () => {
  const photo = { name: 'front.jpg', type: 'image/jpeg', size: 2_000_000 };

  it('accepts photos and videos up to their own limits', () => {
    expect(fileDescriptionSchema.safeParse({ ...photo, size: MAX_IMAGE_BYTES }).success).toBe(true);
    expect(fileDescriptionSchema.safeParse({ ...photo, size: MAX_IMAGE_BYTES + 1 }).success).toBe(false);
    const video = { name: 'tour.mp4', type: 'video/mp4', size: MAX_VIDEO_BYTES };
    expect(fileDescriptionSchema.safeParse(video).success).toBe(true);
    expect(fileDescriptionSchema.safeParse({ ...video, size: MAX_VIDEO_BYTES + 1 }).success).toBe(false);
  });

  it.each(['image/svg+xml', 'text/html', 'application/pdf', ''])('refuses %s', (type) => {
    expect(fileDescriptionSchema.safeParse({ ...photo, type }).success).toBe(false);
  });

  it('refuses empty files and too many files', () => {
    expect(fileDescriptionSchema.safeParse({ ...photo, size: 0 }).success).toBe(false);
    const many = Array.from({ length: MAX_FILES_PER_SUBMISSION + 1 }, () => photo);
    expect(fileListSchema.safeParse(many).success).toBe(false);
    expect(fileListSchema.safeParse(many.slice(1)).success).toBe(true);
  });
});
