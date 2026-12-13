/**
 * "Explain this differently" under a revealed answer. Pro only; free and Full Unlock users see it
 * as a Pro feature that opens the paywall (which says Full Unlock does not include it). Every proxy outcome has calm inline copy; when the proxy is
 * not configured the feature is shown as unavailable instead of failing silently.
 */
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';
import { explainDifferently, isExplainConfigured } from '../../ai/explainClient';
import { Button, colors, InlineNote, space, Tag, Text } from '../../ui';
import { explainView, paywallHref, reportExplanationMailto, SUPPORT_EMAIL, type ExplainView } from './helpers';

function safeConfigured(): boolean {
  try { return isExplainConfigured(); } catch { return false; }
}

export function ExplainBlock(props: {
  questionId: string; chosenIndex: number | null; isPro: boolean; installId: string; appUserId: string;
}) {
  const [state, setState] = useState<{ phase: 'idle' } | { phase: 'loading' } | { phase: 'done'; view: ExplainView }>({ phase: 'idle' });
  const [reportNote, setReportNote] = useState<string | null>(null);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  if (!props.isPro) {
    return (
      <View style={{ marginTop: space.md, gap: space.sm }}>
        <Button
          label="Explain this differently"
          variant="secondary"
          icon="lock"
          compact
          testID="ai-explain"
          accessibilityLabel="Explain this differently. PassLane Pro feature."
          accessibilityHint="Opens the upgrade screen"
          onPress={() => router.push(paywallHref('aiExplain'))}
        />
        <Tag label="Pro feature" icon="lock" tone="lane" />
      </View>
    );
  }

  if (!safeConfigured()) {
    return (
      <View style={{ marginTop: space.md, gap: space.sm }}>
        <Button label="Explain this differently" variant="secondary" icon="spark" compact disabled testID="ai-explain" onPress={() => undefined} />
        <InlineNote tone="plain" testID="ai-explain-message">Alternative explanations are not available in this build. The explanation above still applies.</InlineNote>
      </View>
    );
  }

  const run = async () => {
    setState({ phase: 'loading' });
    let view: ExplainView;
    try {
      const r = await explainDifferently({
        questionId: props.questionId,
        chosenIndex: props.chosenIndex ?? -1,
        installId: props.installId,
        appUserId: props.appUserId,
      });
      view = explainView(r);
    } catch {
      view = explainView({ status: 'unavailable' });
    }
    if (alive.current) setState({ phase: 'done', view });
  };

  return (
    <View style={{ marginTop: space.md, gap: space.sm }}>
      {state.phase !== 'done' || state.view.kind === 'message' ? (
        <Button
          label={state.phase === 'loading' ? 'Asking for another explanation' : 'Explain this differently'}
          variant="secondary"
          icon="spark"
          compact
          loading={state.phase === 'loading'}
          testID="ai-explain"
          onPress={run}
        />
      ) : null}
      {state.phase === 'loading' ? (
        <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.asphalt} />
          <Text variant="small" color={colors.muted}>Writing another explanation…</Text>
        </View>
      ) : null}
      {state.phase === 'done' && state.view.kind === 'text' ? (
        <View testID="ai-explain-result" style={{ gap: space.xs, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: space.md }}>
          <Text variant="label" color={colors.info}>Another way to see it (AI-generated)</Text>
          <Text accessibilityLiveRegion="polite">{state.view.text}</Text>
          <Text variant="small" color={colors.muted}>{state.view.remaining}</Text>
          <Button
            label="Report this explanation"
            variant="ghost"
            icon="flag"
            compact
            testID="ai-explain-report"
            accessibilityHint={`Opens an email to ${SUPPORT_EMAIL} about this AI explanation`}
            onPress={() => {
              const text = state.phase === 'done' && state.view.kind === 'text' ? state.view.text : '';
              const url = reportExplanationMailto({ questionId: props.questionId, chosenIndex: props.chosenIndex, explanation: text });
              setReportNote(null);
              Linking.openURL(url).catch(() => {
                if (alive.current) setReportNote(`No email app was found. Please write to ${SUPPORT_EMAIL} and mention question ${props.questionId}.`);
              });
            }}
          />
          {reportNote ? <InlineNote tone="plain" testID="ai-explain-report-note">{reportNote}</InlineNote> : null}
        </View>
      ) : null}
      {state.phase === 'done' && state.view.kind === 'message' ? (
        <InlineNote tone="plain" testID="ai-explain-message">{state.view.text}</InlineNote>
      ) : null}
    </View>
  );
}
