/**
 * PassLane design-system components beyond the contract primitives: road-sign panels, the
 * mile-marker streak badge, readiness lanes, tags, notes, steppers. Re-exported from ./index.
 */
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { Readiness, ReadinessBand } from '../domain/types';
import { Icon, type IconName } from './icons';
import { Text } from './Text';
import { colors, radius, space, TOUCH } from './theme';

/** Small-caps mono label used as a section heading ("mile marker" labels). */
export function SectionLabel(props: { children: string; color?: string; style?: StyleProp<ViewStyle>; right?: ReactNode }) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: space.sm }, props.style]}>
      <View style={{ width: 14, height: 4, backgroundColor: colors.lane }} />
      <Text variant="label" color={props.color ?? colors.muted} accessibilityRole="header" style={{ flexShrink: 1 }}>{props.children}</Text>
      <View style={{ flex: 1 }} />
      {props.right}
    </View>
  );
}

/** Dashed lane line: the recurring divider motif. Decorative. */
export function LaneDivider(props: { color?: string; dashes?: number; style?: StyleProp<ViewStyle> }) {
  const n = props.dashes ?? 18;
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden style={[{ flexDirection: 'row', gap: 6 }, props.style]}>
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={{ flex: 1, height: 3, backgroundColor: props.color ?? colors.line }} />
      ))}
    </View>
  );
}

/**
 * Road-sign panel: solid background with a thin inset border, like a guide sign.
 * tone: asphalt (default hero), highway (green guide sign), lane (yellow warning sign), paper.
 */
export function SignPanel(props: { children: ReactNode; tone?: 'asphalt' | 'highway' | 'lane' | 'paper'; style?: StyleProp<ViewStyle>; testID?: string }) {
  const tone = props.tone ?? 'asphalt';
  const bg = tone === 'asphalt' ? colors.asphalt : tone === 'highway' ? colors.highway : tone === 'lane' ? colors.lane : colors.surface;
  const inset = tone === 'lane' || tone === 'paper' ? colors.asphalt : colors.onDark;
  return (
    <View testID={props.testID} style={[styles.signOuter, { backgroundColor: bg, borderColor: tone === 'paper' ? colors.asphalt : bg }, props.style]}>
      <View style={[styles.signInner, { borderColor: inset }]}>{props.children}</View>
    </View>
  );
}

/** Text colour that reads on a SignPanel tone. */
export function onSign(tone: 'asphalt' | 'highway' | 'lane' | 'paper'): { fg: string; muted: string } {
  if (tone === 'lane' || tone === 'paper') return { fg: colors.asphalt, muted: tone === 'paper' ? colors.muted : colors.asphalt };
  return { fg: colors.onDark, muted: colors.onDarkMuted };
}

/**
 * Streak badge drawn as a highway mile-marker post: green plate, "DAY" label, big mono number.
 * The accessible label carries the full meaning.
 */
export function MileMarker(props: { value: number; caption?: string; size?: 'md' | 'lg'; testID?: string }) {
  const big = props.size !== 'md';
  return (
    <View
      testID={props.testID}
      accessible accessibilityRole="image"
      accessibilityLabel={`Streak: ${props.value} ${props.value === 1 ? 'day' : 'days'}`}
      style={{ alignItems: 'center' }}
    >
      <View style={[styles.marker, { minWidth: big ? 84 : 64, paddingVertical: big ? space.sm : space.xs }]}>
        <View style={styles.markerInner}>
          <Text variant="label" color={colors.onDark} center style={{ letterSpacing: 2 }}>{props.caption ?? 'Streak'}</Text>
          <Text variant={big ? 'numeralXL' : 'numeral'} color={colors.onDark} center>{String(props.value)}</Text>
          <Text variant="label" color={colors.onDark} center>{props.value === 1 ? 'day' : 'days'}</Text>
        </View>
      </View>
      {/* the post */}
      <View style={{ width: 10, height: big ? 14 : 10, backgroundColor: colors.edge }} />
    </View>
  );
}

const BAND_WORDS: Record<ReadinessBand, string> = {
  notStarted: 'Not started', building: 'Building', nearlyReady: 'Nearly ready', ready: 'Ready to test',
};

/**
 * Readiness as a lane filling up: 10 dashes, filled to score. The band is written in words and
 * the score in numbers, so meaning never depends on colour.
 */
export function ReadinessLane(props: { title: string; readiness: Readiness; bandText?: string; dark?: boolean; compact?: boolean; testID?: string }) {
  const { readiness: r } = props;
  const words = props.bandText ?? BAND_WORDS[r.band];
  const fg = props.dark ? colors.onDark : colors.asphalt;
  const muted = props.dark ? colors.onDarkMuted : colors.muted;
  const filled = Math.round(r.score / 10);
  const text = `${r.score} percent, ${words}. ${r.seen} of ${r.total} questions seen.`;
  return (
    <View
      testID={props.testID}
      accessible accessibilityRole="progressbar"
      accessibilityLabel={`${props.title} readiness`}
      accessibilityValue={{ min: 0, max: 100, now: r.score, text }}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={r.score} aria-valuetext={text}
      style={{ gap: 6 }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
        <Text variant={props.compact ? 'body' : 'bodyStrong'} color={fg} style={{ flex: 1 }}>{props.title}</Text>
        <Text variant="label" color={muted}>{words}</Text>
        <Text variant="label" color={fg} style={{ minWidth: 40, textAlign: 'right' }}>{`${r.score}%`}</Text>
      </View>
      <View style={[styles.laneTrack, { backgroundColor: props.dark ? colors.asphaltSoft : colors.asphalt }]}>
        {Array.from({ length: 10 }, (_, i) => (
          <View key={i} style={{ flex: 1, height: 4, backgroundColor: i < filled ? colors.lane : props.dark ? '#454C53' : '#3A4047' }} />
        ))}
      </View>
    </View>
  );
}

/** Small square tag. `icon` adds a glyph; the label always states the meaning. */
export function Tag(props: { label: string; icon?: IconName; tone?: 'plain' | 'lane' | 'dark' | 'go' | 'stop' | 'info' }) {
  const tone = props.tone ?? 'plain';
  const map = {
    plain: [colors.paper, colors.asphalt, colors.edge], lane: [colors.lane, colors.asphalt, colors.asphalt],
    dark: [colors.asphalt, colors.onDark, colors.asphalt], go: [colors.goTint, colors.go, colors.go],
    stop: [colors.stopTint, colors.stop, colors.stop], info: [colors.infoTint, colors.info, colors.info],
  } as const;
  const [bg, fg, border] = map[tone];
  return (
    <View style={[styles.tag, { backgroundColor: bg, borderColor: border }]}>
      {props.icon ? <Icon name={props.icon} size={13} color={fg} strokeWidth={2.5} /> : null}
      <Text variant="label" color={fg} style={{ letterSpacing: 0.8 }}>{props.label}</Text>
    </View>
  );
}

/** Calm inline message block (info / success / warning). Announced politely. */
export function InlineNote(props: { children: ReactNode; tone?: 'info' | 'go' | 'stop' | 'plain'; testID?: string; icon?: IconName }) {
  const tone = props.tone ?? 'info';
  const bg = tone === 'info' ? colors.infoTint : tone === 'go' ? colors.goTint : tone === 'stop' ? colors.stopTint : colors.paper;
  const fg = tone === 'info' ? colors.info : tone === 'go' ? colors.go : tone === 'stop' ? colors.stop : colors.asphalt;
  return (
    <View testID={props.testID} style={[styles.note, { backgroundColor: bg, borderLeftColor: fg }]}>
      {props.icon ? <Icon name={props.icon} size={18} color={fg} /> : null}
      <Text variant="small" color={colors.asphalt} accessibilityLiveRegion="polite" style={{ flex: 1 }}>{props.children}</Text>
    </View>
  );
}

/** A big mono number with a small caps label under it. */
export function Stat(props: { value: string; label: string; dark?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <View accessible accessibilityLabel={`${props.label}: ${props.value}`} style={[{ gap: 2, minWidth: 0 }, props.style]}>
      <Text variant="numeral" color={props.dark ? colors.onDark : colors.asphalt}>{props.value}</Text>
      <Text variant="label" color={props.dark ? colors.onDarkMuted : colors.muted}>{props.label}</Text>
    </View>
  );
}

/** Tappable list row with a title, optional detail and trailing tag; >= 48dp. */
export function NavRow(props: {
  title: string; detail?: string; onPress: () => void; testID?: string; trailing?: ReactNode;
  accessibilityLabel?: string; accessibilityHint?: string; icon?: IconName;
}) {
  return (
    <Pressable
      testID={props.testID}
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel ?? (props.detail ? `${props.title}. ${props.detail}` : props.title)}
      accessibilityHint={props.accessibilityHint}
      onPress={props.onPress}
      style={({ pressed }) => [styles.navRow, pressed && { backgroundColor: colors.paper }]}
    >
      {props.icon ? <Icon name={props.icon} size={20} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong">{props.title}</Text>
        {props.detail ? <Text variant="small" color={colors.muted}>{props.detail}</Text> : null}
      </View>
      {props.trailing}
      <Icon name="arrow" size={18} color={colors.muted} />
    </Pressable>
  );
}

/**
 * An underlined text link that opens something outside the app (a web page). Role "link", >= 48dp
 * tall, with a hint saying where it goes. The caller decides what pressing it does.
 */
export function TextLink(props: {
  label: string; onPress: () => void; testID?: string; accessibilityHint?: string; icon?: IconName; onDark?: boolean;
}) {
  const fg = props.onDark ? colors.onDark : colors.asphalt;
  return (
    <Pressable
      testID={props.testID}
      accessibilityRole="link"
      accessibilityLabel={props.label}
      accessibilityHint={props.accessibilityHint}
      onPress={props.onPress}
      style={({ pressed }) => [styles.textLink, pressed && { opacity: 0.7 }]}
    >
      {props.icon ? <Icon name={props.icon} size={18} color={fg} /> : null}
      <Text variant="bodyStrong" color={fg} style={{ textDecorationLine: 'underline' }}>{props.label}</Text>
    </Pressable>
  );
}

/** Inline confirmation (works on web, where Alert buttons do nothing). */
export function ConfirmPanel(props: {
  title: string; body: string; confirmLabel: string; cancelLabel?: string;
  onConfirm: () => void; onCancel: () => void; testID?: string; destructive?: boolean;
}) {
  return (
    <View testID={props.testID} accessibilityRole="alert" style={styles.confirm}>
      <Text variant="heading" color={colors.onDark}>{props.title}</Text>
      <Text color={colors.onDarkMuted}>{props.body}</Text>
      <View style={{ gap: space.sm, marginTop: space.sm }}>
        <Button2 label={props.cancelLabel ?? 'Cancel'} onPress={props.onCancel} testID={props.testID ? `${props.testID}-cancel` : undefined} primary />
        <Button2 label={props.confirmLabel} onPress={props.onConfirm} testID={props.testID ? `${props.testID}-confirm` : undefined} destructive={props.destructive} />
      </View>
    </View>
  );
}

/** Local button for dark panels (avoids importing ./index, which re-exports this file). */
function Button2(props: { label: string; onPress: () => void; testID?: string; primary?: boolean; destructive?: boolean }) {
  return (
    <Pressable
      testID={props.testID}
      accessibilityRole="button"
      accessibilityLabel={props.label}
      onPress={props.onPress}
      style={({ pressed }) => [styles.darkBtn, props.primary ? { backgroundColor: colors.lane, borderColor: colors.lane } : { borderColor: colors.onDark },
        pressed && { opacity: 0.85 }]}
    >
      <Text variant="bodyStrong" color={props.primary ? colors.asphalt : colors.onDark} center>{props.label}</Text>
    </Pressable>
  );
}

/** - value + stepper; each button is 48dp and labelled. */
export function Stepper(props: {
  value: string; accessibilityLabel: string; onDecrement: () => void; onIncrement: () => void;
  decrementLabel: string; incrementLabel: string; testID?: string; disabled?: boolean;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }} testID={props.testID}>
      <Pressable
        accessibilityRole="button" accessibilityLabel={props.decrementLabel} disabled={props.disabled} aria-disabled={!!props.disabled}
        onPress={props.onDecrement} testID={props.testID ? `${props.testID}-down` : undefined}
        style={({ pressed }) => [styles.stepBtn, pressed && { opacity: 0.8 }, props.disabled && { opacity: 0.5 }]}
      >
        <Icon name="minus" size={20} />
      </Pressable>
      <View accessible accessibilityLabel={`${props.accessibilityLabel}: ${props.value}`} style={styles.stepValue}>
        <Text variant="numeral" center style={{ fontSize: 22, lineHeight: 28 }}>{props.value}</Text>
      </View>
      <Pressable
        accessibilityRole="button" accessibilityLabel={props.incrementLabel} disabled={props.disabled} aria-disabled={!!props.disabled}
        onPress={props.onIncrement} testID={props.testID ? `${props.testID}-up` : undefined}
        style={({ pressed }) => [styles.stepBtn, pressed && { opacity: 0.8 }, props.disabled && { opacity: 0.5 }]}
      >
        <Icon name="plus" size={20} />
      </Pressable>
    </View>
  );
}

/** Labelled switch row (>= 48dp, the whole row is the switch's label). */
/**
 * On/off row. The whole row is one switch control (role switch, labelled by `label`, >= 48dp),
 * so it has a large touch target and one accessible name on every platform. The track is drawn
 * here rather than with RN Switch, whose web version is a 40x20 control with a second, unlabelled
 * switch role. State is shown by the On/Off word and the thumb position, not by colour alone.
 */
export function ToggleRow(props: { label: string; detail?: string; value: boolean; onValueChange: (v: boolean) => void; testID?: string; disabled?: boolean }) {
  const { value, disabled } = props;
  return (
    <Pressable
      testID={props.testID}
      accessibilityRole="switch"
      accessibilityLabel={props.label}
      accessibilityHint={props.detail}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      aria-checked={value}
      aria-disabled={!!disabled}
      disabled={disabled}
      onPress={() => props.onValueChange(!value)}
      style={({ pressed }) => [styles.toggleRow, disabled && { opacity: 0.5 }, pressed && { opacity: 0.85 }]}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong">{props.label}</Text>
        {props.detail ? <Text variant="small" color={colors.muted}>{props.detail}</Text> : null}
      </View>
      <Text variant="label" color={colors.asphalt}>{value ? 'On' : 'Off'}</Text>
      <View style={[styles.switchTrack, { backgroundColor: value ? colors.asphalt : colors.edge }]}>
        <View style={[styles.switchThumb, value ? { alignSelf: 'flex-end', backgroundColor: colors.lane } : { alignSelf: 'flex-start', backgroundColor: colors.surface }]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  signOuter: { borderRadius: radius.lg, borderWidth: 2, padding: 4 },
  signInner: { borderRadius: radius.md, borderWidth: 1.5, padding: space.lg, gap: space.md },
  marker: { backgroundColor: colors.highway, borderRadius: radius.md, paddingHorizontal: 4 },
  markerInner: { borderWidth: 1.5, borderColor: colors.onDark, borderRadius: radius.sm, paddingHorizontal: space.sm, paddingVertical: space.xs, alignItems: 'center' },
  laneTrack: { flexDirection: 'row', gap: 4, paddingHorizontal: 6, paddingVertical: 6, borderRadius: radius.sm },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm, borderWidth: 1, alignSelf: 'flex-start' },
  note: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', padding: space.md, borderLeftWidth: 4, borderRadius: radius.sm },
  textLink: { minHeight: TOUCH, minWidth: TOUCH, flexDirection: 'row', alignItems: 'center', gap: space.xs, alignSelf: 'flex-start', paddingVertical: space.xs },
  navRow: {
    minHeight: TOUCH + 8, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.md,
    borderTopWidth: 1, borderTopColor: colors.line,
  },
  confirm: { backgroundColor: colors.asphalt, borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  darkBtn: { minHeight: TOUCH, borderRadius: radius.md, borderWidth: 2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.lg, paddingVertical: space.sm },
  stepBtn: { width: TOUCH, height: TOUCH, borderRadius: radius.md, borderWidth: 2, borderColor: colors.asphalt, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  stepValue: { minWidth: 120, minHeight: TOUCH, paddingHorizontal: space.sm, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: colors.lane },
  toggleRow: { minHeight: TOUCH + 8, flexDirection: 'row', alignItems: 'center', gap: space.md },
  switchTrack: { width: 52, height: 32, borderRadius: 16, padding: 3, justifyContent: 'center', borderWidth: 1, borderColor: colors.asphalt },
  switchThumb: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, borderColor: colors.asphalt },
});
