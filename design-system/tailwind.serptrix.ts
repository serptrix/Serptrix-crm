/**
 * SERPTRIX CRM — Tailwind theme extension.
 * Requires design-system/tokens.css to be loaded (semantic colors read CSS variables,
 * so light/dark switch with the `.dark` class and no `dark:` variants are needed for them).
 *
 * Usage in tailwind.config.ts:
 *   import { serptrixTheme } from './design-system/tailwind.serptrix';
 *   theme: { extend: { ...serptrixTheme } }
 */

const navy = {
  50: '#F1F2F7',
  100: '#E1E2EE',
  200: '#C4C6DE',
  300: '#9B9EC7',
  400: '#6D72AE',
  500: '#444B97',
  600: '#2D358A',
  700: '#1B2380', // brand: navy active
  800: '#0D1470', // brand: navy hover
  900: '#09105F', // brand: primary navy
  950: '#060A3E',
  DEFAULT: '#09105F',
} as const;

const yellow = {
  50: '#FFFAEB',
  100: '#FEF2CD',
  200: '#FDE49A',
  300: '#FCD154',
  400: '#FBBC03', // brand: accent yellow
  500: '#E2A903',
  600: '#BC8D02',
  700: '#926D02',
  800: '#6C5101',
  900: '#4B3801',
  950: '#2D2201',
  DEFAULT: '#FBBC03',
} as const;

const gray = {
  50: '#F4F6FB', // brand: off-white
  100: '#E3E6ED',
  200: '#D1D5DF',
  300: '#B8BECB',
  400: '#939BAD',
  500: '#667089', // brand: muted text
  600: '#515A77',
  700: '#3B4466',
  800: '#262D54',
  900: '#101742', // brand: ink
  950: '#070B18', // brand: deep dark
} as const;

const v = (name: string) => `var(--${name})`;

export const serptrixTheme = {
  colors: {
    navy,
    yellow,
    gray,
    ink: '#101742',
    white: '#FFFFFF',

    // Semantic (theme-aware through CSS variables)
    bg: v('bg'),
    surface: { DEFAULT: v('surface'), muted: v('surface-muted'), raised: v('surface-raised'), inverse: v('surface-inverse') },
    text: { DEFAULT: v('text'), muted: v('text-muted'), subtle: v('text-subtle'), inverse: v('text-inverse') },
    heading: v('heading'),
    link: v('link'),
    line: { DEFAULT: v('border'), strong: v('border-strong'), subtle: v('border-subtle'), navy: v('border-navy') },
    brand: {
      DEFAULT: v('primary'),
      hover: v('primary-hover'),
      active: v('primary-active'),
      foreground: v('primary-foreground'),
    },
    accent: {
      DEFAULT: v('accent'),
      hover: v('accent-hover'),
      active: v('accent-active'),
      foreground: v('accent-foreground'),
      soft: v('accent-soft'),
    },
    danger: { DEFAULT: v('danger-base'), strong: v('danger-strong'), soft: v('danger-soft'), text: v('danger-text') },
    success: { DEFAULT: v('success-base'), strong: v('success-strong'), soft: v('success-soft'), text: v('success-text') },
    warning: { DEFAULT: v('warning-base'), strong: v('warning-strong'), soft: v('warning-soft'), text: v('warning-text') },
    info: { DEFAULT: v('info-base'), strong: v('info-strong'), soft: v('info-soft'), text: v('info-text') },
    sidebar: {
      DEFAULT: v('sidebar-bg'),
      text: v('sidebar-text'),
      muted: v('sidebar-text-muted'),
      hover: v('sidebar-hover-bg'),
      active: v('sidebar-active-bg'),
      indicator: v('sidebar-indicator'),
    },
    stage: {
      'new-bg': v('stage-new-bg'), new: v('stage-new-text'),
      'contacted-bg': v('stage-contacted-bg'), contacted: v('stage-contacted-text'),
      'qualified-bg': v('stage-qualified-bg'), qualified: v('stage-qualified-text'),
      'proposal-bg': v('stage-proposal-bg'), proposal: v('stage-proposal-text'),
      'negotiation-bg': v('stage-negotiation-bg'), negotiation: v('stage-negotiation-text'),
      'won-bg': v('stage-won-bg'), won: v('stage-won-text'),
      'lost-bg': v('stage-lost-bg'), lost: v('stage-lost-text'),
    },
    chart: {
      1: v('chart-1'), 2: v('chart-2'), 3: v('chart-3'), 4: v('chart-4'),
      5: v('chart-5'), 6: v('chart-6'), 7: v('chart-7'), 8: v('chart-8'),
      grid: v('chart-grid'), axis: v('chart-axis'),
    },
  },

  fontFamily: {
    heading: ['"Schibsted Grotesk"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
    sans: ['"Instrument Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
    numeric: ['Manrope', 'ui-sans-serif', 'system-ui', 'sans-serif'],
  },

  // [size, { lineHeight, letterSpacing, fontWeight }]
  fontSize: {
    display: ['3rem', { lineHeight: '3.5rem', letterSpacing: '-0.02em', fontWeight: '800' }],
    h1: ['2.25rem', { lineHeight: '2.75rem', letterSpacing: '-0.02em', fontWeight: '700' }],
    h2: ['1.75rem', { lineHeight: '2.25rem', letterSpacing: '-0.015em', fontWeight: '700' }],
    h3: ['1.375rem', { lineHeight: '1.875rem', letterSpacing: '-0.01em', fontWeight: '600' }],
    h4: ['1.125rem', { lineHeight: '1.625rem', letterSpacing: '-0.005em', fontWeight: '600' }],
    'body-lg': ['1.0625rem', { lineHeight: '1.75rem', letterSpacing: '0', fontWeight: '400' }],
    body: ['0.9375rem', { lineHeight: '1.5rem', letterSpacing: '0', fontWeight: '400' }],
    ui: ['0.875rem', { lineHeight: '1.25rem', letterSpacing: '0', fontWeight: '500' }],
    small: ['0.8125rem', { lineHeight: '1.125rem', letterSpacing: '0.005em', fontWeight: '400' }],
    label: ['0.6875rem', { lineHeight: '1rem', letterSpacing: '0.08em', fontWeight: '600' }],
    kpi: ['2rem', { lineHeight: '2.5rem', letterSpacing: '-0.02em', fontWeight: '800' }],
    'kpi-sm': ['1.25rem', { lineHeight: '1.75rem', letterSpacing: '-0.01em', fontWeight: '700' }],
  },

  // Tailwind's default spacing is already a 4px grid (1 = 4px); these add named aliases.
  spacing: {
    '0.5': '2px',
    gutter: '24px',
    sidebar: '248px',
    topbar: '64px',
  },

  borderRadius: {
    sm: '6px',
    md: '8px',
    lg: '12px',
    xl: '16px',
    full: '9999px',
  },

  boxShadow: {
    xs: v('shadow-xs'),
    sm: v('shadow-sm'),
    md: v('shadow-md'),
    lg: v('shadow-lg'),
    xl: v('shadow-xl'),
    accent: v('shadow-accent'),
    focus: v('focus-shadow'),
  },

  ringColor: { DEFAULT: '#FBBC03' },

  zIndex: {
    raised: '10',
    sticky: '100',
    sidebar: '200',
    topbar: '300',
    dropdown: '1000',
    overlay: '1100',
    modal: '1200',
    popover: '1300',
    toast: '1400',
    tooltip: '1500',
  },

  transitionTimingFunction: { standard: 'cubic-bezier(0.2, 0, 0, 1)' },
  transitionDuration: { fast: '120ms', base: '180ms', slow: '260ms' },

  keyframes: {
    'sx-shimmer': { from: { backgroundPosition: '200% 0' }, to: { backgroundPosition: '-200% 0' } },
  },
  animation: { shimmer: 'sx-shimmer 1.4s linear infinite' },
} as const;

/** Ordered chart series (hex, for chart libraries that cannot read CSS variables). */
export const serptrixChartSeries = {
  light: ['#09105F', '#FBBC03', '#1570EF', '#0E8A5F', '#E8590C', '#6D72AE', '#0E6A7A', '#D92D20'],
  dark: ['#FBBC03', '#9B9EC7', '#53A3FF', '#3CCB8F', '#FF8A4C', '#3FC1D3', '#C4C6DE', '#F97066'],
  /** Stroke to put around yellow marks on white backgrounds. */
  yellowStrokeOnLight: '#BC8D02',
} as const;

/**
 * Class recipes for common components (use with clsx/cva).
 */
export const serptrixRecipes = {
  btnBase:
    'inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 font-sans text-ui font-semibold transition-colors duration-fast ease-standard focus-visible:outline-none focus-visible:shadow-focus disabled:cursor-not-allowed disabled:opacity-50',
  btnPrimary: 'bg-brand text-brand-foreground hover:bg-brand-hover active:bg-brand-active',
  btnAccent: 'bg-accent text-accent-foreground hover:bg-accent-hover hover:shadow-accent active:bg-accent-active',
  btnSecondary: 'border border-line-strong bg-surface text-heading hover:border-line-navy hover:bg-navy-50 dark:hover:bg-surface-muted',
  btnGhost: 'bg-transparent text-heading hover:bg-navy-900/5 dark:hover:bg-white/5',
  btnDestructive: 'bg-danger-strong text-white hover:bg-danger-text',
  input:
    'h-10 w-full rounded-md border border-line-strong bg-surface px-3 text-ui font-normal text-text placeholder:text-text-subtle hover:border-navy-900/[0.35] focus-visible:border-brand focus-visible:outline-none focus-visible:shadow-focus',
  card: 'rounded-lg border border-line-subtle bg-surface p-6 shadow-sm',
  tableHead: 'sticky top-0 z-sticky bg-surface text-label uppercase text-text-muted',
  tableRow: 'even:bg-surface-muted hover:bg-navy-50 dark:hover:bg-surface-raised',
  badge: 'inline-flex h-[22px] items-center gap-1.5 rounded-full px-2 text-xs font-semibold',
  kpi: 'font-numeric text-kpi tabular-nums text-heading',
  navItem:
    'relative mx-3 flex h-10 items-center gap-3 rounded-md px-3 text-ui text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-text',
  navItemActive:
    'bg-sidebar-active font-semibold text-sidebar-text before:absolute before:-left-3 before:bottom-2 before:top-2 before:w-[3px] before:rounded-r before:bg-sidebar-indicator [&_svg]:text-sidebar-indicator',
  tabActive: 'border-b-2 border-accent font-semibold text-heading',
  skeleton:
    'animate-shimmer rounded-sm bg-[linear-gradient(90deg,var(--skeleton-base)_0%,var(--skeleton-shine)_50%,var(--skeleton-base)_100%)] bg-[length:200%_100%] motion-reduce:animate-none',
} as const;

export default serptrixTheme;
