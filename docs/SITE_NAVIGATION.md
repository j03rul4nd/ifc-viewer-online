# Site navigation

One header for the whole public site and the account pages. Source: `src/lib/site-nav/`.

| File | What it holds |
|---|---|
| `copy.ts` | Words and one-line hints, ten languages |
| `site-nav.ts` | Links, HTML and CSS |
| `behaviour.js` | Clicks, keyboard, theme, language. Imported by the app, inlined in static pages |
| `account-hint.ts` | Whether to show "Sign in" or "Dashboard" before the account service loads |

Who prints it: the app through `components/site-header/SiteHeader.tsx`; TypeScript generators through
`scripts/seo/landing-chrome.ts`; plain JavaScript generators (SDK, tracking globe) through `scripts/site-header.mjs`.
After changing it, run the generators: `npm run seo:help`, `seo:integrations`, pricing, plans, `seo:chrome`, then `build:embed`, `build:track` and the SDK docs.

## Rules

1. **Every page offers "Sign in", or "Dashboard" with a session.** On the bar, never only inside the menu. Signing in ends in the dashboard.
2. **Never hide the menu on a computer.** From 1120 px (`NAV_WIDE`) all groups are on the bar. That is the width at which the longest case, French with a session, fits.
3. **At most four entries on the bar and five links in each.** Two levels, no more.
4. **On the computer each link says what is behind it**, with something that page offers today. On phones the name is enough, except Pricing.
5. **Show where the visitor is**: a line under the section, `aria-current` on the link.
6. **A click opens a menu.** With one open, moving along the bar changes it after 130 ms.
7. **On phones the menu shows everything at once**: account, three groups, pricing, language and theme. No nested levels.
8. **Targets of 44 px on phones.** Bar buttons look 36 px tall and accept touches in 44.
9. **An application has its menu on the left** (dashboard), with labels, and leaving at the bottom. On phones it is a bar at the bottom with four labelled places.
10. **Do not link to unfinished parts.** `/workspace` is a preview, so the header goes to `/dashboard`.

## Motion

Times and curves come from `MOTION_SYSTEM.md`: 240 ms in, 160 ms out. Moving between menus, the new panel slides in
from the side the visitor is moving to and is solid from the first frame, so two texts never mix. The three bars turn
into the cross. The line under the header appears when the page scrolls. Reduced motion removes all of it.
Browsers without `::details-content`, `@starting-style` or scroll timelines open and close at once.

## Account state

`localStorage['ifc-account'] = '1'` means "there was a session here". It holds no identity and grants nothing: it only
chooses which link to draw, and the account service has the last word. `?redirect_url=` accepts addresses of this site only.

## Sources

Read on 2026-12-21:
- Nielsen Norman Group, [Hamburger menus](https://www.nngroup.com/articles/hamburger-menus/): 179 people. On computers a hidden menu was used by 27 %, a visible one by 48 %; tasks took at least 39 % longer. On phones, 57 % hidden, 86 % combined.
- Nielsen Norman Group, [Menu design](https://www.nngroup.com/articles/menu-design/), [Vertical navigation](https://www.nngroup.com/articles/vertical-nav/), [Mobile patterns](https://www.nngroup.com/articles/mobile-navigation-patterns/).
- W3C, [Disclosure navigation](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/examples/disclosure-navigation/), [Target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html).

Seen only as search summaries: Apple on [sidebars](https://developer.apple.com/design/human-interface-guidelines/sidebars.md)
(prefer a tab bar on iPhone), Smashing Magazine on [diagonal pointer movement](https://smashingmagazine.com/2023/08/better-context-menus-safe-triangles/),
Chrome on [animating details](https://developer.chrome.com/blog/styling-details).
