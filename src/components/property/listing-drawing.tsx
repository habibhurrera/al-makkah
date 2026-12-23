import { drawListing } from '@/lib/drawing/listing';
import type { PropertyType } from '@/generated/prisma';
import { cn } from '@/lib/cn';

/**
 * Stands in for a photo until there is one: the kind of property, drawn from
 * its type and number of floors. Always captioned as a drawing.
 */
export function ListingDrawing({
  type,
  floors,
  refNo,
  whole = false,
  className,
}: {
  type: PropertyType;
  floors: number | null;
  refNo: string;
  /** Fit the entire drawing in, for frames much wider than a card. */
  whole?: boolean;
  className?: string;
}) {
  const drawing = drawListing({ type, floors, seed: refNo });
  return (
    <svg
      viewBox={drawing.viewBox}
      preserveAspectRatio={whole ? 'xMidYMid meet' : 'xMidYMid slice'}
      aria-hidden="true"
      className={cn('drawing size-full bg-glaze-100', className)}
    >
      {drawing.parts.map((part, index) => (
        <path key={index} d={part.d} fill={`var(--r-${part.fill})`} />
      ))}
    </svg>
  );
}
