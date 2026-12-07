import {describe,it,expect} from 'vitest';
import {PracticeClock,historyTrophies} from '../src/domain/clock';
import type {Clock} from '../src/storage/repository';
describe('active clock',()=>{
  it('counts only active time and stops at idle',()=>{ let now=0; const clock:Clock={id:'x',kind:'stopwatch',duration:null,elapsed:0,correct:0,total:0}; const c=new PracticeClock(clock,()=>now); now=1000;c.input();now=31000;c.settle();now=90000;c.settle();expect(clock.elapsed).toBe(30000);c.input();now=91000;c.submit(true);expect(clock.elapsed).toBe(31000); expect(clock.total).toBe(1); });
  it('settles expiry before scoring',()=>{let now=0; const c=new PracticeClock({id:'x',kind:'timer',duration:2000,elapsed:0,correct:0,total:0},()=>now);c.input();now=2000;expect(c.submit(true)).toBe(false);expect(c.clock.total).toBe(0);expect(c.record(9)?.elapsed).toBe(2000);});
  it('uses history trophy thresholds',()=>{expect([historyTrophies(98,100),historyTrophies(95,100),historyTrophies(90,100),historyTrophies(0,0)]).toEqual([3,2,1,0]);});
});

it('renews the activity window, rounds display seconds, and enforces the stop threshold', () => {
  let now = 0;
  const clock = new PracticeClock({ id: 't', kind: 'timer', duration: 60000, elapsed: 0, total: 0, correct: 0 }, () => now);
  clock.input();
  now = 999;
  expect(clock.displaySeconds()).toBe(60);
  now = 1000;
  expect(clock.record(50)).toBeNull();
  clock.renew();
  now = 30999;
  clock.renew();
  now = 60999;
  expect(clock.displaySeconds()).toBe(0);
  expect(clock.record(1)).toMatchObject({ elapsed: 60000, finishedAt: 1, total: 0 });
});

it('extends the idle deadline on every input and excludes idle gaps', () => {
  let now = 0;
  const clock = new PracticeClock({ id: 's', kind: 'stopwatch', duration: null, elapsed: 0, total: 0, correct: 0 }, () => now);
  clock.input();
  now = 29000; clock.input();
  now = 58000; clock.settle();
  expect(clock.clock.elapsed).toBe(58000);
  now = 90000; clock.input();
  expect(clock.clock.elapsed).toBe(59000);
  now = 91000; clock.settle();
  expect(clock.clock.elapsed).toBe(60000);
});
