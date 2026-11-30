import posthog from 'posthog-js';

// Analytics: the PostHog project "Lindmark Design" (US Cloud). The token is
// PostHog's public, client-side kind, so it's fine in the page.
//
// With these defaults PostHog records a $pageview for every page, including
// the in-app transitions between them (it watches the History API), plus
// $pageleave, clicks (autocapture) and Web Vitals. The named events for the
// site's own flows are in components/analytics.ts.
//
// Only the built site reports in; `npm run dev` stays out of the numbers.

// Your own browsers: open any page with ?internal=on once on each device, and
// every event from that browser carries internal_user: true, which the
// dashboards leave out of real-visitor numbers. ?internal=off undoes it.
const INTERNAL_KEY = 'ld-internal';
let internal = false;
try {
  const url = new URL(window.location.href);
  const choice = url.searchParams.get('internal');
  if (choice === 'on') localStorage.setItem(INTERNAL_KEY, '1');
  if (choice === 'off') localStorage.removeItem(INTERNAL_KEY);
  if (choice !== null) {
    url.searchParams.delete('internal');
    window.history.replaceState(window.history.state, '', url);
    console.info(`Analytics: this browser is ${choice === 'on' ? 'now marked as yours and left out of visitor numbers' : 'counted as a visitor again'}.`);
  }
  internal = localStorage.getItem(INTERNAL_KEY) === '1';
} catch {
  // No storage (private mode and the like): counted as a visitor.
}

if (process.env.NODE_ENV === 'production') {
  posthog.init('phc_BamwPCPnq7Kawm3jy4wW6uCxpQTqV2XGnmszHqYfRzMG', {
    api_host: 'https://us.i.posthog.com',
    defaults: '2026-08-30',
    before_send: (event) => {
      if (internal && event) event.properties = { ...event.properties, internal_user: true };
      return event;
    },
  });
}
