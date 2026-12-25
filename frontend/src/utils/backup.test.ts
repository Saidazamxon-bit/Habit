import { expect, it } from 'vitest';
import { parseBackup } from './backup';
import { blankHabit } from './habits';

const habit = { ...blankHabit('h1', '2026-12-01'), title: 'Kitob' };
const goal = { id: 'g1', title: 'B2', category: 'education', start_date: '2026-12-01', deadline: null, progress: 0, status: 'active', tasks: [{ id: 't', title: 'x', is_completed: true, position: 0 }] };
const file = (patch: object = {}) => JSON.parse(JSON.stringify({ app: 'HABIT', version: 1, habits: [habit], completions: [['h1', '2026-12-02', 1, 1], ['gone', '2026-12-02', 1, 1]], goals: [goal], ...patch }));

it('restores a valid file', () => {
  const b = parseBackup(file());
  expect(b.habits).toEqual([habit]);
  expect(b.completions).toEqual({ h1: { '2026-12-02': [1, 1] } });
  expect(b.goals[0]).toMatchObject({ progress: 100, status: 'completed' });
});
it('restores finance and accepts older files without it', () => {
  const finance = {
    transactions: [{ id: 'a', type: 'income', amount: 500, category: 'salary', note: '', date: '2026-12-01' }],
    savings: [{ id: 's', title: 'Uy', target: 0, deadline: null, moves: [{ id: 'm', date: '2026-12-02', amount: 100 }] }],
  };
  expect(parseBackup(file({ finance })).finance).toEqual(finance);
  expect(parseBackup(file())).not.toHaveProperty('finance');
});
it.each([
  ['not an object', null],
  ['another app', file({ app: 'X' })],
  ['bad date', file({ completions: [['h1', '2026-02-31', 1, 1]] })],
  ['bad weekday', file({ habits: [{ ...habit, weekdays: [9] }] })],
  ['empty title', file({ habits: [{ ...habit, title: ' ' }] })],
  ['duplicate ids', file({ habits: [habit, habit] })],
  ['bad amount', file({ finance: { transactions: [{ id: 'a', type: 'income', amount: 1.5, category: 'salary', date: '2026-12-01' }] } })],
  ['category of the other type', file({ finance: { transactions: [{ id: 'a', type: 'income', amount: 1, category: 'food', date: '2026-12-01' }] } })],
  ['bad category', file({ goals: [{ ...goal, category: 'x' }] })],
])('rejects %s', (_, input) => expect(() => parseBackup(input)).toThrow('Zaxira fayli'));
