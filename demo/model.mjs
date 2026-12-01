const KEY='careeros-public-demo-v1';
const STATUSES={new:'Nova',review:'Em análise',confirm:'A confirmar',draft:'Rascunho',rejected:'Recusada',archived:'Arquivada'};
const clone=value=>JSON.parse(JSON.stringify(value));
function initial(){
  const template={remote:true,geo:'eligible',availability:'open',screening:'review',currency:'',salary:'Não informado · exemplo fictício',language:'Inglês intermediário · exemplo',verification:'Dado fictício de demonstração',checkedAt:null,evidence:'Esta vaga não existe: foi criada para demonstrar o painel.',requirements:['Fundamentos de programação','Trabalho em equipe'],gaps:['Conferir requisitos antes de uma candidatura real'],notes:'',receipt:'',draft:null,resume:null,approval:null,url:''};
  return {version:1,fictional:true,updatedAt:null,profile:{name:'Pessoa Exemplo',email:'pessoa@example.test',english:'Intermediário',educationCurrent:'Formação fictícia em tecnologia',availability:'A definir',notes:'Perfil de demonstração. Não informe dados reais.',reviewedAt:null,github:'',linkedin:''},inbox:[],events:[],lastRefresh:null,integrations:{gmail:{connected:false,lastCheckedAt:null},calendar:{connected:false,lastCheckedAt:null,availability:{busy:[]}}},jobs:[
    {...clone(template),id:'demo-1',company:'Empresa Horizonte — fictícia',title:'Junior Backend Developer',location:'Remoto · Brasil · exemplo',level:'Junior',status:'review',priority:90,reason:'Exemplo de oportunidade remota para demonstrar triagem e acompanhamento.'},
    {...clone(template),id:'demo-2',company:'Laboratório Aurora — fictício',title:'Software Engineering Intern',location:'Remoto · LATAM · exemplo',level:'Internship',status:'draft',priority:80,reason:'Exemplo de estágio para experimentar o filtro de nível.'},
    {...clone(template),id:'demo-3',company:'Equipe Atlântico — fictícia',title:'Graduate Software Developer',location:'Remoto · Brasil · exemplo',level:'New grad',status:'confirm',priority:70,reason:'Exemplo de vaga para recém-formados com pontos ainda a confirmar.'},
    {...clone(template),id:'demo-4',company:'Estúdio Norte — fictício',title:'Senior Software Engineer',location:'Presencial · exemplo',remote:false,geo:'unknown',screening:'outside',level:'Senior',status:'archived',priority:10,reason:'Fora do filtro inicial de cargos de entrada e trabalho remoto.'}
  ]};
}
function validate(db){
  if(!db||db.version!==1||db.fictional!==true||!Array.isArray(db.jobs)||db.jobs.length!==4||!db.profile||!Array.isArray(db.events))throw Error('Dados de demonstração inválidos. O conteúdo anterior foi preservado.');
  const ids=new Set();
  for(const j of db.jobs){if(!['demo-1','demo-2','demo-3','demo-4'].includes(j.id)||ids.has(j.id)||!STATUSES[j.status]||typeof j.notes!=='string'||j.notes.length>3000)throw Error('Registro de demonstração incompatível.');ids.add(j.id);}
  return db;
}
export function createDemo(storage,clock=()=>new Date().toISOString()){
  let db;
  const raw=storage.getItem(KEY);
  try{db=raw?validate(JSON.parse(raw)):initial();}catch{throw Error('Não foi possível ler a demonstração salva. Os dados não foram apagados. Use outro perfil de navegador para começar uma demonstração vazia.');}
  function commit(next,type){
    next.updatedAt=clock();next.events.unshift({at:next.updatedAt,type,detail:{fictional:true}});next.events=next.events.slice(0,100);
    validate(next);
    try{storage.setItem(KEY,JSON.stringify(next));}catch{throw Error('O navegador não conseguiu salvar. A alteração não foi confirmada.');}
    db=next;
  }
  async function request(path,method='GET',body={}){
    if(path==='/api/state'&&method==='GET')return {...clone(db),statuses:{...STATUSES},token:'public-demo-not-an-auth-token'};
    if(path==='/api/export'&&method==='GET')return clone(db);
    if(path==='/api/refresh'&&method==='POST'){
      const next=clone(db);next.lastRefresh=clock();commit(next,'demo.refreshed');
      return {report:[{ok:true,source:'Exemplos fictícios locais',added:0,updated:4}]};
    }
    if(path==='/api/profile'&&method==='PATCH'){
      const next=clone(db);
      for(const field of ['english','educationCurrent','availability','notes'])if(typeof body[field]==='string')next.profile[field]=body[field].slice(0,3000);
      next.profile.reviewedAt=body.reviewed?clock():null;commit(next,'demo.profile.updated');return clone(db.profile);
    }
    if(path.startsWith('/api/jobs/')&&method==='PATCH'){
      const id=decodeURIComponent(path.slice(10)),next=clone(db),job=next.jobs.find(j=>j.id===id);
      if(!job)throw Error('Exemplo não encontrado.');
      if(!Object.hasOwn(STATUSES,body.status))throw Error('Este status não está disponível na demonstração. Nenhuma candidatura é enviada.');
      if(typeof body.notes!=='string'||body.notes.length>3000)throw Error('Use até 3.000 caracteres nas anotações.');
      job.status=body.status;job.notes=body.notes;job.receipt='';commit(next,'demo.job.updated');return clone(job);
    }
    throw Error('A demonstração não executa esta operação nem acessa contas externas.');
  }
  return {request};
}
