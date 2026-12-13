import { router } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';
import { AdBanner } from '../../ads';
import { useBilling } from '../../billing';
import { getFreePack } from '../../content';
import { canAccess, DAILY_STUDY_CAP, studyPacks } from '../../domain/gating';
import { studyAnsweredToday, studyCapLeft } from '../../domain/limits';
import { daysUntilTest, recommendedPackIds } from '../../domain/plan';
import { bandLabel, packReadiness } from '../../domain/readiness';
import { countDue, countMissed } from '../../domain/session';
import { viewStreak } from '../../domain/streak';
import { gateHref, plural, sessionHref, streakCaption, studyCapLabel, testDateLabel } from '../../features/study/helpers';
import { useApp } from '../../state/AppStore';
import {
  Button, Card, colors, InlineNote, LaneProgress, MileMarker, NavRow, ReadinessLane, Screen, SectionLabel, SignPanel, space, Tag, Text,
} from '../../ui';

export default function TodayScreen() {
  const { ready, progress, packs, today } = useApp();
  const billing = useBilling();
  const tier = billing.tier;

  const data = useMemo(() => {
    if (!ready) return null;
    const profile = progress.profile;
    const selectedIds = recommendedPackIds(profile, packs);
    const myPacks = packs.filter((p) => selectedIds.includes(p.packId));
    const study = studyPacks({ packs, selectedPackIds: selectedIds, tier });
    return {
      streak: viewStreak(progress.streak, today),
      days: daysUntilTest(profile, today),
      goal: profile?.dailyGoal ?? 10,
      answeredToday: progress.dayLog[today]?.answered ?? 0,
      missed: countMissed(packs, progress.cards),
      due: countDue(study, progress.cards, today),
      readiness: myPacks.map((p) => ({ pack: p, r: packReadiness(p, progress.cards) })),
    };
  }, [ready, progress, packs, today, tier]);

  if (!data) return <Screen><View /></Screen>;

  const gate = { pack: getFreePack(), tier, freePracticeTestsUsed: progress.freePracticeTestsUsed, studyAnsweredToday: studyAnsweredToday(progress.studyCount, today) };
  const reviewAccess = canAccess({ feature: 'missedReview', ...gate });
  const dailyAccess = canAccess({ feature: 'dailySession', ...gate });
  const capLeft = studyCapLeft({ tier, count: progress.studyCount, today });
  const capLine = studyCapLabel(capLeft, DAILY_STUDY_CAP);
  const goalMet = data.answeredToday >= data.goal;

  return (
    <Screen scroll testID="today-screen">
      <View style={{ gap: 2 }}>
        <Text variant="label" color={colors.laneDeep}>PassLane · Today</Text>
        <Text variant="display" accessibilityRole="header">Today</Text>
      </View>

      <SignPanel testID="streak-panel">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          <MileMarker value={data.streak.current} testID="streak-badge" />
          <View style={{ flex: 1, gap: space.xs }}>
            <Text variant="label" color={colors.onDarkMuted}>Test date</Text>
            {data.days !== null && data.days > 1 ? (
              <Text variant="numeral" color={colors.lane} accessibilityLabel={testDateLabel(data.days)}>{`${data.days} days`}</Text>
            ) : (
              <Text variant="heading" color={colors.lane}>{testDateLabel(data.days)}</Text>
            )}
            {data.days !== null && data.days > 1 ? <Text variant="small" color={colors.onDarkMuted}>until your test</Text> : null}
            <Text variant="small" color={colors.onDarkMuted}>{`Longest streak: ${plural(data.streak.longest, 'day', 'days')}`}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.sm }}>
          {data.streak.freezeCoveringGap ? <Tag label="Freeze used" icon="freeze" tone="lane" /> : null}
          <Text variant="small" color={colors.onDark} style={{ flex: 1 }} testID="streak-caption">{streakCaption(data.streak)}</Text>
        </View>
      </SignPanel>

      <Card style={{ gap: space.md }}>
        <SectionLabel>{"Today's goal"}</SectionLabel>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm, flexWrap: 'wrap' }}>
          <Text variant="numeral">{`${Math.min(data.answeredToday, 999)}`}</Text>
          <Text color={colors.muted}>{`of ${data.goal} questions answered`}</Text>
        </View>
        <LaneProgress done={Math.min(data.answeredToday, data.goal)} total={data.goal} label="Today's goal" />
        <Text variant="small" color={colors.muted}>
          {goalMet
            ? 'Goal met for today. Another session is extra practice.'
            : `About ${plural(Math.max(1, Math.round(data.goal * 0.25)), 'minute', 'minutes')} with an explanation after every answer.`}
          {data.due > 0 ? ` ${plural(data.due, 'review is', 'reviews are')} due today.` : ''}
        </Text>
        {capLine ? <InlineNote tone={capLeft === 0 ? 'stop' : 'info'} icon="clock" testID="study-cap-note">{capLine}</InlineNote> : null}
        <Button
          label={dailyAccess.allowed ? "Start today's session" : 'Daily limit reached'}
          icon={dailyAccess.allowed ? 'arrow' : 'clock'}
          testID="start-daily"
          accessibilityHint={dailyAccess.allowed ? undefined : 'Opens the daily limit screen: when it resets and what removes it.'}
          onPress={() => router.push(dailyAccess.allowed ? sessionHref('daily') : gateHref('dailySession', dailyAccess.reason ?? 'dailyCap'))}
        />
      </Card>

      <Card style={{ paddingVertical: 0, paddingHorizontal: 0, overflow: 'hidden' }}>
        <View style={{ padding: space.lg, paddingBottom: space.sm }}>
          <SectionLabel>Missed questions</SectionLabel>
        </View>
        <NavRow
          testID="start-review"
          icon="flag"
          title="Review missed"
          detail={data.missed > 0 ? `${plural(data.missed, 'missed question', 'missed questions')} waiting` : 'Nothing missed right now'}
          trailing={reviewAccess.allowed ? undefined : <Tag label={reviewAccess.reason === 'dailyCap' ? 'Limit' : 'Full Unlock'} icon="lock" tone="lane" />}
          accessibilityHint={reviewAccess.allowed ? undefined : reviewAccess.reason === 'dailyCap' ? 'Daily study limit reached. Opens the daily limit screen.' : 'Included with Full Unlock. Opens the upgrade screen.'}
          onPress={() => router.push(reviewAccess.allowed ? sessionHref('review') : gateHref('missedReview', reviewAccess.reason ?? 'unlockFeature'))}
        />
      </Card>

      <View style={{ gap: space.md }}>
        <SectionLabel>Readiness</SectionLabel>
        {data.readiness.length === 0 ? <Text color={colors.muted}>Finish onboarding to see your packs.</Text> : null}
        {data.readiness.map(({ pack, r }) => (
          <ReadinessLane key={pack.packId} title={pack.title} readiness={r} bandText={bandLabel(r.band)} testID={`readiness-${pack.packId}`} />
        ))}
        <Text variant="small" color={colors.muted}>
          Readiness estimates how well you know the questions you have practised. It is not a prediction of your test result.
        </Text>
      </View>

      <AdBanner placement="today" />
    </Screen>
  );
}
