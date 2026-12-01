import {createDemo} from './demo-model.mjs';
try {
  window.CareerOSDemo=createDemo(localStorage);
  window.CareerOSDemo.exportBackup=async()=>{
    const data=await window.CareerOSDemo.request('/api/export');
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download='careeros-demo-backup.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  await import('./app.js');
}catch(error){const main=document.querySelector('#main');main.textContent=error.message;main.classList.add('demo-error');}
