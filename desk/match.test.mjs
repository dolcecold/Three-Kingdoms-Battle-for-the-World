import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {assign,match,selectedResources,legacyPool,rosterKey} from './match.mjs';
const data=JSON.parse(fs.readFileSync(new URL('./catalog.json',import.meta.url)));
const I=data.items,D=data.decks, all=new Set(Object.keys(I));
test('같은 칸의 대안을 사용해 다른 칸에 유일한 카드를 남김',()=>{
 assert.deepEqual(assign([['a','b'],['a'],['c'],['c'],[],[]],new Set(['a','b','c'])),{picks:['b','a','c',null,null,null],count:3,swaps:1});
});
test('모든 출처의 카드 참조, 시즌, 유일 ID 및 슬롯 검증',()=>{
 assert.equal(new Set(D.map(x=>x.id)).size,D.length);
 for(const d of D){assert.ok(data.sources[d.src]&&d.name);assert.equal(new Set(d.members.map(m=>m.h)).size,3);
 for(const m of d.members){assert.equal(I[m.h].kind,'h');assert.equal(m.t.length,2);for(const id of m.t.flat())assert.equal(I[id].kind,'t')}}
 assert.deepEqual([...new Set(D.filter(x=>x.src==='mir').map(x=>x.region))],['TW']);
});
test('실제 남만의 보유 카드, 일반/SP 구분, 편성 점유',()=>{
 const d=D.find(x=>x.src==='ark'&&x.name==='남만');let picks=match(d,all,new Set(),I);assert.equal(picks.count,6);
 const mine=new Set([...d.members.map(m=>m.h),...picks.picks]);mine.delete('h2022');mine.add('h2003');assert.equal(match(d,mine,new Set(),I),null);mine.add('h2022');
 let saved=[{season:4,heroes:d.members.map(m=>m.h),skills:picks.picks}];assert.equal(match(d,mine,selectedResources(saved,4),I),null);assert.equal(match(d,mine,selectedResources(saved,3),I).count,6);
 mine.delete(picks.picks[0]);assert.equal(match(d,mine,new Set(),I).count,5)
});
test('6칸 누락과 등급 충돌은 완성으로 승격하지 않음',()=>{
 let d=D.find(x=>x.src==='lab'&&x.name==='조감강');assert.equal(match(d,all,new Set(),I).known,0);
 d=D.find(x=>x.src==='ark'&&x.members.some(m=>I[m.h].ambiguous));assert.equal(match(d,all,new Set(),I),null)
});
test('보유풀 없는 원안 대신 별도 원화궁 좌자판만 후보',()=>{
 const group=data.relations.find(g=>g.name==='원손육 계열'), owned=new Set([...group.core,group.options[1],...Object.keys(I).filter(k=>k[0]==='t')]);
 const hits=D.filter(x=>x.season===3&&group.core.every(k=>x.members.some(m=>m.h===k))).map(d=>match(d,owned,new Set(),I)).filter(Boolean);
 assert.ok(hits.some(h=>h.count===6));assert.ok(hits.every(h=>h.deck.members.some(m=>m.h===group.options[1])));assert.ok(hits.every(h=>!h.deck.members.some(m=>m.h===group.options[0])))
});
test('동일 조합 조회 통합 및 구 보유풀 ID 이관',()=>{
 const ary=D.filter(d=>d.season===4&&d.name==='남만');assert.ok(ary.length>1);assert.ok(new Set(ary.map(rosterKey)).size===1);assert.deepEqual(legacyPool({pool:{heroes:[2022,2003],tactics:[20000]}},I),['h2022','h2003','t20000']);assert.throws(()=>legacyPool({},I))
});
