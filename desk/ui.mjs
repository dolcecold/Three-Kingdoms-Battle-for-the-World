import {assign,match,compare,rosterKey,legacyPool,selectedResources} from './match.mjs';
import {decodePoolCode} from '../pool-code.js';
const $=s=>document.querySelector(s), e=(tag,txt='',cls='')=>Object.assign(document.createElement(tag),{textContent:txt,className:cls}), div=(cls='')=>e('div','',cls), btn=(t,fn)=>{const b=e('button',t);b.type='button';b.onclick=fn;return b},note=t=>e('p',t,'hint'), pill=t=>e('span',t,'pill');
const lead=$('#lead'),view=$('#view'),actions=$('#actions'),alert=$('#alert'),sel=$('#season');
const KEY='cheonha-desk-1', titles={mine:['내 풀 추천','보유한 무장으로 짤 수 있는 부대를 찾고, 편성에 담아 남은 카드로 다음 부대를 찾아보세요.'],pool:['보유 무장·전법','가진 카드에 표시하세요. 등록한 보유풀은 이 브라우저에만 저장됩니다.'],meta:['메타 도감','무장과 전법의 내용을 찾거나, 특정 덱에서 확인된 대체 후보를 비교하세요.'],decks:['덱 목록','시즌과 무장 조합으로 묶었습니다. 같은 조합을 열면 진형과 세팅 차이를 볼 수 있습니다.'],guides:['추천덱','출처에서 추천한 세팅을 보유 여부와 관계없이 조회합니다.'],about:['출처와 수록 범위','각 자료의 시즌 기준과 반영 범위를 확인할 수 있습니다.']};
let D,I,pool=new Set(),saved=[],season=4,route='mine',q='',tab='h',only=false,src='',limit=30,mode='ready',includeTw=true,tabMeta='cards',entire=false;
const label=id=>I[id]?.name??'미기재', clean=t=>String(t).toLowerCase().replace(/\s/g,''), matches=t=>!q||clean(t).includes(clean(q)), notice=t=>{alert.textContent=t};
function persist(){try{localStorage.setItem(KEY,JSON.stringify({v:1,pool:[...pool],saved,season,includeTw}));return true}catch{notice('브라우저 저장소에 쓸 수 없습니다. 현재 편성을 백업하세요.');return false}}
function hydrate(){
 try{const raw=localStorage.getItem(KEY);if(raw){const v=JSON.parse(raw);if(v.v!==1||!Array.isArray(v.pool))throw Error();pool=new Set(v.pool.filter(k=>Object.hasOwn(I,k)));saved=validSaved(v.saved);season=[1,2,3,4,5].includes(v.season)?v.season:4;includeTw=v.includeTw===true}
 else{const legacy=localStorage.getItem('cheonha-pool-v1');if(legacy){pool=new Set(legacyPool(JSON.parse(legacy),I));notice('기존 보유 목록을 가져왔습니다. 원본과 돌파 프로필은 그대로 보존됩니다.');persist()}}}catch{notice('저장된 보유 목록을 읽지 못했습니다. 백업을 불러올 수 있습니다.')}}
function validSaved(list){if(!Array.isArray(list))return [];return list.filter(x=>x&&D.decks.some(d=>d.id===x.id && d.season===x.season&&d.members.every((m,i)=>m.h===x.heroes?.[i]&&m.t.every((s,j)=>s.includes(x.skills?.[2*i+j]))))&&x.skills.length===6&&new Set(x.skills).size===6)}
function reset(){route=location.hash.slice(2).split('?')[0];if(!titles[route])route='mine';q='';src='';limit=30;only=false;draw()}
function option(v,t){const o=e('option',t);o.value=v;return o}
function select(values,initial,fn,title){const s=e('select');s.setAttribute('aria-label',title);s.append(...values.map(([v,t])=>option(v,t)));s.value=initial;s.onchange=()=>{fn(s.value);limit=30;draw()};return s}
function check(t,val,fn){const l=e('label','','check'),c=e('input');c.type='checkbox';c.checked=val;c.onchange=()=>{fn(c.checked);limit=30;draw()};l.append(c,' '+t);return l}
function itemsHere(){return Object.entries(I).filter(([k,x])=>x.kind===tab&&(entire&&route==='pool'||x.seasons.includes(season))&&(!only||pool.has(k))&&matches([x.name,x.innate,x.sub,x.rarity].join(' '))).sort((a,b)=>a[1].name.localeCompare(b[1].name,'ko'))}
function search(bar){const inp=e('input');inp.type='search';inp.value=q;inp.placeholder=route==='pool'||route==='meta'?'이름·고유 전법 검색':'덱·무장·전법 검색';inp.setAttribute('aria-label',inp.placeholder);inp.oninput=()=>{q=inp.value;limit=30;results()};bar.append(inp)}
function draw(){sel.value=season;document.querySelectorAll('nav a').forEach(a=>{if(a.hash==='#/'+route)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});lead.replaceChildren(e('h1',titles[route][0]),note(titles[route][1]));actions.replaceChildren();
 const bar=div('bar');actions.append(bar);
 if(route==='meta')bar.append(select([['cards','카드 도감'],['relations','대체 그룹']],tabMeta,v=>tabMeta=v,'도감 보기'));
 if(['meta','pool'].includes(route)){if(route==='pool'||tabMeta==='cards'){bar.append(select([['h','무장'],['t','전법']],tab,v=>tab=v,'카드 종류'));if(route==='pool')bar.append(check('모든 시즌',entire,v=>entire=v));bar.append(check('보유만',only,v=>only=v))}search(bar)}
 if(['decks','guides','mine'].includes(route)){search(bar);bar.append(select([['','모든 출처'],...Object.entries(D.sources).map(([k,v])=>[k,v[0]])],src,v=>src=v,'출처'));if(season===4)bar.append(check('대만 W2 참고 포함',includeTw,v=>{includeTw=v;persist()}));if(route==='mine')bar.append(select([['ready','6칸 확보'],['missing','전법 보완 필요'],['all','무장 충족 전체']],mode,v=>mode=v,'추천 상태'))}
 results()}
function more(total){if(total>limit)view.append(btn('더 보기 ('+(total-limit)+'개 남음)',()=>{limit+=40;results()}))}
function backupPanel(){const details=e('details','','card');details.append(e('summary','보유풀 백업 · 불러오기'));const a=e('textarea');a.placeholder='기존 TP1 코드 또는 편성첩 JSON 백업';a.setAttribute('aria-label','보유풀 백업');const row=div('bar');row.append(btn('백업 만들기',()=>{a.value=JSON.stringify({format:'cheonha-desk/v1',pool:[...pool],saved});a.select()}),btn('입력한 보유풀 합치기',async()=>{try{const txt=a.value.trim();if(!txt)throw Error('백업을 입력하세요.');let keys,oldSaved=[];if(txt.startsWith('TP1.'))keys=legacyPool(await decodePoolCode(txt),I);else{const v=JSON.parse(txt);if(v.format!=='cheonha-desk/v1'||!Array.isArray(v.pool))throw Error('지원하지 않는 백업입니다.');keys=v.pool.filter(k=>Object.hasOwn(I,k));oldSaved=validSaved(v.saved)}keys.forEach(k=>pool.add(k));for(const x of oldSaved){const block=selectedResources(saved,x.season);if(![...x.heroes,...x.skills].some(k=>block.has(k)||!pool.has(k)))saved.push(x)}if(persist())notice('보유풀에 합쳤습니다. 가져온 카드 '+keys.length+'개.');draw()}catch(err){notice(err.message)}}));details.append(a,row);return details}
function cards(){if(route==='pool')view.append(e('p','보유 무장 '+[...pool].filter(x=>I[x].kind==='h').length+'명 · 전법 '+[...pool].filter(x=>I[x].kind==='t').length+'개','count'),backupPanel());
 const rows=itemsHere();view.append(note('검색 결과 '+rows.length+'개 · 시즌은 해당 자료에 등장한 기준입니다.'));const grid=div('grid');view.append(grid);
 for(const [k,x] of rows.slice(0,limit)){const card=div('card'), head=div('row');head.append(e('h3',x.name),pill([x.sub,x.rarity].filter(Boolean).join(' · ')||'공략 표기'));card.append(head);
 if(route==='pool'){const locked=saved.some(p=>[...p.heroes,...p.skills].includes(k));const l=e('label','','choice'),c=e('input');c.type='checkbox';c.checked=pool.has(k);c.disabled=x.ambiguous||x.name.includes('버전 미상')||locked;c.onchange=()=>{if(c.checked)pool.add(k);else pool.delete(k);persist();results()};l.append(c,locked?'편성에서 사용 중':c.disabled?'카드 식별 필요':pool.has(k)?'보유 중':'보유 등록');card.append(l)}
 else{if(x.innate)card.append(e('strong','고유 전법 · '+x.innate));card.append(note(x.desc||'공략에서 이름을 확인했습니다. 카드 효과 설명은 아직 없습니다.'))}
 grid.append(card)}more(rows.length)}
const sourceName=s=>D.sources[s][0];
function relations(){let n=0;
 for(const g of D.relations.filter(g=>g.season===season)){if(!matches(g.name+g.core.concat(g.options).map(label).join(' ')))continue;const a=div('card');a.append(pill(g.kind),e('h3',g.name),e('p',g.core.map(label).join(' · ')+' 고정 / '+g.options.map(label).join(g.kind.includes('하위')?' → ':' ↔ ')),note(g.note+' · '+sourceName(g.src)));view.append(a);n++}
 const alternatives=new Map();for(const d of D.decks.filter(d=>d.season===season)){for(const m of d.members){for(const opts of m.t){if(opts.length<2)continue;const key=d.name+'|'+m.h+'|'+opts.join();if(!alternatives.has(key)&&matches(d.name+' '+[m.h,...opts].map(label).join(' ')))alternatives.set(key,[d,m,opts])}}}
 view.append(e('h2','같은 칸에 제시된 전법 대안'),note('슬래시로 병기된 전법은 같은 덱·같은 무장의 해당 칸에서만 대체합니다. 표기 순서는 성능 순위가 아닙니다.'));
 for(const [d,m,opts] of [...alternatives.values()].slice(0,limit)){const a=div('line');a.append(e('strong',opts.map(label).join(' / ')),note(d.name+' · '+label(m.h)+' · '+sourceName(d.src)));view.append(a)}more(alternatives.size);if(!n&&!alternatives.size)view.append(note('이 시즌·검색 조건에서 확인된 대체 관계가 없습니다.'))}
function scope(d){return d.season===season&&(season===5||d.region!=='TW'||includeTw)&&(!src||src===d.src)}
function nameMatch(d){const rel=D.relations.filter(g=>g.season===d.season&&g.core.every(k=>d.members.some(m=>m.h===k))&&g.options.some(k=>d.members.some(m=>m.h===k))).map(g=>g.name);return matches([d.name,d.context,d.form,...rel,...d.members.flatMap(m=>[label(m.h),...m.t.flat().map(label)])].join(' '))}
function variant(d,r){const a=e('details','','card');const n=d.members.flatMap(m=>m.t).filter(x=>x.length).length;a.append(e('summary',sourceName(d.src)+' · '+d.name+(r?' · '+r.count+'/6칸':'')+' · '+(d.form||'진형 미기재')));
 a.append(note(d.context+' · '+(d.region==='TW'?'대만 참고':'국내 편성 자료')));for(const g of D.relations.filter(g=>g.season===season&&g.core.every(k=>d.members.some(m=>m.h===k))&&g.options.some(k=>d.members.some(m=>m.h===k))))a.append(note(g.name+' · '+g.kind+': '+g.options.map(label).join(' / ')));
 d.members.forEach((m,j)=>{const p=div('member');p.append(e('strong',label(m.h)),note(m.detail||''));m.t.forEach((opts,i)=>{const pick=r?.picks[2*j+i];p.append(e('div',!r?(opts.map(label).join(' / ')||'전법 미기재'):pick?(pick===opts[0]?'보유 · ':'대체 · ')+label(pick):opts.length?'미보유 · '+opts.map(label).join(' / '):'전법 미기재'))});a.append(p)});
 if(r?.count===6){const b=btn('이 세팅을 내 편성에 담기',()=>{const fresh=match(d,pool,selectedResources(saved,season),I);if(fresh?.count!==6){notice('남은 보유풀로 편성할 수 없습니다.');return}saved.push({season,id:d.id,heroes:d.members.map(m=>m.h),skills:fresh.picks});persist();results()});b.className='primary';a.append(b)}
 if(!n)a.append(note('이 자료는 무장 조합만 제공합니다. 전법 6칸 확보 추천에서는 제외합니다.'));return a}
function lineup(){const list=saved.filter(x=>x.season===season);const c=div('card');c.append(e('h2','내 편성 · '+list.length+'부대'),note('담은 부대의 무장·전법은 이 시즌의 다음 추천에서 빠집니다. 해제하면 다시 사용할 수 있습니다.'));
 list.forEach(x=>{const d=D.decks.find(z=>z.id===x.id);const row=e('details','','line');row.append(e('summary',d.name+' · '+x.heroes.map(label).join(' / ')));x.heroes.forEach((h,i)=>row.append(note(label(h)+' — '+x.skills.slice(2*i,2*i+2).map(label).join(' / '))));row.append(btn('편성 해제',()=>{saved=saved.filter(z=>z!==x);persist();results()}));c.append(row)});view.append(c)}
function decks(){
 if(route==='mine'){lineup();view.append(note('6칸 확보는 카드 보유 기준입니다. 돌파·연의·이적·장서각·시즌 개방 조건은 해당 세팅에서 별도로 확인하세요.'));if(!pool.size){const c=div('empty');c.append(e('h2','아직 등록한 카드가 없습니다.'),note('보유 관리에서 무장·전법을 선택하거나 기존 TP1 보유 코드를 가져오세요.'));const a=e('a','보유 관리 열기 →');a.href='#/pool';c.append(a);view.append(c);return}}
 const blocked=selectedResources(saved,season);const groups=new Map(),refs=new Map();
 for(const d of D.decks.filter(scope)){const k=rosterKey(d);if(!refs.has(k))refs.set(k,new Set());refs.get(k).add(d.src)}
 for(const d of D.decks){if(!scope(d)||route!=='decks'&&!d.rec)continue;
 let r=null;if(route==='mine'){r=match(d,pool,blocked,I);if(!r||mode==='ready'&&r.count<6||mode==='missing'&&r.count===6)continue}
 const key=rosterKey(d);if(!groups.has(key))groups.set(key,[]);groups.get(key).push({d,r})}
 const all=[...groups.values()].filter(rs=>rs.some(x=>nameMatch(x.d)));
 for(const rows of all)rows.sort((a,b)=>a.r?compare(a.r,b.r):b.d.members.flatMap(m=>m.t).filter(x=>x.length).length-a.d.members.flatMap(m=>m.t).filter(x=>x.length).length);
 const refsCount=rows=>refs.get(rosterKey(rows[0].d)).size;
 all.sort((a,b)=>(a[0].r?(b[0].r.count-a[0].r.count || a[0].r.swaps-b[0].r.swaps):0)||refsCount(b)-refsCount(a)||a[0].d.name.localeCompare(b[0].d.name,'ko'));
 if(route==='mine')view.append(note('전법 확보 칸이 많고 대체가 적은 순입니다. 조건이 같으면 같은 조합을 다룬 출처가 많은 덱을 먼저 보여줍니다.'));
 view.append(e('p',all.length+'개 조합 · '+all.reduce((sum,v)=>sum+v.length,0)+'개 출처별 기록','count'));
 if(!all.length)view.append(note(route==='mine'?'조건을 충족하는 덱이 없습니다. 전법 보완 필요 탭이나 보유 목록을 확인하세요.':'일치하는 덱이 없습니다.'));
 for(const rows of all.slice(0,limit)){const {d,r}=rows[0],a=e('details','','deck'),sum=e('summary',d.members.map(m=>label(m.h)).join(' · '));a.append(sum,e('p',[...new Set(rows.map(o=>o.d.name))].slice(0,4).join(' / '),'hint'),pill(rows.length+'개 기록'),pill('조합 출처 '+refsCount(rows)+'곳'));if(r)a.append(pill('전법 '+r.count+'/6'));
 a.ontoggle=()=>{if(!a.open||a.dataset.filled)return;a.dataset.filled='1';for(const x of rows)a.append(variant(x.d,x.r))};view.append(a)}more(all.length)}
function about(){view.append(note('자료 버전 '+D.version+' · 원문의 사실 항목을 수동 검토한 스냅샷입니다. 출처 수는 독립 실전 검증 수나 승률이 아닙니다.'));for(const [k,[n,url,desc]] of Object.entries(D.sources)){const a=div('card'),l=e('a',n+' ↗');l.href=url;l.target='_blank';l.rel='noopener noreferrer';a.append(l,pill(D.decks.filter(x=>x.src===k).length+'건'),note(desc));view.append(a)}}
function results(){view.replaceChildren();if(route==='about')about();else if(route==='meta'&&tabMeta==='relations')relations();else if(route==='meta'||route==='pool')cards();else decks()}
try{const response=await fetch(new URL('./catalog.json',import.meta.url));if(!response.ok)throw Error();D=await response.json();I=D.items;hydrate();sel.onchange=()=>{season=Number(sel.value);q='';limit=30;persist();draw()};window.addEventListener('hashchange',reset);reset()}catch{view.textContent='자료를 불러오지 못했습니다. index.html과 desk 폴더가 같은 위치에서 서비스되는지 확인하세요.'}
