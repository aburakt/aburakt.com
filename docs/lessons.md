# Lessons

<!-- lessons-bank: scanned 923dff3 2027-01-01 -->
Site-specific lessons. It loads into every session through CLAUDE.md. Before touching a hotspot, read its line. After a fix, add or bump an entry.

## Enforced (a check fails if you repeat it)
| mistake | enforced by |
|---|---|

## Open lessons
| area | lesson | seen | evidence |
|---|---|---|---|
| deploy | Cloudflare Pages output dir is `apps/web/dist`: set `pages_build_output_dir` in wrangler config, not the dashboard | 2 | 2ae255c, 2a6c900 |
| routing | Redirect pages must keep the query string (meta refresh dropped the OAuth `?token`); use a JS redirect that copies `location.search` | 1 | 083b767 |
| pwa | Service worker is network-first, never caches redirected responses, and its cache version is bumped on every change (Safari) | 2 | 8fda389, bbb288a |
| lab | Interactive games and typing tests suspend vim navigation (`vim:suspend`/`vim:resume`); key handlers count only inside the editor | 2 | 0cc4c4d, 869fe5d |
| lab | `<main tabindex="-1">` takes focus when the page is clicked, so a game that reads keys on its own box goes dead after one stray click; use `useGameSession`, which takes the focus back | 1 | klavye akışları 2026-12-28 |
| lab | Fast typing sends several keys between two React renders: keep the typed text in a ref and render from it, never compute the next state from a value captured in the handler | 1 | klavye akışları 2026-12-28 |
| lab | A result screen swallows keys until typing pauses, otherwise the player's last letters run as site shortcuts and leave the page (`useResultKeys`) | 1 | klavye akışları 2026-12-28 |
| lab | codemirror-vim keeps registers, macros and ex commands global across editors; clear them per round (`vimCommands.ts`) | 1 | klavye akışları 2026-12-28 |
| lab | A clicked button keeps focus and matches `:focus-visible` after the next key press, so Space pressed it again; ask `isTabbedControl` in `focus.ts`, never `:focus-visible` | 1 | klavye akışları 2026-12-28 |
| lab | A dialog can open while a game runs: code that moves the focus on its own (round change, result) goes through `focusAfterDialog`, dialogs close with `returnFocus` (`focus.ts`), otherwise the letters typed in the palette are lost | 1 | klavye akışları 2026-12-28 |
| lab | CodeMirror `scrollIntoView` scrolls the page too and pushed the task under the sticky header; scroll `scrollDOM` for the editor and the game box for the page | 1 | klavye akışları 2026-12-28 |
| ui | Giving focus back when a dialog closes scrolls the page unless `focus({ preventScroll: true })` | 1 | klavye akışları 2026-12-28 |
| astro | A wrapper component must pass unknown attributes on (`{...rest}`): `Container` dropped `data-section` and H/M/L silently did nothing. New pages mark their sections with `data-section` | 1 | klavye akışları 2026-12-28 |
| i18n | Language switch keeps the current page; every new page needs both `/` and `/en/` routes | 2 | 9e33ed5, ef35aa0 |
| seo | Each page sets its own canonical, `og:url` and article meta; article URLs have no `.md`, old ones redirect | 2 | ef35aa0, 207bdbe |
| deps | TypeScript major waits for `@astrojs/check` peer support (TS 7 broke the npm install on Pages); TS 6 drops `baseUrl` | 1 | dependabot #29, 2026-12-07 |
| cv | Renaming a CV PDF breaks links already sent to employers: every old file name keeps a 301 to the new file | 2 | 18e3f0c, f03f166 |

## Hotspots
| file | fixes | why it breaks |
|---|---|---|
| `apps/web/src/components/astro/Header.astro` | 4 | nav links and language switch built per locale |
| `apps/web/src/pages/{,en/}dashboard.astro`, `index.astro` | 3 | TR and EN copies edited separately; change both |
| `apps/web/public/sw.js` | 2 | stale cache on Safari unless the version bumps |
