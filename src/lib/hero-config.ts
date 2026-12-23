/**
 * The optional homepage film.
 *
 * With no video set, the homepage draws the city instead (see
 * components/hero/hero.tsx). A licensee with footage of their own sets
 * NEXT_PUBLIC_HERO_VIDEO_URL. The film rendered by the Remotion project is
 * still in the repository: use /hero/construction.mp4 to bring it back.
 *
 * NEXT_PUBLIC_ because the poster is server-rendered for LCP while the video
 * element mounts in the browser; both halves need the same value.
 */
export type HeroMedia = {
  videoUrl: string;
  posterUrl: string;
};

const DEFAULT_POSTER = '/hero/construction.jpg';

export function heroMedia(): HeroMedia | null {
  const videoUrl = process.env.NEXT_PUBLIC_HERO_VIDEO_URL?.trim();
  if (!videoUrl) return null;
  return {
    videoUrl,
    posterUrl: process.env.NEXT_PUBLIC_HERO_POSTER_URL?.trim() || DEFAULT_POSTER,
  };
}
