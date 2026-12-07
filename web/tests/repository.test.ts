import { describe, it, expect } from 'vitest';
import { Repository, STORE_KEY, createProfile, type Store } from '../src/storage/repository';
function memory() { let value: string | null = null; return {getItem:()=>value,setItem:(_:string,v:string)=>{value=v;},raw:()=>value}; }
describe('profile repository',()=>{
  it('creates a stable learner and isolates mutations',()=>{ const storage=memory(); const repo=new Repository(storage,()=> 'one'); const first=repo.load(); expect(first.activeProfileId).toBe('one'); const seeded: Store={...first,profilesById:{...first.profilesById,two:createProfile('two')}}; storage.setItem(STORE_KEY,JSON.stringify(seeded)); repo.load(); repo.mutate('two',p=>{p.settings.repeat=5; p.scores.division['3']=2;}); const result=repo.load(); expect(result.profilesById.one.settings.repeat).toBe(3); expect(result.profilesById.two.scores.division['3']).toBe(2); });
  it('preserves malformed documents and the confirmed revision after write failure',()=>{ const storage=memory(); storage.setItem(STORE_KEY,'{bad'); const repo=new Repository(storage,()=> 'one'); expect(()=>repo.load()).toThrow(); expect(storage.raw()).toBe('{bad'); const failing={getItem:()=>null,setItem:()=>{throw new Error('quota');}}; expect(()=>new Repository(failing).load()).toThrow('quota'); });
});
it('rejects unsupported schema without overwriting it',()=>{const storage=memory();storage.setItem(STORE_KEY,'{"schemaVersion":99}');const before=storage.raw();expect(()=>new Repository(storage).load()).toThrow();expect(storage.raw()).toBe(before);});
it('keeps the last confirmed revision after a failed update',()=>{const storage=memory();let fail=false;const repo=new Repository({getItem:storage.getItem,setItem:(k,v)=>{if(fail)throw new Error('quota');storage.setItem(k,v);}},()=> 'one');repo.load();const before=storage.raw();fail=true;expect(()=>repo.mutate('one',p=>{p.timerMinutes=60;})).toThrow('quota');expect(storage.raw()).toBe(before);expect(repo.snapshot().profilesById.one.timerMinutes).toBe(30);});
it('migrates the single-profile schema without replacing its identity or scores', () => {
  const storage = memory();
  const profile = createProfile('legacy');
  profile.scores.mixed.wildcard = 1;
  storage.setItem(STORE_KEY, JSON.stringify({ schemaVersion: 0, profile, revision: 4 }));
  const store = new Repository(storage).load();
  expect(store.activeProfileId).toBe('legacy');
  expect(store.profilesById.legacy.scores.mixed.wildcard).toBe(1);
  expect(JSON.parse(storage.raw()!).schemaVersion).toBe(1);
});
