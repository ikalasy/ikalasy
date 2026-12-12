import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useBilling } from '../../billing';
import { contentSource } from '../../content';
import { formatTime, normalizeTime } from '../../domain/reminder';
import { paywallHref, PRESET_TIMES, stepTime } from '../../features/study/helpers';
import { useApp } from '../../state/AppStore';
import {
  Button, Card, colors, ConfirmPanel, Icon, InlineNote, OptionRow, Screen, SectionLabel, SignPanel, space, Stepper, Tag, Text, ToggleRow,
} from '../../ui';

function safeSource(): string {
  try { return contentSource() === 'bundled' ? 'Bundled PassLane question packs' : 'Built-in sample questions (development fixtures)'; } catch { return 'Unknown'; }
}

export default function SettingsScreen() {
  const { ready, progress, packs, actions } = useApp();
  const billing = useBilling();
  const [busy, setBusy] = useState(false);
  const [reminderNote, setReminderNote] = useState<{ tone: 'go' | 'stop' | 'info'; text: string } | null>(null);
  const [restoreNote, setRestoreNote] = useState<{ tone: 'go' | 'info'; text: string } | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  if (!ready) return <Screen><View /></Screen>;

  const reminder = progress.reminder;

  const applyReminder = async (next: { enabled: boolean; hour: number; minute: number }) => {
    const t = normalizeTime(next.hour, next.minute);
    setBusy(true);
    try {
      const r = await actions.setReminder({ enabled: next.enabled, ...t });
      if (!r.ok && next.enabled) {
        setReminderNote(r.reason === 'unsupported'
          ? { tone: 'info', text: 'Reminders are not supported on this device or in the web preview.' }
          : { tone: 'stop', text: 'Notifications are turned off for PassLane. You can allow them in your phone’s settings, then try again.' });
      } else if (next.enabled) {
        setReminderNote({ tone: 'go', text: `Reminder set for ${formatTime(t.hour, t.minute)} each day.` });
      } else {
        setReminderNote({ tone: 'info', text: 'Daily reminder is off.' });
      }
    } catch {
      setReminderNote({ tone: 'stop', text: 'The reminder could not be changed. Please try again.' });
    } finally {
      setBusy(false);
    }
  };

  const restore = async () => {
    setRestoring(true);
    setRestoreNote(null);
    try {
      const ok = await billing.restore();
      setRestoreNote(ok ? { tone: 'go', text: 'PassLane Plus restored.' } : { tone: 'info', text: 'No active PassLane Plus subscription was found for this Google account.' });
    } catch {
      setRestoreNote({ tone: 'info', text: 'Restore is not available right now. Please try again later.' });
    } finally {
      setRestoring(false);
    }
  };

  const reset = async () => {
    setResetting(true);
    try { await actions.resetAll(); } finally { setResetting(false); }
    setConfirmReset(false);
    router.replace('/');
  };

  const timeLabel = formatTime(reminder.hour, reminder.minute);

  return (
    <Screen scroll testID="settings-screen">
      <View style={{ gap: 2 }}>
        <Text variant="label" color={colors.laneDeep}>Preferences</Text>
        <Text variant="display" accessibilityRole="header">Settings</Text>
      </View>

      <Card style={{ gap: space.md }} testID="reminder-card">
        <SectionLabel right={<Icon name="bell" size={18} color={colors.muted} />}>Daily reminder</SectionLabel>
        <ToggleRow
          label="Remind me to study"
          detail="One notification a day at most, at the time you choose. Off unless you turn it on."
          value={reminder.enabled}
          disabled={busy}
          testID="reminder-toggle"
          onValueChange={(v) => applyReminder({ ...reminder, enabled: v })}
        />
        <View style={{ gap: space.sm }}>
          <Text variant="label" color={colors.muted}>Time</Text>
          <Stepper
            testID="reminder-time"
            value={timeLabel}
            accessibilityLabel="Reminder time"
            decrementLabel="15 minutes earlier"
            incrementLabel="15 minutes later"
            disabled={busy}
            onDecrement={() => applyReminder({ ...reminder, ...stepTime(reminder.hour, reminder.minute, -15) })}
            onIncrement={() => applyReminder({ ...reminder, ...stepTime(reminder.hour, reminder.minute, 15) })}
          />
          <View accessibilityRole="radiogroup" accessibilityLabel="Preset times" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {PRESET_TIMES.map((p) => (
              <View key={`${p.hour}:${p.minute}`} style={{ flexGrow: 1, flexBasis: '45%' }}>
                <OptionRow
                  label={formatTime(p.hour, p.minute)}
                  selected={reminder.hour === p.hour && reminder.minute === p.minute}
                  testID={`reminder-preset-${p.hour}-${p.minute}`}
                  onPress={() => applyReminder({ ...reminder, hour: p.hour, minute: p.minute })}
                />
              </View>
            ))}
          </View>
        </View>
        {reminderNote ? <InlineNote tone={reminderNote.tone} testID="reminder-note">{reminderNote.text}</InlineNote> : null}
      </Card>

      <SignPanel tone={billing.isPlus ? 'lane' : 'asphalt'} testID="plus-card">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Text variant="label" color={billing.isPlus ? colors.asphalt : colors.onDarkMuted} style={{ flex: 1 }}>PassLane Plus</Text>
          {billing.isPlus ? <Tag label="Active" icon="check" tone="dark" /> : <Tag label="Free plan" tone="plain" />}
        </View>
        <Text variant="title" color={billing.isPlus ? colors.asphalt : colors.onDark}>
          {billing.isPlus ? 'All packs and features unlocked' : 'You are on the free plan'}
        </Text>
        <Text variant="small" color={billing.isPlus ? colors.asphalt : colors.onDarkMuted}>
          {billing.isPlus
            ? 'Thanks for supporting PassLane.'
            : 'Free includes the General Knowledge daily session and one full practice test. Plus adds every endorsement pack, unlimited practice tests, the exam simulator, missed-question review and alternative explanations.'}
        </Text>
        <View style={{ gap: space.sm }}>
          {!billing.isPlus ? <Button label="See PassLane Plus" testID="settings-upgrade" onPress={() => router.push(paywallHref('settings'))} /> : null}
          <Button
            label="Restore purchases"
            variant="secondary"
            onDark={!billing.isPlus}
            loading={restoring}
            testID="settings-restore"
            onPress={restore}
          />
        </View>
        {restoreNote ? <InlineNote tone={restoreNote.tone} testID="restore-note">{restoreNote.text}</InlineNote> : null}
        <Text variant="small" color={billing.isPlus ? colors.asphalt : colors.onDarkMuted}>
          Manage or cancel your subscription in Google Play: Play Store, Profile, Payments and subscriptions, Subscriptions.
        </Text>
      </SignPanel>

      <Card style={{ gap: space.sm }} testID="content-card">
        <SectionLabel>Question content</SectionLabel>
        <Text variant="small" color={colors.muted}>{`Source: ${safeSource()}`}</Text>
        {packs.map((p) => (
          <View key={p.packId} style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center', paddingVertical: 2 }}>
            <Text style={{ flex: 1 }}>{p.title}</Text>
            <Text variant="label" color={colors.muted}>{`v${p.version} · ${p.questions.length} q`}</Text>
          </View>
        ))}
        <Text variant="small" color={colors.muted}>Questions are original and written from the public model CDL manual. Each one lists the manual section it comes from.</Text>
      </Card>

      <Card style={{ gap: space.md }}>
        <SectionLabel>Your data</SectionLabel>
        <Text variant="small" color={colors.muted}>Your progress is stored only on this device. There is no account.</Text>
        {confirmReset ? (
          <ConfirmPanel
            testID="reset-confirm"
            title="Reset all progress?"
            body="This deletes your answers, streak, test history and study plan on this device and starts onboarding again. Your PassLane Plus subscription is not affected. This cannot be undone."
            cancelLabel="Keep my progress"
            confirmLabel={resetting ? 'Resetting…' : 'Reset progress'}
            destructive
            onCancel={() => setConfirmReset(false)}
            onConfirm={reset}
          />
        ) : (
          <Button label="Reset progress" variant="secondary" testID="reset-progress" onPress={() => setConfirmReset(true)} />
        )}
      </Card>

      <View style={{ gap: space.sm, paddingTop: space.sm }}>
        <SectionLabel>About</SectionLabel>
        <Text variant="small" color={colors.muted} testID="disclaimer">
          PassLane is an independent study aid. It is not affiliated with, endorsed by, or connected to any state DMV, the FMCSA or any government agency. Practising with PassLane does not guarantee that you will pass any test. Always check your state’s official CDL manual.
        </Text>
        <Text variant="label" color={colors.muted}>{`PassLane ${Constants.expoConfig?.version ?? ''}`}</Text>
      </View>
    </Screen>
  );
}
