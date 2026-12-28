# SERPTRIX CRM — Brand & Design System

**Brand voice:** *Digital Growth, Engineered.* Clear, confident and precise. Say what happened and what to do next in short sentences. Write "Lead moved to Qualified", not "Success!!". Skip hype and exclamation marks.

Files in this folder:

| File | What it is |
|---|---|
| `tokens.css` | All CSS variables for light and dark mode, plus reference component classes (`.sx-*`) |
| `tailwind.serptrix.ts` | Tailwind theme extension (`serptrixTheme`), chart series (hex) and class recipes |
| `GUIDE.md` | This guide |

---

## 1. Color

### Brand colors (exact, never alter)

| Role | Hex |
|---|---|
| Primary Navy: sidebar, headings, primary buttons | `#09105F` |
| Navy hover / active | `#0D1470` / `#1B2380` |
| Accent Yellow: CTAs, highlights, active states, key numbers, badges | `#FBBC03` |
| White: cards, surfaces | `#FFFFFF` |
| Off-white: app background | `#F4F6FB` |
| Ink: body text | `#101742` |
| Muted text | `#667089` |
| Border | `#7F82AA` at 20–50%, or `#09105F` at 8–20% |
| Deep dark: dark-mode base | `#070B18` |

### Scales

| Step | Navy | Yellow | Gray (navy-tinted) |
|---|---|---|---|
| 50 | `#F1F2F7` | `#FFFAEB` | `#F4F6FB` |
| 100 | `#E1E2EE` | `#FEF2CD` | `#E3E6ED` |
| 200 | `#C4C6DE` | `#FDE49A` | `#D1D5DF` |
| 300 | `#9B9EC7` | `#FCD154` | `#B8BECB` |
| 400 | `#6D72AE` | **`#FBBC03`** | `#939BAD` |
| 500 | `#444B97` | `#E2A903` | **`#667089`** |
| 600 | `#2D358A` | `#BC8D02` | `#515A77` |
| 700 | **`#1B2380`** | `#926D02` | `#3B4466` |
| 800 | **`#0D1470`** | `#6C5101` | `#262D54` |
| 900 | **`#09105F`** | `#4B3801` | **`#101742`** |
| 950 | `#060A3E` | `#2D2201` | **`#070B18`** |

Bold values are the exact brand colors. The other steps are mixed from them toward white or black.

### Semantic colors

| | Icon / dot / border | Solid fill (white text) | Soft bg | Text on soft or white | Dark-mode text |
|---|---|---|---|---|---|
| Success | `#0E8A5F` | `#0B6B4A` | `#E7F6EF` | `#0B6B4A` | `#3CCB8F` |
| Warning | `#E8590C` | `#B5440A` | `#FFF1E6` | `#B5440A` | `#FF8A4C` |
| Danger | `#D92D20` | `#D92D20` | `#FDECEA` | `#B42318` | `#F97066` |
| Info | `#1570EF` | `#1570EF` | `#EAF2FE` | `#175CD3` | `#53A3FF` |

Warning is orange, not yellow, so it never gets confused with the brand accent.

### Semantic tokens

| Token | Light | Dark |
|---|---|---|
| `--bg` | `#F4F6FB` | `#070B18` |
| `--surface` | `#FFFFFF` | `#0E1430` |
| `--surface-muted` | `#F4F6FB` | `#151C3F` |
| `--text` | `#101742` | `#F4F6FB` |
| `--text-muted` | `#667089` | `#A3A9C7` |
| `--heading` | `#09105F` | `#FFFFFF` |
| `--border` | `#7F82AA` @ 32% | `#7F82AA` @ 24% |
| `--border-subtle` | `#09105F` @ 8% | `#7F82AA` @ 14% |
| `--primary` / `--primary-foreground` | `#09105F` / `#FFFFFF` | `#C4C6DE` / `#09105F` |
| `--primary-hover` | `#0D1470` | `#E1E2EE` |
| `--accent` / `--accent-foreground` | `#FBBC03` / `#09105F` | `#FBBC03` / `#09105F` |
| `--ring` | `#FBBC03` with a navy inner ring | `#FBBC03` |
| `--sidebar-bg` | `#09105F` | `#09105F` |

In dark mode the primary button turns light navy with navy text, because a navy button on a navy background can't be seen.

---

## 2. Contrast (WCAG 2.1)

**Rule: yellow `#FBBC03` never carries white text (1.71:1, fails). Always put navy `#09105F` text on yellow (9.83:1).**

AA needs 4.5:1 for normal text and 3:1 for large text and UI shapes. These ratios were calculated, not estimated:

| Text on background | Ratio | Result |
|---|---|---|
| Ink `#101742` on White | 17.17 | AAA |
| Ink on Off-white `#F4F6FB` | 15.88 | AAA |
| Navy `#09105F` on White | 16.79 | AAA |
| White on Navy `#09105F` | 16.79 | AAA |
| White on `#0D1470` (hover) | 15.54 | AAA |
| White on `#1B2380` (active) | 13.14 | AAA |
| Navy on Yellow `#FBBC03` | 9.83 | AAA |
| Ink on Yellow | 10.05 | AAA |
| Yellow on Navy (KPIs, sidebar indicator) | 9.83 | AAA |
| Sidebar muted `#C4C6DE` on Navy | 9.98 | AAA |
| Muted `#667089` on White | 4.95 | AA |
| Muted `#667089` on Off-white (zebra rows) | 4.58 | AA |
| Navy on `#FEF2CD` (yellow-100) | 15.03 | AAA |
| Navy-700 `#1B2380` on `#F1F2F7` (Contacted pill) | 11.75 | AAA |
| `#175CD3` on `#EAF2FE` (New pill) | 5.31 | AA |
| `#0E6A7A` on `#E6F6F8` (Qualified pill) | 5.62 | AA |
| `#6C5101` on `#FEF2CD` (Proposal pill) | 6.68 | AA |
| `#B5440A` on `#FFF1E6` (Negotiation pill) | 5.00 | AA |
| `#0B6B4A` on `#E7F6EF` (Won pill) | 5.85 | AA |
| `#3B4466` on `#E3E6ED` (Lost pill) | 7.62 | AAA |
| `#B42318` on `#FDECEA` (danger text) | 5.75 | AA |
| White on `#0B6B4A` (success fill) | 6.53 | AA |
| White on `#B5440A` (warning fill) | 5.53 | AA |
| White on `#D92D20` (destructive button) | 4.83 | AA |
| White on `#1570EF` (info fill) | 4.57 | AA |
| **Dark:** `#F4F6FB` on `#070B18` | 18.15 | AAA |
| **Dark:** `#F4F6FB` on `#0E1430` | 16.72 | AAA |
| **Dark:** `#A3A9C7` on `#0E1430` | 7.80 | AAA |
| **Dark:** `#A3A9C7` on `#151C3F` | 7.13 | AAA |
| **Dark:** Yellow on `#070B18` | 11.49 | AAA |
| **Dark:** Navy on `#C4C6DE` (primary button) | 9.98 | AAA |
| **Dark:** `#9B9EC7` link on `#0E1430` | 6.98 | AA |
| **Dark:** semantic text (`#3CCB8F` / `#FF8A4C` / `#F97066` / `#53A3FF`) on `#0E1430` | 8.72 / 7.74 / 6.49 / 6.93 | AA+ |

Pairs that fail and must not be used for text:
- White on Yellow: **1.71**
- Muted `#667089` on `#E3E6ED`: **3.96**. Keep muted text on white or off-white only.
- `#939BAD` (`--text-subtle`) on White: **2.79**. Use it only for placeholders and disabled text, which WCAG exempts.
- White on `#0E8A5F`: **4.36**. Use `#0B6B4A` for success fills that carry text.

---

## 3. Typography

Load from Google Fonts: **Schibsted Grotesk** for headings, **Instrument Sans** for body and UI, and **Manrope** for numbers and KPIs with tabular figures (`font-variant-numeric: tabular-nums`).

| Style | Font | Size / line-height | Weight | Tracking |
|---|---|---|---|---|
| Display | Schibsted Grotesk | 48 / 56 | 800 | −0.02em |
| H1 | Schibsted Grotesk | 36 / 44 | 700 | −0.02em |
| H2 | Schibsted Grotesk | 28 / 36 | 700 | −0.015em |
| H3 | Schibsted Grotesk | 22 / 30 | 600 | −0.01em |
| H4 | Schibsted Grotesk | 18 / 26 | 600 | −0.005em |
| Body-lg | Instrument Sans | 17 / 28 | 400 | 0 |
| Body | Instrument Sans | 15 / 24 | 400 | 0 |
| UI (buttons, inputs, nav) | Instrument Sans | 14 / 20 | 500 (600 on buttons) | 0 |
| Small | Instrument Sans | 13 / 18 | 400 | 0.005em |
| Label (uppercase) | Instrument Sans | 11 / 16 | 600 | 0.08em |
| KPI | Manrope | 32 / 40 | 800 | −0.02em |
| KPI-sm / table numbers | Manrope | 20 / 28 | 700 | −0.01em |

---

## 4. Spacing, radius, shadow, z-index

- **Spacing:** 4px base. Use 2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80 and 96px. Card padding is 24, gaps between sections are 32, and gaps inside forms are 16.
- **Radius:** sm 6px (badges, checkboxes), md 8px (buttons, inputs), lg 12px (cards, dropdowns, toasts), xl 16px (modals), full (pills, avatars, toggles).
- **Shadows:** tinted with navy (`rgba(9,16,95,…)`), from `xs` to `xl`. `--shadow-accent` is a yellow glow for a hovered accent CTA only.
- **Z-index:** sticky 100, sidebar 200, topbar 300, dropdown 1000, overlay 1100, modal 1200, popover 1300, toast 1400, tooltip 1500.

---

## 5. Components

| Component | Spec |
|---|---|
| **Primary button** | Navy `#09105F` with white text. Hover `#0D1470`, active `#1B2380`. 40px tall, md radius. |
| **Accent button** | Yellow `#FBBC03` with **navy** text. Hover `#E2A903`, active `#BC8D02`. Use one per screen, for the main CTA. |
| **Secondary / outline** | White, `#7F82AA`@50% border, navy text. Hover fills `#F1F2F7`. |
| **Ghost** | Transparent with navy text. Hover `#09105F`@6%. |
| **Destructive** | `#D92D20` with white text. Hover `#B42318`. |
| **Inputs / selects** | White, `#7F82AA`@50% border, 40px tall. Focus: navy border plus the yellow focus ring. Error: `#D92D20` border with `#B42318` helper text. |
| **Checkbox** | 18px, sm radius. Checked is a navy fill with a white check. |
| **Toggle** | 40×22 track, `#B8BECB` when off and navy when on, with a white knob. |
| **Card** | White, `#09105F`@8% border, lg radius, `shadow-sm`, 24px padding. |
| **Table** | Sticky white header with an uppercase muted label row. Zebra rows on even lines in `#F4F6FB`, hover `#F1F2F7`. Right-align numbers and set them in Manrope with tabular figures. |
| **Tabs** | Muted text. The active tab is navy, 600 weight, with a **2px yellow underline**. |
| **Modal** | White with xl radius and `shadow-xl` over a `#070B18`@55% backdrop. Max width 560px. Put the primary action on the right. |
| **Toast** | White, lg radius, `shadow-lg`, with a 4px left bar in the semantic color. Bottom right, stacked. |
| **Sidebar** | Navy `#09105F` with white text and `#C4C6DE` for inactive items. Hover `#0D1470`. The active item is `#1B2380` with a **3px yellow left indicator** and a yellow icon. 248px wide. |
| **Top bar** | White, 64px tall, `#09105F`@8% bottom border. Holds search, the "+ New" accent button, notifications and avatar. |
| **Empty state** | Centered. A 56px circle in yellow-100 with a navy icon, an H4 title, one muted line, and one primary or accent action. |
| **Skeleton** | A `#E3E6ED` to `#F4F6FB` shimmer, 1.4s, which stops for users who set reduced motion. |

### Lead stage pills

| Stage | Background | Text | Dot |
|---|---|---|---|
| New | `#EAF2FE` | `#175CD3` | `#1570EF` |
| Contacted | `#F1F2F7` | `#1B2380` | `#444B97` |
| Qualified | `#E6F6F8` | `#0E6A7A` | `#0E6A7A` |
| Proposal Sent | `#FEF2CD` | `#6C5101` | `#FBBC03` |
| Negotiation | `#FFF1E6` | `#B5440A` | `#E8590C` |
| Won | `#E7F6EF` | `#0B6B4A` | `#0E8A5F` |
| Lost | `#E3E6ED` | `#3B4466` | `#939BAD` |

Pills are 22px tall with full radius, a 6px dot and 12px semibold text. Always show the stage name as text, never color alone.

---

## 6. Data visualization

Use the series in order:

| # | Light | Dark |
|---|---|---|
| 1 | `#09105F` navy | `#FBBC03` yellow |
| 2 | `#FBBC03` yellow | `#9B9EC7` light navy |
| 3 | `#1570EF` blue | `#53A3FF` |
| 4 | `#0E8A5F` green | `#3CCB8F` |
| 5 | `#E8590C` orange | `#FF8A4C` |
| 6 | `#6D72AE` navy-400 | `#3FC1D3` teal |
| 7 | `#0E6A7A` teal | `#C4C6DE` |
| 8 | `#D92D20` red, only for "loss" | `#F97066` |

- On white, yellow is only 1.71:1. Give yellow bars or areas a 1px `#BC8D02` stroke or a direct value label.
- Gridlines are `#09105F`@8% and axis text is `#667089`. Set numbers in Manrope.
- Use at most 5 series per chart. Group the rest as "Other" in `#B8BECB`.

---

## 7. Logo placement

Use a plain wordmark: **SERPTRIX** in Schibsted Grotesk 800 with +0.04em tracking, followed by **CRM** as a small yellow tag with navy text. Don't create a new logo shape.

- **App header and sidebar:** put the wordmark top-left in the navy sidebar, in white, 20px tall, with 24px padding around it. When the sidebar is collapsed, show "S" in a 32px navy square with a yellow "CRM" dot. The white top bar doesn't repeat the logo.
- **Login screen:** use a split layout. On the left, a navy panel with the wordmark in white at 32px and the line *Digital Growth, Engineered.* in `#C4C6DE`. On the right, the sign-in form on white with an H2 "Sign in" and an accent "Sign in" button. On mobile, the navy panel collapses into a 120px header.
- Keep clear space equal to the height of the "S" on every side. Don't place the wordmark on yellow, a photo or a gradient.

---

## Do's and don'ts

**Do**
- Use navy for structure (sidebar, headings, primary actions) and yellow for emphasis (one CTA, active states, key numbers).
- Put navy text on yellow, every time.
- Keep the app background at `#F4F6FB` and content on white cards.
- Set every number in Manrope with tabular figures so columns line up.
- Pair a stage or status color with its text label.

**Don't**
- Don't put white text on yellow, or use yellow for long text.
- Don't put more than one yellow accent button on a screen.
- Don't use yellow for warnings. Warnings are orange `#E8590C`.
- Don't put muted text on grey fills darker than `#F4F6FB`.
- Don't tint, recolor or add gradients to the brand navy or yellow.
- Don't use pure black `#000000`. Use ink `#101742` or deep dark `#070B18`.
