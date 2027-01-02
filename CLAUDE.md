# Mozart Laser — site conventions

This site is being moved off the old black-and-gold theme onto the Mozart Laser
design system: warm bone and wood, one accent, no gold. Restraint is the brand.
When a decision is close, take the quieter one.

The system lives in a Design System artifact. Read `project/README.md` there for
the full brand book before making visual decisions; `project/tokens.json` is the
source of truth for every value — except motion, which the kit does not cover.
See the motion rule below.

## Rules

- **Never hardcode a colour, space, radius or shadow.** Use the custom properties
  in `css/tokens.css`. If a value you need isn't there, it belongs in the design
  system first, not in a stylesheet.
- **No gold, anywhere.** `#c9a227` and friends are gone. The single accent is
  `--ember` (`#7a4a22`), the scorch an engraved line leaves in poplar. It appears
  on the primary button, links and active nav — nothing else. More than one ember
  element above the fold means one too many.
- **Kill the gold cursor dot/ring** (`initCursor`). It does not belong in this system.
- **Surfaces**: page is `--surface`; alternating bands `--surface-sunken`; cards
  `--surface-raised` with a `--line` hairline and no shadow at rest. Dark bands and
  the footer are `--surface-inverse` with `--ink-inverse` text.
- **Text**: body `--ink`, supporting `--ink-muted`, material/meta notes
  `--ink-subtle`. Never put `--ink-subtle` on anything a customer needs in order to buy.
- **Borders**: `--line` for decorative hairlines, `--line-strong` for control
  borders (inputs, secondary buttons). They are not interchangeable — `--line`
  fails contrast as a control border.
- **Type**: `Cormorant Garamond` (display) and `Work Sans` (body/UI), both from
  Google Fonts. Headings use the display face; all running copy is 16/26 Work Sans.
  Italicise exactly one word per heading — that's the brand's emphasis move.
- **Radius**: `--radius-md` (4px) is the ceiling for a control. Product images are
  square-cornered.
- **Spacing**: everything lands on the 4px scale (`--space-1` … `--space-10`).
  Sections are `--space-9` top and bottom on desktop.
- **Dark theme is real, not an inversion.** `--ember` lightens in dark, so fills
  take `--on-ember`, never literal white. Any new colour pair must clear 4.5:1 in
  both themes (3:1 for borders, focus rings and icons).
- **Buttons** use the inverse-fill hover in `css/tokens.css`: the fill sweeps in
  from the left and the colours swap. Don't add a different hover treatment.
- **Motion**: the design system's motion note ("opacity and 4–8px translation only,
  160–240ms, ease-out") describes the old static site and Caleb has asked for more
  than that on the rebuild. The rule for this repo is the motion layer at the top of
  `styles/site.css`: four easings (`--ease-out-soft`, `--ease-in-soft`, `--ease-spring`,
  `--ease-expo`), five interaction durations (`--dur-press` … `--dur-panel`), and for
  things arriving on the page `--dur-entrance`, `--dur-reveal`, `--stagger`/`--stagger-child`
  and the `--rv-y*` distances. Use those; don't write a raw `cubic-bezier` or a bare
  millisecond value into a rule.
  - **Entrances are unhurried.** The first pass (860ms on the expo curve) read as
    stressful: expo lands most of the movement in the first 200ms, which is a snap.
    Entrances travel on `--ease-out-soft` over `--dur-entrance`. Hover and press keep
    the short interaction durations — slow arrivals, quick responses.
  - **Entrances and scroll reveals go through `reveal()`** (`lib/reveal.ts`) — never a
    CSS animation that starts on its own, and never a React effect. A CSS animation's
    clock starts before a slow phone paints its first frame, so it's over before anyone
    sees it; an effect runs at hydration, after content is already on screen. The
    engine in `lib/motion.ts` runs inline in `<head>`: it arms before the first paint,
    starts the first screen once the fonts are in, and holds anything that *is* its
    photograph until the photograph decodes. Pick a kind (`rise`, `frame`, `object`,
    `stagger`, `wipe`, `mask`, `line`, `fade`); the visuals live under REVEAL in
    `site.css`. Pin a delay only for first-screen choreography (the hero).
  - **Nothing large fades in from transparent.** Chrome doesn't count an element as
    painted until an opacity-from-0 entrance has fully finished, which cost every page
    about a second of LCP. Copy, headings, frames and photographs are uncovered with a
    `clip-path` mask plus movement; `fade` and faded stagger children are for small
    furniture (buttons, links, chips, captions). The one exception is the product
    card: a grid of cards each moving and unmasking was dizzying, so cards only
    fade (`reveal('fade')`), photo included. Keep it that way.
  - Reveals animate `translate`, `scale`, `clip-path` and `opacity`; hover and press own
    `transform` and `box-shadow`. Keep it that way so the two never fight.
  - Hover displacement goes inside `@media (hover: hover) and (pointer: fine)`, with
    `:focus-visible` outside it. On a phone `:hover` sticks after a tap.
  - Hover displaces, press compresses. `--lift-sm`/`--lift-md`/`--lift-lg` and
    `--squish` carry those amounts. They sit off the 4px spacing scale on purpose
    and are never a substitute for spacing.
  - **No scale on product photography, still.** Cut-out product images translate and
    nothing else. Editorial photography inside an `overflow: hidden` frame may scale.
  - No parallax, no cursor effects.
  - Anything that animates in must fill forwards to its resting state, so a
    collapsed or interrupted animation can never strand an element invisible.
  - `prefers-reduced-motion` is handled by one blanket rule at the foot of
    `styles/site.css`. Add new hover displacements to the `transform: none` list
    there; don't start a second block. Page reveals need nothing there: the engine
    never arms under that preference.
- **Voice**: plain sentences, no exclamation marks, no "premium/elevate/curated/
  artisanal". Say the material and the turnaround before you say it's lovely.
  Sentence case except eyebrow lines, which are uppercase in the markup. No emoji.
- **Brand heart** (Caleb, 16 Dec 2026): the brand is identified by four words:
  luxury, handmade, natural, uniquely human. It is for people willing to pay a
  little extra for the time and care in a piece, the hours at the workbench making
  marks into a surface that will last, so they can enjoy it every day. "Luxury" is
  his word and allowed; use it sparingly. Copy on every page, the blog and every
  product description should carry this.
- **Words** (Caleb, 31 December 2026: "the copy on all the pages needs a lot of work", "Kids are not the audience. This is a luxury,
  minimalist brand"): each line says one true thing about the piece, its wood, how the mark is made, whose hand finishes it or how it
  is used. The picture does the dreaming; no riddles, jokes or coyness. No line that tells people they will pay more, no counters
  ("100%", "∞"), no eyebrow line over every section. Buttons: "Have one made" for custom work, "See every piece" for the shop.
  The homepage's own sections are in `components/three-d/HomeBelow.tsx`. It is the 3D one since 1 January 2027 (Caleb: "Ship the new homepage"). The email offer waits until its story has gone by.

## Stack

Next.js 14 (App Router), TypeScript, plain CSS. No CSS framework.

This kit was written for the previous static site and its stack note said
"static HTML/CSS/JS, keep it that way". Caleb chose the Next.js rebuild before
the kit arrived and confirmed it afterwards, so the design in this kit applies
and the stack note does not. The reason is the booking module: the storefront
takes its catalogue from there in the next phase, and `lib/products.ts` is the
seam it plugs into.

- `styles/tokens.css` — the kit's generated file. Don't hand-edit values. Only
  the font variables and `--logo` differ, both for Next's asset handling.
- `styles/components.css` — the kit's `.ml-*` classes, used for fields.
- `styles/site.css` — page and chrome layout, tokens only.
- `lib/products.ts` — the catalogue, single source of truth. Server-side only in
  practice: client components import `lib/format.ts` for prices, and receive a
  trimmed product (`toCardProduct`) rather than the whole record.
- `lib/custom.ts` — made-to-order pricing rules.
- `lib/motion.ts` / `lib/reveal.ts` — the entrance engine and its markup helper.
- `lib/seo.ts` — titles, descriptions and structured data for a piece, drawn from the
  catalogue and `lib/shipping.ts`. `lib/collections.ts` (`/collections/*`) and
  `lib/questions.ts` (`/faq`) hold the words written for search and AI assistants;
  `/llms.txt` and `/feeds/products.xml` (Google Merchant format) are built from the live
  catalogue. State only what the shop already does or says: no returns window, rating or
  credential that Caleb hasn't given. All ten bookmark
  listings say 4.75" × 1.25": Caleb measured the Adventurer's and chose that size for the
  rest (December 2026). Only the material line on the product page carries it. The
  made-to-order bookmark in `lib/custom.ts` says 6" × 2" and hasn't been measured, so don't
  change or repeat that size. Pieces that use a protected author's name or words stay out of
  the feed and llms.txt (`canSyndicate`).
- `lib/count.ts` — counts product views, gallery use, carts, checkouts and sales for Norvo
  Studio, through the `window.norvoShop` queue. Slugs only: never a name, an email or
  engraving text. Call `countShop`/`countShopLines`, which can't throw, and never push to
  the queue directly.
- `lib/meta.ts` / `components/MetaPixel.tsx` — Meta's pixel for the ads (dataset "Mozart Laser website", in the Mozart Laser business portfolio). Sends PageView, ViewContent, AddToCart, InitiateCheckout and Purchase with slugs, value and USD only; automatic matching stays off. Left out on the same pages and browsers as Norvo Studio. Call `metaTrack`, which can't throw.
- `/my-device` — Caleb opens it once in each browser he uses, and Norvo Studio leaves that browser's
  visits out (`/my-device/count` undoes it). `next.config.mjs` sets the cookie, so never `<Link>` to either:
  fetching the page is what changes the mark. The layout's `data-skip` keeps `/preview` out of the counts, and
  `data-page-time` times each page.
- `SITE_URL` in `lib/site.ts` is www, because the bare domain redirects there. Every
  canonical, sitemap entry and schema address goes through it or `absoluteUrl()`.
- `lib/order-files.ts` — a custom order's file (the customer's photo or design) is
  uploaded the moment it's chosen, through the dashboard's `order-files` route, and
  the order carries its link ("File link" in the brief) so the dashboard can show
  and download it. The order-form email (FormBackend) gets the link, not the file.
  Its hidden frame and form (`relay` in `CreateFlow`) must stay mounted, in the same
  place, after the customer finishes: removing or remounting the frame cancels the
  post. That bug lost every custom order's file and email from 19 Sept to 4 Oct 2026.
- `lib/leaf-rewards.ts` / `.sql` — free pieces for reading in Leaf (`/api/leaf/rewards`).
  The ladder, the days and the month's number are `LEAF_SETTINGS.rewards` in `lib/leaf.ts`;
  the database holds the limits. Pieces can only be asked for by the app, with Apple's proof (`lib/app-attest.ts`,
  tests: `node --test scripts/app-attest.test.mjs`). Nothing free is offered on the site itself. Off while `open` is false or `LEAF_REWARDS_DB_TOKEN` is unset.
- `components/three-d/` — the 3D product page (Adventurer's Bookmark, live since 30 December
  2026 at `app/products/adventurers-bookmark`, listed in `OWN_PAGE` in `lib/products.ts`).
  Our own WebGL 2 scene, no library. What Caleb settled, for every page in this style:
  - The first screen is the real photo, the name, price with shipping, and the button, and works
    without any of the 3D. Real photos stay further down. A design is never changed.
  - Words along the way are one slim line in the empty air above the piece (beside it on a wide
    screen): no box, band or panel, and never over the piece. The word that matters is in Allison
    handwriting (`--font-pen`), used nowhere else.
  - The story plays on behind a fast flick, so each line can be read; the page itself is never held.
  - The first turn of the wheel is answered at once, whether the 3D is there or not (Caleb: "everything does not start scrolling fast
    enough when the page loads"). The photograph moves closer from the first pixel (`LEAN` in `page-bits.ts` before any other script
    is in, then `closer` in `stage-engine.ts`), the first line shows on a strip of its own, and the 3D starts loading as soon as the
    photograph is in and takes it over where it stands. Time it with `web-3d/tests/firstscroll.js` in mozartlaser-work.
  - The 3D gets ready while the page is being scrolled. Never make it wait for the page to be at
    rest: most visitors scroll at once and don't stop. The piece is seen to come out of the book.
  - Reduced motion, data saver, no WebGL 2 or a slow phone get `story-1..3`, the scene drawn ahead
    of time. Draw them again when the framing changes.
  - Keep under 2.5 s for the main picture on slow 4G, no layout shift, and 800 KB for viewer and model.
  - Any new page in this style runs on `stage-engine.ts` (scroll, pace, loading, fingers, pictures instead of 3D) and
    brings a `Scene`, a `Story` and its layout. The homepage is the first: `HomeStage`, `home-scene`, `home-shaders`,
    `home-story` (what is said, where each part sits, and the pieces in the ring), files in `public/three-d/home`.
  - The homepage is a film rendered in Blender (`web-3d/studio` in mozartlaser-work, "Only the homepage" in its README) that
    scrolling plays, and a carousel drawn live that stands exactly where the film begins and ends: the same camera, each face
    a picture of itself in the film's light, the film's own water and sky. So a change to the ring, the camera or the light
    is made there, rendered, and brought over with `studio/web.py`, never by hand in one of the two.
  - Any page can play a film: `reel.ts` unpacks it with the browser's own video decoder (AV1 where a chip does it, H.264 elsewhere)
    and `film-plate.ts` lays it on the stage, lets it come out of the page's colour and turns it to dusk on the dark page.
    `studio/kit/reel.py` packs one. It comes in two files, and the second is only fetched once somebody scrolls.
  - Between two pictures of a film the page slides both along arrows (`film.move`, made by `studio/kit/move.py`), so it is smooth at any pace. Caleb on a film without them, 1 January 2027:
    "too framy and stop motion". Never let a film skip or fade from picture to picture to keep up.
  - A bookmark's film is played by `piece-film.ts`; `film-plans.ts` says how long it is, what colour the strip for the words has when, and what goes on by itself while nobody scrolls: a loop where
    the camera stands still (`round`), or snow (`snow.ts`, drawn live through the film's own camera, `eyes.json` from `studio/kit/eyes.py`). Falling things are never baked into a film: they freeze when the page rests.
  - A live page that is made anew gets its new story and files under a name of its own, and `REDONE` in `piece-stories.ts` shows it at the preview address only. Nothing live changes until Caleb's yes.
    Order since 1 January 2027: the Lamp-Post first, then one bookmark at a time, the next only once the last preview is approved.
  - The homepage opens on the pieces standing in still water in the evening sun, and ends there. Caleb on a version before it, pieces on a plain
    page: "It's letting the product sell itself too much. The website needs to sell the product, not the other way around." So a
    first screen sets a scene, and the words stay on the page's own colour above and below it.
  - The carousel moves from the first paint: its picture is wider than the screen and swiped by the browser alone
    (`.stage__pan`), and the 3D goes on from where that stands. The first screen goes live before the sea is loaded
    (`Scene.more`). Never make a visitor wait for something further down.
  - Files under `public/three-d` are kept by the browser for good, so ask for them through `stamped()`: a changed file gets
    a new address by itself. Without that a phone went on showing an old picture under the same name.
    `BookmarkStage` is the older copy of the same rules, for the Adventurer's page alone.
  - Every other piece's page is the same code, but **never the same sequence** (Caleb: "everything can't have that same sequence or it
    gets old fast"): `PiecePage`, `PieceStage` and `piece-scene`, which plays any plan. What is a piece's own is its plan in `piece-worlds.ts`
    (camera, light, sky, what happens when), its words in `piece-stories.ts`, and its files in `public/three-d/<slug>`, traced off its own
    photos by `web-3d/pieces` in mozartlaser-work. Lines must fit 390 px at 7.1vw.
  - A piece that needs more than a plan has a scene of its own: `scenes.ts` says which. The moon plaque flies over its craters in `moon-scene`;
    the others are built on `kit.ts` (`Stand`: the photograph's camera, the piece's face and edge, the room, the strip for the words) and bring a world of their own,
    e.g. `gate-scene`, `gate-build` (the bridge at its real size) and `gate-shaders`. `solid.ts` builds things out of boxes, beams and wires; `tracks.ts` says how much of what there is when.
    The world stands exactly where the engraving has it at the moment the wood gives way, so work out the engraving's own camera first (`web-3d/boards/gate.py` in mozartlaser-work).
  - A cutting board is thin, with a small bevel at the bottom of its side (Caleb, 31 December 2026). `board-side.ts` holds the numbers
    for every scene; they are an estimate until he has measured one.
  - A piece's words stand on a strip in the page's own colour, or the night's where a line says `night`; `under()` in `piece-stories.ts` says which
    for a drawn picture, and `piece-layout.ts` holds the sizes that the page, the scene and the drawing of the pictures share. After a change
    to a plan, a shader or a texture, draw `story-N` again with `web-3d/lab/stills.js`.
  - `OLD_PHONES` in `lib/motion.ts` stays the first thing in `<head>`: Next's own code asks for `globalThis`, and without it nothing on any
    page works in Safari 12.0, Chrome 70 and older.
  - A new page is tried at an unlinked, noindex address under `app/preview/` that counts nothing, and replaces
    a live one only after Caleb's yes. What the scripts that make the textures and tests do is in
    `web-3d/` in mozartlaser-work.
  - A coaster set is shown whole, always: all its pieces in sight, and whatever is drunk from stands on a spare duplicate (Caleb, 31 December 2026).
    No crayon, no toys, nothing childish in a scene. The custom coaster's designs are drawn by `web-3d/boards/designs.js` in mozartlaser-work.
  - Never a frame of wood round a lifelike scene, and nothing of the scene on top of the wood (Caleb, 31 December 2026: it "looks absolutely terrible"). A world
    fills the screen, or the wood does; one turns into the other (`trio-scene`: the wooden moon becomes the real one, a line of light engraves the tower).
  - What has to look real is modelled and rendered, not drawn in the browser: `web-3d/worlds` in mozartlaser-work (Blender scripts, scanned materials, real terrain).
    The page gets each world as sheets, `<name>`, `-cut` (what covers what) and `-far` (how far away it is), laid back in space on a net (`FAR_VS`), and fog
    and sky are worked out live. `trio-worlds.json` says where on the engraving each sheet lies; `plates.py` writes it.
  - A window cut into the depth buffer is drawn at depth 1, so everything seen through it is drawn with `gl.depthRange(0, 0.9999)`, sky too. At the same
    depth a phone can round the two differently from frame to frame, and the whole sky flickers (Caleb's iPhone); Chrome on a computer never shows it.
  - What a piece's page says beside the button is `piece-copy.ts`, not the catalogue's description. It states nothing that the catalogue doesn't.
- Every route is static. Read search params on the client inside their own
  `<Suspense>` (see `ProductsBrowser`, `CreateFlow`), not in a page's props —
  that makes the route a per-request render and stops `<Link>` prefetching it.

## Git

Work on a branch and open a PR. mozartlaser.com is served from `main` through
Vercel, so a push to `main` publishes to the live storefront.
