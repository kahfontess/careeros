import test from 'node:test';
import assert from 'node:assert/strict';
import {createDemo} from '../demo/model.mjs';
const storage=()=>{const data=new Map();return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};};
const clock=()=> '2026-12-01T12:00:00.000Z';
test('demo starts with fictional records and disconnected accounts',async()=>{
  const demo=createDemo(storage(),clock),state=await demo.request('/api/state');
  assert.equal(state.jobs.length,4);assert.equal(state.fictional,true);
  assert.equal(state.profile.email,'pessoa@example.test');
  assert.equal(state.integrations.gmail.connected,false);
  assert.equal(state.integrations.calendar.connected,false);
  assert.ok(state.jobs.every(j=>!j.url&&!j.resume&&!j.draft));
});
test('reading a public result cannot mutate stored state',async()=>{
  const demo=createDemo(storage(),clock),state=await demo.request('/api/state');
  state.jobs[0].notes='changed';
  assert.equal((await demo.request('/api/state')).jobs[0].notes,'');
});
test('local demo tracking survives recreation without accessing the real pipeline',async()=>{
  const disk=storage(),demo=createDemo(disk,clock);
  await demo.request('/api/jobs/demo-1','PATCH',{status:'draft',notes:'Fictional note'});
  const restored=await createDemo(disk,clock).request('/api/state');
  assert.equal(restored.jobs[0].notes,'Fictional note');assert.equal(restored.jobs[0].status,'draft');
});
test('demo cannot approve, send applications or access external endpoints',async()=>{
  const demo=createDemo(storage(),clock);
  for(const status of ['approved','applied','interview'])await assert.rejects(demo.request('/api/jobs/demo-1','PATCH',{status,notes:''}));
  await assert.rejects(demo.request('/api/send','POST',{}));
  await assert.rejects(demo.request('https://example.org','GET'));
});
test('bad notes and unknown jobs are rejected',async()=>{
  const demo=createDemo(storage(),clock);
  await assert.rejects(demo.request('/api/jobs/demo-1','PATCH',{status:'review',notes:'x'.repeat(3001)}));
  await assert.rejects(demo.request('/api/jobs/missing','PATCH',{status:'review',notes:''}));
  assert.equal((await demo.request('/api/state')).jobs[0].notes,'');
});
test('failed storage leaves the previous in-memory record unchanged',async()=>{
  const disk=storage(),demo=createDemo(disk,clock);disk.setItem=()=>{throw Error('quota');};
  await assert.rejects(demo.request('/api/jobs/demo-1','PATCH',{status:'draft',notes:'Do not persist'}),/não conseguiu salvar/);
  assert.equal((await demo.request('/api/state')).jobs[0].status,'review');
});
test('corrupt demo state is preserved',()=>{
  const disk=storage();disk.setItem('careeros-public-demo-v1','broken');
  assert.throws(()=>createDemo(disk,clock),/não foram apagados/);
  assert.equal(disk.getItem('careeros-public-demo-v1'),'broken');
});
test('profile review and refresh remain fictional without account connections',async()=>{
  const demo=createDemo(storage(),clock);
  await demo.request('/api/profile','PATCH',{english:'Avançado',reviewed:true});
  const report=await demo.request('/api/refresh','POST',{}),state=await demo.request('/api/state');
  assert.equal(state.profile.reviewedAt,clock());
  assert.equal(report.report[0].added,0);
  assert.ok(state.jobs.every(j=>j.checkedAt===null));
  assert.equal(state.integrations.gmail.connected,false);
});
