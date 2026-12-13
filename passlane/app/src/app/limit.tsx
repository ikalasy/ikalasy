/**
 * The honest daily-limit screen (SPEC.md "Limits"): what the limit is, when it resets (midnight,
 * local time) and what removes it (Pro only). Answered questions stay reviewable; progress is
 * never deleted. No ads here.
 */
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useBilling } from '../billing';
import { freePracticeTestsLeft, studyCapCopy, studyCapLeft } from '../domain/limits';
import { paywallHref } from '../features/study/helpers';
import { useApp } from '../state/AppStore';
import { Button, Card, colors, Icon, Screen, SignPanel, space, Text } from '../ui';

export default function LimitScreen() {
  const { ready, progress, today } = useApp();
  const billing = useBilling();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  if (!ready || !billing.ready) return <Screen testID="limit-screen"><View /></Screen>;

  const left = studyCapLeft({ tier: billing.tier, count: progress.studyCount, today });
  const back = () => router.replace('/(tabs)');

  if (left === null || left > 0) {
    return (
      <Screen testID="limit-screen" footer={<Button label="Back to Today" testID="limit-back" onPress={back} />}>
        <Text variant="title" accessibilityRole="header">You can keep studying</Text>
        <Text testID="limit-open">
          {left === null ? 'PassLane Pro has no daily study limit.' : `${left} study questions are left today.`}
        </Text>
      </Screen>
    );
  }

  const copy = studyCapCopy({ tier: billing.tier, count: progress.studyCount, now, freeTestsLeft: freePracticeTestsLeft(progress.freePracticeTestsUsed) });
  return (
    <Screen
      scroll
      testID="limit-screen"
      footer={
        <View style={{ gap: space.sm }}>
          <Button label="See PassLane Pro" testID="limit-pro" onPress={() => router.push(paywallHref('dailyCap'))} />
          <Button label="Back to Today" variant="secondary" testID="limit-back" onPress={back} />
        </View>
      }
    >
      <SignPanel tone="lane" testID="limit-panel">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Icon name="clock" size={20} color={colors.asphalt} />
          <Text variant="label" color={colors.asphalt}>Daily limit</Text>
        </View>
        <Text variant="title" accessibilityRole="header" color={colors.asphalt}>{copy.title}</Text>
        <Text color={colors.asphalt} testID="limit-what">{copy.limit}</Text>
      </SignPanel>
      <Card style={{ gap: space.sm }}>
        <Text variant="bodyStrong">When it resets</Text>
        <Text testID="limit-reset">{copy.reset}</Text>
      </Card>
      <Card style={{ gap: space.sm }}>
        <Text variant="bodyStrong">What removes it</Text>
        <Text testID="limit-remove">{copy.remove}</Text>
      </Card>
      <Card style={{ gap: space.sm }}>
        <Text variant="bodyStrong">Your progress is safe</Text>
        <Text testID="limit-keep">{copy.keep}</Text>
        <Button label="See your progress" variant="secondary" testID="limit-progress" onPress={() => router.replace('/(tabs)/progress')} />
      </Card>
    </Screen>
  );
}
