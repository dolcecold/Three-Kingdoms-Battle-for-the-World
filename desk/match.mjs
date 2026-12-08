// Match one whole source setting. Search all six slots, preferring earlier source
// options only when that does not reduce coverage of another slot.
export function assign(slots, owned, blocked = new Set()) {
 let best = null, score=-1, cost=Infinity;
 const used=new Set(blocked), picks=[];
 function visit(i,n,c) {
   if(n+slots.length-i<score)return;
   if(i===slots.length){if(n>score || n===score && c<cost){best=[...picks];score=n;cost=c}return}
   slots[i].forEach((id,j)=>{if(owned.has(id)&&!used.has(id)){picks[i]=id;used.add(id);visit(i+1,n+1,c+(j>0?1:0));used.delete(id)}});
   picks[i]=null;visit(i+1,n,c)
 }
 visit(0,0,0);return {picks:best,count:score,swaps:cost};
}
export const rosterKey=d=>d.season+'|'+d.members.map(m=>m.h).sort().join('|');
export function match(d,pool,blocked,items) {
 if(!d.rec || d.members.length!==3 || new Set(d.members.map(m=>m.h)).size!==3 ||
   d.members.some(m=>!pool.has(m.h)||blocked.has(m.h)||items[m.h]?.ambiguous||items[m.h]?.name.includes('버전 미상')))return null;
 const slots=d.members.flatMap(m=>m.t), known=slots.filter(x=>x.length).length;
 return {...assign(slots,pool,blocked),known,deck:d};
}
export function compare(a,b){return b.count-a.count || b.known-a.known || a.swaps-b.swaps || a.deck.name.localeCompare(b.deck.name,'ko') || a.deck.id.localeCompare(b.deck.id)}
export function selectedResources(saved,season){return new Set(saved.filter(x=>x.season===season).flatMap(x=>[...x.heroes,...x.skills.filter(Boolean)]))}
export function legacyPool(raw,items){const src=raw?.pool??raw;if(!Array.isArray(src?.heroes)||!Array.isArray(src?.tactics))throw Error('보유 무장·전법 목록이 없습니다.');return [...new Set([...src.heroes.map(n=>'h'+n),...src.tactics.map(n=>'t'+n)].filter(k=>Object.hasOwn(items,k)))]}
