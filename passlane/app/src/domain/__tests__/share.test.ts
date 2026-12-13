import { APP_LINK, APP_NAME, buildShareMessage } from '../share';

describe('buildShareMessage', () => {
  it('carries score, title, streak, app name and link', () => {
    const m = buildShareMessage({ correct: 8, total: 10, title: 'General Knowledge', streak: 5 });
    expect(m).toContain('8/10');
    expect(m).toContain('80%');
    expect(m).toContain('General Knowledge');
    expect(m).toContain('5-day');
    expect(m).toContain(APP_NAME);
    expect(m).toContain(APP_LINK);
  });
  it('omits the streak when 0', () => {
    const m = buildShareMessage({ correct: 8, total: 10, title: 'Air Brakes', streak: 0 });
    expect(m).not.toMatch(/streak/i);
  });
  it('words passed and not-passed tests honestly', () => {
    expect(buildShareMessage({ correct: 9, total: 10, title: 'Air Brakes', streak: 1, passed: true })).toMatch(/passed/);
    const failed = buildShareMessage({ correct: 5, total: 10, title: 'Air Brakes', streak: 1, passed: false });
    expect(failed).not.toMatch(/passed/);
    expect(failed).toContain('5/10');
  });
  it('handles total 0 and rounds percentages', () => {
    expect(buildShareMessage({ correct: 0, total: 0, title: 'X', streak: 0 })).toContain('0/0 (0%)');
    expect(buildShareMessage({ correct: 2, total: 3, title: 'X', streak: 0 })).toContain('(67%)');
  });
  it('uses the Play Store link for the app', () => {
    expect(APP_NAME).toBe('PassLane');
    expect(APP_LINK).toBe('https://play.google.com/store/apps/details?id=com.passlane.app');
  });
});
