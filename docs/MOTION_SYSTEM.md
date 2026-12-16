# Motion, and how it works with colour and type

One motion language for the app and every static page. The tokens and shared rules live at the end of
`public/fonts.css`, because all of those pages already load it. Colour: `COLOR_SYSTEM.md`.

## Rules

| Situation | Time | Curve | Token |
|---|---|---|---|
| Press (button, icon) | 120 ms down, 160 back | out | `--dur-press`, `--dur-fast`, `--ease-out` |
| Hover, colour | 160 ms | `ease` | `--dur-fast` |
| Menu, answer, panel opens | 240 ms | out | `--dur-enter` |
| The same thing closes | 160 ms | out | `--dur-exit` |
| Sheet or drawer | 240-320 ms | drawer | `--ease-drawer` |
| Something travels across the screen | up to 300 ms | move | `--ease-move` |
| Reward for something the visitor did | 400-600 ms | spring, 1.5 % overshoot | `--ease-spring` |
| Keyboard shortcuts, search box, anything used all day | none | | |

1. The answer to a press is immediate: it starts on pointer down, and letting go elsewhere cancels it.
2. Leaving is faster than entering.
3. No bounce by default. `--ease-spring` is for moments: a check that passes, the theme dial.
4. Move `transform`, `opacity` and colour only. The one exception is the height of an answer that opens.
5. Pop-ups grow from their trigger, from .97, never from 0. Dialogs grow from their centre.
6. Hover movement only with a real pointer (`hover: hover`).
7. Cards lift only when they are links. Movement says "this can be pressed".
8. Scroll reveals follow the scroll position, so nobody waits; without browser support the content is simply there. A section moves as one piece, or a heading slides over its own text. It never fades: a half-faded price looks broken. Never on the first screen.
9. Reduced motion keeps colour changes and drops movement.
10. Buttons go darker on hover. Brightening the accent takes white text to 3.84:1, under the 4.5:1 minimum.

## Use it

- `.btn`, `.lc-btn`, `.cta`, `.icon-btn` and `<details>` have it already.
- `.m-press`: any other pressable thing. `.m-lift`: a card that is a link. `.m-arrive`: a block that settles as it scrolls in.

## Colour and type, so the page looks chosen

- One accent for actions, links and selection. Everything else is neutral. Status colours only for status.
- No gradients as decoration, no gradient text, no glow, no row of three identical cards with an icon on top.
  These are the signs most 2026 articles name. Newer ones add cream with terracotta and italic serif headlines.
- One family (Geist) with few sizes; hierarchy by size and weight, not by opacity.
- Body 16-18 px, line height about 1.5, 50-75 characters a line.
- Each section says one thing and shows the product doing it. The picture is the argument; the text names it.

## Sources

Read at the source on 2026-12-17:
- Apple, [Animate with springs](https://developer.apple.com/videos/play/wwdc2023/10158/): no bounce when unsure; careful above .4.
- Apple, [Designing Fluid Interfaces](https://developer.apple.com/videos/play/wwdc2018/803/): highlight on touch down, confirm on release; overshoot only when the gesture has momentum. Partly read through a summary.
- Nielsen Norman Group, [animation duration](https://www.nngroup.com/articles/animation-duration/): 100-400 ms; leaving shorter than entering.
- Emil Kowalski, [standards](https://raw.githubusercontent.com/emilkowalski/skills/main/skills/review-animations/STANDARDS.md) and [tips](https://emilkowal.ski/ui/7-practical-animation-tips): press .97 in 100-160 ms; nothing on keyboard actions. One expert's practice, not a study.

Seen only as search summaries: [signs of generated design](https://capitalandcompute.net/blog/fix-ai-slop-design/),
[OKLCH](https://blog.logrocket.com/oklch-css-consistent-accessible-color-palettes),
[scroll animations in Firefox 159](https://infoq.com/news/2026/12/firefox-159-scroll-animations),
[readable text](https://odphp.health.gov/healthliteracyonline/design-easy-scanning/use-readable-font-thats-least-16-pixels).
