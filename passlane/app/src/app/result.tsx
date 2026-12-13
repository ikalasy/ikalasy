import { Redirect, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View, type HostInstance } from 'react-native';
import { AdBanner, useAds } from '../ads';
import { useBilling } from '../billing';
import { findQuestion } from '../content';
import { countsTowardStudyCap, studyCapCopy, studyCapLeft } from '../domain/limits';
import { viewStreak } from '../domain/streak';
import type { Pack, SessionMode, SessionSummary } from '../domain/types';
import { outcomeMessage, ResultCard, shareResult } from '../features/share';
import { LIMIT_HREF, paywallHref, percent, resultVerdict } from '../features/study/helpers';
import { useApp } from '../state/AppStore';
import {
  Button, Card, colors, Icon, InlineNote, LaneDivider, Screen, SectionLabel, SignPanel, space, Tag, Text,
} from '../ui';

const KIND: Record<SessionMode, string> = {
  daily: "Today's session", practice: 'Practice test', exam: 'Exam simulator', review: 'Missed questions',
  topic: 'Topic practice', demo: 'Sample questions',
};

function topicTitle(packs: Pack[], topicId: string): string {
  for (const p of packs) {
    const t = p.topics.find((x) => x.id === topicId);
    if (t) return t.title;
  }
  return topicId;
}

function safeFind(id: string) {
  try { return findQuestion(id); } catch { return undefined; }
}

export default function ResultScreen() {
  const { lastResult, progress, today, packs, ready } = useApp();
  const { tier } = useBilling();
  if (!ready || !lastResult) return <Redirect href="/(tabs)" />;
  // The limit notice shows after a study session once today's study questions are used up.
  const capReached = countsTowardStudyCap(lastResult.mode) && studyCapLeft({ tier, count: progress.studyCount, today }) === 0;
  const cap = capReached ? studyCapCopy({ tier, count: progress.studyCount, now: new Date() }) : null;
  return <ResultView summary={lastResult} streak={viewStreak(progress.streak, today).current} packs={packs} cap={cap} />;
}

function ResultView(props: { summary: SessionSummary; streak: number; packs: Pack[]; cap: ReturnType<typeof studyCapCopy> | null }) {
  const { summary: s, streak, packs, cap } = props;
  const ads = useAds();
  // At most one interstitial, after a finished practice test or exam (policy in src/ads/policy.ts).
  useEffect(() => {
    ads.maybeShowInterstitial(s);
    // once per result
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.id]);
  const verdict = resultVerdict(s);
  const cardRef = useRef<HostInstance | null>(null);
  const [sharing, setSharing] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const wrong = s.answers.filter((a) => !a.correct);
  const kind = KIND[s.mode];

  const onShare = async () => {
    setSharing(true);
    setShareNote(null);
    const outcome = await shareResult({ correct: s.correct, total: s.total, title: s.title, streak, passed: s.passed, cardRef });
    setSharing(false);
    setShareNote(outcomeMessage(outcome));
  };

  const tone = verdict.passed === false ? 'paper' : verdict.passed === true ? 'lane' : 'asphalt';
  const fg = tone === 'asphalt' ? colors.onDark : colors.asphalt;
  const muted = tone === 'asphalt' ? colors.onDarkMuted : tone === 'lane' ? colors.asphalt : colors.muted;

  return (
    <Screen
      scroll
      testID="result-screen"
      footer={<Button label="Done" testID="result-done" onPress={() => router.replace('/(tabs)')} />}
    >
      <View style={{ gap: 2 }}>
        <Text variant="label" color={colors.laneDeep}>{kind}</Text>
        <Text variant="display" accessibilityRole="header">{s.title}</Text>
      </View>

      <SignPanel tone={tone} testID="result-verdict">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          {verdict.passed !== null ? <Icon name={verdict.passed ? 'check' : 'flag'} size={18} color={fg} strokeWidth={3} /> : null}
          <Text variant="label" color={fg}>{verdict.sign}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.md, flexWrap: 'wrap' }}>
          <Text variant="numeralXL" color={fg} accessibilityLabel={`${s.correct} of ${s.total} correct`}>{`${s.correct}/${s.total}`}</Text>
          <Text variant="heading" color={fg} style={{ marginBottom: space.sm }}>{`${percent(s.correct, s.total)}%`}</Text>
        </View>
        <Text variant="bodyStrong" color={fg} testID="result-headline">{verdict.headline}</Text>
        {verdict.detail ? <Text color={muted} testID="result-detail">{verdict.detail}</Text> : null}
      </SignPanel>

      {cap ? (
        <Card style={{ gap: space.sm }} testID="cap-notice">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <Icon name="clock" size={18} color={colors.asphalt} />
            <Text variant="heading" accessibilityRole="header">{cap.title}</Text>
          </View>
          {s.endedByCap ? <Text testID="cap-ended">{`This session stopped after ${s.total} ${s.total === 1 ? 'question' : 'questions'} because the daily limit was reached. Your result covers the questions you answered.`}</Text> : null}
          <Text>{cap.limit}</Text>
          <Text testID="cap-reset">{cap.reset}</Text>
          <Text testID="cap-remove">{cap.remove}</Text>
          <Text color={colors.muted}>{cap.keep}</Text>
          <Button label="See PassLane Pro" variant="secondary" testID="cap-pro" onPress={() => router.push(paywallHref('dailyCap'))} />
          <Button label="About the daily limit" variant="ghost" testID="cap-more" onPress={() => router.push(LIMIT_HREF)} />
        </Card>
      ) : null}

      {s.byTopic.length > 0 ? (
        <Card style={{ gap: space.md }} testID="result-topics">
          <SectionLabel>By topic</SectionLabel>
          {s.byTopic.map((t) => {
            const pct = percent(t.correct, t.total);
            return (
              <View key={t.topicId} accessible accessibilityLabel={`${topicTitle(packs, t.topicId)}: ${t.correct} of ${t.total} correct`} style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', gap: space.sm }}>
                  <Text style={{ flex: 1 }}>{topicTitle(packs, t.topicId)}</Text>
                  <Text variant="label" color={colors.asphalt}>{`${t.correct}/${t.total}`}</Text>
                </View>
                <View style={{ height: 8, backgroundColor: colors.line, borderRadius: 1, overflow: 'hidden' }}>
                  <View style={{ width: `${pct}%`, height: 8, backgroundColor: colors.asphalt }} />
                </View>
              </View>
            );
          })}
        </Card>
      ) : null}

      <View style={{ gap: space.md }}>
        <SectionLabel>Share card</SectionLabel>
        <ResultCard ref={cardRef} correct={s.correct} total={s.total} title={s.title} streak={streak} passed={s.passed} kind={kind} />
        <Button label="Share result" icon="share" variant="dark" testID="share-result" loading={sharing} onPress={onShare} />
        {shareNote ? <InlineNote tone="go" icon="check" testID="share-note">{shareNote}</InlineNote> : null}
      </View>

      <View style={{ gap: space.md }}>
        <SectionLabel>{wrong.length === 0 ? 'Answers' : `Review ${wrong.length} missed`}</SectionLabel>
        {wrong.length === 0 ? <Text color={colors.muted}>No missed questions in this session.</Text> : null}
        {wrong.map((a, i) => {
          const found = safeFind(a.questionId);
          if (!found) return null;
          const { question: q } = found;
          return (
            <Card key={a.questionId} style={{ gap: space.sm }} testID={`wrong-${i}`}>
              <Text variant="bodyStrong">{q.prompt}</Text>
              <View style={{ gap: space.xs }}>
                <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' }}>
                  <Tag label={a.chosenIndex === null ? 'Not answered' : 'Your answer'} icon="cross" tone="stop" />
                  <Text style={{ flex: 1 }}>{a.chosenIndex === null ? '-' : q.choices[a.chosenIndex]}</Text>
                </View>
                <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' }}>
                  <Tag label="Correct" icon="check" tone="go" />
                  <Text style={{ flex: 1 }}>{q.choices[q.answerIndex]}</Text>
                </View>
              </View>
              <LaneDivider dashes={14} />
              <Text>{q.explanation}</Text>
              <Text variant="small" color={colors.muted}>{`Source: ${q.source}`}</Text>
            </Card>
          );
        })}
      </View>

      <AdBanner placement="result" />
    </Screen>
  );
}
