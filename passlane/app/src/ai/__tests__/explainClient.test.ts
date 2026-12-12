import { explainDifferently, getProxyUrl, isExplainConfigured } from '../explainClient';

const base = { questionId: 'gk-0001', chosenIndex: 2, installId: 'install-1', appUserId: 'rc-user-1' };

function fakeResponse(status: number, body?: unknown, opts: { badJson?: boolean } = {}) {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () => {
      if (opts.badJson) throw new SyntaxError('Unexpected token');
      return body;
    },
  } as unknown as Response;
}

function fakeFetch(res: Response | Error) {
  return jest.fn(async (_url: unknown, _init?: unknown) => {
    if (res instanceof Error) throw res;
    return res;
  }) as unknown as jest.Mock & typeof fetch;
}

describe('getProxyUrl / isExplainConfigured', () => {
  const original = process.env.EXPO_PUBLIC_PROXY_URL;
  afterEach(() => {
    if (original === undefined) delete process.env.EXPO_PUBLIC_PROXY_URL;
    else process.env.EXPO_PUBLIC_PROXY_URL = original;
  });

  it('returns null when unset or blank', () => {
    delete process.env.EXPO_PUBLIC_PROXY_URL;
    expect(getProxyUrl()).toBeNull();
    expect(isExplainConfigured()).toBe(false);
    process.env.EXPO_PUBLIC_PROXY_URL = '   ';
    expect(getProxyUrl()).toBeNull();
  });

  it('strips trailing slashes', () => {
    process.env.EXPO_PUBLIC_PROXY_URL = 'https://proxy.example.com//';
    expect(getProxyUrl()).toBe('https://proxy.example.com');
    expect(isExplainConfigured()).toBe(true);
  });
});

describe('explainDifferently', () => {
  it('sends the contract request shape', async () => {
    const f = fakeFetch(fakeResponse(200, { explanation: 'Because.', remainingToday: 4 }));
    await explainDifferently({ ...base, proxyUrl: 'https://proxy.example.com/', fetchImpl: f });
    expect(f).toHaveBeenCalledTimes(1);
    const [url, init] = f.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://proxy.example.com/v1/explain');
    expect(init.method).toBe('POST');
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer rc-user-1');
    expect(headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(init.body as string)).toEqual({ questionId: 'gk-0001', chosenIndex: 2, installId: 'install-1' });
    // no API key and no free-form text
    expect(Object.keys(headers).map((h) => h.toLowerCase())).not.toContain('x-api-key');
  });

  it('maps 200 with a valid body to ok', async () => {
    const f = fakeFetch(fakeResponse(200, { explanation: 'Think of it like this.', remainingToday: 3 }));
    await expect(explainDifferently({ ...base, proxyUrl: 'https://p', fetchImpl: f })).resolves.toEqual({
      status: 'ok', explanation: 'Think of it like this.', remainingToday: 3,
    });
  });

  it.each([
    [401, 'notEntitled'],
    [429, 'quotaReached'],
    [400, 'unknownQuestion'],
    [500, 'unavailable'],
    [502, 'unavailable'],
    [503, 'unavailable'],
    [404, 'unavailable'],
  ])('maps HTTP %i to %s', async (status, expected) => {
    const f = fakeFetch(fakeResponse(status, { error: 'x' }));
    await expect(explainDifferently({ ...base, proxyUrl: 'https://p', fetchImpl: f })).resolves.toEqual({ status: expected });
  });

  it.each([
    ['missing explanation', { remainingToday: 3 }],
    ['empty explanation', { explanation: '  ', remainingToday: 3 }],
    ['non-numeric remainingToday', { explanation: 'x', remainingToday: '3' }],
    ['null body', null],
    ['array body', ['x']],
  ])('maps 200 with a malformed body (%s) to unavailable', async (_label, body) => {
    const f = fakeFetch(fakeResponse(200, body));
    await expect(explainDifferently({ ...base, proxyUrl: 'https://p', fetchImpl: f })).resolves.toEqual({ status: 'unavailable' });
  });

  it('maps unparseable JSON to unavailable', async () => {
    const f = fakeFetch(fakeResponse(200, undefined, { badJson: true }));
    await expect(explainDifferently({ ...base, proxyUrl: 'https://p', fetchImpl: f })).resolves.toEqual({ status: 'unavailable' });
  });

  it('maps a network error to unavailable', async () => {
    const f = fakeFetch(new TypeError('Network request failed'));
    await expect(explainDifferently({ ...base, proxyUrl: 'https://p', fetchImpl: f })).resolves.toEqual({ status: 'unavailable' });
  });

  it('returns unavailable without calling fetch when no proxy URL is configured', async () => {
    const original = process.env.EXPO_PUBLIC_PROXY_URL;
    delete process.env.EXPO_PUBLIC_PROXY_URL;
    try {
      const f = fakeFetch(fakeResponse(200, { explanation: 'x', remainingToday: 1 }));
      await expect(explainDifferently({ ...base, proxyUrl: null, fetchImpl: f })).resolves.toEqual({ status: 'unavailable' });
      await expect(explainDifferently({ ...base, fetchImpl: f })).resolves.toEqual({ status: 'unavailable' });
      expect(f).not.toHaveBeenCalled();
    } finally {
      if (original !== undefined) process.env.EXPO_PUBLIC_PROXY_URL = original;
    }
  });

  it('uses EXPO_PUBLIC_PROXY_URL when proxyUrl is not given', async () => {
    const original = process.env.EXPO_PUBLIC_PROXY_URL;
    process.env.EXPO_PUBLIC_PROXY_URL = 'https://env-proxy.example.com/';
    try {
      const f = fakeFetch(fakeResponse(200, { explanation: 'x', remainingToday: 1 }));
      await explainDifferently({ ...base, fetchImpl: f });
      expect((f.mock.calls[0] as [string])[0]).toBe('https://env-proxy.example.com/v1/explain');
    } finally {
      if (original === undefined) delete process.env.EXPO_PUBLIC_PROXY_URL;
      else process.env.EXPO_PUBLIC_PROXY_URL = original;
    }
  });

  describe('timeout', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('aborts and returns unavailable after timeoutMs', async () => {
      let signal: AbortSignal | undefined;
      const f = jest.fn((_url: unknown, init?: RequestInit) => {
        signal = init?.signal ?? undefined;
        return new Promise<Response>((_resolve, reject) => {
          signal?.addEventListener('abort', () => reject(new Error('aborted')));
        });
      }) as unknown as typeof fetch;
      const p = explainDifferently({ ...base, proxyUrl: 'https://p', fetchImpl: f, timeoutMs: 500 });
      await jest.advanceTimersByTimeAsync(499);
      expect(signal?.aborted).toBe(false);
      await jest.advanceTimersByTimeAsync(1);
      await expect(p).resolves.toEqual({ status: 'unavailable' });
      expect(signal?.aborted).toBe(true);
    });

    it('defaults to 12 seconds and still resolves if fetch ignores the signal', async () => {
      const f = jest.fn(() => new Promise<Response>(() => undefined)) as unknown as typeof fetch;
      let settled = false;
      const p = explainDifferently({ ...base, proxyUrl: 'https://p', fetchImpl: f }).then((r) => {
        settled = true;
        return r;
      });
      await jest.advanceTimersByTimeAsync(11_999);
      expect(settled).toBe(false);
      await jest.advanceTimersByTimeAsync(1);
      await expect(p).resolves.toEqual({ status: 'unavailable' });
    });
  });
});
