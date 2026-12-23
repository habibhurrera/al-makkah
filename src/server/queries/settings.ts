import 'server-only';
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { prisma } from '@/lib/db';

/**
 * The agency's own contact details, from the single-row SiteSetting table.
 *
 * There are no agent accounts, so every property is contacted through the
 * company. Nothing here is hardcoded in a component - an admin edits it once
 * and the whole site follows.
 */
export type SiteSettings = {
  officeAddress: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  businessHours: string | null;
};

const NONE: SiteSettings = {
  officeAddress: null,
  phone: null,
  whatsapp: null,
  email: null,
  businessHours: null,
};

/** Saving Settings in the admin panel expires this tag. */
export const SETTINGS_TAG = 'site-settings';

/**
 * Every page shows the footer, so every page needs these. Holding them for
 * five minutes keeps that from being a query per visit, and a failed read
 * throws rather than being remembered.
 */
const readSettings = unstable_cache(
  async (): Promise<SiteSettings> => {
    const row = await prisma.siteSetting.findUnique({
      where: { id: 'singleton' },
      select: {
        officeAddress: true,
        phone: true,
        whatsapp: true,
        email: true,
        businessHours: true,
      },
    });
    if (!row) return NONE;
    // Saved-but-empty fields are "not given", the same as never saved.
    return Object.fromEntries(
      Object.entries(row).map(([key, value]) => [key, value?.trim() || null]),
    ) as SiteSettings;
  },
  ['site-settings'],
  { revalidate: 300, tags: [SETTINGS_TAG] },
);

export const getSiteSettings = cache(async (): Promise<SiteSettings> => {
  try {
    return await readSettings();
  } catch {
    // Contact details missing must never take a page down.
    return NONE;
  }
});

/**
 * Digits only, with Pakistan's country code, as wa.me requires.
 * Returns null when no number is configured, so callers hide the button
 * rather than rendering a dead link.
 */
export function whatsappNumber(raw: string | null): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '').replace(/^00/, '');
  if (!digits) return null;
  if (digits.startsWith('92')) return digits;
  if (digits.startsWith('0')) return `92${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith('3')) return `92${digits}`;
  return digits;
}
