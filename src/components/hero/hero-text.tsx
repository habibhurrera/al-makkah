import { BRAND } from '@/lib/brand';

export function HeroText() {
  return (
    <div className="flex max-w-[34rem] flex-col gap-4">
      <h1 className="font-display text-4xl sm:text-5xl">Find your place in {BRAND.city}</h1>
      <p className="max-w-[36ch] text-lg">
        Houses, plots, flats and portions, from Qasimabad to Latifabad.
      </p>
    </div>
  );
}
