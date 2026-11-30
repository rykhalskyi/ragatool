# Ragatool Frontend Style Guide (`ragatool` branch)

> Stack: Angular 20 + Angular Material 20.
>
> **Skin:** `main`'s visual language applied on top of the `ragatool` layout.
> Structure, grids, rail width, page widths and component arrangement are the
> `ragatool` ones; the theme layer (fonts, palette, buttons, card rounding/shadows)
> is re-skinned to match `main`. All changes live in `styles.scss` tokens plus a few
> component style values, so the token system still drives the UI.

## 1. Theme setup

- Material prebuilt theme: **`azure-blue.css`** in `angular.json`, then globally
  **overridden** by the M3 bridge in `src/styles.scss` (no second theme import — the
  old deeppurple import is gone).
- `data-radius="sharp"` on `<html>`; `color-scheme: light`.
- Fonts loaded from Google Fonts: **Chivo** (400/500/600) + **Chivo Mono** (400/500).
- Meaningful motion + `prefers-reduced-motion` and `:focus-visible` handling are global.
- Everything is expressed through CSS custom properties on `:root` — this is the
  single source of truth.

## 2. Design tokens (`:root`)

### Typography
| Token | Value |
|---|---|
| `--font-display`, `--font-text` | `"Roboto", "Helvetica Neue", Arial, sans-serif` |
| `--font-mono` | `ui-monospace, SFMono-Regular, Menlo, Consolas, ...` |
| `--t-h1 / h2 / h3` | `32px / 24px / 20px` |
| `--t-lead / body / small / label` | `18 / 16 / 14 / 13px` |

Roboto (300/400/500/600) is loaded from Google Fonts. The Material type bridge still
maps every role to `--font-text`, so buttons, tabs, inputs and dialogs are Roboto too.

### Palette
| Token | Hex | Role |
|---|---|---|
| `--bg` | `#f5f7fb` | page background |
| `--surface` | `#ffffff` | cards, panels, topbar content |
| `--surface-2` | `#f7f9fc` | rail, insets |
| `--surface-3` | `#edf2f8` | chips, hover, nested surfaces |
| `--ink` | `#14324f` | primary text (navy) |
| `--muted` | `#5b6b7b` | secondary text |
| `--line` | `#e7edf4` | 1px borders |
| `--line-strong` | `#dbe3ec` | input/outlined borders |
| `--accent` | `#005cbb` | links, focus, active rail (azure-blue highlight) |
| `--accent-strong` | `#00458f` | active badge text |
| `--btn-bg` | `#ffd740` | **filled action buttons (main amber accent)** |
| `--btn-ink` / `--btn-border` | `#000000` / `#d9b300` | amber button label / border |
| `--legacy-purple` / `--legacy-indigo` | `#673ab7` / `#3f51b5` | main's primary (purple) / indigo; available |
| `--mark-tile` | `#f1e7d2` | logo/mascot circle tile |
| `--ok / --warn / --danger / --info` | `#1e6b34 / #6d5200 / #b3261e / #005cbb` | functional states |

Soft shadows (restored from `main`): `--shadow-card 0 8px 30px rgba(20,40,70,.08)`,
`--shadow-raised 0 18px 50px rgba(20,40,70,.16)`, `--shadow-tab 0 2px 10px rgba(20,50,79,.14)`.

State colors are only used **with text/icon**, never as color-only signals.
Pill/tint backgrounds are generated with `color-mix(in srgb, <state> 8%, var(--surface))`.

### Spacing, radius, layout, motion
| Token | Values |
|---|---|
| Spacing | `--s1..s8` = `4, 8, 12, 16, 24, 32, 48, 64px` |
| Radius (soft) | `--r-sm 8`, `--r-md 10`, `--r-lg 12`, `--r-btn 8` (pills use `999px`) |
| Layout | `--topbar 56px`, `--rail 280px`, `--agent 380px`, `--gut 32px` |
| Motion | `--m-in 150ms`, `--m-out 120ms`, `--m-press 90ms`, `--m-panel 200ms`, `--m-slide 240ms`; `--ease cubic-bezier(.2,.8,.2,1)` |

### Material bridge
Overrides azure-blue: `--mat-sys-primary #005cbb`, `--mat-sys-primary-container
#d7e3ff`, `--mat-sys-error #a12622`, `--mat-sys-surface #f5f7fb`, `--mat-sys-on-surface
#14324f`, corner tokens `4/6/8/12`, all type roles → Chivo, button shape → `--r-sm`,
button height → `40px`.

## 3. Typography

- Headings `h1–h4`: **Chivo 500**, `letter-spacing: -0.02em`, color `--ink`, line-height 1.2.
  `h1=32`, `h2=24`, `h3=20`.
- Body: Chivo 400, `16px`, line-height `1.5`, color `--ink`.
- `.eyebrow` / labels: `13px`, `500`, `--muted`.
- Code/pre/URLs/meta: **Chivo Mono**, `0.92em` (code), pre block on `--surface-3`,
  1px `--line`, radius `--r-md`, padding `12px 16px`.
- Material typography is bridged so buttons, tabs, inputs, dialogs all use Chivo.
- Mobile `<640px`: `--gut 16`, `h1 26`, `h2 21`.

## 4. Buttons

Global `.mat-mdc-button-base`: text-transform none, Chivo `15px/500`, radius `--r-sm`
(square-ish), height `40px`, icon `20px` with `6px` gap. Hover lifts `translateY(-1px)`;
press `translateY(1px) scale(.985)` (disabled under reduced motion).

| Variant | Appearance | Used for |
|---|---|---|
| `mat-flat-button color="primary"` | **amber `#ffd740` fill, black label**, amber border; disabled `--surface-3` | main CTA: Add collection, Save, Sign in, Create token |
| `mat-raised-button color="primary"` | same amber fill | settings Save, agent "Open Settings" |

> `main` used the `deeppurple-amber` prebuilt theme loaded after azure-blue, so its
> true Material primary was purple `#673ab7` and its accent was amber `#ffd740`.
> This skin uses the **amber accent for action buttons** and keeps azure-blue for
> highlights/links (the mixed look the app already had). Purple is kept as a token.
| `mat-raised-button color="accent"` | **navy `--ink` fill, white label** | import/vectorize actions |
| `mat-stroked-button` | transparent, `--line-strong` border, ink text; hover `--surface-3` | secondary: Inspect, Edit summaries, Test/Edit profile, quick prompts |
| `mat-button` | ink text, transparent; hover `--surface-3` | topbar Settings/Agent, dialog Cancel/Close, prev/next |
| `mat-icon-button` | `--muted` icon, round; hover `--surface-3` + ink | edit/delete/add, notifications, hide pane |
| `mat-fab color="primary"` | amber circle | agent send (stop = danger icon-button) |

Special: auth submit `.submit-button` is `44px` tall. Icon buttons and FABs stay round;
all other buttons are `8px`-radius.

## 5. Cards

Yes — cards are a first-class primitive (all radius `--r-lg = 12px`, white
`--surface`, `1px --line` border, **soft `--shadow-card` shadows**):

| Card | Definition | Where |
|---|---|---|
| `.card` | global primitive: white, 1px line, radius 8, padding `--s5`; `.card + .card` gets `--s4` top gap | logs view, import section |
| `.mat-mdc-card` | globally themed (radius 12, line border, `--shadow-raised`) | auth `mat-card` (login/setup) |
| `.auth-card` | `min(420px,100%)`, padding `--s6`, **radius 24**, centered on radial-gradient `--bg` | login/setup |
| `.table-card` | radius 12, line border, `overflow:auto`, `--shadow-card` | API tokens table |
| `.profile-card` | radius 12, padding `--s4`, `--shadow-card`; active = accent border + `inset 2px` left bar | LLM profiles |
| `.preview-panel` | radius 12, header/body/footer with line dividers, `--shadow-card` | import review |

Empty states are dashed `--line-strong`, radius 8 (or the centered `.empty-state` with a
72px `--mark-tile` circle).

## 6. Menu / navigation as it looks now

### Top bar (`app-topbar`) — 56px fixed
- Background `--mat-sys-primary-container` (`#d7e3ff`), `--ink` text, 1px bottom `--line`.
- Padding `0 --s5`, flex with `--s5` gap. z-index 1000.
- **Left `.brand`**: 36px white `mark-tile` circle with `mark-64.png`, title
  **Ragatool** (`20px/500` Roboto).
- **Nav `.controls`** (gap `--s1`):
  - `Add collection` — **amber filled** primary button, icon + label.
  - `Settings` — blue text button (icon + label).
  - `Agent` — blue text button, toggle; active = `rgba(0,92,187,.12)` background.
  - Below 760px labels hide → icon-only; below 480px the title hides.
- **Right `.topbar-end`**: version (`13px`, on-primary-container, hidden <1024) →
  notifications icon-button with small badge → vertical divider → `MCP server`
  slide-toggle.

### Collections rail (left) — 280px (`--rail`), bg `--surface-2`
- Sticky header: "Collections" (`13px/500` muted) + rounded count pill.
- Items are flat `<button>` rows (no card background/border): min-height 44px,
  padding `8px 10px`, radius `--r-md`, gap 10. **Hover**: `--surface-3` tint.
  **Active**: `--surface-3` tint (no left accent bar).
- 8px status dot: `--ok` enabled / `--danger` disabled (tooltip). Two text lines:
  name `14px/500`, sub `13px` muted (description → mono model → "Disabled").
- Empty state: dashed box "No collections yet".
- `<640px`: rail becomes a horizontal scrolling row, items `min-width:180px`.

### Settings navigation
- Segmented tab bar `.settings-tabs`: bg `--surface-3`, 1px `--line`, radius `--r-md`,
  padding 4, gap 4. `.tab-button`: 36px min-height, padding   `7px 14px`, radius `--r-sm`,
  muted; active = white surface + `--line` border + `--ink` + `--shadow-tab`; hover
  `--surface-2`.
  Focus ring = 2px `--accent`. Stretches full width <760px.

### Dialogs
- Surface themed white, radius `--r-lg`, 1px line, no padding on container.
  Title padding `24 24 8` in Chivo display; content `12 24 8` (max-height 72vh);
  actions `8 24 24`. Backdrop `rgba(20,50,79,.42)`.

## 7. Forms & feedback

- `appearance="outline"` throughout (the `fill` variant was replaced in the redesign).
- Form field width 100%; infix min-height 48; floated label muted → ink on focus.
- Notch outline: `--line-strong`, focus → `--accent`; global rule prevents double focus rings.
- Slide toggles use the blue accent track.
- `.status-pill`: 24px tall, `999` radius, 7px `::before` dot, states `is-ok/is-warn/
  is-danger/is-info` via `color-mix` tints.
- Chips (agent): `999` radius, `--surface-3` bg, ink text; collection chip = success tint.
- Notices: `--warn`/`--danger` 8% tint + 35% border.
- Tables: header cells 13px muted, body 14px ink, 1px line dividers, row hover `--surface-2`.
- Tooltips: navy `--ink` bg, white text, 13px, radius 4.

## 8. Consistency assessment (this branch)

Tokens keep the system coherent while the skin now matches `main`:

- **Spacing**: layout rhythm still uses the `--s*` scale (4→64). Remaining raw px are
  mostly micro-values (2/8/10px paddings, dot/icon sizes) in a handful of components
  (`agent-pane`, `collections-list`, `preview-panel`, `settings` tabs), not page rhythm.
- **Radius**: essentially all radii use `--r-sm/md/lg` (8/10/12); auth cards override to
  `24px`; only `999px` (pills) and `50%` (dots) are literals.
- **Color**: all component colors reference tokens; filled action buttons are the
  amber `#ffd740` from `main`'s accent, highlights stay azure-blue, state tints use
  `color-mix`, and card shadows are back (soft).
- **Breakpoints**: standardized to `640 / 760 / 900 / 1024 / 480`.

Minor things worth a pass:
1. A few raw px remain in component SCSS (`8px`, `10px`, `7px 14px`, `2px 6px`) and could
   map to `--s1/--s2/--s3`.
2. Font sizes `14/15/16/18/20/24/32` — mostly on the scale; the stray `15px` (some body)
   and `13.5px` (preview chunk viewer) are off-scale.
3. Hard geometry literals (preview `min-height: 420`, dialog `72vh`) are fine but could
   become tokens if reused.
4. Purple/indigo from `main` are available as `--legacy-purple` / `--legacy-indigo` but
   not used yet; the default accent stays azure-blue.

**Verdict:** a deliberate, token-driven system using `ragatool` layout with a `main`
skin — roughly 90% + on-scale for color/radius, with a few micro-spacing and off-scale
font leftovers.
