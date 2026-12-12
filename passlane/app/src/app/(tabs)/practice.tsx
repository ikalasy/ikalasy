import { router } from 'expo-router';
import { View } from 'react-native';
import { useBilling } from '../../billing';
import { canAccess, FREE_PRACTICE_TEST_LIMIT } from '../../domain/gating';
import { recommendedPackIds } from '../../domain/plan';
import { bandLabel, packReadiness, topicReadiness } from '../../domain/readiness';
import { examTimeLimitSeconds } from '../../domain/session';
import type { Feature, Pack } from '../../domain/types';
import { freeTestLabel, paywallHref, sessionHref, type RunnerMode } from '../../features/study/helpers';
import { useApp } from '../../state/AppStore';
import {
  Button, Card, colors, Icon, InlineNote, LaneDivider, NavRow, ReadinessLane, Screen, SectionLabel, space, Tag, Text,
} from '../../ui';

export default function PracticeScreen() {
  const { ready, progress, packs } = useApp();
  const { isPlus } = useBilling();
  if (!ready) return <Screen><View /></Screen>;

  const mine = new Set(recommendedPackIds(progress.profile, packs));
  const ordered = [...packs].sort((a, b) => Number(mine.has(b.packId)) - Number(mine.has(a.packId)));
  const used = progress.freePracticeTestsUsed;

  const open = (feature: Feature, pack: Pack, mode: RunnerMode, topicId?: string) => {
    const d = canAccess({ feature, pack, isPlus, freePracticeTestsUsed: used });
    router.push(d.allowed ? sessionHref(mode, pack.packId, topicId) : paywallHref(feature));
  };

  return (
    <Screen scroll testID="practice-screen">
      <View style={{ gap: 2 }}>
        <Text variant="label" color={colors.laneDeep}>Tests and topics</Text>
        <Text variant="display" accessibilityRole="header">Practice</Text>
      </View>
      {!isPlus ? (
        <InlineNote tone="info" icon="test" testID="free-test-note">{freeTestLabel(used, FREE_PRACTICE_TEST_LIMIT)}</InlineNote>
      ) : null}

      {ordered.map((pack) => {
        const locked = !pack.free && !isPlus;
        const r = packReadiness(pack, progress.cards);
        const minutes = Math.round(examTimeLimitSeconds(Math.min(pack.examQuestionCount, pack.questions.length)) / 60);
        const testCount = Math.min(pack.examQuestionCount, pack.questions.length);
        const practiceAccess = canAccess({ feature: 'practiceTest', pack, isPlus, freePracticeTestsUsed: used });
        const examAccess = canAccess({ feature: 'examSimulator', pack, isPlus, freePracticeTestsUsed: used });
        return (
          <Card key={pack.packId} testID={`pack-${pack.packId}`} style={{ gap: space.md, paddingHorizontal: 0, paddingBottom: 0, overflow: 'hidden' }}>
            <View style={{ paddingHorizontal: space.lg, gap: space.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.sm }}>
                <Text variant="title" accessibilityRole="header" style={{ flex: 1 }}>{pack.title}</Text>
                {locked ? <Tag label="Plus" icon="lock" tone="lane" /> : pack.free ? <Tag label="Free" tone="plain" /> : null}
              </View>
              <Text variant="small" color={colors.muted}>{pack.description}</Text>
              <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
                {mine.has(pack.packId) ? <Tag label="In your plan" icon="check" tone="go" /> : null}
                <Tag label={`${pack.questions.length} questions`} />
                <Tag label={`Pass mark ${Math.round(pack.passMark * 100)}%`} />
              </View>
              <ReadinessLane title="Readiness" readiness={r} bandText={bandLabel(r.band)} compact />
              {locked ? (
                <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
                  <Icon name="lock" size={16} color={colors.muted} />
                  <Text variant="small" color={colors.muted} style={{ flex: 1 }}>Locked. Included with PassLane Plus.</Text>
                </View>
              ) : null}
              <View style={{ gap: space.sm }}>
                <Button
                  label={`Practice test · ${testCount} questions`}
                  icon={practiceAccess.allowed ? 'test' : 'lock'}
                  variant="primary"
                  testID={`practice-${pack.packId}`}
                  accessibilityLabel={`Practice test, ${pack.title}, ${testCount} questions${practiceAccess.allowed ? '' : ', requires PassLane Plus'}`}
                  onPress={() => open('practiceTest', pack, 'practice')}
                />
                <Button
                  label={`Exam simulator · ${minutes} min`}
                  icon={examAccess.allowed ? 'clock' : 'lock'}
                  variant="secondary"
                  testID={`exam-${pack.packId}`}
                  accessibilityLabel={`Exam simulator, ${pack.title}, timed, ${minutes} minutes${examAccess.allowed ? '' : ', requires PassLane Plus'}`}
                  onPress={() => open('examSimulator', pack, 'exam')}
                />
              </View>
            </View>
            <View style={{ paddingHorizontal: space.lg }}>
              <LaneDivider />
            </View>
            <View style={{ paddingHorizontal: space.lg }}>
              <SectionLabel>Topics</SectionLabel>
            </View>
            <View>
              {pack.topics.map((topic) => {
                const tr = topicReadiness(pack, topic.id, progress.cards);
                const ta = canAccess({ feature: 'topicPractice', pack, isPlus, freePracticeTestsUsed: used });
                return (
                  <NavRow
                    key={topic.id}
                    testID={`topic-${pack.packId}-${topic.id}`}
                    title={topic.title}
                    detail={`${tr.score}% · ${bandLabel(tr.band)} · ${tr.seen} of ${tr.total} seen`}
                    accessibilityLabel={`${topic.title}. Readiness ${tr.score} percent, ${bandLabel(tr.band)}.${ta.allowed ? '' : ' Requires PassLane Plus.'}`}
                    trailing={ta.allowed ? undefined : <Icon name="lock" size={16} color={colors.muted} />}
                    onPress={() => open('topicPractice', pack, 'topic', topic.id)}
                  />
                );
              })}
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}
