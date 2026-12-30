const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const path=require('node:path');
const root=process.argv[2]||path.join(__dirname,'..');
const plan=require(path.resolve(root,'smart-import-v44.js'));
const script=fs.readFileSync(path.join(root,'integrity-v44.js'),'utf8');
// Exercise the production callbacks with an isolated fake DOM and transactional storage.
// Only synthetic data is used; no real collection is opened or mutated.
function environment(initial=[],pending=[],options={}){
  const inventory=new Map(initial.map(c=>[c.id,structuredClone(c)]));
  const state=new Map([['review',{queue:structuredClone(pending),history:[]}]]);
  const actions=[],elements=new Map();
  const flags={failCheckpoint:false};
  class Element {
    constructor(tag='div'){this.tagName=tag;this.textContent='';this.value='';this.children=[];this.disabled=false;this.files=[];this.classes=new Set();this.classList={toggle:(name,v)=>{if(v===undefined)v=!this.classes.has(name);if(v)this.classes.add(name);else this.classes.delete(name)},contains:name=>this.classes.has(name)};}
    append(...items){this.children.push(...items)} replaceChildren(...items){this.children=items}
    setAttribute(name,value){this[name]=value} add(item){this.children.push(item)}
    replaceWith(node){} get lastElementChild(){return this.children[this.children.length-1]}
    get firstElementChild(){return null} click(){return this.onclick?.()}
  }
  const $=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id)};
  const makeDB=(data,name)=>({
    transaction(store,mode){
      const t={error:null,aborted:false};
      const staged=new Map(data);
      const finish=()=>setTimeout(()=>{if(t.aborted)return;if(mode==='readwrite'){data.clear();for(const [k,v]of staged)data.set(k,v)}t.oncomplete?.()},0);
      let completing=false;const schedule=()=>{if(!completing){completing=true;finish()}};
      t.abort=()=>{t.aborted=true;setTimeout(()=>t.onabort?.(),0)};
      t.objectStore=()=>({
        get(key){const r={result:structuredClone(staged.get(key))};setTimeout(()=>{r.onsuccess?.();schedule()},0);return r},
        getAll(){const r={result:structuredClone([...staged.values()])};setTimeout(()=>{r.onsuccess?.();schedule()},0);return r},
        add(c){if(staged.has(c.id))throw Error('duplicate');staged.set(c.id,structuredClone(c));actions.push('add:'+c.id);schedule()},
        put(c,key){if(name==='state'&&key==='backup44'&&flags.failCheckpoint){t.error=Error('quota');t.abort();return}staged.set(key??c.id,structuredClone(c));actions.push(name+':put:'+(key??c.id));schedule()},
        delete(key){staged.delete(key);actions.push(name+':delete:'+key);schedule()}
      });
      return t;
    }
  });
  const readAll=async()=>structuredClone([...inventory.values()]);
  const reviewDB=makeDB(state,'state'),db=makeDB(inventory,'inventory');
  let nextId=0,confirmCount=0,downloads=0;
  const ctx=vm.createContext({console,$,document:{createElement:t=>new Element(t)},Option:class extends Element{constructor(text,value){super('option');this.textContent=text;this.value=value}},indexedDB:{open(){const req={result:reviewDB};setTimeout(()=>req.onsuccess?.(),0);return req}},localStorage:{getItem:()=>null},db,cards:[],readAll,uid:()=>String(++nextId),refresh:async()=>{ctx.cards=await readAll()},smartImport34:plan,parseCSV:x=>x,mapRows:x=>JSON.parse(x),money:n=>'$'+n,image30:()=>'',validateBackup:()=>{},setTimeout,clearTimeout,confirm:()=>{confirmCount++;return true},download:()=>{downloads++},JSON,Date,Map,Set});
  vm.runInContext(script,ctx);
  const run=code=>vm.runInContext(code,ctx);
  return {ctx,run,$,inventory,state,actions,flags,counts:()=>({confirmCount,downloads}),file:async(name,rows)=>{await $('csvImport').onchange({target:{files:[{name,text:async()=>JSON.stringify(rows)}],value:''}})},commit:()=> $('importCommit44').onclick(),cancel:()=>$('importCancel44').onclick()};
}
const base={id:'existing',source:'CollX',sourceId:'existing',player:'Caleb Williams',year:'2024',brand:'Panini',set:'Select',number:'12',grade:'Raw',quantity:1,value:40,notes:'Keep'};
const newCard={...base,id:'new',sourceId:'new',player:'Rome Odunze',number:'17'};
const review={...base,id:'review',sourceId:'review',quantity:2,parallel:'Silver'};
const pending={...base,id:'pending',sourceId:'pending',number:'35'};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function ready(env){for(let i=0;i<100&&!env.run('ready35');i++)await pause(5);assert(env.run('ready35'))}
(async()=>{
  const e=environment([base],[pending]);await ready(e);
  const baseline=e.actions.length;
  await e.file('collection.csv',[base,newCard,review,pending,{...newCard,id:'duplicate'}]);
  assert.equal(e.$('importNew44').textContent,'1');assert.equal(e.$('importSkip44').textContent,'3');assert.equal(e.$('importReview44').textContent,'1');
  assert.equal(e.inventory.size,1);assert.equal(e.actions.length,baseline,'preview is read-only');
  e.cancel();assert.equal(e.inventory.size,1);assert.equal(e.actions.length,baseline,'cancel is read-only');
  await e.file('collection.csv',[base,newCard,review,pending,{...newCard,id:'duplicate'}]);
  await e.commit();
  assert.equal(e.inventory.size,2);assert.equal(e.inventory.get('existing').quantity,1);assert.equal(e.inventory.get('existing').value,40);
  assert.deepEqual(e.state.get('backup44').cards,[base]);assert.equal(e.state.get('review').queue.length,2);
  assert(e.actions.indexOf('state:put:backup44')<e.actions.indexOf('add:new'),'checkpoint written before inventory');
  assert.equal(e.counts().confirmCount,0,'no modal confirmation in bulk import');assert.equal(e.counts().downloads,0,'no forced download');
  e.$('checkpointDownload44').onclick();assert.equal(e.counts().downloads,1);
  assert.equal(e.$('review35').classList.contains('hidden'),true);
  await e.file('same.csv',[base,newCard,review,pending]);assert.equal(e.$('importNew44').textContent,'0');assert.equal(e.$('importReview44').textContent,'0');
  assert(e.$('importCommit44').disabled);
  console.log('PASS: read-only preview, cancel, duplicate and pending counts, recovery checkpoint before writes, one-click import, no forced dialogs/download, safe re-import, collapsed reviews.');
  const fail=environment([base]);await ready(fail);await fail.file('cards.csv',[newCard]);fail.flags.failCheckpoint=true;await fail.commit();
  assert.equal(fail.inventory.size,1);assert(!fail.state.get('backup44'));assert.match(fail.$('importReport34').textContent,/No collection changes/);
  console.log('PASS: failed recovery checkpoint blocks all writes.');
  const stale=environment([base]);await ready(stale);await stale.file('stale.csv',[newCard]);stale.inventory.set(newCard.id,newCard);await stale.commit();
  assert.match(stale.$('importReport34').textContent,/changed/);assert.equal(stale.$('importNew44').textContent,'0');assert.equal(stale.inventory.size,2);
  console.log('PASS: stale preview requires renewed review and does not add duplicates.');
  const d=environment([base]);await ready(d);
  const c=d.ctx; c.base=base;c.review=review;c.newCard=newCard;
  assert.equal(d.run("decision35([base],review,'quantity','existing').quantity"),3);
  assert.equal(d.run("decision35([base],review,'skip','existing').quantity"),1);
  assert.equal(d.run("decision35([base],review,'add','').id"),'review');
  assert.equal(d.run("previewPlan44([base],[{...newCard,sourceId:'  '}],[]).review.length"),1);
  console.log('PASS: preexisting review decisions and blank source ID protection.');
})().catch(e=>{console.error(e);process.exitCode=1});
