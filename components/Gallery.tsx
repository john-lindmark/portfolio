'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { track, type PhotoMove } from './analytics';
import type { Photo, Section } from './galleries';
import { HeaderAction } from './HeaderAction';

// A gallery page opens on its index: each section (a piece of furniture, a
// city) under a large title, its photos in a grid beneath (2 columns on
// phones, 3 wider up, each fitted inside a square), or, for a wide section,
// one to a row at full width. Choosing a photo
// slowly swaps to that photo alone, fitted inside the screen with a 32px
// margin. From there the arrow keys, a swipe or the arrows in the side margins
// move through every photo on the page; the grid button in the header's right
// square, or Escape, goes back to the index.
//
// Nothing shows until the first photo has loaded: the page holds on white,
// then everything fades in together (see .gallery[data-ready] in the CSS).
// Every other photo fades in on its own once it has loaded.

/** Horizontal travel (px) that counts as a swipe. */
const SWIPE = 40;
/** Analytics: time on a photo shorter than this was passing through, not looking. */
const MIN_PHOTO_MS = 300;
/** Analytics: cap on one stretch of time on a photo, so a screen left on doesn't skew it. */
const MAX_PHOTO_MS = 5 * 60_000;

/** "Back to all photos" grid icon. */
function GridIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3.5,11V3.5H11V11H3.5Zm0,9.5V13H11v7.5H3.5ZM13,11V3.5h7.5V11H13Zm0,9.5V13h7.5v7.5H13ZM5,9.5H9.5V5H5V9.5Zm9.5,0H19V5H14.5V9.5Zm0,9.5H19V14.5H14.5V19ZM5,19H9.5V14.5H5V19Zm9.5-9.5Zm0,5Zm-5,0Zm0-5Z" />
    </svg>
  );
}

/** Right-pointing arrow (Previous mirrors it in CSS). */
function Arrow() {
  return (
    <svg viewBox="0 0 18 18" aria-hidden="true">
      <path d="M10.3847 13.2403L9.59419 12.427L12.4586 9.56252H3.375V8.43752H12.4586L9.59419 5.57308L10.3847 4.7597L14.625 9.00002L10.3847 13.2403Z" />
    </svg>
  );
}

const srcSet = (photo: Photo) => photo.sources.map((s) => `${s.url} ${s.width}w`).join(', ');
const smallest = (photo: Photo) => photo.sources[0].url;

/** One caption, broken only at its bullets on a narrow screen. */
function Caption({ text }: { text: string }) {
  return (
    <span>
      {text.split(' • ').map((part, i) => (
        <span key={i}>
          {i > 0 && ' • '}
          <span className="nowrap">{part}</span>
        </span>
      ))}
    </span>
  );
}

export function Gallery({ title, sections }: { title: string; sections: Section[] }) {
  // Every photo on the page, in order, remembering which section it's from.
  const photos = useMemo(
    () => sections.flatMap((section) => section.photos.map((photo) => ({ ...photo, key: `${section.id}/${photo.name}`, section }))),
    [sections],
  );
  const count = photos.length;
  const [index, setIndex] = useState(0);
  // Analytics: how the last move between photos was made (see the effect below).
  const move = useRef<PhotoMove | 'open'>('open');
  const go = useCallback(
    (step: number, how: PhotoMove) => {
      move.current = how;
      setIndex((i) => (i + step + count) % count);
    },
    [count],
  );

  // The single view is only built the first time it's asked for, then kept,
  // so it can fade in and out rather than appear.
  const [single, setSingle] = useState(false);
  const [singleBuilt, setSingleBuilt] = useState(false);
  const openPhoto = (i: number) => {
    move.current = 'open';
    setIndex(i);
    setSingleBuilt(true);
    // Let it land in the page, hidden, before showing it, so it fades.
    requestAnimationFrame(() => requestAnimationFrame(() => setSingle(true)));
  };

  // Analytics: one event per photo shown in the single view, and one on the
  // way back to the index, with how many different photos were seen.
  const seen = useRef(new Set<string>());

  // Analytics: time on each photo in the single view, sent as photo_time when
  // it's left. Only time with the tab visible counts: switching away sends
  // what's built up so far, and the clock restarts on coming back.
  const timing = useRef<{ i: number; since: number | null } | null>(null);
  const sendTime = useCallback((leaving = false) => {
    const t = timing.current;
    if (!t || t.since === null) return;
    const ms = Math.min(performance.now() - t.since, MAX_PHOTO_MS);
    t.since = null;
    const photo = photos[t.i];
    if (!photo || ms < MIN_PHOTO_MS) return;
    track('photo_time', { gallery: title, section: photo.section.title, photo: photo.name, position: t.i + 1, total: count, ms: Math.round(ms) }, { leaving });
  }, [photos, title, count]);
  useEffect(() => {
    sendTime();
    timing.current = single ? { i: index, since: document.visibilityState === 'visible' ? performance.now() : null } : null;
  }, [single, index, sendTime]);
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') sendTime(true);
      else if (timing.current) timing.current.since = performance.now();
    };
    const onPageHide = () => sendTime(true);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      sendTime(); // moving to another page of the site from the single view
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [sendTime]);

  useEffect(() => {
    if (!single) return;
    const photo = photos[index];
    if (!photo) return;
    const props = { gallery: title, section: photo.section.title, photo: photo.name, position: index + 1, total: count };
    if (move.current === 'open') {
      seen.current = new Set([photo.key]);
      track('photo_opened', props);
    } else {
      seen.current.add(photo.key);
      track('photo_viewed', { ...props, method: move.current });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [single, index]);
  const closePhotos = useCallback(
    (how: 'button' | 'escape') => {
      track('photos_closed', { gallery: title, method: how, photos_viewed: seen.current.size });
      setSingle(false);
    },
    [title],
  );

  const [loaded, setLoaded] = useState<ReadonlySet<string>>(() => new Set());
  const markLoaded = useCallback(
    (key: string) => setLoaded((done) => (done.has(key) ? done : new Set(done).add(key))),
    [],
  );
  const [tilesLoaded, setTilesLoaded] = useState<ReadonlySet<string>>(() => new Set());
  const markTile = useCallback(
    (key: string) => setTilesLoaded((done) => (done.has(key) ? done : new Set(done).add(key))),
    [],
  );
  const ready = count === 0 || tilesLoaded.has(photos[0].key);

  // A photo that finished loading before React took over the page never fires
  // onLoad, so check the ones already in the page once on arrival.
  const indexEl = useRef<HTMLDivElement>(null);
  useEffect(() => {
    indexEl.current?.querySelectorAll<HTMLImageElement>('img[data-key]').forEach((img) => {
      if (img.complete) markTile(img.dataset.key!);
    });
  }, [markTile]);

  // Back on the index, bring the photo you were on into view.
  const wasSingle = useRef(false);
  useEffect(() => {
    if (wasSingle.current && !single) {
      const tile = indexEl.current?.querySelector<HTMLElement>(`[data-index="${index}"]`);
      tile?.scrollIntoView({ block: 'center' });
    }
    wasSingle.current = single;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [single]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!single || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') closePhotos('escape');
      else if (e.key === 'ArrowLeft') go(-1, 'key');
      else if (e.key === 'ArrowRight') go(1, 'key');
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, single, closePhotos]);

  // Swipes: horizontal moves only, so a vertical drag never flips the photo.
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') return;
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  const onPointerUp = (e: PointerEvent) => {
    const s = start.current;
    start.current = null;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1, 'swipe');
  };

  // Only the current photo and its neighbours are in the single view, so the
  // next one is usually loaded before it's asked for.
  const near = (i: number) => {
    const d = Math.abs(i - index);
    return d <= 1 || d === count - 1;
  };

  const current = photos[index];
  const caption = current?.section.caption ?? current?.section.title;
  let n = 0; // running position of each photo across sections

  return (
    <div
      className="gallery"
      data-ready={ready || undefined}
      data-view={single ? 'single' : 'index'}
      aria-label={title}
    >
      <div ref={indexEl} className="gallery-index" inert={single}>
        {sections.map((section, s) => (
          <section key={section.id} className="gallery-section" data-wide={section.wide || undefined} aria-labelledby={`section-${section.id}`}>
            <h2 id={`section-${section.id}`} className="gallery-title">
              {/^N[º°o]/.test(section.title) ? (
                <>
                  <span className="gallery-numero">{section.title.slice(0, 2)}</span>
                  {section.title.slice(2)}
                </>
              ) : (
                section.title
              )}
            </h2>
            <ul>
              {section.photos.map((photo, p) => {
                const i = n++;
                const key = photos[i].key;
                return (
                  <li key={key}>
                    <button type="button" data-index={i} aria-label={`Open ${section.title}, photo ${p + 1} of ${section.photos.length}`} onClick={() => openPhoto(i)}>
                      <img
                        src={smallest(photo)}
                        srcSet={srcSet(photo)}
                        sizes={section.wide ? 'calc(100vw - 64px)' : '(min-width: 768px) calc((100vw - 128px) / 3), calc((100vw - 96px) / 2)'}
                        width={photo.width}
                        height={photo.height}
                        alt=""
                        data-key={key}
                        data-loaded={tilesLoaded.has(key) || undefined}
                        onLoad={() => markTile(key)}
                        onError={() => markTile(key)}
                        loading={s === 0 ? 'eager' : 'lazy'}
                        decoding="async"
                        draggable={false}
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      {singleBuilt && (
        <div className="gallery-single" inert={!single} aria-roledescription="carousel" aria-label={title}>
          <div
            className="gallery-frame"
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
            onPointerCancel={() => (start.current = null)}
          >
            {photos.map((photo, i) =>
              near(i) ? (
                <img
                  key={photo.key}
                  className="gallery-photo"
                  data-current={i === index || undefined}
                  data-loaded={loaded.has(photo.key) || undefined}
                  onLoad={() => markLoaded(photo.key)}
                  onError={() => markLoaded(photo.key)}
                  src={smallest(photo)}
                  srcSet={srcSet(photo)}
                  sizes="calc(100vw - 64px)"
                  width={photo.width}
                  height={photo.height}
                  alt={`${photo.section.title}, ${i + 1} of ${count}`}
                  aria-hidden={i !== index || undefined}
                  draggable={false}
                  decoding="async"
                />
              ) : null,
            )}
          </div>
          {caption && (
            <p className="gallery-caption">
              <Caption key={caption} text={caption} />
            </p>
          )}
          {count > 1 && (
            <>
              <button type="button" className="gallery-arrow" data-dir="prev" aria-label="Previous photo" onClick={() => go(-1, 'arrow')}>
                <Arrow />
              </button>
              <button type="button" className="gallery-arrow" data-dir="next" aria-label="Next photo" onClick={() => go(1, 'arrow')}>
                <Arrow />
              </button>
            </>
          )}
        </div>
      )}

      <HeaderAction>
        <button
          type="button"
          className="site-icon gallery-toggle"
          aria-label="Back to all photos"
          aria-hidden={!single || undefined}
          tabIndex={single ? undefined : -1}
          data-shown={single || undefined}
          onClick={() => closePhotos('button')}
        >
          <GridIcon />
        </button>
      </HeaderAction>

      <p className="visually-hidden" aria-live="polite">
        {single && current ? `${current.section.title}, photo ${index + 1} of ${count}` : ''}
      </p>
    </div>
  );
}
