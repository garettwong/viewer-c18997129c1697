'use strict';
const el=id=>document.getElementById(id),txt=(id,s)=>el(id).textContent=s,stage=el('stage'),bar=el('bar');
let content,key,pos=0,serial=0,mode='split',urls=[];
async function bytes(file){
 let res=await fetch(file+'?v=27',{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
 if(!res.ok)throw Error('asset');
 let v=new Uint8Array(await res.arrayBuffer());
 return crypto.subtle.decrypt({name:'AES-GCM',iv:v.slice(0,12),additionalData:new TextEncoder().encode(file)},key,v.slice(12))
}
function slide(n){
 n=Math.max(0,Math.min(n,100));bar.value=n;stage.style.setProperty('--split',n+'%');stage.style.setProperty('--opacity',n/100)
}
let dragging=false;
function move(e){
 const box=stage.getBoundingClientRect();slide((e.clientX-box.left)/box.width*100)
}
stage.onpointerdown=e=>{if(e.isPrimary&&mode!=='edges'&&el('msg').hidden){dragging=true;stage.setPointerCapture(e.pointerId);move(e)}};
stage.onpointermove=e=>{if(e.isPrimary&&dragging)move(e)};
stage.onlostpointercapture=stage.onpointercancel=stage.onpointerup=()=>dragging=false;
bar.oninput=()=>slide(+bar.value);el('a').onclick=()=>slide(100);el('b').onclick=()=>slide(0);
el('prev').onclick=()=>show(pos-1);el('next').onclick=()=>show(pos+1);
el('list').onchange=e=>show(+e.target.value);
const modes=['split','blend','edges','before'];
for(const id of modes)el(id).onclick=()=>show(pos,id);
function splitLabels(a,b){txt('l',a);txt('r',b)}
async function show(i,how='split'){
 const id=++serial,N=content.rows.length;pos=(i+N)%N;el('list').value=pos;
 const v=content.rows[pos];mode=how;slide(50);
 el('before').hidden=!v.old;for(const x of modes)el(x).setAttribute('aria-pressed',x===how);
 const old=how==='before',edge=how==='edges';
 stage.dataset.mode=old?'split':how;
 el('msg').hidden=false;txt('msg','載入中…');stage.style.aspectRatio=v.size.join(' / ');
 el('bar').parentElement.hidden=edge;
 txt('a',old?'舊版':'實相');txt('b',old?'新版':'模型');
 splitLabels(old?v.previous:edge?'青色 · 實相':'實相  '+v.vehicle,edge?'紫色 · 模型':'模型  '+v.version);
 txt('hint',edge?'白色代表兩邊輪廓重合，雙指放大睇細節':how==='blend'?'拖動下方滑桿調整透明度':old?'左邊係改前，右邊係改後。兩個版本嘅鏡位或有調整。':'左右拖動分界線，雙指放大睇細節');
 txt('heading',v.head);txt('note',v.note);txt('meta',v.credit);txt('legend',content.legend);
 el('numbers').replaceChildren();
 for(let n=0;n<2;n++){let t=document.createElement('span'),b=document.createElement('strong');b.textContent=v.score[n]+' px';t.append(content.directions[n]+' ',b);el('numbers').append(t)}
 let fresh=[];
 try{
 const files=edge?[v.edges]:[old?v.old:v.photo,v.model];
 const blobs=await Promise.all(files.map(bytes));
 if(id!==serial)return;
 fresh=blobs.map(x=>URL.createObjectURL(new Blob([x],{type:'image/png'})));
 let ims=await Promise.all(fresh.map(async u=>{let im=new Image();im.src=u;await im.decode();if(im.naturalWidth!==v.size[0]||im.naturalHeight!==v.size[1])throw Error('grid');return im}));
 if(id!==serial){fresh.forEach(x=>URL.revokeObjectURL(x));return}
 for(const [k,im] of [['left',ims[0]],['right',ims[1]]]){
  if(im){im.id=k;im.alt=el(k==='left'?'l':'r').textContent;el(k).replaceWith(im)}
 }
 el('right').style.display=edge?'none':'block';urls.forEach(x=>URL.revokeObjectURL(x));urls=fresh;el('msg').hidden=true;
 }catch(e){fresh.forEach(x=>URL.revokeObjectURL(x));if(id===serial){txt('msg','未能載入，請輕觸重試');el('msg').onclick=()=>show(pos,mode)}}
}
async function start(){
 try{
 let secret=location.hash.slice(1);
 if(!/^[a-zA-Z0-9_-]{43}$/.test(secret)){txt('status','請用獲分享嘅完整連結開啟。');return}
 let raw=Uint8Array.from(atob(secret.replace(/-/g,'+').replace(/_/g,'/')+'='),x=>x.charCodeAt(0));
 key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);
 content=JSON.parse(new TextDecoder().decode(await bytes('index.bin')));
 for(const k of ['title','state','sub','method'])txt(k,content[k]);document.title=content.title;
 el('list').replaceChildren(...content.rows.map((v,i)=>new Option(String(i+1).padStart(2,'0')+' / '+content.rows.length+'　'+v.name,i)));
 el('status').hidden=true;el('app').hidden=false;
 const startAt=Number(new URLSearchParams(location.search).get('view'));
 const direct=Number.isInteger(startAt)&&startAt>0&&startAt<=content.rows.length;
 await show(direct?startAt-1:0);
 if(direct)slide(0);
 }catch(e){txt('status','未能開啟，請用完整連結再試。')}
}
start();

