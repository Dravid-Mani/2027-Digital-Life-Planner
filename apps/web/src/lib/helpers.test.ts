import { describe, expect, it } from 'vitest';
import { formatCurrency } from './currency';
import { formatDisplayDate, getGreeting, toDateKey } from './date';

describe('Frontend formatting helpers', () => {
  it('formats INR with Indian numbering by default', () => {
    const formatted = formatCurrency(250000);
    expect(formatted).toContain('2,50,000');
    expect(formatted).toContain('₹');
  });

  it('formats USD when configured', () => {
    const formatted = formatCurrency(1250.5, 'USD', 'en-US');
    expect(formatted).toBe('$1,250.50');
  });

  it('formats dates and greetings deterministically', () => {
    expect(toDateKey(new Date(2027, 0, 15))).toBe('2027-01-15');
    expect(formatDisplayDate('2027-01-15', 'd MMM yyyy')).toBe('15 Jan 2027');
    expect(getGreeting(new Date(2027, 0, 15, 9, 0))).toBe('Good morning');
    expect(getGreeting(new Date(2027, 0, 15, 14, 0))).toBe('Good afternoon');
    expect(getGreeting(new Date(2027, 0, 15, 20, 0))).toBe('Good evening');
  });
});
