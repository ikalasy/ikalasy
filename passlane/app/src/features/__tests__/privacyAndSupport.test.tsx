// Privacy policy links (Settings and paywall) and the Support ID row in Settings. Rendered with
// test-renderer; app state, billing, ads, the router and the clipboard are mocked.
import { act } from 'react';
import { Linking } from 'react-native';
import { createRoot } from 'test-renderer';
import type { Root, TestInstance } from 'test-renderer';
import type { Tier } from '../../domain/types';

const mockBilling = { appUserId: '', tier: 'free' as Tier };
const mockSetString = jest.fn<Promise<boolean>, [string]>();

jest.mock('expo-clipboard', () => ({ setStringAsync: (s: string) => mockSetString(s) }));
jest.mock('expo-router', () => {
  const r = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => false };
  return { router: r, useRouter: () => r, useLocalSearchParams: () => ({ from: 'settings' }) };
});
jest.mock('../../state/AppStore', () => ({
  useApp: () => ({
    ready: true,
    progress: jest.requireActual('../../domain/progress').initialProgress('install-1'),
    packs: [],
    actions: { markPaywallSeen: () => undefined, setReminder: async () => ({ ok: true }), resetAll: async () => undefined },
  }),
}));
jest.mock('../../billing', () => ({
  useBilling: () => ({
    ready: true, tier: mockBilling.tier, isPro: mockBilling.tier === 'pro', hasUnlock: mockBilling.tier !== 'free',
    offers: [], appUserId: mockBilling.appUserId, purchasesAvailable: true,
    purchase: async () => ({ status: 'cancelled' }), restore: async () => 'free',
  }),
}));
jest.mock('../../ads', () => ({
  useAds: () => ({ supported: false, canRequestAds: false, privacyOptionsRequired: false, openPrivacyOptions: async () => false }),
}));

// eslint-disable-next-line import/first
import SettingsScreen from '../../app/(tabs)/settings';
// eslint-disable-next-line import/first
import PaywallScreen from '../../app/paywall';
// eslint-disable-next-line import/first
import { openExternalLink, PRIVACY_POLICY_URL, SUPPORT_ID_HELP, SUPPORT_ID_UNAVAILABLE } from '../links';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  jest.restoreAllMocks();
  mockSetString.mockReset();
  mockBilling.appUserId = '';
  mockBilling.tier = 'free';
});

function render(el: React.ReactElement): Root {
  root = createRoot();
  act(() => { root!.render(el); });
  return root;
}
function byTestId(r: Root, id: string): TestInstance[] {
  return r.container.queryAll((n) => n.props.testID === id, { matchDeepestOnly: false });
}
function one(r: Root, id: string): TestInstance {
  const found = byTestId(r, id);
  if (found.length === 0) throw new Error(`no element with testID ${id}`);
  return found[0];
}
function textOf(n: TestInstance | string): string {
  return typeof n === 'string' ? n : n.children.map(textOf).join('');
}
async function press(r: Root, id: string) {
  const el = one(r, id);
  await act(async () => {
    el.props.onClick?.({ nativeEvent: {} });
    await new Promise((res) => setTimeout(res, 0));
  });
}

describe('openExternalLink', () => {
  it('resolves true when the URL opens', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await expect(openExternalLink(PRIVACY_POLICY_URL)).resolves.toBe(true);
    expect(open).toHaveBeenCalledWith('https://getpasslane.app/privacy');
  });
  it('resolves false instead of throwing when no browser can open it (rejected or thrown)', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no activity'));
    await expect(openExternalLink(PRIVACY_POLICY_URL)).resolves.toBe(false);
    jest.spyOn(Linking, 'openURL').mockImplementation(() => { throw new Error('sync failure'); });
    await expect(openExternalLink(PRIVACY_POLICY_URL)).resolves.toBe(false);
  });
});

describe.each([
  ['Settings', () => <SettingsScreen />, 'settings-privacy-policy', 'settings-privacy-note'],
  ['paywall', () => <PaywallScreen />, 'paywall-privacy-policy', 'paywall-privacy-note'],
])('%s privacy policy link', (_name, make, linkId, noteId) => {
  it('is a named link that opens the privacy policy', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const r = render(make());
    const link = one(r, linkId);
    expect(link.props.role ?? link.props.accessibilityRole).toBe('link');
    expect(link.props['aria-label'] ?? link.props.accessibilityLabel).toBe('Privacy policy');
    await press(r, linkId);
    expect(open).toHaveBeenCalledWith(PRIVACY_POLICY_URL);
    expect(byTestId(r, noteId)).toHaveLength(0);
  });
  it('shows the address instead of crashing when no browser is available', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no activity'));
    const r = render(make());
    await press(r, linkId);
    expect(textOf(one(r, noteId))).toContain(PRIVACY_POLICY_URL);
    expect(byTestId(r, linkId).length).toBeGreaterThan(0);
  });
});

describe('Settings Support ID', () => {
  it('shows the RevenueCat app user id with a copy button and the help line', async () => {
    mockBilling.appUserId = '$RCAnonymousID:abc123';
    mockSetString.mockResolvedValue(true);
    const r = render(<SettingsScreen />);
    expect(textOf(one(r, 'settings-support-id'))).toContain('$RCAnonymousID:abc123');
    expect(textOf(one(r, 'support-card'))).toContain(SUPPORT_ID_HELP);
    const copy = one(r, 'settings-support-id-copy');
    expect(copy.props['aria-label'] ?? copy.props.accessibilityLabel).toBe('Copy Support ID');
    await press(r, 'settings-support-id-copy');
    expect(mockSetString).toHaveBeenCalledWith('$RCAnonymousID:abc123');
    expect(textOf(one(r, 'support-id-note'))).toBe('Support ID copied.');
  });

  it('says so when copying fails, without crashing', async () => {
    mockBilling.appUserId = 'user-9';
    mockSetString.mockRejectedValue(new Error('denied'));
    const r = render(<SettingsScreen />);
    await press(r, 'settings-support-id-copy');
    expect(textOf(one(r, 'support-id-note'))).toMatch(/could not be copied/);
  });

  it('with no id (unavailable billing service) shows "Not available in this build" and no copy button', () => {
    mockBilling.appUserId = '';
    const r = render(<SettingsScreen />);
    expect(textOf(one(r, 'settings-support-id'))).toContain(SUPPORT_ID_UNAVAILABLE);
    expect(byTestId(r, 'settings-support-id-copy')).toHaveLength(0);
  });
});
