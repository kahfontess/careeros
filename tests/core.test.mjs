import test from 'node:test';
import assert from 'node:assert/strict';
import {canonicalUrl,mergeJobs,classify,normalizeFeed,updateJob,FEEDS} from '../lib.mjs';
test('deduplicates tracking links and preserves candidate work',()=>{
  const db={jobs:[{id:'a',url:'https://job-boards.greenhouse.io/a/jobs/1',company:'A',status:'draft',notes:'keep',draft:'text'}]};
  const r=mergeJobs(db,[{url:'https://boards.greenhouse.io/a/jobs/1?utm_source=test&gh_src=x',title:'Junior',company:'A'}]);
  assert.equal(db.jobs.length,1);assert.equal(db.jobs[0].notes,'keep');assert.equal(db.jobs[0].draft,'text');assert.equal(r.updated,1);
  assert.equal(canonicalUrl('https://example.com/jobs?id=1&utm_source=x'),'https://example.com/jobs?id=1');
});
test('remote alone does not establish Brazil eligibility',()=>{
  assert.equal(classify({title:'Junior Software Engineer',locations:'Remote, United States',isRemote:true}).geo,'unknown');
  assert.equal(classify({title:'Senior Software Engineer',locations:'Brazil Remote'}).verdict,'outside');
  assert.equal(classify({title:'Junior Software Engineer',locations:'Home based - Worldwide',text:'Ability to travel twice a year for company events'}).verdict,'outside');
});
test('Ashby secondary Brazil locations establish geographic eligibility',()=>{
  const j=normalizeFeed(FEEDS[0],[{id:'1',title:'Junior Software Engineer',location:'Colombia',secondaryLocations:[{location:'Brazil'}],isRemote:true,jobUrl:'https://jobs.ashbyhq.com/example/1'}])[0];
  assert.equal(j.geo,'eligible');assert.equal(j.screening,'review');
});
test('approval requires a reviewed profile, valid listing, and actual draft',()=>{
  const j={id:'1',title:'Junior',url:'https://example.com/1',draft:'Hello',resume:'/resumes/a.pdf',screening:'review',geo:'eligible',availability:'open',checkedAt:new Date().toISOString(),status:'draft'};
  const db={profile:{},jobs:[j],events:[]};
  assert.throws(()=>updateJob(db,'1',{status:'approved',reviewed:true}),/perfil/);
  db.profile.reviewedAt=new Date().toISOString();updateJob(db,'1',{status:'approved',reviewed:true});assert.ok(j.approval);
  updateJob(db,'1',{draft:'A changed message'});assert.equal(j.approval,null);assert.equal(j.status,'draft');
  assert.throws(()=>updateJob(db,'1',{status:'applied'}),/comprovante/);
});
test('an unavailable or restricted listing cannot be approved',()=>{
  const db={profile:{reviewedAt:'now'},events:[],jobs:[{id:'1',draft:'Hi',resume:'cv.pdf',screening:'outside',geo:'eligible',availability:'open',checkedAt:new Date().toISOString()}]};
  assert.throws(()=>updateJob(db,'1',{status:'approved',reviewed:true}),/restrições/);
});
