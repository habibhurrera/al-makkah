import type { Metadata } from 'next';
import { SellerForm } from '@/components/forms/seller-form';
import { Container, SectionHeading } from '@/components/ui/layout';
import { siteUrl } from '@/lib/env';

export const metadata: Metadata = {
  title: 'Sell or Rent Out Your Property',
  description:
    'List your house, plot, flat or portion in Hyderabad, Sindh. Send the details and photos from your phone, and we review them before anything is published.',
  alternates: { canonical: `${siteUrl}/sell` },
};

export default function SellPage() {
  return (
    <main>
      <Container className="flex flex-col gap-10 py-10 md:py-16">
        <SectionHeading
          as="h1"
          title="List your property"
          description="Tell us about it and add photos. We review every property before it goes on the site."
        />
        <SellerForm />
      </Container>
    </main>
  );
}
