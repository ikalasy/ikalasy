// Renders ExplainBlock with test-renderer (jest-expo's React 19 renderer) to check the AI
// explanation states and the "Report this explanation" control.
import { act } from 'react';
import { Linking } from 'react-native';
import { createRoot } from 'test-renderer';
import type { Root, TestInstance } from 'test-renderer';
import type { ExplainResult } from '../../../domain/types';

const mockExplain = jest.fn<Promise<ExplainResult>, [unknown]>();
const mockConfigured = jest.fn<boolean, []>();
const mockPush = jest.fn();
jest.mock('../../../ai/explainClient', () => ({
  explainDifferently: (a: unknown) => mockExplain(a),
  isExplainConfigured: () => mockConfigured(),
}));
jest.mock('expo-router', () => ({ router: { push: (h: string) => mockPush(h) } }));

// eslint-disable-next-line import/first
import { ExplainBlock } from '../ExplainBlock';
// eslint-disable-next-line import/first
import { SUPPORT_EMAIL } from '../helpers';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  jest.restoreAllMocks();
  mockExplain.mockReset();
  mockConfigured.mockReset();
  mockPush.mockReset();
});

function render(isPro: boolean) {
  root = createRoot();
  act(() => {
    root!.render(<ExplainBlock questionId="gk-0007" chosenIndex={1} isPro={isPro} installId="install-1" appUserId="user-1" />);
  });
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

describe('ExplainBlock', () => {
  it('free or Full Unlock user: the button is a Pro feature that opens the paywall', async () => {
    const r = render(false);
    await press(r, 'ai-explain');
    expect(mockPush).toHaveBeenCalledWith('/paywall?from=aiExplain');
    expect(mockExplain).not.toHaveBeenCalled();
  });

  it('Pro without a proxy URL: shows the unavailable state, never calls the proxy', () => {
    mockConfigured.mockReturnValue(false);
    const r = render(true);
    expect(textOf(one(r, 'ai-explain-message'))).toContain('not available in this build');
    expect(byTestId(r, 'ai-explain-report')).toHaveLength(0);
  });

  it('Pro with an AI answer: labels it AI-generated and offers a report link to support', async () => {
    mockConfigured.mockReturnValue(true);
    mockExplain.mockResolvedValue({ status: 'ok', explanation: 'Think of the brake lag as a delay.', remainingToday: 9 });
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const r = render(true);
    await press(r, 'ai-explain');
    expect(mockExplain).toHaveBeenCalledWith({ questionId: 'gk-0007', chosenIndex: 1, installId: 'install-1', appUserId: 'user-1' });
    const result = textOf(one(r, 'ai-explain-result'));
    expect(result).toContain('AI-generated');
    expect(result).toContain('Think of the brake lag as a delay.');

    const report = one(r, 'ai-explain-report');
    expect(report.props.accessibilityRole).toBe('button');
    expect(report.props.accessibilityLabel).toBe('Report this explanation');
    await press(r, 'ai-explain-report');
    expect(open).toHaveBeenCalledTimes(1);
    const url = String(open.mock.calls[0][0]);
    expect(url.startsWith(`mailto:${SUPPORT_EMAIL}?`)).toBe(true);
    expect(decodeURIComponent(url)).toContain('Question: gk-0007');
    expect(decodeURIComponent(url)).toContain('Think of the brake lag as a delay.');
    expect(byTestId(r, 'ai-explain-report-note')).toHaveLength(0);
  });

  it('when no mail app can open the link, says where to write instead', async () => {
    mockConfigured.mockReturnValue(true);
    mockExplain.mockResolvedValue({ status: 'ok', explanation: 'Another angle.', remainingToday: 1 });
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no handler'));
    const r = render(true);
    await press(r, 'ai-explain');
    await press(r, 'ai-explain-report');
    expect(textOf(one(r, 'ai-explain-report-note'))).toContain(SUPPORT_EMAIL);
  });

  it('proxy errors show a calm message and no report link', async () => {
    mockConfigured.mockReturnValue(true);
    mockExplain.mockResolvedValue({ status: 'quotaReached' });
    const r = render(true);
    await press(r, 'ai-explain');
    expect(textOf(one(r, 'ai-explain-message'))).toContain('reset tomorrow');
    expect(byTestId(r, 'ai-explain-report')).toHaveLength(0);
  });
});
