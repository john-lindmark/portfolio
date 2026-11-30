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
if (process.env.NODE_ENV === 'production') {
  posthog.init('phc_BamwPCPnq7Kawm3jy4wW6uCxpQTqV2XGnmszHqYfRzMG', {
    api_host: 'https://us.i.posthog.com',
    defaults: '2026-08-30',
  });
}
