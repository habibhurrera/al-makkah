import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ContactForm } from '@/components/forms/contact-form';
import { InquiryForm } from '@/components/forms/inquiry-form';
import { Container, SectionHeading } from '@/components/ui/layout';
import { BRAND } from '@/lib/brand';
import { siteUrl } from '@/lib/env';
import { getSiteSettings, whatsappNumber } from '@/server/queries/settings';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Contact',
  description: `Talk to us about buying, selling or renting property in ${BRAND.city}.`,
  alternates: { canonical: `${siteUrl}/contact` },
};

/**
 * Every direct channel is optional. Until an admin fills in Settings the page
 * is simply the form, which always works: a dead "call us" link is worse than
 * no link at all.
 */
export default async function ContactPage() {
  const settings = await getSiteSettings();
  const whatsapp = whatsappNumber(settings.whatsapp);

  const details = (
    [
      ['Phone', settings.phone, settings.phone && `tel:${settings.phone.replace(/[^\d+]/g, '')}`],
      ['WhatsApp', settings.whatsapp, whatsapp && `https://wa.me/${whatsapp}`],
      ['Email', settings.email, settings.email && `mailto:${settings.email}`],
      ['Office', settings.officeAddress, null],
      ['Hours', settings.businessHours, null],
    ] as [string, string | null, string | null][]
  ).filter(([, value]) => value);

  return (
    <main>
      <Container className="grid gap-12 py-10 md:py-16 lg:grid-cols-[1fr_1.1fr] lg:gap-24">
        <div className="flex flex-col gap-8">
          <SectionHeading
            as="h1"
            title="Talk to us"
            description={`Ask about a property, arrange a viewing, or tell us what you are looking for in ${BRAND.city}.`}
          />
          {details.length > 0 && (
            <dl className="flex flex-col">
              {details.map(([label, value, href]) => (
                <div key={label} className="grid grid-cols-[6rem_1fr] border-t border-border py-4">
                  <dt className="text-text-muted">{label}</dt>
                  <dd className="font-semibold">
                    {href ? (
                      <a href={href} className="text-accent underline underline-offset-4">{value}</a>
                    ) : (
                      value
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        <div className="rounded-lg border border-border p-5 md:p-8">
          <Suspense fallback={<InquiryForm kind="CONTACT" showKindSelect />}>
            <ContactForm />
          </Suspense>
        </div>
      </Container>
    </main>
  );
}
