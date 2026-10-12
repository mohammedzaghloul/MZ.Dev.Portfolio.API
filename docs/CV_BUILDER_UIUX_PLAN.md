# CV Builder — UI/UX plan (FlowCV-style, site palette)

Status: **Phase 2 complete** (tokens remapped to the site palette, dashboard
de-duplicated and rebranded). Phases 3+ pending.

## Decisions taken

### Git — resolved by forensics, not by repair

`Portfolio-recovered\.git` was unrecoverable in place, so the work moved to a
fresh repository rather than rewriting anything:

- `M:\Courses\Portfolio\.git` was found **intact** (HEAD, config, objects, refs,
  index all present; 2 packs). It registers `H:/All-Project/Portfolio-recovered`
  at commit `371b437 [feature/cv-builder-rebuild]` and carries the remote
  `https://github.com/mohammedzaghloul/MZ.Dev.PortfolioAPI.git`.
- `H:\All-Project\API\Portfolio\.git` holds only `gk\config` (83 bytes) — a
  third-party git GUI's branch-access marker, not git internals. No HEAD, config,
  objects, refs or packed-refs remain there.
- Four bundles (~62 MB, 10/11) sit in `H:\All-Project\_backup\`.

Working repository: **`H:\All-Project\Portfolio-v2`**, cloned from the remote,
branch `feature/cv-builder-uiux` created from `feature/cv-builder-rebuild`.
Nothing was pushed. A bundle is written to `_backup` after each phase.

### Theming — option (a): map to `:root`, dark only

The CV Builder's application chrome uses the site's `:root` variables and does
**not** follow the portfolio themes. This matches the existing decision in
`theme.service.ts` rather than working against it. The brief's theme names are
ignored; there is no light mode in this codebase, so neither is one here.

The resume itself is untouched: white A4 paper, black text, unchanged templates.

## Blockers (resolved — kept for the record)

**1. Git is unusable in this worktree — no branch, no commits.**
`Portfolio-recovered\.git` is a file pointing at
`H:/All-Project/API/Portfolio/.git/worktrees/Portfolio-recovered`, which does not
exist. The parent `.git` contains only `gk`. Every `git` command fails.
The task asks for branch `feature/cv-builder-uiux` and a commit per phase.
Repairing it means deleting/recreating `.git`, which the project rules forbid.
*Nothing has been committed; all work so far is uncommitted file changes.*

**2. The brief's theming premise does not match this codebase.**
The brief asks the CV Builder to "follow whatever theme the site uses". The
site does the opposite, on purpose:

```ts
// theme.service.ts:142
// A selected template changes the public portfolio only. Keep shared
// application pages (dashboard, auth, and CV builder) on the system palette.
document.body.removeAttribute('data-theme');
```

Consequences:
- The colour palettes are scoped to `.portfolio-container[data-theme="…"]`, so
  they never reach app pages.
- **There is no light mode and no `prefers-color-scheme` support** — the site is
  dark by design. The brief's "light and dark if the site supports both" cannot
  be honoured; there is only one palette family.
- Theme names in the brief (Nebula, Purple, Blue, Emerald, Orange, Red, Gold)
  do not match the code. Actual `data-theme` values are
  `midnight, indigo, azure, royal, steel, abyss, violet, frost` (colour
  presets) plus 8 persona themes (`developer, designer, video, photographer,
  writer, consultant, product, creative`). `nebula` exists only as a picker
  chip class in `_theme-picker.scss`.

## Current problems

1. **Editor palette is invented, not the site's.** `cv-builder.tokens.css`
   hardcodes hex values (currently a pink/magenta `#e11d74` accent added in an
   earlier pass). It does not use a single site variable.
2. **Light UI on a dark site.** The site root is near-black (`--bg #020B16`);
   the builder is warm off-white. Every route change flashes light-on-dark.
3. **No light/dark parity, no theme awareness** — see blocker 2.
4. Editor is a single long column of collapsible cards; no section drag
   handles, no "add section" picker.
5. No first-run hint, no completeness indicator, no undo, no keyboard
   shortcuts.
6. Below 900px the two panes stack, but there is no explicit
   `Edit | Preview` switch and no 44px touch targets.

## Target layout

- **Dashboard / My CVs**: one big "Create your first resume" empty state;
  cards with correct thumbnail framing and quick actions
  (open, duplicate, rename, share link, delete + confirm).
- **Gallery**: large template previews with hover/focus states.
- **Editor**: floating top bar (back, inline-rename title, autosave status,
  primary Download PDF) over two panes.
  - Left: `Content | Design` tabs. Content is collapsible section cards with
    drag handle, visibility toggle, expand arrow. "Add section" opens a small
    picker. Items inside a card add/reorder/collapse/remove, with soft undo.
  - Right: live A4 sheet on a neutral canvas, zoom/fit, page indicator,
    over-one-page warning.
- **Below 900px**: bottom segmented `Edit | Preview` switch, 44px targets.
- RTL-ready via logical properties; all strings in one constants file.

## Token mapping (implemented — Phase 2)

`cv-builder.tokens.css` now maps onto the site's `:root` variables, with a
literal fallback on each so the feature still renders if a variable is absent.
No component stylesheet contains a colour literal any more.

| CV Builder token | Site variable | Value (default) | Contrast |
|---|---|---|---|
| `--cv-bg` | `--bg` | `#020B16` | — |
| `--cv-surface` | `--surface` | `#071827` | — |
| `--cv-surface-sunken` | `--surface2` | `#0B2033` | — |
| `--cv-surface-hover` | `--surface3` | `#102B43` | — |
| `--cv-border` | `--border` | `#15334D` | — |
| `--cv-text` | `--text` | `#F3F8FF` | 18.6:1 on `--bg` (AAA) |
| `--cv-text-muted` | `--muted` | `#748DA4` | 5.71:1 on `--bg` (AA) |
| `--cv-text-dim` | `--text-dim` | `#A9BED2` | — |
| `--cv-primary` | `--accent` | `#078BFF` | 5.23:1 on `--surface` (AA) |
| `--cv-primary-hover` | `--accent2` | `#35B9FF` | — |
| `--cv-primary-soft` / `-tint` | `--accent-rgb` | `7,139,255` | — |
| `--cv-danger` | `--danger` | `#F87171` | — |
| `--cv-canvas` | *(no site token)* | `#0B131C` | preview desk, desaturated so it cannot compete with the resume accent |

### Contrast fix applied

`#078BFF` with **white text = 3.42:1**, which fails WCAG AA for normal text.
So the accent is used for two different jobs and needed two values:

- `--cv-primary` = `#078BFF`, kept for **text, icons, focus rings and tints**,
  where it already passes at 5.23:1 on `--surface`.
- `--cv-primary-solid` = `#0566c7`, a darker shade of the same blue at
  **5.61:1 with white**, used only as a button/control **fill**. Its hover is
  `#045AAF`.

The alternative — dark text on the existing accent — was rejected: it reads
as a disabled control on a dark page, and the darker fill keeps the hue
recognisable as the same accent.

### Tokens must actually be loaded

Three components referenced `var(--cv-*)` without pulling in the token file, so
every token resolved to nothing on those routes and the page fell back to the
literals underneath it. `cv-preview`, `entry-list-editor` and `cv-my-cvs` now
load it. Worth remembering: a token file that is not in `styleUrls` is not
defined, and the failure is silent.

## Components (current inventory)

| File | Role |
|---|---|
| `cv-workspace.component.{ts,html,css}` | Editor shell, Content/Design tabs |
| `cv-my-cvs.component.ts` | Dashboard (list + gallery + empty state) |
| `cv-builder.tokens.css` | **All** CV Builder design tokens (light-only today) |
| `components/cv-preview/` | The one renderer used by gallery, editor, PDF |
| `components/cv-list/` | Resume cards + thumbnails |
| `components/cv-template-gallery/` | Template picker |
| `components/entry-list-editor/` | Repeating job/school rows |
| `components/templates/` | `classic`, `side-panel`, `timeline` renderers |
| `models/design-settings.model.ts` | Accent/font/size/spacing/section/icon model |
| `models/cv-document.model.ts` | Document + `templateKey` serialisation |
| `models/cv-data-codec.ts` | Persistence codec (do not change) |

Out of scope per the rules: `cv-data.model.ts` shape, the codec, the template
renderers' appearance, PDF behaviour, backend contracts.