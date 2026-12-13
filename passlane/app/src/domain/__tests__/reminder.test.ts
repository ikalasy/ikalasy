import { DEFAULT_REMINDER, formatTime, normalizeTime, reminderCopy } from '../reminder';

describe('reminderCopy', () => {
  it('mentions due reviews when there are any', () => {
    const c = reminderCopy({ dailyGoal: 10, dueCount: 4 });
    expect(c.body).toContain('4 review questions are due today');
    expect(c.body).toContain('10-question');
    expect(reminderCopy({ dailyGoal: 10, dueCount: 1 }).body).toContain('1 review question is due');
  });
  it('does not mention reviews when nothing is due', () => {
    const c = reminderCopy({ dailyGoal: 5, dueCount: 0 });
    expect(c.body).not.toMatch(/review/i);
    expect(c.body).toContain('5-question');
  });
  it('is informative with no guilt or streak threats', () => {
    for (const dueCount of [0, 2]) {
      for (const dailyGoal of [5, 10, 20]) {
        const { title, body } = reminderCopy({ dailyGoal, dueCount });
        const text = `${title} ${body}`;
        expect(title.length).toBeGreaterThan(0);
        expect(text).not.toMatch(/streak|lose|lost|miss|don't forget|disappoint|guarantee|!/i);
      }
    }
  });
});

describe('formatTime', () => {
  it.each([
    [19, 0, '7:00 PM'], [0, 0, '12:00 AM'], [12, 0, '12:00 PM'], [9, 5, '9:05 AM'], [23, 59, '11:59 PM'], [11, 30, '11:30 AM'],
  ])('%d:%d -> %s', (h, m, s) => {
    expect(formatTime(h, m)).toBe(s);
  });
  it('formats the default reminder', () => {
    expect(DEFAULT_REMINDER).toEqual({ enabled: false, hour: 19, minute: 0 });
    expect(formatTime(DEFAULT_REMINDER.hour, DEFAULT_REMINDER.minute)).toBe('7:00 PM');
  });
});

describe('normalizeTime', () => {
  it.each([
    [7, 30, 7, 30], [-1, -5, 0, 0], [24, 60, 23, 59], [7.4, 29.6, 7, 30], [NaN, Infinity, 0, 0],
  ])('(%p, %p) -> (%p, %p)', (h, m, eh, em) => {
    expect(normalizeTime(h, m)).toEqual({ hour: eh, minute: em });
  });
});
