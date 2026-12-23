'use client';

import { useSearchParams } from 'next/navigation';
import { InquiryForm } from '@/components/forms/inquiry-form';
import { AREAS } from '@/lib/hyderabad-areas';

/** Starts the message for someone who arrived from an area with no listings. */
export function ContactForm() {
  const slug = useSearchParams().get('area');
  const area = AREAS.find((item) => item.slug === slug);
  return (
    <InquiryForm
      kind={area ? 'BUY' : 'CONTACT'}
      showKindSelect
      defaultMessage={area ? `I am looking for a property in ${area.name}. ` : ''}
    />
  );
}
