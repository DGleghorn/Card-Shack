'use strict';
(function(root){
const norm=v=>String(v??'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
const sid=c=>String(c.sourceId??'').trim()?norm(c.source)+'|'+String(c.sourceId).trim():'';
// A similar base identity is a reason to review, not proof of a duplicate.
// Different grade, parallel, flag or serial may represent a separate physical card.
const key=c=>c.player&&c.year&&c.set&&c.number&&!/^(unidentified|unnamed)/i.test(c.player)?JSON.stringify([c.player,c.year,c.set,c.number].map(norm)):'';
const picture=c=>c.front_image||c.photo||'';
function plan(current,incoming){
  const ids=new Set(current.flatMap(c=>[sid(c),...(Array.isArray(c.importAliases35)?c.importAliases35:[])]).filter(Boolean)),
    keys=new Set(current.map(key).filter(Boolean)),photos=new Set(current.map(picture).filter(Boolean)),localIds=new Set(current.map(c=>c.id)),
    writes=[],review=[];
  let skipped=0;
  for(const c of incoming){
    const s=sid(c),k=key(c),p=picture(c);
    if(s&&ids.has(s)){skipped++;continue}
    if(!s||!k||keys.has(k)||(p&&photos.has(p))||localIds.has(c.id)){review.push(c);continue}
    writes.push(c);ids.add(s);keys.add(k);localIds.add(c.id);if(p)photos.add(p);
  }
  return {writes,review,skipped}
}
root.smartImport34=plan;if(typeof module!=='undefined')module.exports=plan;
})(globalThis);
