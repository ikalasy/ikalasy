/**
 * PassLane UI primitives. Component names and props are a CONTRACT (Worker 3 builds onboarding,
 * demo and paywall with them). These are plain first versions written by the lead; Worker 4 owns
 * this folder and restyles/extends them (may split into files, re-exported from here) but must
 * keep the exported names and props working.
 */
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text as RNText, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Question } from '../domain/types';
import { colors, radius, space, TOUCH, type, type TypeVariant } from './theme';

export * from './theme';

export function Text(props: {
  variant?: TypeVariant; color?: string; center?: boolean; style?: StyleProp<TextStyle>;
  children: ReactNode; accessibilityRole?: 'header' | 'text' | 'alert'; testID?: string; numberOfLines?: number;
}) {
  const { variant = 'body', color = colors.asphalt, center, style, children, ...rest } = props;
  return <RNText {...rest} style={[type[variant], { color }, center && { textAlign: 'center' }, style]}>{children}</RNText>;
}

/** Page wrapper: safe area, paper (or asphalt when dark) background, optional scroll, optional pinned footer. */
export function Screen(props: { children: ReactNode; scroll?: boolean; dark?: boolean; footer?: ReactNode; testID?: string; contentStyle?: StyleProp<ViewStyle> }) {
  const bg = props.dark ? colors.asphalt : colors.paper;
  const body = props.scroll
    ? <ScrollView contentContainerStyle={[styles.content, props.contentStyle]} keyboardShouldPersistTaps="handled">{props.children}</ScrollView>
    : <View style={[styles.content, { flex: 1 }, props.contentStyle]}>{props.children}</View>;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }} testID={props.testID}>
      <View style={styles.column}>
        {body}
        {props.footer ? <View style={styles.footer}>{props.footer}</View> : null}
      </View>
    </SafeAreaView>
  );
}

/** variant: primary = lane yellow, secondary = outlined, ghost = text only, dark = asphalt. Always >= 48dp tall. */
export function Button(props: {
  label: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'ghost' | 'dark';
  disabled?: boolean; loading?: boolean; testID?: string; accessibilityLabel?: string; accessibilityHint?: string;
}) {
  const { variant = 'primary', disabled, loading } = props;
  const bg = variant === 'primary' ? colors.lane : variant === 'dark' ? colors.asphalt : 'transparent';
  const fg = variant === 'dark' ? colors.onDark : colors.asphalt;
  return (
    <Pressable
      testID={props.testID}
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel ?? props.label}
      accessibilityHint={props.accessibilityHint}
      accessibilityState={{ disabled: !!disabled || !!loading, busy: !!loading }}
      disabled={disabled || loading}
      onPress={props.onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: bg },
        variant === 'secondary' && { borderWidth: 2, borderColor: colors.asphalt },
        (disabled || loading) && { opacity: 0.45 }, pressed && { opacity: 0.8 }]}
    >
      <Text variant="bodyStrong" color={fg}>{loading ? 'Please wait…' : props.label}</Text>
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
      accessibilityLabel={props.description ? `${props.label}. ${props.description}` : props.label}
      onPress={props.onPress}
      style={[styles.option, selected && { borderColor: colors.asphalt, backgroundColor: colors.surface, borderWidth: 2 }]}
    >
      <View style={[styles.mark, kind === 'radio' && { borderRadius: radius.pill }, selected && { backgroundColor: colors.lane }]} />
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
  const max = Math.min(props.total, 30);
  const filled = props.total === 0 ? 0 : Math.round((props.done / props.total) * max);
  return (
    <View
      accessible accessibilityRole="progressbar"
      accessibilityLabel={props.label ?? 'Progress'}
      accessibilityValue={{ min: 0, max: props.total, now: props.done, text: `${props.done} of ${props.total}` }}
      style={{ flexDirection: 'row', gap: 4 }}
    >
      {Array.from({ length: max }, (_, i) => (
        <View key={i} style={{ flex: 1, height: 6, borderRadius: 2, backgroundColor: i < filled ? colors.lane : props.dark ? colors.asphaltSoft : colors.line }} />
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
  return (
    <View style={{ gap: space.md }}>
      <Text variant="heading" accessibilityRole="header" testID="question-prompt">{question.prompt}</Text>
      <View accessibilityRole="radiogroup" style={{ gap: space.sm }}>
        {question.choices.map((choice, i) => {
          const isAnswer = i === question.answerIndex;
          const isChosen = i === chosenIndex;
          const state = !revealed ? (isChosen ? 'chosen' : 'idle') : isAnswer ? 'correct' : isChosen ? 'wrong' : 'idle';
          const suffix = state === 'correct' ? ' — correct answer' : state === 'wrong' ? ' — your answer, incorrect' : '';
          return (
            <Pressable
              key={i}
              testID={`choice-${i}`}
              accessibilityRole="radio"
              accessibilityState={{ checked: isChosen, disabled: revealed }}
              accessibilityLabel={`${String.fromCharCode(65 + i)}. ${choice}${suffix}`}
              disabled={revealed}
              onPress={() => props.onChoose(i)}
              style={[styles.option,
                state === 'chosen' && { borderColor: colors.asphalt, borderWidth: 2 },
                state === 'correct' && { borderColor: colors.go, backgroundColor: colors.goTint, borderWidth: 2 },
                state === 'wrong' && { borderColor: colors.stop, backgroundColor: colors.stopTint, borderWidth: 2 }]}
            >
              <Text variant="label" color={colors.muted}>{String.fromCharCode(65 + i)}</Text>
              <Text style={{ flex: 1 }}>{choice}</Text>
              {state === 'correct' ? <Text variant="bodyStrong" color={colors.go}>✓</Text> : null}
              {state === 'wrong' ? <Text variant="bodyStrong" color={colors.stop}>✕</Text> : null}
            </Pressable>
          );
        })}
      </View>
      {revealed && showExplanation ? (
        <Card testID="explanation">
          <Text variant="label" color={chosenIndex === question.answerIndex ? colors.go : colors.stop} accessibilityRole="alert">
            {chosenIndex === question.answerIndex ? 'Correct' : chosenIndex === null ? 'Not answered' : 'Not quite'}
          </Text>
          <Text style={{ marginTop: space.xs }}>{question.explanation}</Text>
          <Text variant="small" color={colors.muted} style={{ marginTop: space.sm }}>Source: {question.source}</Text>
          {props.extra}
        </Card>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  column: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' },
  content: { padding: space.xl, gap: space.lg },
  footer: { padding: space.xl, paddingTop: space.md, gap: space.sm },
  button: { minHeight: TOUCH + 4, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xl },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: space.lg },
  option: { minHeight: TOUCH + 8, flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  mark: { width: 20, height: 20, borderRadius: 4, borderWidth: 2, borderColor: colors.asphalt },
});
