'use strict';
// v4.3: persist the private review queue separately; never migrate the inventory DB.
const norm35=v=>String(v??'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
const sourceKey35=c=>c.sourceId?norm35(c.source)+'|'+String(c.sourceId).trim():'';
const signature35=c=>JSON.stringify([c.player,c.year,c.set,c.number,c.parallel,c.serial,c.grade,c.flags].map(norm35));
const complete35=c=>!!(c.player&&c.year&&c.set&&c.number&&!/^(unidentified|unnamed)/i.test(c.player));
const aliases35=c=>Array.isArray(c.importAliases35)?c.importAliases35:[];
const seen35=(list,c)=>{const k=sourceKey35(c);return !!k&&list.some(x=>sourceKey35(x)===k||aliases35(x).includes(k))};
function matches35(list,c){
  const photo=c.front_image||c.photo;
  const strong=list.filter(x=>x.id===c.id||(photo&&(x.front_image===photo||x.photo===photo))||(complete35(c)&&complete35(x)&&signature35(x)===signature35(c)));
  const name=norm35(c.player);
  const nearby=name&&!/^(unidentified|unnamed)/i.test(name)?list.filter(x=>norm35(x.player)===name&&!strong.includes(x)):[];
  return [...strong,...nearby].slice(0,100);
}
function decision35(list,c,action,target){
  if(seen35(list,c)||list.some(x=>x.id===c.id))throw Error('This record was already processed.');
  if(action==='add'){
    if(!c.player||/^(unidentified|unnamed)/i.test(c.player))throw Error('Identify the card before adding it.');
    // Preserve the queued ID so a successful add is recognizable after a crash.
    return {...c,id:c.id||uid()};
  }
  if(action!=='skip'&&action!=='quantity')throw Error('Unknown review action.');
  const x=list.find(y=>y.id===target);
  if(!x)throw Error('Choose an existing card.');
  const k=sourceKey35(c);
  if(!k)throw Error('This row has no stable source ID; review it manually or defer it.');
  return {...x,importAliases35:[...new Set([...aliases35(x),k])],quantity:(Number(x.quantity)||1)+(action==='quantity'?(Number(c.quantity)||1):0),updated:Date.now()};
}
let queue35=[],historyState35=[],busy35=false,ready35=false,store35=null;
function oldHistory35(){try{const h=JSON.parse(localStorage.getItem('vaultHistory35')||'[]');return Array.isArray(h)?h:[]}catch{return []}}
function reviewDB35(){return new Promise((resolve,reject)=>{
  const r=indexedDB.open('card-vault-import-review-v1',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('state');
  r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Review storage is blocked; close other Vault tabs.'));
})}
function stateRead35(){return new Promise((resolve,reject)=>{const r=store35.transaction('state').objectStore('state').get('review');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function stateWrite35(queue=queue35,history=historyState35){return new Promise((resolve,reject)=>{
  const t=store35.transaction('state','readwrite');t.oncomplete=resolve;t.onabort=()=>reject(t.error||Error('Review storage write aborted'));t.onerror=()=>reject(t.error);t.objectStore('state').put({queue,history},'review');
})}
function mergeQueue35(old,incoming,current){
  const keys=new Set(),out=[];
  for(const c of [...old,...incoming]){
    const k=sourceKey35(c)||'queue-id|'+c.id;
    if(keys.has(k)||seen35(current,c)||current.some(x=>x.id===c.id))continue;
    keys.add(k);out.push(c);
  }
  return out;
}
function status35(msg){$('importReport34').textContent=msg}
function label35(c){return [c.player,c.year,c.brand,c.set,c.number?'#'+c.number:'',c.parallel,c.serial,c.grade,c.flags].filter(Boolean).join(' · ')}
function detail35(c){return label35(c)+' · Qty '+(Number(c.quantity)||1)+(c.value!=null&&c.value!==''?' · '+money(Number(c.value))+' each':'')}
function cardPreview35(title,c){
  const box=document.createElement('div');box.className='reviewCard43';
  const caption=document.createElement('small');caption.textContent=title;box.append(caption);
  const photo=document.createElement('div');photo.className='reviewPhoto43';photo.innerHTML=c?image30(c):'';
  if(!photo.firstElementChild)photo.textContent=c?'No photo':'Select a match';box.append(photo);
  const info=document.createElement('p');info.textContent=c?detail35(c):'Compare identity, variation and quantity.';box.append(info);return box;
}
function draw35(){
  const root=$('review35'),c=queue35[0];root.replaceChildren();
  $('pending35').textContent=!ready35?'Review storage is loading…':queue35.length?queue35.length+' pending · Progress saved on this device':'No pending reviews.';
  $('reviewDownload34').classList.toggle('hidden',!queue35.length);
  $('reviewDownload34').disabled=busy35;
  $('csvImport').disabled=busy35||!ready35;$('reviewImport43').disabled=busy35||!ready35;
  const h=historyState35;
  $('history35').textContent=h.map(x=>[x.date?.slice(0,16).replace('T',' '),x.label,(x.added||0)+' added',(x.skipped||0)+' skipped',(x.review||0)+' review'].filter(Boolean).join(' · ')).join('\n')||'No import history yet';
  $('undo35').disabled=busy35||!ready35||!h.some(x=>x.ids?.length);
  if(!c)return;
  const compare=document.createElement('div');compare.className='reviewCompare43';compare.append(cardPreview35('Incoming card',c),cardPreview35('Existing card',null));root.append(compare);
  const select=document.createElement('select');select.id='match35';select.add(new Option('Choose existing match',''));
  const candidates=matches35(cards,c);const populate=(list)=>{select.replaceChildren(new Option('Choose existing match',''));list.forEach(x=>select.add(new Option(label35(x)+' · Qty '+(x.quantity||1),x.id)))};populate(candidates);
  const label=document.createElement('label');label.htmlFor='match35';label.textContent=candidates.length?'Choose the matching card':'No suggested matches — verify before adding';root.append(label,select);
  const manual=document.createElement('details'),summary=document.createElement('summary'),search=document.createElement('input');summary.textContent='Find a different existing card';search.placeholder='Search player, set, or card number';search.setAttribute('aria-label','Search existing cards');manual.append(summary,search);root.append(manual);search.disabled=busy35;
  const info=document.createElement('small');info.textContent=sourceKey35(c)?'Skip records the source ID; increase quantity only if you own additional copies.':'No source ID: only add separately or defer. Re-importing this row may require review again.';root.append(info);
  const actions=document.createElement('div');actions.className='reviewActions43';root.append(actions);
  const buttons=[];
  for(const [title,action] of [['Skip & remember','skip'],['Increase quantity','quantity'],['Add separately','add'],['Review later','defer']]){
    const b=document.createElement('button');b.type='button';b.textContent=title;
    b.onclick=()=>resolveReview35(c,action,select.value);actions.append(b);buttons.push([b,action]);
  }
  const update=()=>{
    const x=cards.find(y=>y.id===select.value);compare.lastElementChild.replaceWith(cardPreview35('Existing card',x));
    for(const [b,action] of buttons)b.disabled=busy35||!ready35||((action==='skip'||action==='quantity')&&(!x||!sourceKey35(c)))||(action==='add'&&/^(unidentified|unnamed)/i.test(c.player));
  };
  select.disabled=busy35;select.onchange=update;search.oninput=()=>{const terms=norm35(search.value).split(' ').filter(Boolean);populate(terms.length?cards.filter(x=>terms.every(t=>norm35(label35(x)).includes(t))).slice(0,100):candidates);update()};update();
}
function logEntry35(entry){return [{date:new Date().toISOString(),...entry},...historyState35].slice(0,20)}
function updateStorage35(){
  $('storageInfo').textContent=cards.length+' records stored in this browser. Export JSON to protect your data.';
}
function decisionTx35(c,action,target){
  return new Promise((resolve,reject)=>{
    const t=db.transaction('cards','readwrite'),s=t.objectStore('cards'),r=s.getAll();let failure;
    r.onsuccess=()=>{try{const next=decision35(r.result,c,action,target);if(action==='add')s.add(next);else s.put(next)}catch(e){failure=e;t.abort()}};
    t.oncomplete=resolve;t.onabort=()=>reject(failure||t.error||Error('Inventory transaction aborted'));t.onerror=()=>reject(failure||t.error);
  });
}
async function resolveReview35(c,action,target){
  if(busy35||!ready35||queue35[0]?.id!==c.id)return;
  const names={skip:'Skip and remember this match?',quantity:'Add '+(Number(c.quantity)||1)+' to the selected card’s quantity?',add:'Add this as a separate collection entry?'};
  if(action!=='defer'&&!confirm(names[action]))return;
  busy35=true;draw35();
  try{
    if(action==='defer'){
      const next=[...queue35.slice(1),c];await stateWrite35(next);queue35=next;status35('Review saved for later.');
    }else{
      await decisionTx35(c,action,target);
      const next=queue35.slice(1),hist=logEntry35({label:action==='skip'?'Skipped match':action==='quantity'?'Increased quantity':'Added separately',added:action==='add'?1:0,skipped:action==='skip'?1:0,ids:[]});
      // Inventory committed first; if queue storage fails, source/ID recognition prevents repeat writes.
      try{await stateWrite35(next,hist)}catch(e){status35('Card decision saved, but the review queue could not be updated. Export pending reviews and reload.');throw e}
      queue35=next;historyState35=hist;await refresh();updateStorage35();status35('Decision saved. '+queue35.length+' pending.');
    }
  }catch(e){
    try{queue35=mergeQueue35(queue35,[],await readAll());await stateWrite35()}catch{}
    status35('Review: '+e.message);
  }finally{busy35=false;draw35()}
}
$('reviewDownload34').onclick=()=>download('private-review.json',JSON.stringify({app:'The Card Vault Reviews',version:1,cards:queue35}),'application/json');
$('reviewImport43').onchange=async e=>{
  const f=e.target.files[0];if(!f||busy35||!ready35)return;busy35=true;draw35();
  try{
    const data=JSON.parse(await f.text());
    if(!data||!Array.isArray(data.cards)||(data.app&&data.app!=='The Card Vault Reviews'))throw Error('Choose a private-review.json export, not an inventory backup.');
    validateBackup({app:'The Card Vault',cards:data.cards});
    const next=mergeQueue35(queue35,data.cards,await readAll());await stateWrite35(next);const added=next.length-queue35.length;queue35=next;status35('Review queue recovered. '+Math.max(0,added)+' new pending reviews.');
  }catch(err){status35('Review import failed: '+err.message)}finally{e.target.value='';busy35=false;draw35()}
};
// Guard writes against stale previews across tabs. Existing matches are never modified by bulk imports.
function commitImport35(writes){
  return new Promise((resolve,reject)=>{
    const t=db.transaction('cards','readwrite'),s=t.objectStore('cards'),r=s.getAll();let result,reason;
    r.onsuccess=()=>{try{
      const current=r.result,fresh=writes.filter(c=>!seen35(current,c)),plan=smartImport34(current,fresh);
      result={writes:plan.writes,review:plan.review,skipped:plan.skipped+writes.length-fresh.length};
      result.writes.forEach(c=>s.add(c));
    }catch(e){reason=e;t.abort()}};
    t.oncomplete=()=>resolve(result);t.onabort=()=>reject(reason||t.error||Error('Import aborted'));t.onerror=()=>reject(reason||t.error);
  });
}
$('csvImport').onchange=async e=>{
  const file=e.target.files[0];if(!file||busy35||!ready35)return;
  busy35=true;draw35();
  try{
    const current=await readAll(),incoming=mapRows(parseCSV((await file.text()).replace(/^\uFEFF/,'')));
    const fresh=incoming.filter(c=>!seen35(current,c)),p=smartImport34(current,fresh);p.skipped+=incoming.length-fresh.length;
    status35(p.writes.length+' new · '+p.skipped+' already imported · '+p.review.length+' need review');
    if((p.writes.length||p.review.length)&&!confirm('Add '+p.writes.length+' new cards and save '+p.review.length+' possible matches for review?')){status35('Import canceled. No collection changes.');return}
    if(p.writes.length){
      download('card-vault-before-sync.json',JSON.stringify({app:'The Card Vault',version:1,cards:current}),'application/json');
      if(!confirm('Safety backup download requested. Confirm it is saved in Files before continuing.')){status35('Import canceled. No collection changes.');return}
    }
    // Store prospective review records before changing inventory: a failure leaves them recoverable.
    const preQueue=mergeQueue35(queue35,p.review,current);await stateWrite35(preQueue);queue35=preQueue;
    const result=p.writes.length?await commitImport35(p.writes):{writes:[],review:[],skipped:0};
    await refresh();updateStorage35();
    const next=mergeQueue35(queue35,result.review,cards);
    const saved=new Map(cards.map(c=>[c.id,c]));
    const history=(result.writes.length||p.review.length||result.review.length)?logEntry35({label:'CSV import',added:result.writes.length,skipped:p.skipped+result.skipped,review:p.review.length+result.review.length,ids:result.writes.map(c=>[c.id,JSON.stringify(saved.get(c.id)||c)])}):historyState35;
    try{await stateWrite35(next,history);queue35=next;historyState35=history}catch(err){queue35=next;historyState35=history;status35('Cards were saved. Review/history storage could not be updated: '+err.message);return}
    status35(result.writes.length+' added · '+(p.skipped+result.skipped)+' skipped · '+queue35.length+' total pending reviews');
  }catch(err){status35('Import stopped: '+err.message+'. Existing inventory is not replaced.')}finally{e.target.value='';busy35=false;draw35()}
};
$('undo35').onclick=async()=>{
  if(busy35||!ready35)return;busy35=true;draw35();
  try{
    const undoIndex=historyState35.findIndex(x=>x.ids?.length);const last=historyState35[undoIndex];if(!last)throw Error('No undoable bulk import found.');
    if(!confirm('Remove only the unchanged cards from the last import?'))return;
    await new Promise((resolve,reject)=>{
      const t=db.transaction('cards','readwrite'),s=t.objectStore('cards'),r=s.getAll();let reason;
      r.onsuccess=()=>{try{const map=new Map(r.result.map(c=>[c.id,c]));if(last.ids.some(([id,json])=>JSON.stringify(map.get(id))!==json))throw Error('Imported records changed; undo blocked to protect edits.');last.ids.forEach(([id])=>s.delete(id))}catch(e){reason=e;t.abort()}};
      t.oncomplete=resolve;t.onabort=()=>reject(reason||t.error);t.onerror=()=>reject(reason||t.error);
    });
    const next=historyState35.filter((_,i)=>i!==undoIndex);await stateWrite35(queue35,next);historyState35=next;await refresh();updateStorage35();status35('Last unchanged bulk import reversed.');
  }catch(e){status35('Undo: '+e.message)}finally{busy35=false;draw35()}
};
$('checkPublish35').onclick=async()=>{try{const local=vaultSnapshot(await readAll()),r=await fetch('public-collection.json?check='+Date.now(),{cache:'no-store'});if(!r.ok)throw Error('Public snapshot unavailable');const remote=await r.json();const canonical=x=>JSON.stringify([x.totalValue,x.cards.map(c=>JSON.stringify(c)).sort()]);$('publishStatus35').textContent=canonical(local)===canonical(remote)?'Public snapshot matches local collection.':'Public snapshot differs — export and upload an updated snapshot.'}catch(e){$('publishStatus35').textContent='Unable to verify: '+e.message}};
(async()=>{
  draw35();
  try{
    store35=await reviewDB35();
    const state=await stateRead35();
    historyState35=Array.isArray(state?.history)?state.history:oldHistory35();
    for(let i=0;!db&&i<100;i++)await new Promise(r=>setTimeout(r,100));
    if(!db)throw Error('Inventory database unavailable.');
    const live=await readAll();
    queue35=mergeQueue35(Array.isArray(state?.queue)?state.queue:[],[],live);await stateWrite35();
    ready35=true;draw35();updateStorage35();
  }catch(e){status35('Review storage unavailable. No import changes made. '+e.message);$('pending35').textContent='Review storage unavailable.'}
})();
