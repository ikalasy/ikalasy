import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { addDays } from '../../domain/dates';
import { recommendedPackIds } from '../../domain/plan';
import { cumulativeStats } from '../../domain/progress';
import { bandLabel, packReadiness, topicReadiness } from '../../domain/readiness';
import { viewStreak } from '../../domain/streak';
import { activityCells, plural, type DayCell, type DayStatus } from '../../features/study/helpers';
import { useApp } from '../../state/AppStore';
import {
  Card, colors, Icon, LaneDivider, MileMarker, ReadinessLane, Screen, SectionLabel, SignPanel, space, Stat, Tag, Text,
} from '../../ui';

const STRIP_DAYS = 28;

function DaySquare(props: { status: DayStatus; size?: number }) {
  const size = props.size ?? 30;
  const base = { width: size, height: size, borderRadius: 3, alignItems: 'center' as const, justifyContent: 'center' as const };
  switch (props.status) {
    case 'studied':
      return <View style={[base, { backgroundColor: colors.asphalt }]}><Icon name="check" size={size * 0.55} color={colors.lane} strokeWidth={3} /></View>;
    case 'freeze':
      return <View style={[base, { backgroundColor: colors.infoTint, borderWidth: 1.5, borderColor: colors.info }]}><Icon name="freeze" size={size * 0.55} color={colors.info} /></View>;
    case 'missed':
      return <View style={[base, { borderWidth: 1.5, borderColor: colors.edge }]}><Icon name="minus" size={size * 0.4} color={colors.muted} /></View>;
    case 'today':
      return <View style={[base, { borderWidth: 2, borderColor: colors.asphalt, borderStyle: 'dashed' }]}><Icon name="dot" size={size * 0.4} color={colors.laneDeep} /></View>;
    case 'before':
      return <View style={[base, { backgroundColor: colors.line, opacity: 0.5 }]} />;
  }
}

function weekday(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(y, m - 1, d).getDay()];
}

export default function ProgressScreen() {
  const { ready, progress, packs, today } = useApp();

  const data = useMemo(() => {
    if (!ready) return null;
    const days = Array.from({ length: STRIP_DAYS }, (_, i) => addDays(today, i - (STRIP_DAYS - 1)));
    const cells = activityCells({ days, today, dayLog: progress.dayLog, frozenDays: progress.streak.frozenDays });
    const mine = new Set(recommendedPackIds(progress.profile, packs));
    const shown = packs
      .map((p) => ({ pack: p, r: packReadiness(p, progress.cards) }))
      .filter(({ pack, r }) => mine.has(pack.packId) || r.seen > 0);
    return {
      stats: cumulativeStats(progress),
      streak: viewStreak(progress.streak, today),
      cells,
      shown,
      tests: [...progress.tests].reverse(),
    };
  }, [ready, progress, packs, today]);

  if (!data) return <Screen><View /></Screen>;
  const { stats, streak, cells, shown, tests } = data;
  const counts = cells.reduce<Record<DayStatus, number>>((acc, c) => { acc[c.status] += 1; return acc; },
    { studied: 0, freeze: 0, missed: 0, today: 0, before: 0 });
  const weeks: DayCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  return (
    <Screen scroll testID="progress-screen">
      <View style={{ gap: 2 }}>
        <Text variant="label" color={colors.laneDeep}>Your logbook</Text>
        <Text variant="display" accessibilityRole="header">Progress</Text>
      </View>

      <SignPanel>
        <View style={{ flexDirection: 'row', gap: space.lg, alignItems: 'center' }}>
          <MileMarker value={streak.current} size="md" />
          <View style={{ flex: 1, gap: space.sm }}>
            <Stat value={plural(streak.longest, 'day', 'days')} label="Longest streak" dark />
            <Text variant="small" color={colors.onDarkMuted}>
              {streak.freezeAvailable ? '1 automatic freeze available this week.' : 'This week’s freeze is used. A new one arrives on Monday.'}
            </Text>
          </View>
        </View>
        <LaneDivider color={colors.asphaltSoft} />
        <View style={styles.statGrid}>
          <Stat value={String(stats.answered)} label="Answered" dark style={styles.statCell} />
          <Stat value={`${Math.round(stats.accuracy * 100)}%`} label="Accuracy" dark style={styles.statCell} />
          <Stat value={String(stats.activeDays)} label="Active days" dark style={styles.statCell} />
          <Stat value={String(stats.mastered)} label="Mastered" dark style={styles.statCell} />
          <Stat value={String(stats.sessions)} label="Sessions" dark style={styles.statCell} />
          <Stat value={`${stats.testsPassed}/${stats.testsTaken}`} label="Tests passed" dark style={styles.statCell} />
        </View>
      </SignPanel>

      <Card style={{ gap: space.md }} testID="activity-strip">
        <SectionLabel>Last 4 weeks</SectionLabel>
        <Text variant="small" color={colors.muted} accessibilityLabel={`Last 4 weeks: ${plural(counts.studied, 'day', 'days')} studied, ${plural(counts.freeze, 'day', 'days')} covered by a freeze, ${plural(counts.missed, 'day', 'days')} without study.`}>
          {`${plural(counts.studied, 'day', 'days')} studied · ${counts.freeze} freeze · ${counts.missed} missed`}
        </Text>
        <View style={{ gap: 6 }}>
          <View style={styles.week} accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden>
            {weeks[0]?.map((c) => <Text key={c.day} variant="label" color={colors.muted} center style={styles.dayHead}>{weekday(c.day).slice(0, 2)}</Text>)}
          </View>
          {weeks.map((w, wi) => (
            <View key={wi} style={styles.week}>
              {w.map((c) => (
                <View key={c.day} accessible accessibilityLabel={c.label} style={styles.dayHead}>
                  <DaySquare status={c.status} />
                </View>
              ))}
            </View>
          ))}
        </View>
        <View style={styles.legend}>
          {([['studied', 'Studied'], ['freeze', 'Freeze'], ['missed', 'No study'], ['today', 'Today']] as const).map(([st, label]) => (
            <View key={st} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <DaySquare status={st} size={18} />
              <Text variant="small" color={colors.muted}>{label}</Text>
            </View>
          ))}
        </View>
      </Card>

      <View style={{ gap: space.md }}>
        <SectionLabel>Readiness by pack and topic</SectionLabel>
        {shown.length === 0 ? <Text color={colors.muted}>Answer a few questions to see readiness here.</Text> : null}
        {shown.map(({ pack, r }) => (
          <Card key={pack.packId} style={{ gap: space.md }}>
            <ReadinessLane title={pack.title} readiness={r} bandText={bandLabel(r.band)} />
            <View style={{ gap: space.sm, paddingLeft: space.md, borderLeftWidth: 3, borderLeftColor: colors.line }}>
              {pack.topics.map((t) => {
                const tr = topicReadiness(pack, t.id, progress.cards);
                return <ReadinessLane key={t.id} title={t.title} readiness={tr} bandText={bandLabel(tr.band)} compact />;
              })}
            </View>
          </Card>
        ))}
        <Text variant="small" color={colors.muted}>Readiness reflects your practice so far. It is not a prediction or a guarantee of a test result.</Text>
      </View>

      <View style={{ gap: space.md }}>
        <SectionLabel>Test history</SectionLabel>
        {tests.length === 0 ? <Text color={colors.muted}>No practice tests yet. Take one from the Practice tab.</Text> : null}
        {tests.length > 0 ? (
          <Card style={{ paddingVertical: space.xs }} testID="test-history">
            {tests.map((t, i) => {
              const title = packs.find((p) => p.packId === t.packId)?.title ?? t.packId;
              const kind = t.mode === 'exam' ? 'Exam simulator' : 'Practice test';
              return (
                <View
                  key={t.id}
                  accessible
                  accessibilityLabel={`${t.day}, ${kind}, ${title}: ${t.correct} of ${t.total}, ${t.passed ? 'pass mark met' : 'below pass mark'}`}
                  style={[styles.testRow, i > 0 && { borderTopWidth: 1, borderTopColor: colors.line }]}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="bodyStrong">{title}</Text>
                    <Text variant="small" color={colors.muted}>{`${kind} · ${t.day}`}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <Text variant="label" color={colors.asphalt}>{`${t.correct}/${t.total}`}</Text>
                    {t.passed ? <Tag label="Pass mark met" icon="check" tone="go" /> : <Tag label="Below" icon="flag" tone="plain" />}
                  </View>
                </View>
              );
            })}
          </Card>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.md },
  statCell: { width: '33.33%', paddingRight: space.sm },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  dayHead: { width: 36, alignItems: 'center' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  testRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
});
