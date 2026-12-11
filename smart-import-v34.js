'use strict';
(function(root){
const norm=v=>String(v??'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
const sid=c=>c.sourceId?norm(c.source)+'|'+String(c.sourceId).trim():'';
const key=c=>c.player&&c.year&&c.set&&c.number&&!/^(unidentified|unnamed)/i.test(c.player)?JSON.stringify([c.player,c.year,c.set,c.number,c.parallel,c.serial,c.grade,c.flags].map(norm)):'';
function plan(current,incoming){const ids=new Set(current.map(sid).filter(Boolean)),keys=new Set(current.map(key).filter(Boolean)),photos=new Set(current.map(c=>c.front_image).filter(Boolean)),localIds=new Set(current.map(c=>c.id)),writes=[],review=[];let skipped=0;for(const c of incoming){const s=sid(c),k=key(c),p=c.front_image;if(s&&ids.has(s)){skipped++;continue}if(!s||!k||keys.has(k)||(p&&photos.has(p))||localIds.has(c.id)){review.push(c);continue}writes.push(c);ids.add(s);keys.add(k);localIds.add(c.id);if(p)photos.add(p)}return {writes,review,skipped}}
root.smartImport34=plan;if(typeof module!=='undefined')module.exports=plan;
})(globalThis);
