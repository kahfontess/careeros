import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const ROOT = path.dirname(fileURLToPath(import.meta.url));
export const DATA = process.env.CAREEROS_DATA_DIR || path.join(ROOT, 'data');
const DB = path.join(DATA, 'pipeline.json');
export const STATUSES = {new:'Nova',review:'Em análise',confirm:'A confirmar',draft:'Rascunho',approved:'Aprovada para envio',applied:'Enviada',interview:'Entrevista',rejected:'Recusada',archived:'Arquivada'};
export const now = () => new Date().toISOString();
export const hash = value => crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function canonicalUrl(value) {
  const u = new URL(value);
  if (!['https:', 'http:'].includes(u.protocol)) throw Error('Link inválido.');
  if (/greenhouse\.io$/.test(u.hostname)) u.hostname = 'job-boards.greenhouse.io';
  u.hash = '';
  for (const k of [...u.searchParams.keys()]) if (/^(utm_|gh_src|source$|ref$|tracking)/i.test(k)) u.searchParams.delete(k);
  u.searchParams.sort();
  return u.toString().replace(/\/$/,'');
}
export function jobKey(job) {
  return job.source && job.externalId ? `${job.source}:${job.externalId}` : canonicalUrl(job.url);
}
export async function readDb() { return JSON.parse(await fs.readFile(DB, 'utf8')); }
export async function transaction(fn) {
  await fs.mkdir(DATA, {recursive:true});
  const lock = path.join(DATA,'write.lock');
  let handle;
  for (let i=0;i<250;i++) {
    try { handle = await fs.open(lock,'wx'); break; }
    catch (e) { if(e.code!=='EEXIST') throw e; await new Promise(r=>setTimeout(r,20)); }
  }
  if(!handle) throw Error('O pipeline está ocupado. Tente novamente.');
  try {
    const db = await readDb();
    const result = await fn(db);
    db.updatedAt = now();
    const temp = `${DB}.${process.pid}.${crypto.randomUUID()}.tmp`;
    await fs.writeFile(temp, JSON.stringify(db,null,2),'utf8');
    await fs.rename(temp,DB);
    return result;
  } finally { await handle.close(); await fs.unlink(lock); }
}
export function recordEvent(db,type,detail) {
  db.events.unshift({id:crypto.randomUUID(),at:now(),type,detail});
  db.events = db.events.slice(0,400);
}
export function mergeJobs(db,incoming) {
  let added=0,updated=0;
  for(const input of incoming) {
    const url=canonicalUrl(input.url);
    const regional=db.jobs.find(j=>j.source===input.source&&j.relatedPostings?.some(a=>a.externalId===String(input.externalId)));
    if(regional) {
      const alias=regional.relatedPostings.find(a=>a.externalId===String(input.externalId));
      alias.checkedAt=input.checkedAt||now();alias.availability=input.availability||'open';updated++;continue;
    }
    const existing=db.jobs.find(j=>jobKey(j)===jobKey(input)||canonicalUrl(j.url)===url);
    if(existing) {
      // A new observation never overwrites candidate notes, status, or application text.
      existing.lastSeenAt=now(); existing.checkedAt=input.checkedAt||now();
      if(input.availability) existing.availability=input.availability;
      const observation=hash(input.sourceFingerprint||{title:input.title,location:input.location,requirements:input.requirements});
      if(existing.observationHash && existing.observationHash!==observation) {
        existing.sourceChanged=true; existing.approval=null;
        if(existing.status==='approved') existing.status='confirm';
      }
      existing.observationHash=observation;
      updated++;
    } else {
      db.jobs.push({...input,id:input.id||crypto.randomUUID(),url,status:input.status||'confirm',notes:'',firstSeenAt:now(),lastSeenAt:now(),approval:null,observationHash:hash(input.sourceFingerprint||{title:input.title,location:input.location,requirements:input.requirements})});
      added++;
    }
  }
  return {added,updated};
}
export function cleanHtml(s='') {
  for(let i=0;i<3;i++) s=s.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;|&#x27;/g,"'").replace(/&nbsp;/g,' ');
  return s.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
}
export function classify({title='',locations='',text='',isRemote=false}) {
  const junior=/\b(junior|jr\.?|intern(ship)?|new grad|graduate|entry.level|trainee|apprentice)\b/i.test(title);
  const senior=/\b(senior|sr\.?|staff|principal|lead|manager|director)\b/i.test(title);
  const software=/software|developer|engineering|desenvolv|programador/i.test(title);
  const geo=/\b(braz[is]l|brasil|worldwide|global|latam|latin america|americas)\b/i.test(locations)?'eligible':'unknown';
  const remote=isRemote||/remote|home.based/i.test(locations);
  const travel=/travel.{0,100}(company|international|events|year)|(?:two|2).{0,25}(four|4).{0,25}(times|year)|sprints in person/i.test(text);
  return {junior,software,senior,geo,remote,travel,verdict:!junior||senior||!software||travel?'outside':remote&&geo==='eligible'?'review':'confirm'};
}
export const FEEDS = [
  {id:'ashby:canals',name:'Canals',kind:'ashby',url:'https://api.ashbyhq.com/posting-api/job-board/canals?includeCompensation=true'},
  {id:'greenhouse:sezzle',name:'Sezzle',kind:'greenhouse',url:'https://boards-api.greenhouse.io/v1/boards/sezzle/jobs?content=true'},
  {id:'greenhouse:canonical',name:'Canonical',kind:'greenhouse',url:'https://boards-api.greenhouse.io/v1/boards/canonical/jobs?content=true'}
];
export function normalizeFeed(feed,items) {
  return items.filter(x=>/junior|intern|graduate|entry.level|trainee|apprentice/i.test(x.title)&&/software|developer|engineering/i.test(x.title)&&x.isListed!==false).map(x=>{
    const location=[typeof x.location==='string'?x.location:x.location?.name,...(x.secondaryLocations||[]).map(a=>a.location)].filter(Boolean).join('; ');
    const text=cleanHtml(x.descriptionPlain||x.content||'');
    const screening=classify({title:x.title,locations:location,text,isRemote:x.isRemote});
    const id=x.id||new URL(x.jobUrl).pathname.split('/').filter(Boolean).at(-1);
    return {source:feed.id,externalId:String(id),company:feed.name,title:x.title.trim(),url:x.jobUrl||x.absolute_url,location,level:/intern/i.test(x.title)?'Internship':/graduate/i.test(x.title)?'New grad':'Junior',remote:screening.remote,geo:screening.geo,screening:screening.verdict,travel:screening.travel,availability:'open',checkedAt:now(),verification:'API pública do empregador',salary:'Não confirmada',currency:null,language:'Idioma de trabalho a confirmar',requirements:['Conferir requisitos no anúncio original.'],gaps:['Triagem automática; revisão humana pendente.'],reason:screening.travel?'O anúncio indica viagens/encontros presenciais.':screening.geo==='unknown'?'Elegibilidade para residente no Brasil não demonstrada pela localização.':'Verificar nível técnico, idioma e condições de contratação.',priority:screening.verdict==='review'?60:20,status:screening.verdict==='outside'?'archived':'confirm',sourceFingerprint:hash({title:x.title,location,text})};
  });
}
export async function refreshFeeds() {
  const observations=await Promise.all(FEEDS.map(async feed=>{
    try {
      const r=await fetch(feed.url,{signal:AbortSignal.timeout(25000),headers:{'User-Agent':'CareerOS/0.1 public-job-reader'}});
      if(!r.ok) throw Error(`HTTP ${r.status}`);
      const payload=await r.json();
      if(!Array.isArray(payload.jobs)) throw Error('Resposta sem lista de vagas.');
      return {feed,jobs:normalizeFeed(feed,payload.jobs),allIds:new Set(payload.jobs.map(x=>String(x.id||new URL(x.jobUrl).pathname.split('/').at(-1))))};
    } catch(e) {return {feed,error:e.message};}
  }));
  return transaction(db=>{
    const report=[];
    for(const item of observations) {
      if(item.error) {report.push({source:item.feed.name,ok:false,error:item.error});continue;}
      const relevant=item.jobs.filter(j=>j.geo==='eligible'||db.jobs.some(old=>jobKey(old)===jobKey(j)));
      const result=mergeJobs(db,relevant);
      for(const old of db.jobs.filter(j=>j.source===item.feed.id)) if(!item.allIds.has(String(old.externalId))) {
        old.availability='closed';old.checkedAt=now();old.approval=null;
        if(old.status==='approved')old.status='confirm';
      }
      report.push({source:item.feed.name,ok:true,...result,observed:relevant.length});
    }
    db.lastRefresh={at:now(),report};
    recordEvent(db,'refresh',report);
    return report;
  });
}
export function applicationSnapshot(db,j) {
  return hash({profile:db.profile,draft:j.draft,resume:j.resume,url:j.url,title:j.title,availability:j.availability,sourceChanged:j.sourceChanged});
}
export function updateJob(db,id,patch) {
  const j=db.jobs.find(j=>j.id===id); if(!j) throw Error('Vaga não encontrada.');
  if(patch.status && !STATUSES[patch.status]) throw Error('Status inválido.');
  if(patch.status==='approved') {
    if(!patch.reviewed) throw Error('Confirme a revisão dos documentos.');
    if(!(patch.draft??j.draft)?.trim()||!j.resume) throw Error('Prepare o texto e o currículo antes de aprovar.');
    if(j.resumeStale) throw Error('Atualize o currículo para refletir a alteração do seu perfil.');
    if(j.screening==='outside'||j.geo!=='eligible'||j.availability!=='open'||j.sourceChanged) throw Error('Resolva as restrições da vaga antes de aprovar.');
    if(Date.now()-Date.parse(j.checkedAt)>72*3600e3) throw Error('Verifique novamente a disponibilidade da vaga.');
    if(!db.profile.reviewedAt) throw Error('Revise e confirme seu perfil na aba Perfil.');
  }
  if(['applied','interview'].includes(patch.status)&&!j.receipt&&!patch.receipt?.trim()) throw Error('Registre um comprovante ou referência do envio realizado.');
  const changed=['draft','notes','receipt'].some(k=>typeof patch[k]==='string'&&patch[k]!==j[k]);
  if(changed && j.approval) {j.approval=null;if(j.status==='approved')j.status='draft';}
  for(const k of ['draft','notes','receipt'])if(typeof patch[k]==='string')j[k]=patch[k].slice(0,20000);
  if(patch.status)j.status=patch.status;
  if(patch.status==='approved')j.approval={at:now(),snapshot:applicationSnapshot(db,j),scope:'Revisão local. O envio externo depende de autorização no chat.'};
  else if(patch.status && patch.status!=='approved')j.approval=null;
  recordEvent(db,'job.updated',{id,status:j.status});
  return j;
}
