import { colors, CONTRAST_PAIRS, UI_CONTRAST_PAIRS } from '../theme';

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
export function contrast(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

describe('theme contrast (WCAG AA)', () => {
  it.each(CONTRAST_PAIRS.map(([fg, bg]) => [fg, bg]))('text %s on %s >= 4.5:1', (fg, bg) => {
    expect(contrast(colors[fg as keyof typeof colors], colors[bg as keyof typeof colors])).toBeGreaterThanOrEqual(4.5);
  });
  it.each(UI_CONTRAST_PAIRS.map(([fg, bg]) => [fg, bg]))('ui %s on %s >= 3:1', (fg, bg) => {
    expect(contrast(colors[fg as keyof typeof colors], colors[bg as keyof typeof colors])).toBeGreaterThanOrEqual(3);
  });
});
