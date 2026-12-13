/**
 * PassLane design tokens. Direction: "road sign + driver's logbook" — asphalt ink, lane-marking
 * yellow, warm paper; heavy grotesque headings (Archivo), mono numerals (IBM Plex Mono), dashed
 * lane lines as the progress motif. Token NAMES are a contract (Worker 3 uses them); Worker 4
 * owns this file and may tune values but must keep every pair below at WCAG AA contrast
 * (checked by src/ui/__tests__/contrast.test.ts).
 */
export const colors = {
  paper: '#F3EFE6',      // app background
  surface: '#FFFDF8',    // cards
  asphalt: '#16191C',    // primary text, dark panels
  asphaltSoft: '#2A2F34',
  muted: '#565D64',      // secondary text on paper (>= 4.5:1)
  line: '#CFC8B8',       // hairlines
  lane: '#F2B705',       // lane-marking yellow: accents, primary buttons (asphalt text on it)
  laneDeep: '#7A5800',   // yellow-toned text on paper (>= 4.5:1)
  onDark: '#FFFDF8',     // text on asphalt
  onDarkMuted: '#C9CDD1',
  go: '#1B6B3A',         // correct
  goTint: '#DDF0E3',
  stop: '#B3261E',       // wrong
  stopTint: '#F9DEDC',
  info: '#1F4E79',
  infoTint: '#DCE8F4',
  /** highway guide-sign green: share/result sign background (onDark text on it) */
  highway: '#155B35',
  /** non-text UI boundaries that must reach 3:1 on paper/surface (inputs, unselected options) */
  edge: '#8C8576',
  /** visible keyboard focus ring (web) */
  focus: '#1F4E79',
} as const;

export const fonts = {
  display: 'Archivo_800ExtraBold',
  heading: 'Archivo_700Bold',
  body: 'Archivo_400Regular',
  bodyMedium: 'Archivo_500Medium',
  mono: 'IBMPlexMono_500Medium',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;
/** Square-ish, sign-like corners rather than soft generic cards. */
export const radius = { sm: 3, md: 6, lg: 8, pill: 999 } as const;
/** Minimum touch target (dp). */
export const TOUCH = 48;

export const type = {
  display: { fontFamily: fonts.display, fontSize: 34, lineHeight: 38, letterSpacing: -0.5 },
  title: { fontFamily: fonts.display, fontSize: 24, lineHeight: 29 },
  heading: { fontFamily: fonts.heading, fontSize: 18, lineHeight: 24 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontFamily: fonts.bodyMedium, fontSize: 16, lineHeight: 24 },
  small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fonts.mono, fontSize: 12, lineHeight: 16, letterSpacing: 1.2, textTransform: 'uppercase' as const },
  numeral: { fontFamily: fonts.mono, fontSize: 28, lineHeight: 32 },
  /** big odometer numerals for scores and streaks */
  numeralXL: { fontFamily: fonts.mono, fontSize: 56, lineHeight: 62, letterSpacing: -1 },
} as const;
export type TypeVariant = keyof typeof type;

/** Text/background pairs used by the app; each must reach WCAG AA (4.5:1 normal text). */
export const CONTRAST_PAIRS: readonly (readonly [keyof typeof colors, keyof typeof colors])[] = [
  ['asphalt', 'paper'], ['asphalt', 'surface'], ['muted', 'paper'], ['muted', 'surface'],
  ['asphalt', 'lane'], ['laneDeep', 'paper'], ['laneDeep', 'surface'],
  ['onDark', 'asphalt'], ['onDarkMuted', 'asphalt'], ['onDark', 'asphaltSoft'], ['onDarkMuted', 'asphaltSoft'],
  ['lane', 'asphalt'], ['lane', 'asphaltSoft'],
  ['go', 'goTint'], ['go', 'surface'], ['go', 'paper'], ['asphalt', 'goTint'],
  ['stop', 'stopTint'], ['stop', 'surface'], ['stop', 'paper'], ['asphalt', 'stopTint'],
  ['info', 'infoTint'], ['info', 'surface'], ['asphalt', 'infoTint'],
  ['onDark', 'highway'], ['onDark', 'go'], ['onDark', 'stop'], ['onDark', 'info'],
];
/** Non-text pairs (borders, icons, focus ring) that must reach 3:1. */
export const UI_CONTRAST_PAIRS: readonly (readonly [keyof typeof colors, keyof typeof colors])[] = [
  ['edge', 'paper'], ['edge', 'surface'], ['focus', 'paper'], ['focus', 'surface'], ['lane', 'asphalt'], ['lane', 'highway'],
];
