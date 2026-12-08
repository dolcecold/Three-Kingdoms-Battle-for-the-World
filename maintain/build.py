"""Regenerate the static catalog using the existing repository and two read-only exports."""
import json,re,hashlib,collections
from pathlib import Path
import openpyxl
import argparse
W=Path(__file__).resolve().parent
args=argparse.ArgumentParser()
args.add_argument('--repo',type=Path,default=W.parent)
args.add_argument('--kr-workbook',required=True,type=Path)
args.add_argument('--tw-workbook',required=True,type=Path)
opt=args.parse_args()
P=opt.repo.resolve()
read=lambda p:json.loads((P/p).read_text())
items={}; lookup=collections.defaultdict(list); decks=[]; forms={}; flags=[]
def norm(n):return ''.join(n.split()).lower()
for sea in (1,2,3):
 d=read(f'data/editor-s{sea}.json')
 for k,typ in [('h','heroes'),('t','tactics')]:
  for x in d[typ]:
   key=k+str(x['id']); name=x['name']
   desc=x.get('description') if k=='t' else x.get('innate',{}).get('description'); subtitle=x.get('type_name') or x.get('faction_name','')
   items[key]=dict(name=name,kind=k,sub=subtitle,rarity=x.get('rarity_name',''),desc=desc or '',innate=x.get('innate',{}).get('name',''),seasons=x.get('available_seasons',[sea]),confirmed=True)
   index=lookup[k,norm(name)]
   if key not in index:index.append(key)
 for x in d['formations']:forms[x['id']]=x['name']
def item(k,name,sea):
 name=' '.join(str(name or '').strip().split())
 if name in ['출전 대기','9일 차']:return None
 name={'군자의복수':'군자의 복수','선봉의사수':'선봉의 사수','결사돌진':'결사 돌진','촉의의지':'촉의 의지','군웅격돌':'군웅 격돌','심연의잠룡':'심연의 잠룡','위의출정':'위의 출정','음양조화':'음양 조화','오의불길':'오의 불길','끝없는대응':'끝없는 대응','적시의행동':'적시의 행동','1레벨 재해 이용':'재해 이용'}.get(name,name)
 if not name:return None
 aliases={'투영·':'영·','반대·':'반·','연·':'연의·'}; n=norm(name).rstrip('*')
 for a,b in aliases.items():
  if n.startswith(a):n=b+n[len(a):]
 ids=lookup[k,n]
 if len(ids)==1:key=ids[0]
 else:
  key=k+'@'+n
  if key not in items:items[key]=dict(kind=k,name=name,desc='',sub='등급 구분 필요' if len(ids)>1 else '공략 표기',rarity='',seasons=[],confirmed=False,ambiguous=len(ids)>1)
 if sea not in items[key]['seasons']:items[key]['seasons'].append(sea)
 return key
def add(src,sea,name,form,ms,context='',region='KR',recommended=True):
 if len(ms)!=3 or not all(m['h'] for m in ms) or len({m['h'] for m in ms})!=3:return
 decks.append(dict(src=src,season=sea,name=str(name).strip(),form=form or '',members=ms,context=context,region=region,rec=recommended))
def member(n,ss,sea,detail='',hid=None):
 h=hid or item('h',n,sea)
 slots=[[key for v in opt if v for key in [item('t',v,sea)] if key] for opt in ss]
 return dict(h=h,t=(slots+[[],[]])[:2],detail=detail)
srcs={
 'lab':['천하결전 덱 연구소','https://cheonha-deck.xyz/decks','S1~4 목록의 163개 조합·진형. 세팅별 전법은 이 목록에서 합치지 않았습니다.'],
 'ark':['천하방주','https://cheonhabangju.com/#w=/decks/analysis/','한국 W2 덱 통계 공개 목록 80행. 전법은 무장 순서대로 연결했습니다.'],
 'mir':['미르연맹 가이드','https://mir-guide.pages.dev/s5/#coexist','시즌5 / 대만 W3. 티어 카드 10개와 공존 변형. 별표는 원문에서 한국 미출시로 표시한 항목입니다.'],
 'tw':['철혈조참 대만 공략 번역본','https://docs.google.com/spreadsheets/u/0/d/1O0dZbVrwLcd8ZCOPWwVxiHURikQmQti9/htmlview#gid=252466828','W2·W3 편성표에서 무장과 전법이 식별되는 블록. 시즌 숫자 대신 시나리오를 맞췄습니다.'],
 'dok':['도깨비 가이드','https://www.dokkaebi-guide.site/#/tier','시즌4 티어덱 29종의 조합·진형·표기 티어.'],
 'kr':['삼국지 천하결전 시즌4','https://docs.google.com/spreadsheets/d/18ausR_0u7etgEqzTHctdgzcjR42dCT4bPZ0UF9_0eGc/htmlview#gid=914032760','첫 주 3개 탭 및 최종 A·B. 돌파 구간별 세팅과 전후열을 분리했습니다.'],
 'prev':['기존 한국 시즌 편성 자료','https://github.com/dolcecold/Three-Kingdoms-Battle-for-the-World/tree/main/data','시즌1~3의 추천 프리셋과 국내 편성 참고표.']}
for x in read('data/recommended-decks.json')['templates']:
 sea=x['season'];ms=[]
 for h in x['heroes']:
  hk='h'+str(h.get('id'))
  if hk not in items:break
  m=member('',[],sea,hid=hk)
  for i,t in enumerate(h.get('learned_tactics',[])[:2]):
   key='t'+str(t.get('id'));m['t'][i]=[key] if key in items else []
  ms.append(m)
 add('prev',sea,x['name'],forms.get(x['army']['formation_id']),ms,'개척' if x['mode']=='opening' else '기존 추천 프리셋')
for v in read('references/data/kr_s3_deck_references.json')['variants']:
 ms=[]
 for m in v['members']:
  hc=m.get('hero_choice',{});cs=hc.get('candidates',[])
  if len(cs)!=1 or hc.get('status')!='resolved':break
  hk='h'+str(cs[0]['id'])
  if hk not in items:break
  u=member('',[],3,' · '.join(str(m['fields'][k]) for k in ('troop','attributes') if m['fields'].get(k)),hid=hk)
  if m.get('romance_required'):u['detail']='연의 필요 · '+u['detail']
  for ch in m.get('learned_choices',[]):
   j=ch['slot']-1
   if j in (0,1):u['t'][j]=[z for o in ch['options'] if o.get('status')=='resolved' and len(o['candidates'])==1 for z in ['t'+str(o['candidates'][0]['id'])] if z in items]
  ms.append(u)
 add('prev',3,v['label'],v.get('formation'),ms,'S3 세팅 참고표')
for r in read('references/data/kr_s2_deck_references.json')['entries']:
 add('prev',2,r['heading'],'',[member(n,[],2) for n in r['generals']],r.get('source_sheet',''),recommended=False)
formmap=dict(zip('안기추언구방어일','안형진 기형진 추형진 언월진 구행진 방원진 어린진 일자진'.split()))
lab4={}
for l in (W/'lab.txt').read_text().splitlines():
 if l.isdigit():sea=int(l);continue
 name,f,*hs=l.split();name=name.replace('_',' ')
 add('lab',sea,name,formmap[f],[member(h,[],sea) for h in hs], '무장 조합 · 배치 순서 미지정')
 if sea==4:lab4[name]=(formmap[f],hs)
doktiers='남만:0.3 태비연:0.5 좌전여:0.5 쌍황육:0.5 태손육:0.5 조순이:0.5 조제이:0.8 손노육:0.8 조변사:0.8 비비연:0.8 태강제:0.8 조조사:1 고숭술:1 조숭사:1 돈숭술:1 노손녕:1 신화창:1.5 초숭술:1.5 좌관관:1.5 태우등:1.5 조제순:1.5 주순가:1.5 여마악:1.5 대제마:1.5 조감향:2 황등사마:2 좌노육:2'
for l in doktiers.split()+['추격남만:0.8','반격신화창:1.5']:
 n,t=l.split(':'); f,hs=lab4.get(n,lab4['남만'] if n=='추격남만' else lab4['신화창']); f={'추격남만':'방원진','반격신화창':'추형진'}.get(n,f)
 nm={'좌전여':'초반형 좌전여','주순가':'천재','여마악':'선등 여포','노손녕':'손노녕','추격남만':'추격 남만','반격신화창':'반격 신화창'}.get(n,n)
 add('dok',4,nm,f,[member(h,[],4) for h in hs],'T'+t+' · 무장 조합 · 배치 순서 미지정')
for i,l in enumerate((W/'bangju.txt').read_text().splitlines(),1):
 a,b=l.split('|');hs=a.split();ts=b.split();assert len(ts)==6; name=next((n for n,(_,v) in lab4.items() if set(v)==set(hs)),' · '.join(hs))
 add('ark',4,name,'',[member(h,[[ts[2*j]],[ts[2*j+1]]],4) for j,h in enumerate(hs)],f'한국 W2 · 통계표 {i}행')
for l in (W/'mir.txt').read_text().splitlines():
 n,f,hs,ts=l.split('|');ts=ts.split();ms=[]
 for j,h in enumerate(hs.split()):
  detail='장서각 필요' if (n,h) in [('황궁려','여포'),('좌전견','전풍'),('돈황이','하후돈'),('한중 방패','장비'),('태비연','장비')] else ''
  if n=='손육육' and h=='손권':detail='재해 이용 1급'
  ms.append(member(h,[[ts[j]],[ts[j+3]]],5,detail))
 add('mir',5,n,f,ms,'티어 카드 · 별표 전법은 한국 적용 미확인','TW')
for n,hs in [('조감 체계 · 유비판',['조운','감부인','유비']),('돈태위',['하후돈','조조','사마의'])]:
 add('mir',5,n,'',[member(h,[],5) for h in hs],'공존 편성 · 세부 전법 미수록','TW')
def grid(path):
 return openpyxl.load_workbook(open(path,'rb'),read_only=True,data_only=True)
def cleanhero(n):
 n=str(n).split('\n')[0].strip()
 return re.sub(r'^(?:군웅|촉|오|위|일반) ','',n)
w=grid(opt.kr_workbook)
for s in w.worksheets[:-1]:
 rows=list(s.values)
 for i,r in enumerate(rows):
  for c,v in enumerate(r):
   if v=='장수' and i>2:
    ms=[member(cleanhero(r[j]),[[rows[i+2][j]],[rows[i+3][j]]],4,' · '.join(str(x or '') for x in [r[j],rows[i+1][j],rows[i+4][j],rows[i+5][j]])) for j in range(c+1,c+4)]
    add('kr',4,rows[i-3][c].split('·     ')[0].strip(),rows[i-1][c],ms,s.title+f' · {i+1}행')
   if v=='장수 · 배치':
    for dc in (1,2,3):
     ms=[]
     for rr in rows[i+1:i+4]:
      raw=str(rr[c]);ts=str(rr[c+dc] or '').strip().split('\n');h=raw.split('\n')[0];ms.append(member(cleanhero(h),[[x] for x in ts[:2]],4,raw.replace('\n',' · ')+' · '+str(rr[c+4] or '')))
     hdr=str(rows[i-1][1]); add('kr',4,hdr.split('|')[0].strip(),hdr.split('|')[1].split('·')[0].strip() if '|' in hdr else '',ms,s.title+' · '+r[c+dc])
   if s.title.startswith('최종 B') and c==1 and re.fullmatch(r'[1-5]군',str(v)):
    ms=[]
    for cell in r[3:6]:
     h,*ts=cell.split('\n');ms.append(member(cleanhero(h.split(' · ')[0]),[[t] for t in ts[:2]],4,h))
    add('kr',4,' · '.join(items[m['h']]['name'] for m in ms),r[2],ms,s.title+f' · {i+1}행')
w=grid(opt.tw_workbook)
for sea,s in [(5,w.worksheets[11]),(4,w.worksheets[12])]:
 rows=list(s.values)
 for i,r in enumerate(rows):
  for c,v in enumerate(r):
   if v!='전법' or i<4 or '진' not in str(rows[i-1][c]) or not all(rows[i-2][c+1:c+4]):continue
   ms=[]
   for j in range(c+1,c+4):
    raw=str(rows[i-2][j]);h=cleanhero(raw)
    # Where the original omits a card version, keep it unresolved.
    if '제갈량을' in h:h='제갈량 (버전 미상)'
    if h=='손견' and sea==5:h='손견(군)'
    if h.startswith('주태 촉'):h='주태'
    rawskills=[str(row[j] or '') for row in rows[i:i+2]]
    opts=[]; ambiguous=False
    for t in rawskills:
     if re.search(r'[→:：]|서버|이후|이전',t):opts.append([]);ambiguous=True;continue
     a=[x.strip() for x in re.split(r'[/()]',t) if x.strip()];opts.append(a)
    m=member(h,opts,sea,raw+(' · 원문 조건: '+' / '.join(rawskills) if ambiguous else ''));ms.append(m)
   add('tw',sea,str(rows[i-4][c] or '').strip() or ' · '.join(items[m['h']]['name'] for m in ms),str(rows[i-1][c]),ms,s.title+f' · {i+1}행','TW')
# Each source observation stays intact; group equivalent rosters in the UI.
for d in decks:
 if d['src']=='kr' and any(not any(m['t']) for m in d['members']) and '준비' in d['context']:d['rec']=False
 for m in d['members']:
  for a in [m['h']]+sum(m['t'],[]):
   assert a in items
 d['id']=hashlib.sha256(json.dumps(d,ensure_ascii=False,sort_keys=True).encode()).hexdigest()[:16]
# Named relations are contextual. Use the alternate roster's own variant, never copy its predecessor's skills.
groups=[
 (3,'원손육 계열','원소 육손','손권 좌자','원안 → 하위 대체','lab','좌자판은 안형진 변형. 원안 전법을 그대로 이식하지 않습니다.'),
 (3,'반격 연의 감녕','서성 감녕','손권 대교','동일 자리 대안','lab','연의 기병대 급습 운용에서의 대안입니다.'),
 (1,'조운·제갈량','조운 제갈량','황월영 유비','동일 자리 대안','lab','조제황덱과 공진창의 편성 차이입니다.'),
 (3,'준숭술 계열','황보숭 원술','주준 가후','조건부 대안','lab','주준을 쓰는 구성과 가후를 쓰는 변형입니다.'),
 (5,'조감 체계','조운 감부인','SP제갈량 유비','공존용 대안','mir','13~15일차와 16일 이후 공존표의 편성이 다릅니다.')]
relations=[dict(season=s,name=n,core=[item('h',x,s) for x in core.split()],options=[item('h',x,s) for x in opts.split()],kind=k,src=src,note=note) for s,n,core,opts,k,src,note in groups]
out=dict(relations=relations,version='2026.12.07',sources=srcs,items=items,decks=list({d['id']:d for d in decks}.values()))
(P/'desk/catalog.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')))
print(collections.Counter(d['src'] for d in out['decks']),len(items))
print('외부 표기:',[x['name'] for x in items.values() if not x['confirmed']])
