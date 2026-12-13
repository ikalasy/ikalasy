/**
 * Paywall: the one-time Full Unlock and the PassLane Pro plans side by side with what each
 * includes (SPEC.md "Paywall honesty"). A visible close button from the first frame; the Pro
 * annual plan pre-selected with its per-month equivalent; price after trial, renewal period and
 * "Cancel anytime in Google Play" in body-size text; the one-time price labelled "One-time
 * purchase, not a subscription". No timers, discounts or weekly plan. No ads on this screen.
 *
 * `from` says why the paywall opened: where Full Unlock is enough (locked pack, 11th practice
 * test, exam simulator, missed review) it says so; where only Pro helps (AI explain, daily limit,
 * removing ads) it says that instead.
 */
import { useEffect, useMemo, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useApp } from '../state/AppStore';
import { useBilling } from '../billing';
import {
  comparisonRows, ONE_TIME_LABEL, paywallContext, perMonthEquivalent, planCta, planDisclosure, proBenefits, PRO_PLANS,
  unlockBenefits, unlockExcludes,
} from '../domain/pricing';
import type { PlanId, PlanOffer } from '../domain/types';
import { Button, Card, colors, InlineNote, radius, Screen, space, Tag, Text, TextLink, TOUCH } from '../ui';
import { openExternalLink, PRIVACY_LINK_FALLBACK, PRIVACY_POLICY_URL } from '../features/links';
import { FREE_TIER_LINE, initialPlan, offerFor, paywallExit } from '../features/onboarding/quiz';
import { ChoiceRow, Note } from '../features/onboarding/components';

function planDescription(offer: PlanOffer): string {
  if (offer.plan === 'annual') {
    const trial = offer.trialDays > 0 ? `${offer.trialDays}-day free trial, then ` : '';
    return `${trial}${offer.priceString} per year (${perMonthEquivalent(offer)}/month)`;
  }
  const trial = offer.trialDays > 0 ? `${offer.trialDays}-day free trial, then ` : 'No free trial. ';
  return `${trial}${offer.priceString} per month`;
}

function firstParam(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function Bullets(props: { items: string[]; mark: '+' | '-'; testID?: string }) {
  return (
    <View style={{ gap: space.xs }} accessibilityRole="list" testID={props.testID}>
      {props.items.map((b) => (
        <View key={b} style={{ flexDirection: 'row', gap: space.sm }} accessible accessibilityLabel={`${props.mark === '+' ? 'Includes' : 'Not included'}: ${b}`}>
          <Text variant="bodyStrong" color={props.mark === '+' ? colors.go : colors.muted}>{props.mark === '+' ? '+' : '–'}</Text>
          <Text variant="small" style={{ flex: 1 }} color={props.mark === '+' ? colors.asphalt : colors.muted}>{b}</Text>
        </View>
      ))}
    </View>
  );
}

/** Free / Full Unlock / Pro, one row per feature, in columns side by side. */
function Comparison() {
  const rows = comparisonRows();
  const cell = { flex: 1, paddingVertical: space.xs, paddingHorizontal: 4 } as const;
  return (
    <Card style={{ gap: 0, paddingHorizontal: space.sm }} testID="paywall-compare">
      <View style={{ flexDirection: 'row', borderBottomWidth: 2, borderBottomColor: colors.asphalt }} accessible accessibilityLabel="Comparison of Free, Full Unlock and Pro">
        <View style={[cell, { flex: 1.4 }]} />
        {['Free', 'Full Unlock', 'Pro'].map((h) => (
          <View key={h} style={cell}><Text variant="label" color={colors.asphalt} center>{h}</Text></View>
        ))}
      </View>
      {rows.map(([feature, free, unlock, pro], i) => (
        <View
          key={feature}
          accessible
          accessibilityLabel={`${feature}: Free ${free}, Full Unlock ${unlock}, Pro ${pro}`}
          style={{ flexDirection: 'row', alignItems: 'center', borderTopWidth: i === 0 ? 0 : 1, borderTopColor: colors.line }}
        >
          <View style={[cell, { flex: 1.4 }]}><Text variant="small">{feature}</Text></View>
          {[free, unlock, pro].map((v, j) => (
            <View key={j} style={cell}><Text variant="small" center color={v === 'No' ? colors.muted : colors.asphalt}>{v}</Text></View>
          ))}
        </View>
      ))}
    </Card>
  );
}

export default function PaywallScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ from?: string }>();
  const from = firstParam(params.from);
  const context = paywallContext(from);
  const { actions } = useApp();
  const billing = useBilling();
  const { offers, tier, purchasesAvailable } = billing;
  const { width } = useWindowDimensions();
  const wide = width >= 640;

  const [plan, setPlan] = useState<PlanId | null>(() => initialPlan(offers));
  const [busy, setBusy] = useState<'unlock' | 'pro' | 'restore' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [linkNote, setLinkNote] = useState<string | null>(null);

  useEffect(() => {
    actions.markPaywallSeen();
    // run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Offers can change once the store answers; fall back to a valid Pro selection (annual first).
  const activePlan: PlanId | null = plan && plan !== 'unlock' && offerFor(offers, plan) ? plan : initialPlan(offers);
  const selected = useMemo(() => (activePlan ? offerFor(offers, activePlan) : undefined), [offers, activePlan]);
  const unlockOffer = offerFor(offers, 'unlock');

  const leave = () => {
    if (paywallExit(params.from) === 'tabs') router.replace('/(tabs)');
    else if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  };

  const buy = async (offer: PlanOffer | undefined, kind: 'unlock' | 'pro') => {
    if (!offer || !purchasesAvailable || busy) return;
    setError(null); setNotice(null); setBusy(kind);
    const result = await billing.purchase(offer.productId);
    setBusy(null);
    if (result.status === 'purchased') leave();
    else if (result.status === 'error') setError(result.message);
    // cancelled: stay silently
  };

  const restore = async () => {
    if (busy) return;
    setError(null); setNotice(null); setBusy('restore');
    const restored = await billing.restore();
    setBusy(null);
    if (restored === 'pro' || (restored === 'unlock' && context.needs !== 'pro')) leave();
    else if (restored === 'unlock') setNotice('Full Unlock restored. This feature needs PassLane Pro, which was not found for this Google Play account.');
    else setNotice('No Full Unlock purchase or active PassLane Pro subscription was found for this Google Play account.');
  };

  const closeButton = (
    <Pressable
      testID="paywall-close"
      accessibilityRole="button"
      accessibilityLabel="Close"
      onPress={leave}
      hitSlop={8}
      style={({ pressed }) => ({
        minWidth: TOUCH, minHeight: TOUCH, paddingHorizontal: space.md, alignSelf: 'flex-end',
        alignItems: 'center', justifyContent: 'center', borderRadius: radius.md,
        borderWidth: 2, borderColor: colors.asphalt, opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text variant="bodyStrong">Close</Text>
    </Pressable>
  );

  if (tier === 'pro') {
    return (
      <Screen scroll testID="paywall-screen" footer={<Button label="Continue" onPress={leave} testID="paywall-done" />}>
        {closeButton}
        <Text variant="title" accessibilityRole="header">You have PassLane Pro</Text>
        <Text>Every pack, unlimited practice tests, the exam simulator, missed-question review, no daily limit, no ads and AI explanations are included.</Text>
        <Text color={colors.muted}>You can manage or cancel your subscription anytime in Google Play.</Text>
      </Screen>
    );
  }

  const ownsUnlock = tier === 'unlock';
  const unlockSuffices = context.needs === 'unlock';

  const unlockCard = (
    <Card style={{ gap: space.md, flex: wide ? 1 : undefined }} testID="paywall-unlock">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' }}>
        <Text variant="heading" accessibilityRole="header" style={{ flex: 1 }}>Full Unlock</Text>
        {ownsUnlock ? <Tag label="You own this" icon="check" tone="go" /> : unlockSuffices ? <Tag label="Enough for this" icon="check" tone="lane" /> : null}
      </View>
      {unlockOffer ? <Text variant="numeral" testID="paywall-unlock-price">{unlockOffer.priceString}</Text> : null}
      <Text variant="bodyStrong" testID="paywall-unlock-label">{ONE_TIME_LABEL}</Text>
      <Bullets items={unlockBenefits()} mark="+" testID="paywall-unlock-includes" />
      <Bullets items={unlockExcludes()} mark="-" testID="paywall-unlock-excludes" />
      {ownsUnlock ? (
        <Text testID="paywall-unlock-owned">You already own Full Unlock. PassLane Pro is a separate subscription; the Full Unlock price is not credited toward it.</Text>
      ) : unlockOffer ? (
        <View style={{ gap: space.sm }}>
          <Text variant="body" testID="paywall-unlock-disclosure">{planDisclosure(unlockOffer)}</Text>
          <Button
            label={planCta(unlockOffer)}
            variant={unlockSuffices ? 'primary' : 'secondary'}
            onPress={() => buy(unlockOffer, 'unlock')}
            disabled={!purchasesAvailable}
            loading={busy === 'unlock'}
            testID="paywall-buy-unlock"
          />
        </View>
      ) : null}
    </Card>
  );

  const proCard = (
    <Card style={{ gap: space.md, flex: wide ? 1 : undefined }} testID="paywall-pro">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' }}>
        <Text variant="heading" accessibilityRole="header" style={{ flex: 1 }}>PassLane Pro</Text>
        {context.needs === 'pro' ? <Tag label="Needed for this" icon="spark" tone="lane" /> : null}
      </View>
      <Text variant="bodyStrong">Subscription</Text>
      <Bullets items={proBenefits()} mark="+" testID="paywall-pro-includes" />
      <View style={{ gap: space.md }} accessibilityRole="radiogroup" accessibilityLabel="Choose a Pro plan">
        {PRO_PLANS.map((id) => {
          const offer = offerFor(offers, id);
          if (!offer) return null;
          return (
            <ChoiceRow
              key={id}
              testID={`plan-${id}`}
              label={id === 'annual' ? 'Pro annual' : 'Pro monthly'}
              description={planDescription(offer)}
              selected={activePlan === id}
              onPress={() => { setPlan(id); setError(null); }}
            />
          );
        })}
      </View>
      {selected ? <Text testID="paywall-disclosure" variant="body">{planDisclosure(selected)}</Text> : null}
      <Button
        label={selected ? planCta(selected) : 'Choose a plan'}
        onPress={() => buy(selected, 'pro')}
        variant={unlockSuffices && !ownsUnlock ? 'secondary' : 'primary'}
        disabled={!purchasesAvailable || !selected}
        loading={busy === 'pro'}
        testID="paywall-cta"
      />
    </Card>
  );

  return (
    <Screen
      scroll
      testID="paywall-screen"
      footer={
        <View style={{ gap: space.sm }}>
          {!purchasesAvailable ? (
            <Text testID="paywall-unavailable" variant="bodyStrong">Purchases are not available in this build.</Text>
          ) : null}
          <Button
            label="Restore purchases"
            variant="ghost"
            onPress={restore}
            disabled={!purchasesAvailable}
            loading={busy === 'restore'}
            testID="paywall-restore"
          />
        </View>
      }
    >
      {closeButton}
      <Text variant="title" accessibilityRole="header" testID="paywall-title">{ownsUnlock && context.needs === null ? 'Upgrade to PassLane Pro' : context.title}</Text>
      <Text testID="paywall-reason" color={colors.asphalt}>{context.message}</Text>

      <Comparison />

      <View style={{ flexDirection: wide ? 'row' : 'column', gap: space.md, alignItems: wide ? 'flex-start' : 'stretch' }}>
        {unlockCard}
        {proCard}
      </View>

      {error ? (
        <View testID="paywall-error">
          <Note alert tone="error">{error}</Note>
        </View>
      ) : null}
      {notice ? <Note alert testID="paywall-notice">{notice}</Note> : null}

      {ownsUnlock ? null : <Text testID="paywall-free" color={colors.asphalt}>{FREE_TIER_LINE}</Text>}

      <TextLink
        label="Privacy policy"
        testID="paywall-privacy-policy"
        accessibilityHint="Opens the PassLane privacy policy in your browser"
        onPress={async () => {
          setLinkNote(null);
          if (!(await openExternalLink(PRIVACY_POLICY_URL))) setLinkNote(PRIVACY_LINK_FALLBACK);
        }}
      />
      {linkNote ? <InlineNote tone="info" testID="paywall-privacy-note">{linkNote}</InlineNote> : null}
    </Screen>
  );
}
