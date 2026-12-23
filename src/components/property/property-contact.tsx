import { whatsappNumber, type SiteSettings } from '@/server/queries/settings';
import { InquiryForm } from '@/components/forms/inquiry-form';
import { siteUrl } from '@/lib/env';
import type { Purpose } from '@/generated/prisma';
import { cn } from '@/lib/cn';

const button =
  'inline-flex h-12 flex-1 items-center justify-center rounded-md px-4 text-sm font-semibold whitespace-nowrap';

/** Links to the agency itself. A channel with no number is left out. */
function channels(property: { refNo: string; slug: string; title: string }, settings: SiteSettings) {
  const whatsapp = whatsappNumber(settings.whatsapp ?? settings.phone);
  // Written out so the agency knows which listing the message is about.
  const text = `Assalam o Alaikum, I am interested in ${property.title} (Ref ${property.refNo}).\n${siteUrl}/property/${property.slug}`;
  return {
    call: settings.phone ? `tel:${settings.phone.replace(/[^\d+]/g, '')}` : null,
    whatsapp: whatsapp ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(text)}` : null,
  };
}

type Props = {
  property: { id: string; refNo: string; slug: string; title: string; purpose: Purpose };
  settings: SiteSettings;
};

export function PropertyContact({ property, settings }: Props) {
  const { call, whatsapp } = channels(property, settings);
  return (
    <section
      id="enquire"
      aria-labelledby="enquire-title"
      className="flex scroll-mt-24 flex-col gap-5 rounded-lg border border-border bg-surface p-5"
    >
      <div className="flex flex-col gap-1">
        <h2 id="enquire-title" className="font-display text-xl">Interested?</h2>
        <p className="text-sm text-text-muted">Quote reference {property.refNo}.</p>
      </div>
      {(call || whatsapp) && (
        <div className="flex flex-wrap gap-2">
          {call && (
            <a href={call} className={cn(button, 'bg-accent text-accent-text hover:bg-accent-hover')}>
              Call {settings.phone}
            </a>
          )}
          {whatsapp && (
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(button, 'border border-border-strong hover:border-ink-800')}
            >
              WhatsApp
            </a>
          )}
        </div>
      )}
      <InquiryForm propertyId={property.id} kind={property.purpose === 'RENT' ? 'RENT' : 'BUY'} />
    </section>
  );
}

/** Keeps a way to get in touch within thumb's reach on a phone. */
export function MobileContactBar({ property, settings }: Props) {
  const { call, whatsapp } = channels(property, settings);
  const secondary = cn(button, 'border border-border-strong');
  return (
    <div className="sticky bottom-0 z-40 flex gap-2 border-t border-border bg-surface px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
      {call && <a href={call} className={secondary}>Call</a>}
      {whatsapp && (
        <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={secondary}>
          WhatsApp
        </a>
      )}
      <a href="#enquire" className={cn(button, 'bg-accent text-accent-text')}>
        Ask or view
      </a>
    </div>
  );
}
