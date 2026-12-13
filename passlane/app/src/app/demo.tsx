import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useApp } from '../state/AppStore';
import { getFreePack } from '../content';
import { buildDemo } from '../domain/session';
import { daysUntilTest, recommendedPackIds } from '../domain/plan';
import { Button, Card, colors, LaneProgress, QuestionCard, Screen, space, Text } from '../ui';
import { daysToTestLine, goalLine } from '../features/onboarding/quiz';
import { StepHeading } from '../features/onboarding/components';

const DEMO_COUNT = 3;

export default function DemoScreen() {
  const router = useRouter();
  const { progress, packs, today } = useApp();
  const questions = useMemo(() => buildDemo(getFreePack(), DEMO_COUNT), []);
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [showPlan, setShowPlan] = useState(questions.length === 0);

  const profile = progress.profile;
  const planPacks = useMemo(() => {
    const ids = recommendedPackIds(profile, packs);
    return ids.map((id) => packs.find((p) => p.packId === id)).filter((p): p is NonNullable<typeof p> => !!p);
  }, [profile, packs]);
  const days = daysUntilTest(profile, today);
  const goal = profile?.dailyGoal ?? 10;

  const question = questions[index];
  const revealed = chosen !== null;
  const isLast = index >= questions.length - 1;

  // Demo answers are deliberately not recorded (no answerQuestion call).
  const choose = (i: number) => {
    if (revealed || !question) return;
    setChosen(i);
    if (i === question.answerIndex) setCorrectCount((c) => c + 1);
  };
  const next = () => {
    if (isLast) { setShowPlan(true); return; }
    setIndex(index + 1);
    setChosen(null);
  };
  const toPaywall = () => router.replace('/paywall?from=onboarding');

  if (showPlan) {
    return (
      <Screen
        scroll
        testID="demo-screen"
        footer={<Button label="Continue" onPress={toPaywall} testID="demo-continue" />}
      >
        <StepHeading
          eyebrow="Your plan"
          title="Here is how you will prepare"
          subtitle={questions.length > 0 ? `You got ${correctCount} of ${questions.length} warm-up questions right. Every answer comes with an explanation like these.` : undefined}
        />
        <Card>
          <Text variant="label" color={colors.muted}>What to study</Text>
          <View style={{ gap: space.xs, marginTop: space.sm }} accessibilityRole="list">
            {planPacks.map((p) => (
              <Text key={p.packId}>{`- ${p.title}${p.free ? ' (free)' : ' (Full Unlock or Pro)'}`}</Text>
            ))}
          </View>
        </Card>
        <Card>
          <Text variant="label" color={colors.muted}>Test date</Text>
          <Text style={{ marginTop: space.xs }}>{daysToTestLine(days)}</Text>
        </Card>
        <Card>
          <Text variant="label" color={colors.muted}>Daily goal</Text>
          <Text style={{ marginTop: space.xs }}>{goalLine(goal)}</Text>
        </Card>
        <Text color={colors.muted}>
          {"Missed questions come back until you know them, and your readiness score shows how you are doing per topic. Practice until you're ready."}
        </Text>
      </Screen>
    );
  }

  return (
    <Screen
      scroll
      testID="demo-screen"
      footer={
        <Button
          label={isLast ? 'See my plan' : 'Next question'}
          onPress={next}
          disabled={!revealed}
          testID="demo-next"
          accessibilityHint={revealed ? undefined : 'Answer the question first'}
        />
      }
    >
      <View style={{ gap: space.sm }}>
        <Text variant="label" color={colors.muted}>{`Try it: question ${index + 1} of ${questions.length}`}</Text>
        <LaneProgress done={index + (revealed ? 1 : 0)} total={questions.length} label="Warm-up progress" />
      </View>
      {question ? (
        <QuestionCard question={question} chosenIndex={chosen} revealed={revealed} onChoose={choose} />
      ) : null}
    </Screen>
  );
}
