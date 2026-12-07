import { describe, expect, it } from 'vitest';
import { addition, subtraction, allowedNumbers, tableRound, answer, expression, key } from '../src/domain/engine';
function random() { let state = 17; return () => { state = (state * 16807) % 2147483647; return state / 2147483647; }; }
describe('arithmetic', () => {
  it('honours table exclusions and division roles', () => {
    expect(allowedNumbers(12,true)).toEqual([2,3,4,5,6,7,8,9,11,12]);
    const q = tableRound('division',[4],[3],{ordered:true})[0];
    expect(expression(q)).toBe('12 ÷ 4'); expect(answer(q)).toBe(3);
  });
  it('canonicalizes multiplication but not division', () => {
    const q = tableRound('multiplication',[2],[3])[0];
    expect(key(q)).toBe(key({...q,base:3,second:2}));
    expect(key({...q,operation:'division'})).not.toBe(key({...q,operation:'division',base:3,second:2}));
  });
  it('samples distinct valid addition pairs including tight large limits', () => {
    const qs = addition({highestResult:2147483647,minimumResult:2147483647,random:random()});
    expect(qs).toHaveLength(20); expect(new Set(qs.map(key)).size).toBe(20);
    expect(qs.every(q => answer(q) === 2147483647 && q.base > 0 && q.second > 0)).toBe(true);
    expect(addition({highestInput:1,minimumResult:3})).toEqual([]);
  });
  it('includes subtraction at its lower result and handles small pools', () => {
    const qs = subtraction(3,2,random()); expect(qs).toHaveLength(1); expect(answer(qs[0])).toBe(2);
  });
});

it('samples bounded pairs even with a constant random source', () => {
  const questions = addition({ highestResult: 2147483647, random: () => 0 });
  expect(new Set(questions.map(key)).size).toBe(20);
  expect(questions.every(q => answer(q) <= 2147483647)).toBe(true);
});

import { hints, leadingDigits, reviewNumbers } from '../src/domain/engine';

it.each([0, 1, 3, 5])('plans an adjacent-safe review with repeat count %i', repeat => {
  const pool = allowedNumbers(10, true);
  const review = reviewNumbers(pool, [5, 5, 100], { repeat, previous: 5, size: 10, random: random() });
  expect(review).toHaveLength(10);
  expect(review[0]).not.toBe(5);
  expect(review.every((n, i) => pool.includes(n) && n !== review[i - 1])).toBe(true);
  if (repeat) expect(review.filter(n => n === 5)).toHaveLength(repeat);
});

it('keeps ordered review ascending when unprioritized and supports a singleton', () => {
  expect(reviewNumbers([2, 3, 4], [3], { repeat: 0, ordered: true })).toEqual([2, 3, 4, 2]);
  expect(reviewNumbers([1], [1], { previous: 1 })).toEqual([1]);
});

it('uses both concrete mixed operations and shortens wildcard review after correct answers', () => {
  const mixed = tableRound('mixed', [2], [1, 2], { random: random() });
  expect(mixed.map(key).sort()).toEqual(['division:2:1', 'division:2:2', 'multiplication:1:2', 'multiplication:2:2']);
  const first = tableRound('multiplication', [2, 3], [2, 3], { wildcard: true, random: random() });
  expect(first).toHaveLength(3);
  const exceptOne = new Set(first.slice(1).map(key));
  expect(tableRound('multiplication', [2, 3], [2, 3], { wildcard: true, excludeKeys: exceptOne }).map(key)).toEqual([key(first[0])]);
  expect(tableRound('multiplication', [2, 3], [2, 3], { wildcard: true, excludeKeys: new Set(first.map(key)) })).toEqual([]);
});

it('uses Android hint priorities, separators, sign choices and leading digits', () => {
  const q = { mode: 'mixed', operation: 'multiplication', base: 5, second: 7, swapped: false } as const;
  expect(hints(q, { multiplication: '·', division: ':' })).toEqual([' 6 ·  5 = 30', '30 +  5 = 35']);
  expect(expression({ ...q, swapped: true })).toBe('5 × 7');
  expect(leadingDigits(q)).toBe('3');
  expect(hints({ ...q, operation: 'division' }, { multiplication: '·', division: '/' })).toEqual([
    ' 5 · __ = 35', '', '----------------', '', '25 /  5 =  5', ' 5 +  1 +  1 = __',
  ]);
  expect(leadingDigits({ ...q, operation: 'division' })).toBe('');
});
