import Link from 'next/link';
import { NAV_ITEMS } from '@/lib/navigation';
import { Container } from '@/components/ui/layout';
import { Wordmark } from '@/components/layout/wordmark';
import { BRAND } from '@/lib/brand';
import { getSiteSettings, whatsappNumber } from '@/server/queries/settings';

const POPULAR = [
  { label: 'Houses for sale', href: '/buy?type=house' },
  { label: 'Plots for sale', href: '/buy?type=plot' },
  { label: 'Flats to rent', href: '/rent?type=flat' },
  { label: 'Portions to rent', href: '/rent?type=portion' },
];

const linkClass = 'w-fit py-1 text-sm text-ink-200 hover:text-white hover:underline underline-offset-4';

/**
 * Contact details come from Admin > Settings. Anything not filled in is left
 * out: a footer that reads "phone to be supplied" tells a buyer the business
 * is not open yet.
 */
export async function SiteFooter() {
  const settings = await getSiteSettings();
  const whatsapp = whatsappNumber(settings.whatsapp ?? settings.phone);

  return (
    <footer className="on-dark mt-auto border-t border-ink-800 bg-surface-inverse text-text-inverse">
      <Container>
        <div className="grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1.3fr]">
          <div className="flex flex-col gap-4">
            <Wordmark />
            <p className="max-w-[34ch] text-sm text-ink-300">
              Property to buy and rent across {BRAND.city}, {BRAND.region}.
            </p>
          </div>

          <nav aria-label="Footer" className="flex flex-col">
            <h2 className="pb-2 text-sm font-semibold">Site</h2>
            {NAV_ITEMS.map((item) => (
              <Link key={item.href} href={item.href} className={linkClass}>
                {item.label}
              </Link>
            ))}
            <Link href="/shortlist" className={linkClass}>
              Your shortlist
            </Link>
          </nav>

          <nav aria-label="Popular searches" className="flex flex-col">
            <h2 className="pb-2 text-sm font-semibold">Popular searches</h2>
            {POPULAR.map((item) => (
              <Link key={item.href} href={item.href} className={linkClass}>
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex flex-col">
            <h2 className="pb-2 text-sm font-semibold">Contact</h2>
            {settings.phone && (
              <a href={`tel:${settings.phone.replace(/[^\d+]/g, '')}`} className={linkClass}>
                {settings.phone}
              </a>
            )}
            {whatsapp && (
              <a
                href={`https://wa.me/${whatsapp}`}
                target="_blank"
                rel="noopener noreferrer"
                className={linkClass}
              >
                WhatsApp
              </a>
            )}
            {settings.email && (
              <a href={`mailto:${settings.email}`} className={linkClass}>
                {settings.email}
              </a>
            )}
            <Link href="/contact" className={linkClass}>
              Send us a message
            </Link>
            {settings.officeAddress && (
              <p className="pt-2 text-sm text-ink-300">{settings.officeAddress}</p>
            )}
            {settings.businessHours && (
              <p className="text-sm text-ink-300">{settings.businessHours}</p>
            )}
          </div>
        </div>

        <div className="border-t border-ink-800 py-6 text-xs text-ink-300">
          © {new Date().getFullYear()} {BRAND.name} {BRAND.descriptor}
        </div>
      </Container>
    </footer>
  );
}
