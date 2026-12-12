import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useApp } from '../state/AppStore';
import { useBilling } from '../billing';
import { perMonthEquivalent, planCta, planDisclosure, plusBenefits } from '../domain/pricing';
import type { PlanId, PlanOffer } from '../domain/types';
import { Button, Card, colors, radius, Screen, space, Text, TOUCH } from '../ui';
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

export default function PaywallScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ from?: string }>();
  const { actions } = useApp();
  const billing = useBilling();
  const { offers, isPlus, purchasesAvailable } = billing;

  const [plan, setPlan] = useState<PlanId | null>(() => initialPlan(offers));
  const [busy, setBusy] = useState<'purchase' | 'restore' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    actions.markPaywallSeen();
    // run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Offers can change once the store answers; fall back to a valid selection (annual first).
  const activePlan: PlanId | null = plan && offerFor(offers, plan) ? plan : initialPlan(offers);
  const selected = useMemo(() => (activePlan ? offerFor(offers, activePlan) : undefined), [offers, activePlan]);

  const leave = () => {
    if (paywallExit(params.from) === 'tabs') router.replace('/(tabs)');
    else if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  };

  const buy = async () => {
    if (!selected || !purchasesAvailable || busy) return;
    setError(null); setNotice(null); setBusy('purchase');
    const result = await billing.purchase(selected.productId);
    setBusy(null);
    if (result.status === 'purchased') leave();
    else if (result.status === 'error') setError(result.message);
    // cancelled: stay silently
  };

  const restore = async () => {
    if (busy) return;
    setError(null); setNotice(null); setBusy('restore');
    const plus = await billing.restore();
    setBusy(null);
    if (plus) leave();
    else setNotice('No active PassLane Plus subscription was found for this Google Play account.');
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

  if (isPlus) {
    return (
      <Screen scroll testID="paywall-screen" footer={<Button label="Continue" onPress={leave} testID="paywall-done" />}>
        {closeButton}
        <Text variant="title" accessibilityRole="header">You have PassLane Plus</Text>
        <Text>All topics, unlimited practice tests, the exam simulator, missed-question review and AI explanations are unlocked.</Text>
        <Text color={colors.muted}>You can manage or cancel your subscription anytime in Google Play.</Text>
      </Screen>
    );
  }

  const benefits = plusBenefits();

  return (
    <Screen
      scroll
      testID="paywall-screen"
      footer={
        <View style={{ gap: space.sm }}>
          {selected ? (
            <Text testID="paywall-disclosure" variant="body">{planDisclosure(selected)}</Text>
          ) : null}
          {!purchasesAvailable ? (
            <Text testID="paywall-unavailable" variant="bodyStrong">Purchases are not available in this build.</Text>
          ) : null}
          <Button
            label={selected ? planCta(selected) : 'Choose a plan'}
            onPress={buy}
            disabled={!purchasesAvailable || !selected}
            loading={busy === 'purchase'}
            testID="paywall-cta"
          />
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
      <Text variant="title" accessibilityRole="header">PassLane Plus</Text>
      <Text color={colors.muted}>Study every test you need, at your own pace. {"Practice until you're ready."}</Text>

      <Card>
        <View style={{ gap: space.sm }} accessibilityRole="list">
          {benefits.map((b) => (
            <View key={b} style={{ flexDirection: 'row', gap: space.sm }}>
              <Text variant="bodyStrong" color={colors.go}>+</Text>
              <Text style={{ flex: 1 }}>{b}</Text>
            </View>
          ))}
        </View>
      </Card>

      <View style={{ gap: space.md }} accessibilityRole="radiogroup" accessibilityLabel="Choose a plan">
        {(['annual', 'monthly'] as PlanId[]).map((id) => {
          const offer = offerFor(offers, id);
          if (!offer) return null;
          return (
            <ChoiceRow
              key={id}
              testID={`plan-${id}`}
              label={id === 'annual' ? 'Annual' : 'Monthly'}
              description={planDescription(offer)}
              selected={activePlan === id}
              onPress={() => { setPlan(id); setError(null); }}
            />
          );
        })}
      </View>

      {error ? (
        <View testID="paywall-error">
          <Note alert tone="error">{error}</Note>
        </View>
      ) : null}
      {notice ? <Note alert testID="paywall-notice">{notice}</Note> : null}

      <Text testID="paywall-free" color={colors.asphalt}>{FREE_TIER_LINE}</Text>
    </Screen>
  );
}
