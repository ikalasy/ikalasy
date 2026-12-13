/**
 * One runner for every session mode: daily, practice, exam, review, topic.
 * The question list is built exactly once (when app state and billing are ready) and never
 * rebuilt on re-render. The rng is seeded here from Date.now(); the domain stays deterministic.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { useBilling } from '../billing';
import { getFreePack } from '../content';
import { canAccess, studyPacks } from '../domain/gating';
import { countsTowardStudyCap, DAILY_STUDY_CAP, FREE_PRACTICE_TEST_LIMIT, studyAnsweredToday, studyCapLeft } from '../domain/limits';
import { recommendedPackIds } from '../domain/plan';
import { createRng } from '../domain/rng';
import { summarize } from '../domain/scoring';
import { buildDailySession, buildReviewSession, buildTest, buildTopicSession, examTimeLimitSeconds } from '../domain/session';
import type { AnswerRecord, Pack, ProgressState, Question, Tier } from '../domain/types';
import { ExplainBlock } from '../features/study/ExplainBlock';
import {
  capStop, clockMilestone, featureForMode, formatClock, gateHref, modeTitle, parseSessionParams,
  revealsAfterEachAnswer, spokenClock, type RunnerMode,
} from '../features/study/helpers';
import { useApp } from '../state/AppStore';
import { Button, colors, ConfirmPanel, Icon, InlineNote, LaneProgress, QuestionCard, Screen, space, Text, TOUCH } from '../ui';

const REVIEW_SIZE = 20;
const TOPIC_SIZE = 10;

type Plan =
  | { kind: 'ok'; questions: Question[]; pack: Pack; title: string; timeLimit: number | null }
  | { kind: 'redirect'; href: string }
  | { kind: 'missing'; message: string };

function buildPlan(a: {
  mode: RunnerMode; packId: string | null; topicId: string | null;
  packs: Pack[]; progress: ProgressState; tier: Tier; today: string;
}): Plan {
  const { mode, packs, progress, tier } = a;
  const freePack = packs.find((p) => p.free) ?? getFreePack();
  const pack = a.packId ? packs.find((p) => p.packId === a.packId) : undefined;
  const rng = createRng(Date.now() % 2147483647);

  if ((mode === 'practice' || mode === 'exam' || mode === 'topic') && !pack) {
    return { kind: 'missing', message: 'This pack is not available in this version of the app.' };
  }
  const gatePack = pack ?? freePack;
  // The same gate as the tabs, checked again here so a deep link cannot bypass it.
  const feature = featureForMode(mode);
  const access = canAccess({
    feature, pack: gatePack, tier, freePracticeTestsUsed: progress.freePracticeTestsUsed,
    studyAnsweredToday: studyAnsweredToday(progress.studyCount, a.today),
  });
  if (!access.allowed) return { kind: 'redirect', href: gateHref(feature, access.reason ?? 'unlockFeature') };

  switch (mode) {
    case 'daily': {
      const study = studyPacks({ packs, selectedPackIds: recommendedPackIds(progress.profile, packs), tier });
      const size = progress.profile?.dailyGoal ?? 10;
      const questions = buildDailySession({ packs: study, cards: progress.cards, today: a.today, size, rng });
      const title = study.length === 1 ? study[0].title : 'Daily session';
      return { kind: 'ok', questions, pack: study[0] ?? freePack, title, timeLimit: null };
    }
    case 'practice':
    case 'exam': {
      const questions = buildTest(pack!, rng);
      return { kind: 'ok', questions, pack: pack!, title: pack!.title, timeLimit: mode === 'exam' ? examTimeLimitSeconds(questions.length) : null };
    }
    case 'review': {
      const study = studyPacks({ packs, selectedPackIds: packs.map((p) => p.packId), tier });
      const questions = buildReviewSession({ packs: study, cards: progress.cards, size: REVIEW_SIZE });
      return { kind: 'ok', questions, pack: freePack, title: modeTitle('review'), timeLimit: null };
    }
    case 'topic': {
      const topic = pack!.topics.find((t) => t.id === a.topicId);
      if (!topic) return { kind: 'missing', message: 'This topic is not available in this version of the app.' };
      const questions = buildTopicSession({ pack: pack!, topicId: topic.id, cards: progress.cards, size: TOPIC_SIZE, rng });
      return { kind: 'ok', questions, pack: pack!, title: topic.title, timeLimit: null };
    }
  }
}

export default function SessionScreen() {
  const params = useLocalSearchParams<{ mode?: string; packId?: string; topicId?: string }>();
  const [parsed] = useState(() => parseSessionParams(params));
  const app = useApp();
  const billing = useBilling();
  if (!app.ready || !billing.ready) return <Preparing />;
  // mounted only once both stores are ready, so the plan is built exactly once in its initializer
  return <PlannedSession {...parsed} />;
}

function Preparing() {
  return (
    <Screen testID="session-screen">
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.asphalt} accessibilityLabel="Preparing your questions" />
      </View>
    </Screen>
  );
}

function PlannedSession(props: { mode: RunnerMode; packId: string | null; topicId: string | null }) {
  const app = useApp();
  const billing = useBilling();
  const [plan] = useState<Plan>(() => buildPlan({
    ...props, packs: app.packs, progress: app.progress, tier: billing.tier, today: app.today,
  }));
  useEffect(() => {
    if (plan.kind === 'redirect') router.replace(plan.href);
  }, [plan]);

  if (plan.kind === 'redirect') return <Preparing />;
  if (plan.kind === 'missing' || plan.questions.length === 0) {
    return <EmptySession mode={props.mode} message={plan.kind === 'missing' ? plan.message : undefined} />;
  }
  return <Runner mode={props.mode} plan={plan} />;
}

function leave() {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)');
}

function EmptySession(props: { mode: RunnerMode; message?: string }) {
  const msg = props.message ?? (props.mode === 'review'
    ? 'Nothing to review right now. Questions you miss will show up here.'
    : 'There are no questions to show for this session yet.');
  return (
    <Screen testID="session-screen" footer={<Button label="Back" variant="secondary" testID="session-quit" onPress={leave} />}>
      <View style={{ flex: 1, justifyContent: 'center', gap: space.md }}>
        <Text variant="label" color={colors.laneDeep}>{modeTitle(props.mode)}</Text>
        <Text variant="title" accessibilityRole="header">{props.mode === 'review' ? 'All clear' : 'Nothing here yet'}</Text>
        <Text color={colors.muted} testID="session-empty">{msg}</Text>
      </View>
    </Screen>
  );
}

function Runner(props: { mode: RunnerMode; plan: Extract<Plan, { kind: 'ok' }> }) {
  const { mode, plan } = props;
  const { questions } = plan;
  const app = useApp();
  const billing = useBilling();
  const instant = revealsAfterEachAnswer(mode);

  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<(number | null)[]>(() => questions.map(() => null));
  const [revealed, setRevealed] = useState(false);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const recorded = useRef<Set<number>>(new Set());
  const finished = useRef(false);
  // mirror of `chosen` for callbacks that run outside render (finish, timer); updated in handlers
  const chosenRef = useRef<(number | null)[]>(chosen);
  const scrollRef = useRef<ScrollViewInstance>(null);

  const q = questions[index];
  const study = countsTowardStudyCap(mode);
  // Live: answerQuestion updates the study count, so this drops to 0 right after the answer that hits the cap.
  const capLeft = study ? studyCapLeft({ tier: billing.tier, count: app.progress.studyCount, today: app.today }) : null;
  // The daily study cap was reached on this (revealed) question: the session ends here, cleanly.
  const { stop: capHit, stopAfter } = capStop({ capLeft, revealed, index, total: questions.length });
  const isLast = index === questions.length - 1 || capHit;

  const record = useCallback((i: number, choice: number | null) => {
    if (choice === null || recorded.current.has(i)) return;
    recorded.current.add(i);
    // A free practice test is spent on its first answer, so quitting or closing the app before
    // the end cannot be used to take it again and again.
    if (mode === 'practice' && billing.tier === 'free' && recorded.current.size === 1) app.actions.consumeFreePracticeTest();
    app.actions.answerQuestion(questions[i].id, choice === questions[i].answerIndex, { study: countsTowardStudyCap(mode) });
  }, [app.actions, questions, mode, billing.tier]);

  /** `upTo` (exclusive) ends the session early with a result for the questions answered so far. */
  const finish = useCallback((upTo?: number) => {
    if (finished.current) return;
    finished.current = true;
    const picks = chosenRef.current;
    const asked = upTo === undefined ? questions : questions.slice(0, upTo);
    const answers: AnswerRecord[] = asked.map((qq, i) => ({
      questionId: qq.id, chosenIndex: picks[i] ?? null, correct: picks[i] === qq.answerIndex,
    }));
    const summary = summarize({
      id: `${mode}-${Date.now()}`, mode, pack: plan.pack, title: plan.title, day: app.today, questions: asked, answers,
    });
    app.actions.finishSession(upTo === undefined ? summary : { ...summary, endedByCap: true }, billing.tier);
    router.replace('/result');
  }, [questions, mode, plan.pack, plan.title, app.today, app.actions, billing.tier]);

  const setPick = (i: number) => {
    const n = [...chosenRef.current];
    n[index] = i;
    chosenRef.current = n;
    setChosen(n);
  };

  const choose = (i: number) => {
    if (instant) {
      if (revealed) return;
      setPick(i);
      setRevealed(true);
      record(index, i);
    } else {
      setPick(i);
    }
  };

  const next = () => {
    if (!instant) record(index, chosen[index]);
    if (capHit) { finish(stopAfter); return; }
    if (isLast) { finish(); return; }
    setIndex((i) => i + 1);
    setRevealed(false);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  // ---- exam clock ----
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  const remaining = plan.timeLimit === null ? null : Math.max(0, plan.timeLimit - Math.floor((now - startedAt) / 1000));
  useEffect(() => {
    if (plan.timeLimit === null) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [plan.timeLimit]);
  const announce = remaining === null ? '' : clockMilestone(remaining);
  useEffect(() => {
    if (remaining === null || remaining > 0 || finished.current) return;
    // time is up: keep the current pick (if any) and finish
    record(index, chosenRef.current[index]);
    finish();
  }, [remaining, finish, record, index]);

  // Android back button asks before leaving
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setConfirmQuit(true); return true; });
    return () => sub.remove();
  }, []);

  const quit = () => { finished.current = true; leave(); };

  const nextLabel = instant
    ? (isLast ? 'See results' : 'Next question')
    : (isLast ? 'Finish exam' : chosen[index] === null ? 'Skip question' : 'Next question');

  return (
    <Screen
      testID="session-screen"
      contentStyle={{ padding: 0, gap: 0 }}
      footer={confirmQuit ? undefined : (
        <Button
          label={nextLabel}
          icon={isLast ? 'flag' : 'arrow'}
          testID="session-next"
          disabled={instant && !revealed}
          accessibilityHint={instant && !revealed ? 'Choose an answer first' : undefined}
          onPress={next}
        />
      )}
    >
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <Button label="Quit" variant="ghost" onDark compact testID="session-quit" accessibilityLabel="Quit session" onPress={() => setConfirmQuit(true)} />
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text variant="label" color={colors.onDarkMuted} numberOfLines={1}>{modeTitle(mode)}</Text>
            {plan.title !== modeTitle(mode) ? <Text variant="small" color={colors.onDark} numberOfLines={1}>{plan.title}</Text> : null}
          </View>
          <View style={styles.counter} accessible accessibilityLabel={`Question ${index + 1} of ${questions.length}`}>
            <Text variant="label" color={colors.lane} style={{ letterSpacing: 0.5 }}>{`${index + 1}/${questions.length}`}</Text>
          </View>
        </View>
        <LaneProgress done={index + (revealed || (!instant && chosen[index] !== null) ? 1 : 0)} total={questions.length} dark label="Session progress" />
        {remaining !== null ? (
          <View style={styles.timerRow}>
            <Icon name="clock" size={18} color={remaining <= 60 ? colors.lane : colors.onDark} />
            <Text
              variant="numeral"
              color={remaining <= 60 ? colors.lane : colors.onDark}
              style={{ fontSize: 22, lineHeight: 28 }}
              testID="exam-timer"
              accessibilityRole="text"
              accessibilityLabel={`Time remaining: ${spokenClock(remaining)}`}
            >
              {formatClock(remaining)}
            </Text>
            <Text variant="label" color={colors.onDarkMuted} style={{ flex: 1 }}>{remaining <= 60 ? 'Under a minute left' : 'Time left'}</Text>
            <Text variant="small" color={colors.onDarkMuted}>No feedback until the end</Text>
          </View>
        ) : null}
        {/* polite screen-reader announcements for the exam clock milestones */}
        <Text variant="small" color={colors.onDark} accessibilityLiveRegion="polite" style={styles.srOnly}>{announce}</Text>
      </View>

      <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={{ padding: space.xl, gap: space.lg }} keyboardShouldPersistTaps="handled">
        {confirmQuit ? (
          <ConfirmPanel
            testID="quit-confirm"
            title="Quit this session?"
            body={mode === 'practice' && billing.tier === 'free' && chosen.some((c) => c !== null)
              ? `This practice test has started, so it counts as one of your ${FREE_PRACTICE_TEST_LIMIT} free practice tests even if you quit now. Answers you already gave stay in your review schedule; the test will not be scored.`
              : "Answers you already gave stay in your review schedule. This session will not be scored or count toward today's streak."}
            cancelLabel="Keep going"
            confirmLabel="Quit session"
            onCancel={() => setConfirmQuit(false)}
            onConfirm={quit}
          />
        ) : (
          <QuestionCard
            key={q.id}
            question={q}
            chosenIndex={chosen[index]}
            revealed={instant && revealed}
            showExplanation={instant}
            onChoose={choose}
            extra={instant && revealed ? (
              <ExplainBlock
                key={q.id}
                questionId={q.id}
                chosenIndex={chosen[index]}
                isPro={billing.isPro}
                installId={app.progress.installId}
                appUserId={billing.appUserId}
              />
            ) : undefined}
          />
        )}
        {capHit && !confirmQuit ? (
          <InlineNote tone="info" icon="clock" testID="cap-reached-note">
            {`That was your ${DAILY_STUDY_CAP}th study question today, the daily limit. See your results for what you answered; study questions reset at midnight.`}
          </InlineNote>
        ) : null}
        {!instant && !confirmQuit ? (
          <Text variant="small" color={colors.muted}>
            Exam simulator: pick an answer and move on. You can change your pick until you continue. Results and explanations come at the end.
          </Text>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { backgroundColor: colors.asphalt, paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.md, gap: space.sm },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: TOUCH },
  counter: { minWidth: TOUCH, minHeight: 32, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.lane, borderRadius: 3, paddingHorizontal: 6 },
  timerRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  srOnly: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0 },
});
