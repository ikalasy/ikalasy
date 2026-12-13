/**
 * PassLane UI primitives. Component names and props are a CONTRACT (Worker 3 builds onboarding,
 * demo and paywall with them). Worker 4 owns this folder. Extra components live in
 * ./components.tsx and ./icons.tsx and are re-exported from here.
 *
 * Accessibility notes: state is exposed with aria-* props (react-native-web 0.21 ignores
 * `accessibilityState`; React Native 0.88 understands both), touch targets are >= 48dp, and no
 * text container has a fixed height so font scaling works.
 */
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Question } from '../domain/types';
import { Icon, type IconName } from './icons';
import { Text } from './Text';
import { colors, radius, space, TOUCH } from './theme';

export * from './theme';
export * from './icons';
export * from './components';
export { Text };

/** Page wrapper: safe area, paper (or asphalt when dark) background, optional scroll, optional pinned footer. */
export function Screen(props: { children: ReactNode; scroll?: boolean; dark?: boolean; footer?: ReactNode; testID?: string; contentStyle?: StyleProp<ViewStyle> }) {
  const bg = props.dark ? colors.asphalt : colors.paper;
  const body = props.scroll
    ? <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.content, props.contentStyle]} keyboardShouldPersistTaps="handled">{props.children}</ScrollView>
    : <View style={[styles.content, { flex: 1 }, props.contentStyle]}>{props.children}</View>;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }} testID={props.testID}>
      <View style={styles.column}>
        {body}
        {props.footer ? <View style={[styles.footer, { borderTopColor: props.dark ? colors.asphaltSoft : colors.line }]}>{props.footer}</View> : null}
      </View>
    </SafeAreaView>
  );
}

/**
 * variant: primary = lane yellow, secondary = outlined, ghost = text only, dark = asphalt.
 * Always >= 48dp tall. Optional `icon` (decorative) and `onDark` for use on asphalt panels.
 */
export function Button(props: {
  label: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'ghost' | 'dark';
  disabled?: boolean; loading?: boolean; testID?: string; accessibilityLabel?: string; accessibilityHint?: string;
  icon?: IconName; onDark?: boolean; compact?: boolean;
}) {
  const { variant = 'primary', disabled, loading, onDark } = props;
  const inactive = !!disabled || !!loading;
  const bg = variant === 'primary' ? colors.lane : variant === 'dark' ? colors.asphalt : 'transparent';
  const fg = variant === 'dark' || (onDark && (variant === 'secondary' || variant === 'ghost')) ? colors.onDark : colors.asphalt;
  const border = variant === 'primary' ? colors.asphalt : variant === 'secondary' ? (onDark ? colors.onDark : colors.asphalt) : 'transparent';
  return (
    <Pressable
      testID={props.testID}
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel ?? props.label}
      accessibilityHint={props.accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: !!loading }}
      aria-disabled={inactive}
      aria-busy={!!loading}
      disabled={inactive}
      onPress={props.onPress}
      style={({ pressed }) => [styles.button, props.compact && styles.buttonCompact, { backgroundColor: bg, borderColor: border },
        variant === 'primary' && { borderBottomWidth: 4 },
        variant === 'ghost' && { borderWidth: 0 },
        inactive && { opacity: 0.5 }, pressed && { opacity: 0.85, transform: [{ translateY: 1 }] }]}
    >
      {props.icon ? <Icon name={props.icon} size={20} color={fg} /> : null}
      <Text variant="bodyStrong" color={fg} center style={variant === 'ghost' ? { textDecorationLine: 'underline' } : undefined}>
        {loading ? 'Please wait…' : props.label}
      </Text>
    </Pressable>
  );
}

export function Card(props: { children: ReactNode; dark?: boolean; style?: StyleProp<ViewStyle>; testID?: string }) {
  return <View testID={props.testID} style={[styles.card, props.dark && { backgroundColor: colors.asphalt, borderColor: colors.asphalt }, props.style]}>{props.children}</View>;
}

/** Selectable row (radio or checkbox semantics) for quiz-style choices in onboarding and the paywall plan picker. */
export function OptionRow(props: {
  label: string; description?: string; selected: boolean; onPress: () => void;
  kind?: 'radio' | 'checkbox'; trailing?: ReactNode; testID?: string;
}) {
  const { kind = 'radio', selected } = props;
  return (
    <Pressable
      testID={props.testID}
      accessibilityRole={kind}
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      accessibilityLabel={props.description ? `${props.label}. ${props.description}` : props.label}
      onPress={props.onPress}
      style={({ pressed }) => [styles.option, selected && styles.optionSelected, pressed && { opacity: 0.85 }]}
    >
      <View style={[styles.mark, kind === 'radio' && { borderRadius: radius.pill }, selected && { backgroundColor: colors.lane }]}>
        {selected ? (kind === 'radio' ? <View style={styles.radioDot} /> : <Icon name="check" size={14} strokeWidth={3} />) : null}
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{props.label}</Text>
        {props.description ? <Text variant="small" color={colors.muted}>{props.description}</Text> : null}
      </View>
      {props.trailing}
    </Pressable>
  );
}

/** Dashed lane-line progress: `total` dashes, the first `done` filled. Announces "x of y". */
export function LaneProgress(props: { done: number; total: number; dark?: boolean; label?: string }) {
  const max = Math.max(1, Math.min(props.total, 30));
  const filled = props.total === 0 ? 0 : Math.round((Math.min(props.done, props.total) / props.total) * max);
  const text = `${props.done} of ${props.total}`;
  return (
    <View
      accessible accessibilityRole="progressbar"
      accessibilityLabel={props.label ?? 'Progress'}
      accessibilityValue={{ min: 0, max: props.total, now: props.done, text }}
      aria-valuemin={0} aria-valuemax={props.total} aria-valuenow={props.done} aria-valuetext={text}
      style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}
    >
      {Array.from({ length: max }, (_, i) => (
        <View
          key={i}
          style={{
            flex: 1, height: 8, borderRadius: 1,
            backgroundColor: i < filled ? colors.lane : props.dark ? colors.asphaltSoft : colors.line,
            // the filled part is also taller, so progress is not shown by colour alone
            transform: [{ scaleY: i < filled ? 1 : 0.5 }],
          }}
        />
      ))}
    </View>
  );
}

/**
 * One question with its choices. Before `revealed`: choices are selectable. After: the correct
 * choice is marked (icon/text, not colour alone), the chosen wrong one is marked, and the
 * explanation + source are shown when `showExplanation` (default true). `extra` renders under
 * the explanation (e.g. the AI "explain this differently" block).
 */
export function QuestionCard(props: {
  question: Question; chosenIndex: number | null; revealed: boolean;
  onChoose: (index: number) => void; showExplanation?: boolean; extra?: ReactNode;
}) {
  const { question, chosenIndex, revealed, showExplanation = true } = props;
  const right = chosenIndex === question.answerIndex;
  return (
    <View style={{ gap: space.lg }}>
      <Text variant="heading" accessibilityRole="header" testID="question-prompt" style={{ fontSize: 20, lineHeight: 27 }}>{question.prompt}</Text>
      <View accessibilityRole="radiogroup" style={{ gap: space.sm }}>
        {question.choices.map((choice, i) => {
          const letter = String.fromCharCode(65 + i);
          const isAnswer = i === question.answerIndex;
          const isChosen = i === chosenIndex;
          const state = !revealed ? (isChosen ? 'chosen' : 'idle') : isAnswer ? 'correct' : isChosen ? 'wrong' : 'idle';
          const suffix = state === 'correct' ? (isChosen ? ', your answer, correct' : ', correct answer')
            : state === 'wrong' ? ', your answer, incorrect' : '';
          const tileBg = state === 'correct' ? colors.go : state === 'wrong' ? colors.stop : state === 'chosen' ? colors.lane : colors.paper;
          const tileFg = state === 'correct' || state === 'wrong' ? colors.onDark : colors.asphalt;
          return (
            <Pressable
              key={i}
              testID={`choice-${i}`}
              accessibilityRole="radio"
              accessibilityState={{ checked: isChosen, disabled: revealed }}
              aria-checked={isChosen}
              aria-disabled={revealed}
              accessibilityLabel={`${letter}. ${choice}${suffix}`}
              disabled={revealed}
              onPress={() => props.onChoose(i)}
              style={({ pressed }) => [styles.option,
                state === 'chosen' && styles.optionSelected,
                state === 'correct' && { borderColor: colors.go, backgroundColor: colors.goTint, borderWidth: 2 },
                state === 'wrong' && { borderColor: colors.stop, backgroundColor: colors.stopTint, borderWidth: 2 },
                revealed && state === 'idle' && { opacity: 0.75 },
                pressed && { opacity: 0.85 }]}
            >
              <View style={[styles.letterTile, { backgroundColor: tileBg, borderColor: state === 'idle' ? colors.edge : tileBg }]}>
                {state === 'correct' ? <Icon name="check" size={18} color={colors.onDark} strokeWidth={3} />
                  : state === 'wrong' ? <Icon name="cross" size={18} color={colors.onDark} strokeWidth={3} />
                    : <Text variant="label" color={tileFg} style={{ letterSpacing: 0 }}>{letter}</Text>}
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text>{choice}</Text>
                {state === 'correct' ? <Text variant="label" color={colors.go}>{isChosen ? 'Your answer · correct' : 'Correct answer'}</Text> : null}
                {state === 'wrong' ? <Text variant="label" color={colors.stop}>Your answer</Text> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
      {revealed && showExplanation ? (
        <View testID="explanation" style={[styles.explain, { borderLeftColor: right ? colors.go : colors.stop }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <Icon name={right ? 'check' : 'cross'} size={18} color={right ? colors.go : colors.stop} strokeWidth={3} />
            <Text variant="label" color={right ? colors.go : colors.stop} accessibilityRole="alert" accessibilityLiveRegion="polite">
              {right ? 'Correct' : chosenIndex === null ? 'Not answered' : 'Not quite'}
            </Text>
          </View>
          <Text style={{ marginTop: space.sm }}>{question.explanation}</Text>
          <Text variant="small" color={colors.muted} style={{ marginTop: space.sm }}>Source: {question.source}</Text>
          {props.extra}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  column: { flex: 1, width: '100%', maxWidth: 600, alignSelf: 'center' },
  content: { padding: space.xl, gap: space.lg, paddingBottom: space.xxl },
  footer: { padding: space.xl, paddingTop: space.md, gap: space.sm, borderTopWidth: 1 },
  button: {
    minHeight: TOUCH + 4, borderRadius: radius.md, borderWidth: 2, flexDirection: 'row', gap: space.sm,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xl, paddingVertical: space.sm,
  },
  buttonCompact: { minHeight: TOUCH, paddingHorizontal: space.lg },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: space.lg },
  option: {
    minHeight: TOUCH + 8, flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.edge, backgroundColor: colors.surface,
  },
  optionSelected: { borderColor: colors.asphalt, borderWidth: 2, backgroundColor: colors.surface },
  mark: { width: 22, height: 22, borderRadius: radius.sm, borderWidth: 2, borderColor: colors.asphalt, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.asphalt },
  letterTile: { minWidth: 32, minHeight: 32, paddingHorizontal: 4, borderRadius: radius.sm, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  explain: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderLeftWidth: 6, borderRadius: radius.md, padding: space.lg },
});
