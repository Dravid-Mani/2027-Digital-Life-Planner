import { GoalStatus, TaskStatus, TransactionType } from '@prisma/client';
import {
  computeSignedDeltaCents,
  fromCents,
  toCents,
} from '../src/modules/finance/finance.service';
import { computeGoalProgress } from '../src/modules/goals/goals.service';
import { calculateStreaks } from '../src/modules/habits/habits.service';

describe('Domain Logic Unit Tests', () => {
  describe('Finance arithmetic (zero floating-point drift)', () => {
    it('converts decimal amounts to integer cents and back accurately', () => {
      expect(toCents(0.1) + toCents(0.2)).toBe(30);
      expect(fromCents(toCents(0.1) + toCents(0.2))).toBe(0.3);
      expect(fromCents(toCents(250000.55) - toCents(45000.25))).toBe(205000.3);
    });

    it('computes signed delta cents for INCOME, EXPENSE, and TRANSFER', () => {
      expect(computeSignedDeltaCents(TransactionType.INCOME, 50000)).toBe(50000);
      expect(computeSignedDeltaCents(TransactionType.EXPENSE, 18500)).toBe(-18500);
      expect(computeSignedDeltaCents(TransactionType.TRANSFER, 10000)).toBe(0);
    });
  });

  describe('Goal progress calculation', () => {
    it('uses numeric targetValue/currentValue when targetValue > 0', () => {
      expect(
        computeGoalProgress({
          status: GoalStatus.IN_PROGRESS,
          targetValue: 500000,
          currentValue: 390000,
          milestones: [],
          tasks: [],
        }),
      ).toBe(78);
    });

    it('caps numeric progress at 100%', () => {
      expect(
        computeGoalProgress({
          status: GoalStatus.IN_PROGRESS,
          targetValue: 100,
          currentValue: 150,
          milestones: [],
          tasks: [],
        }),
      ).toBe(100);
    });

    it('computes progress from milestones and linked tasks when targetValue is null', () => {
      expect(
        computeGoalProgress({
          status: GoalStatus.IN_PROGRESS,
          targetValue: null,
          currentValue: 0,
          milestones: [{ isCompleted: true }, { isCompleted: false }],
          tasks: [{ status: TaskStatus.DONE }, { status: TaskStatus.TODO }],
        }),
      ).toBe(50);
    });
  });

  describe('Habit streak calculation', () => {
    it('returns 0 streaks for empty logs', () => {
      expect(calculateStreaks([], '2027-01-15')).toEqual({
        currentStreak: 0,
        bestStreak: 0,
      });
    });

    it('calculates current and best streaks across consecutive days', () => {
      const dates = [
        '2027-01-01',
        '2027-01-02',
        '2027-01-03',
        '2027-01-04',
        '2027-01-10',
        '2027-01-11',
      ];
      expect(calculateStreaks(dates, '2027-01-11')).toEqual({
        currentStreak: 2,
        bestStreak: 4,
      });
    });

    it('keeps current streak alive if completed yesterday', () => {
      const dates = ['2027-01-09', '2027-01-10'];
      expect(calculateStreaks(dates, '2027-01-11')).toEqual({
        currentStreak: 2,
        bestStreak: 2,
      });
    });
  });
});
