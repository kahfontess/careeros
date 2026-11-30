import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {ROOT,readDb,transaction,updateJob,refreshFeeds,recordEvent,STATUSES,now} from './lib.mjs';

const port=Number(process.env.PORT||4317), token=crypto.randomBytes(32).toString('hex');
let refreshing=false;
const server=http.createServer(async(req,res)=>{
  const respond=(code,value,type='application/json; charset=utf-8')=>{res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; form-action 'self'"});res.end(type.startsWith('application/json')?JSON.stringify(value):value);};
  try {
    if(![`127.0.0.1:${port}`,`localhost:${port}`].includes(req.headers.host)) return respond(403,{error:'Host não permitido.'});
    const url=new URL(req.url,`http://127.0.0.1:${port}`),p=url.pathname;
    if(!['GET','POST','PATCH'].includes(req.method))return respond(405,{error:'Método indisponível.'});
    if(req.method!=='GET') {
      if(req.headers['x-careeros-token']!==token)return respond(403,{error:'Atualize a página para continuar.'});
      if(req.headers.origin&&!['http://127.0.0.1:'+port,'http://localhost:'+port].includes(req.headers.origin))return respond(403,{error:'Origem não permitida.'});
    }
    let body={};
    if(req.method!=='GET') {
      let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>150000)throw Error('Conteúdo grande demais.');}
      body=raw?JSON.parse(raw):{};
    }
    if(p==='/api/state'&&req.method==='GET')return respond(200,{...await readDb(),token,statuses:STATUSES});
    if(p==='/api/export'&&req.method==='GET'){res.setHeader('Content-Disposition','attachment; filename="careeros-backup.json"');return respond(200,await readDb());}
    if(p==='/api/events'&&req.method==='GET')return respond(200,(await readDb()).events);
    if(p==='/api/refresh'&&req.method==='POST'){
      if(refreshing)return respond(409,{error:'Uma atualização já está em andamento.'});
      refreshing=true;try{return respond(200,{report:await refreshFeeds()});}finally{refreshing=false;}
    }
    if(p.startsWith('/api/jobs/')&&req.method==='PATCH')return respond(200,await transaction(db=>updateJob(db,decodeURIComponent(p.slice(10)),body)));
    if(p==='/api/profile'&&req.method==='PATCH')return respond(200,await transaction(db=>{
      if(typeof body.english==='string'&&body.english!==db.profile.english)for(const j of db.jobs)if(j.resume)j.resumeStale=true;
      for(const k of ['english','educationCurrent','availability','notes'])if(typeof body[k]==='string')db.profile[k]=body[k].slice(0,3000);
      db.profile.reviewedAt=body.reviewed?now():null;
      for(const j of db.jobs)if(j.approval){j.approval=null;if(j.status==='approved')j.status='draft';}
      recordEvent(db,'profile.updated',{});return db.profile;
    }));
    if(p.startsWith('/api/'))return respond(404,{error:'Operação indisponível. O CareerOS não envia candidaturas.'});
    if(req.method!=='GET')return respond(405,{error:'Método indisponível.'});
    const relative=p==='/'?'public/index.html':p.startsWith('/resumes/')?p.slice(1):`public/${p.slice(1)}`;
    const file=path.resolve(ROOT,relative);
    const allowed=[path.join(ROOT,'public')+path.sep,path.join(ROOT,'resumes')+path.sep];
    if(!allowed.some(base=>file.startsWith(base)))return respond(403,{error:'Arquivo indisponível.'});
    const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.pdf':'application/pdf','.md':'text/plain; charset=utf-8'};
    try {return respond(200,await fs.readFile(file),mime[path.extname(file)]||'application/octet-stream');}catch(e){if(e.code==='ENOENT')return respond(404,{error:'Arquivo não encontrado.'});throw e;}
  }catch(e){respond(400,{error:e.message});}
});
server.listen(port,'127.0.0.1',()=>console.log(`CareerOS disponível em http://127.0.0.1:${port}`));
