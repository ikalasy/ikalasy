import { reportExplanationMailto, SUPPORT_EMAIL } from '../helpers';

function parse(url: string) {
  const m = /^mailto:([^?]+)\?subject=([^&]*)&body=(.*)$/.exec(url);
  if (!m) throw new Error(`not a mailto with subject and body: ${url}`);
  return { to: m[1], subject: decodeURIComponent(m[2]), body: decodeURIComponent(m[3]) };
}

describe('reportExplanationMailto', () => {
  it('addresses support and carries question, chosen answer (1-based) and the AI text', () => {
    const r = parse(reportExplanationMailto({ questionId: 'gk-0042', chosenIndex: 2, explanation: 'Because & so = "yes"?' }));
    expect(r.to).toBe(SUPPORT_EMAIL);
    expect(SUPPORT_EMAIL).toMatch(/^[^@\s]+@[^@\s]+\.[a-z]+$/);
    expect(r.subject).toBe('PassLane: report AI explanation for gk-0042');
    expect(r.body).toContain('Question: gk-0042');
    expect(r.body).toContain('Answer chosen: 3');
    expect(r.body).toContain('Because & so = "yes"?');
  });

  it('encodes every reserved character so the link stays one mailto URL', () => {
    const url = reportExplanationMailto({ questionId: 'ab-0001', chosenIndex: 0, explanation: 'a&b=c?d#e\nnext line' });
    expect(url.split('?')).toHaveLength(2);
    expect(url).not.toMatch(/[\n#]/);
    expect(url.match(/&/g)).toHaveLength(1);
  });

  it('handles no chosen answer and truncates very long text', () => {
    const r = parse(reportExplanationMailto({ questionId: 'gk-0001', chosenIndex: null, explanation: 'x'.repeat(5000) }));
    expect(r.body).toContain('Answer chosen: none');
    expect(r.body.length).toBeLessThan(2000);
    expect(parse(reportExplanationMailto({ questionId: 'gk-0001', chosenIndex: -1, explanation: '' })).body).toContain('Answer chosen: none');
  });
});
