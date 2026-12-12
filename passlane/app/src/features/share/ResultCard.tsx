/**
 * Shareable result card, styled as a green highway guide sign: pack/topic title as the
 * destination line, the score as the big number, the streak as a mile marker, and the app name
 * and link along the bottom edge. Rendered inside a capturable View (see shareResult).
 */
import { forwardRef } from 'react';
import { StyleSheet, View, type HostInstance } from 'react-native';
import { APP_LINK, APP_NAME } from '../../domain/share';
import { colors, Icon, radius, space, Text } from '../../ui';

export interface ResultCardProps {
  correct: number;
  total: number;
  title: string;
  streak: number;
  /** undefined for sessions without a pass mark */
  passed?: boolean;
  /** e.g. "Practice test" */
  kind?: string;
}

/** Shortened link for display on the card (the full link is in the share message). */
export function displayLink(link: string): string {
  return link.replace(/^https?:\/\//, '').replace(/^www\./, '');
}

export const ResultCard = forwardRef<HostInstance, ResultCardProps>(function ResultCard(props, ref) {
  const pct = props.total > 0 ? Math.round((props.correct / props.total) * 100) : 0;
  const verdict = props.passed === true ? 'Pass mark met' : props.passed === false ? 'Keep practising' : null;
  const label = [
    `${APP_NAME} result card.`, props.kind ? `${props.kind}:` : '', `${props.title}.`,
    `${props.correct} of ${props.total} correct, ${pct} percent.`,
    verdict ? `${verdict}.` : '',
    props.streak > 0 ? `Streak ${props.streak} ${props.streak === 1 ? 'day' : 'days'}.` : '',
  ].filter(Boolean).join(' ');
  return (
    <View ref={ref} collapsable={false} style={styles.outer} testID="result-card" accessible accessibilityRole="image" accessibilityLabel={label}>
      <View style={styles.inner}>
        <View style={styles.topRow}>
          <View style={styles.shield}>
            <Text variant="label" color={colors.asphalt} style={{ letterSpacing: 1 }}>CDL</Text>
          </View>
          <Text variant="label" color={colors.onDark} style={{ flex: 1 }}>{props.kind ?? 'Study session'}</Text>
          {verdict ? (
            <View style={styles.verdict}>
              <Icon name={props.passed ? 'check' : 'arrow'} size={12} color={colors.asphalt} strokeWidth={3} />
              <Text variant="label" color={colors.asphalt} style={{ letterSpacing: 0.6 }}>{verdict}</Text>
            </View>
          ) : null}
        </View>
        <Text variant="title" color={colors.onDark} numberOfLines={2}>{props.title}</Text>
        <View style={styles.scoreRow}>
          <View style={{ flex: 1 }}>
            <Text variant="numeralXL" color={colors.onDark}>{`${props.correct}/${props.total}`}</Text>
            <Text variant="label" color={colors.onDark}>{`${pct}% correct`}</Text>
          </View>
          {props.streak > 0 ? (
            <View style={styles.mile}>
              <Text variant="label" color={colors.asphalt}>Streak</Text>
              <Text variant="numeral" color={colors.asphalt}>{String(props.streak)}</Text>
              <Text variant="label" color={colors.asphalt}>{props.streak === 1 ? 'day' : 'days'}</Text>
            </View>
          ) : null}
        </View>
        <View style={styles.dashes}>
          {Array.from({ length: 12 }, (_, i) => <View key={i} style={styles.dash} />)}
        </View>
        <View style={styles.bottomRow}>
          <Text variant="heading" color={colors.onDark}>{APP_NAME}</Text>
          <Text variant="small" color={colors.onDark} style={{ flex: 1, textAlign: 'right' }} numberOfLines={1}>{displayLink(APP_LINK)}</Text>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  outer: { backgroundColor: colors.highway, borderRadius: radius.lg, padding: 5 },
  inner: { borderWidth: 2, borderColor: colors.onDark, borderRadius: radius.md, padding: space.lg, gap: space.md },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  shield: { backgroundColor: colors.onDark, paddingHorizontal: 6, paddingVertical: 2, borderRadius: radius.sm },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.lane, paddingHorizontal: 6, paddingVertical: 3, borderRadius: radius.sm },
  scoreRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md },
  mile: { backgroundColor: colors.onDark, borderRadius: radius.sm, paddingHorizontal: space.md, paddingVertical: space.xs, alignItems: 'center' },
  dashes: { flexDirection: 'row', gap: 8 },
  dash: { flex: 1, height: 4, backgroundColor: colors.lane },
  bottomRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
