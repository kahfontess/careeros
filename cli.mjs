import fs from 'node:fs/promises';
import {readDb,transaction,mergeJobs,refreshFeeds,recordEvent} from './lib.mjs';
const [command,file]=process.argv.slice(2);
if(command==='refresh') {
  const report=await refreshFeeds();console.log(JSON.stringify(report,null,2));if(report.every(x=>!x.ok))process.exitCode=1;
}else if(command==='import'&&file){
  const input=JSON.parse(await fs.readFile(file,'utf8'));if(!Array.isArray(input))throw Error('Importe uma lista JSON de vagas.');
  if(input.some(x=>!x.url||!x.title||!x.company))throw Error('Cada vaga precisa de empresa, título e link.');
  console.log(JSON.stringify(await transaction(db=>{const r=mergeJobs(db,input);recordEvent(db,'import',r);return r;})));
}else if(command==='summary'){
  const db=await readDb();console.log(JSON.stringify({jobs:db.jobs.map(({id,company,title,status,screening,availability,url})=>({id,company,title,status,screening,availability,url})),lastRefresh:db.lastRefresh},null,2));
}else {console.log('CareerOS: node cli.mjs refresh | import arquivo.json | summary');process.exitCode=1;}
