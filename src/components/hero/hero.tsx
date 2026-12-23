import { Container } from '@/components/ui/layout';
import { HeroStage } from '@/components/hero/hero-stage';
import { HeroSearch } from '@/components/hero/hero-search';
import { HeroVideoLayer } from '@/components/hero/hero-video-layer';
import { HeroText } from '@/components/hero/hero-text';
import { lightInHyderabad } from '@/lib/daylight';
import { heroMedia } from '@/lib/hero-config';

/**
 * The homepage hero.
 *
 * By default, a drawing of Hyderabad's rooftops and their wind catchers, lit
 * for the hour it is there. Choosing a property type picks out those buildings.
 *
 * A deployment that sets NEXT_PUBLIC_HERO_VIDEO_URL gets its film instead,
 * with the same search on top.
 */
export function Hero() {
  const film = heroMedia();
  if (!film) return <HeroStage initialLight={lightInHyderabad()} />;

  return (
    <section className="on-dark relative isolate overflow-hidden bg-ink-950 text-white">
      {/* Plain <img>: a licensee's poster may be hosted anywhere, and the image
          optimiser's host allowlist would silently reject it. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={film.posterUrl}
        alt=""
        fetchPriority="high"
        className="absolute inset-0 -z-10 size-full object-cover brightness-[0.45]"
      />
      <div className="absolute inset-0 -z-10 brightness-[0.45]">
        <HeroVideoLayer videoUrl={film.videoUrl} posterUrl={film.posterUrl} />
      </div>
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-ink-950/45" />
      <Container className="flex min-h-[40rem] flex-col justify-center gap-8 py-16">
        <HeroText />
        <HeroSearch className="max-w-[30rem] text-text" />
      </Container>
    </section>
  );
}
