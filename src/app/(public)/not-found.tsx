import { ButtonLink } from '@/components/ui/button';
import { Container } from '@/components/ui/layout';
import { ListingDrawing } from '@/components/property/listing-drawing';

export default function NotFound() {
  return (
    <main>
      <Container className="grid min-h-[60vh] items-center gap-10 py-16 md:grid-cols-2">
        <div className="flex flex-col items-start gap-5">
          <h1 className="font-display text-4xl">Nothing at this address</h1>
          <p className="max-w-[44ch] text-lg text-text-muted">
            If you followed a link to a property, it has probably been sold, let or taken down.
          </p>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/buy">Property for sale</ButtonLink>
            <ButtonLink href="/rent" variant="secondary">Property to rent</ButtonLink>
          </div>
        </div>
        <div className="aspect-[4/3] overflow-hidden rounded-lg">
          <ListingDrawing type="PLOT" floors={null} refNo="404" />
        </div>
      </Container>
    </main>
  );
}
