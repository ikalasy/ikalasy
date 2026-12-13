import * as Clipboard from 'expo-clipboard';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useAds } from '../../ads';
import { tierShowsAds } from '../../ads/policy';
import { useBilling } from '../../billing';
import { DAILY_STUDY_CAP, FREE_PRACTICE_TEST_LIMIT, freePracticeTestsLeft } from '../../domain/limits';
import { tierName } from '../../domain/pricing';
import { contentSource } from '../../content';
import { formatTime, normalizeTime } from '../../domain/reminder';
import { openExternalLink, PRIVACY_LINK_FALLBACK, PRIVACY_POLICY_URL, SUPPORT_ID_HELP, SUPPORT_ID_UNAVAILABLE } from '../../features/links';
import { paywallHref, PRESET_TIMES, stepTime } from '../../features/study/helpers';
import { useApp } from '../../state/AppStore';
import {
  Button, Card, colors, ConfirmPanel, fonts, Icon, InlineNote, OptionRow, Screen, SectionLabel, SignPanel, space, Stepper, Tag, Text, TextLink, ToggleRow,
} from '../../ui';

function safeSource(): string {
  try { return contentSource() === 'bundled' ? 'Bundled PassLane question packs' : 'Built-in sample questions (development fixtures)'; } catch { return 'Unknown'; }
}

export default function SettingsScreen() {
  const { ready, progress, packs, actions } = useApp();
  const billing = useBilling();
  const ads = useAds();
  const [privacyNote, setPrivacyNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [reminderNote, setReminderNote] = useState<{ tone: 'go' | 'stop' | 'info'; text: string } | null>(null);
  const [restoreNote, setRestoreNote] = useState<{ tone: 'go' | 'info'; text: string } | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [copyNote, setCopyNote] = useState<{ tone: 'go' | 'info'; text: string } | null>(null);
  const [linkNote, setLinkNote] = useState<string | null>(null);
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
      const restored = await billing.restore();
      setRestoreNote(restored !== 'free'
        ? { tone: 'go', text: `${tierName(restored)} restored.` }
        : { tone: 'info', text: 'No Full Unlock purchase or active PassLane Pro subscription was found for this Google account.' });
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

  const supportId = billing.appUserId.trim();

  const copySupportId = async () => {
    setCopyNote(null);
    let copied = false;
    try { copied = await Clipboard.setStringAsync(supportId); } catch { copied = false; }
    setCopyNote(copied
      ? { tone: 'go', text: 'Support ID copied.' }
      : { tone: 'info', text: 'The Support ID could not be copied. Select it above and copy it by hand.' });
  };

  const openPrivacyPolicy = async () => {
    setLinkNote(null);
    if (!(await openExternalLink(PRIVACY_POLICY_URL))) setLinkNote(PRIVACY_LINK_FALLBACK);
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

      <SignPanel tone={billing.isPro ? 'lane' : 'asphalt'} testID="plan-card">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Text variant="label" color={billing.isPro ? colors.asphalt : colors.onDarkMuted} style={{ flex: 1 }}>Your plan</Text>
          <Tag label={tierName(billing.tier)} icon={billing.tier === 'free' ? undefined : 'check'} tone={billing.isPro ? 'dark' : 'plain'} />
        </View>
        <Text variant="title" color={billing.isPro ? colors.asphalt : colors.onDark} testID="plan-name">
          {billing.tier === 'pro' ? 'PassLane Pro' : billing.tier === 'unlock' ? 'Full Unlock' : 'Free plan'}
        </Text>
        <Text variant="small" color={billing.isPro ? colors.asphalt : colors.onDarkMuted} testID="plan-detail">
          {billing.tier === 'pro'
            ? 'Every pack, unlimited practice tests, the exam simulator, missed-question review, no daily limit, no ads and AI explanations. Thanks for supporting PassLane.'
            : billing.tier === 'unlock'
              ? `Every pack, unlimited practice tests, the exam simulator and missed-question review, yours for good. Study mode is limited to ${DAILY_STUDY_CAP} questions a day and ads are shown. Pro removes both and adds AI explanations; it is a separate subscription and the Full Unlock price is not credited toward it.`
              : `General Knowledge, ${DAILY_STUDY_CAP} study questions a day and ${FREE_PRACTICE_TEST_LIMIT} practice tests in total (${freePracticeTestsLeft(progress.freePracticeTestsUsed)} left), with ads. Full Unlock (one-time) opens every pack, unlimited tests, the exam simulator and missed review. Pro adds no daily limit, no ads and AI explanations.`}
        </Text>
        <View style={{ gap: space.sm }}>
          {billing.tier === 'free' ? <Button label="See upgrade options" testID="settings-upgrade" onPress={() => router.push(paywallHref('settings'))} /> : null}
          {billing.tier === 'unlock' ? <Button label="Upgrade to PassLane Pro" testID="settings-upgrade" onPress={() => router.push(paywallHref('settings'))} /> : null}
          {billing.tier !== 'pro' ? (
            <Button label="Remove ads with Pro" variant="secondary" onDark testID="settings-remove-ads" onPress={() => router.push(paywallHref('removeAds'))} />
          ) : null}
          <Button
            label="Restore purchases"
            variant="secondary"
            onDark={!billing.isPro}
            loading={restoring}
            testID="settings-restore"
            onPress={restore}
          />
        </View>
        {restoreNote ? <InlineNote tone={restoreNote.tone} testID="restore-note">{restoreNote.text}</InlineNote> : null}
        <Text variant="small" color={billing.isPro ? colors.asphalt : colors.onDarkMuted}>
          {billing.tier === 'unlock'
            ? 'Full Unlock is a one-time purchase and never renews. Restore purchases brings it back on a new phone.'
            : 'Manage or cancel a Pro subscription in Google Play: Play Store, Profile, Payments and subscriptions, Subscriptions.'}
        </Text>
      </SignPanel>

      {tierShowsAds(billing.tier) || ads.privacyOptionsRequired ? (
        <Card style={{ gap: space.md }} testID="privacy-card">
          <SectionLabel>Ads and privacy</SectionLabel>
          <Text variant="small" color={colors.muted}>
            {ads.supported
              ? 'The free and Full Unlock plans show ads from Google. You can review or change the consent you gave for ads at any time.'
              : 'Ads are not shown in this build (for example the web preview), so there are no ad privacy choices to make here.'}
          </Text>
          <Button
            label="Privacy choices"
            variant="secondary"
            testID="privacy-choices"
            disabled={!ads.supported}
            onPress={async () => {
              setPrivacyNote(null);
              const shown = await ads.openPrivacyOptions();
              if (!shown) setPrivacyNote('The privacy choices form is not available right now. Please try again later.');
            }}
          />
          {privacyNote ? <InlineNote tone="info" testID="privacy-note">{privacyNote}</InlineNote> : null}
        </Card>
      ) : null}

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

      <Card style={{ gap: space.md }} testID="support-card">
        <SectionLabel>Support</SectionLabel>
        <View testID="settings-support-id" accessible accessibilityLabel={`Support ID: ${supportId || SUPPORT_ID_UNAVAILABLE}`} style={{ gap: space.xs }}>
          <Text variant="label" color={colors.muted}>Support ID</Text>
          {supportId
            ? <Text variant="bodyStrong" selectable style={{ fontFamily: fonts.mono }} testID="settings-support-id-value">{supportId}</Text>
            : <Text color={colors.muted} testID="settings-support-id-value">{SUPPORT_ID_UNAVAILABLE}</Text>}
        </View>
        {supportId ? (
          <Button label="Copy Support ID" variant="secondary" compact testID="settings-support-id-copy" onPress={copySupportId} />
        ) : null}
        {copyNote ? <InlineNote tone={copyNote.tone} testID="support-id-note">{copyNote.text}</InlineNote> : null}
        <Text variant="small" color={colors.muted}>{SUPPORT_ID_HELP}</Text>
      </Card>

      <Card style={{ gap: space.md }}>
        <SectionLabel>Your data</SectionLabel>
        <Text variant="small" color={colors.muted}>Your progress is stored only on this device. There is no account.</Text>
        <TextLink
          label="Privacy policy"
          testID="settings-privacy-policy"
          accessibilityHint="Opens the PassLane privacy policy in your browser"
          onPress={openPrivacyPolicy}
        />
        {linkNote ? <InlineNote tone="info" testID="settings-privacy-note">{linkNote}</InlineNote> : null}
        {confirmReset ? (
          <ConfirmPanel
            testID="reset-confirm"
            title="Reset all progress?"
            body="This deletes your answers, streak, test history and study plan on this device and starts onboarding again. Your Full Unlock purchase and any Pro subscription are not affected. This cannot be undone."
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
