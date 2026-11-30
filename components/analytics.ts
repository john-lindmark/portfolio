import posthog from 'posthog-js';

// The site's own analytics events, on top of PostHog's automatic ones
// ($pageview per page, $pageleave, clicks). PostHog is started in
// instrumentation-client.ts; while it isn't (in `npm run dev`), track() does
// nothing.
//
// Keep names and properties in step with the "Lindmark Design" project in
// PostHog: its actions, funnel and dashboard are built on them.

export type SectionName = 'Design' | 'Photo' | 'Wood' | 'About';

/** How someone moved to another photo in the single-photo view. */
export type PhotoMove = 'arrow' | 'key' | 'swipe';

type Photo = {
  /** The gallery page: "Photo" or "Wood". */
  gallery: string;
  /** The section the photo is in: "Paris", "Nº12". */
  section: string;
  /** Its file name, without size: "IMG_0846". */
  photo: string;
  /** 1-based, across the whole page. */
  position: number;
  total: number;
};

type Events = {
  /** The hidden links under the home logo came into view (once per visit to home). */
  home_nav_revealed: { method: 'mouse' | 'touch' | 'keyboard' };
  /** A section was chosen from the home links. */
  section_chosen: { section: SectionName };
  /** A photo was opened from a gallery's index. */
  photo_opened: Photo;
  /** Moved to another photo in the single-photo view. */
  photo_viewed: Photo & { method: PhotoMove };
  /** Went back from the single-photo view to the gallery's index. */
  photos_closed: { gallery: string; method: 'button' | 'escape'; photos_viewed: number };
  /** The statue finished loading (or failed to: ok false); ms since the page started loading. */
  statue_loaded: { ms: number; ok: boolean };
};

export function track<E extends keyof Events>(event: E, properties: Events[E]) {
  if (!posthog.__loaded) return;
  posthog.capture(event, properties);
}
