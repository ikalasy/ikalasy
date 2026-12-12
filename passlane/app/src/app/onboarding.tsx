import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useApp } from '../state/AppStore';
import { addDays } from '../domain/dates';
import type { Endorsement } from '../domain/types';
import { Button, colors, LaneProgress, Screen, space, Text } from '../ui';
import {
  buildProfile, canContinue, CLASS_OPTIONS, DATE_OPTIONS, ENDORSEMENT_OPTIONS, GOAL_OPTIONS,
  INITIAL_ANSWERS, QUIZ_STEPS, toggleEndorsement, type QuizAnswers,
} from '../features/onboarding/quiz';
import { ChoiceRow, Note, StepHeading } from '../features/onboarding/components';

export default function OnboardingScreen() {
  const router = useRouter();
  const { today, actions } = useApp();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<QuizAnswers>(INITIAL_ANSWERS);
  const [endorsementNote, setEndorsementNote] = useState<string | null>(null);

  const last = step === QUIZ_STEPS - 1;
  const ok = canContinue(step, answers);

  const next = () => {
    if (!ok) return;
    if (!last) { setStep(step + 1); return; }
    actions.completeOnboarding(buildProfile(answers, today, addDays));
    router.replace('/demo');
  };
  const back = () => { if (step > 0) setStep(step - 1); };

  const onEndorsement = (e: Endorsement) => {
    const r = toggleEndorsement(answers.endorsements, e);
    setAnswers({ ...answers, endorsements: r.next });
    if (r.autoAddedP) setEndorsementNote('A school bus endorsement also needs the passenger (P) endorsement, so we selected P as well.');
    else if (r.blocked) setEndorsementNote('P stays selected because the school bus (S) endorsement needs it. Remove S first to remove P.');
    else setEndorsementNote(null);
  };

  return (
    <Screen
      scroll
      testID="onboarding-screen"
      footer={
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {step > 0 ? (
            <View style={{ flex: 1 }}>
              <Button label="Back" variant="secondary" onPress={back} testID="onboarding-back" accessibilityHint="Go to the previous question" />
            </View>
          ) : null}
          <View style={{ flex: 2 }}>
            <Button
              label={last ? 'See my plan' : 'Continue'}
              onPress={next}
              disabled={!ok}
              testID="onboarding-next"
              accessibilityHint={ok ? undefined : 'Choose an option first'}
            />
          </View>
        </View>
      }
    >
      <View style={{ gap: space.sm }}>
        <Text variant="label" color={colors.muted}>{`Step ${step + 1} of ${QUIZ_STEPS}`}</Text>
        <LaneProgress done={step + 1} total={QUIZ_STEPS} label="Setup progress" />
      </View>

      {step === 0 ? (
        <View style={{ gap: space.md }}>
          <StepHeading title="Which licence are you going for?" subtitle="This decides which tests you need to study for." />
          {CLASS_OPTIONS.map((c) => (
            <ChoiceRow
              key={c.id}
              testID={`class-${c.id}`}
              label={c.label}
              description={c.description}
              selected={answers.licenceClass === c.id}
              onPress={() => setAnswers({ ...answers, licenceClass: c.id })}
            />
          ))}
        </View>
      ) : null}

      {step === 1 ? (
        <View style={{ gap: space.md }}>
          <StepHeading title="Any endorsements?" subtitle="Optional. Pick any you plan to test for, or continue without." />
          {ENDORSEMENT_OPTIONS.map((e) => (
            <ChoiceRow
              key={e.id}
              kind="checkbox"
              testID={`endorsement-${e.id}`}
              label={e.label}
              description={e.description}
              selected={answers.endorsements.includes(e.id)}
              onPress={() => onEndorsement(e.id)}
            />
          ))}
          {endorsementNote ? <Note alert testID="endorsement-note">{endorsementNote}</Note> : null}
        </View>
      ) : null}

      {step === 2 ? (
        <View style={{ gap: space.md }}>
          <StepHeading title="When is your knowledge test?" subtitle="A rough date is fine. You can change it later." />
          {DATE_OPTIONS.map((d) => (
            <ChoiceRow
              key={d.id}
              testID={`date-${d.id}`}
              label={d.label}
              selected={answers.date === d.id}
              onPress={() => setAnswers({ ...answers, date: d.id })}
            />
          ))}
        </View>
      ) : null}

      {step === 3 ? (
        <View style={{ gap: space.md }}>
          <StepHeading title="How much each day?" subtitle="Small and steady works. You can change this any time." />
          {GOAL_OPTIONS.map((g) => (
            <ChoiceRow
              key={g.goal}
              testID={`goal-${g.goal}`}
              label={g.label}
              description={g.description}
              selected={answers.dailyGoal === g.goal}
              onPress={() => setAnswers({ ...answers, dailyGoal: g.goal })}
            />
          ))}
        </View>
      ) : null}
    </Screen>
  );
}
