(()=>{
'use strict';
const main = document.querySelector('main');
const page = location.pathname.split('/').pop().split('.')[0] || 'index';
const localPreview = ['127.0.0.1','localhost','[::1]'].includes(location.hostname)
  && /^55\d\d$/.test(location.port);
if (localPreview || location.protocol === 'file:') {
  const filename = location.pathname.split('/').pop() || 'index.html';
  const target = new URL('http://127.0.0.1:8000/');
  target.pathname = '/' + filename;
  target.search = location.search;
  target.hash = location.hash;
  location.replace(target.href);
  return;
}
const params = new URLSearchParams(location.search);
const panel = 'bg-white border border-sky-100 rounded-2xl p-6 space-y-4 shadow-sm';
const blue = 'bg-sky-500 hover:bg-sky-600 text-white font-bold text-sm px-5 py-3 rounded-xl';
const muted = 'text-sm text-slate-500';
function add(parent, tag, text='', cls='') {
  const item = document.createElement(tag);
  item.textContent = text;
  item.className = cls;
  parent.append(item);
  return item;
}
function link(parent, text, href, cls='text-sky-700 font-semibold') {
  const a = add(parent,'a',text,cls);
  a.href = href;
  return a;
}
async function api(path, method='GET', data) {
  let response;
  try {
    response = await fetch(path, {signal:AbortSignal.timeout(path.startsWith('/api/articles/')?85000:path.startsWith('/api/news/search?')?62000:35000),method, credentials:'same-origin',
    ...(data && {headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})});
  } catch(e) {
    throw Error(e.name==='TimeoutError'?'응답 시간이 길어지고 있습니다. 다시 시도해 주세요.':'서버에 연결할 수 없습니다. 서버 실행 상태를 확인하세요.');
  }
  const result = await response.json().catch(()=>null);
  if (path==='/me' && method==='GET' && response.status===401) return {};
  if (!response.ok || !result) throw Error(typeof result?.detail==='string' ? result.detail : '요청을 처리할 수 없습니다. 서버와 입력값을 확인해 주세요.');
  return result;
}
function showError(node, error) {
  node.textContent = error.message;
  node.setAttribute('role','alert');
}
const saved = new Set();
function saveButton(parent,id,compact=false) {
  const btn = add(parent,'button','',compact?'save-article':'rounded-lg px-4 py-2 text-sky-700 bg-sky-50 text-sm font-bold');
  btn.type='button';
  btn.dataset.compact=String(compact);
  btn.dataset.article = id;
  function update() {
    btn.textContent = saved.has(id) ? '저장 취소' : compact?'저장':'기사 저장';
    btn.setAttribute('aria-pressed', String(saved.has(id)));
  }
  update();
  btn.onclick = async () => {
    btn.disabled = true;
    try {
      const result = await api('/api/saved/'+id, saved.has(id)?'DELETE':'POST');
      if (result.saved) saved.add(id); else saved.delete(id);
      document.querySelectorAll('[data-article]').forEach(other=>{
        if(other.dataset.article===id) {
          other.textContent=result.saved?'저장 취소':other.dataset.compact==='true'?'저장':'기사 저장';
          other.setAttribute('aria-pressed',String(result.saved));
        }
      });
      if(page.startsWith('saved-') || page==='mypage') location.reload();
    } catch(e) { alert(e.message); }
    finally { btn.disabled=false; }
  };
}
function heading(parent,text) {return add(parent,'h2',text,main.classList.contains('reference-main')?'':'text-xl font-bold text-slate-900 mb-4');}
function readingHelp(box,a) {
  const c=a.context;
  const info=add(box,'section','','source-info');
  heading(info,'출처와 관련 보도');
  add(info,'p',c.agency?c.agency+' · 언론사 이름과 RSS 등록 도메인 일치':'RSS 등록 출처 · '+(a.source||'정보 없음'));
  add(info,'p','등록 도메인 '+(c.domain||'미확인')+' / 원문 도메인 '+(c.original_domain||'미확인'),muted);
  if(c.caution)add(info,'p',c.caution+'이 포함된 제목입니다.');
  add(info,'p','출처 정보와 제목 유사도만으로 기사 내용의 사실 여부를 판단할 수 없습니다.',muted);
  if(c.related.length) {
    add(info,'p','저장된 기사 중 앞뒤 7일 내 다른 언론사 보도');
    for(const other of c.related){
      const row=add(info,'div');
      link(row,other.source+' · '+other.title,'article-detail.html?id='+encodeURIComponent(other.id));
      add(row,'small','공통 단어 · '+other.shared.join(', '),'block');
    }
  } else add(info,'p','저장된 기사 중 제목에 공통 단어가 2개 이상인 다른 언론사 보도가 없습니다.',muted);
}
const prompts = [
  '금리가 뭐야? 관련 기사 찾아줘',
  'AI 때문에 개발자 취업은 어떻게 바뀌고 있어?',
  '고교학점제 과목 선택에 도움 되는 기사',
  '딥페이크 예방 방법 알려 주는 기사'
];
const categories = ['정치·정책','경제','사회','과학·IT','교육·진로','문화·생활','세계','환경','기타'];
const agencies = ['연합뉴스','뉴시스','뉴스1'];

function pageTitle(box, title, subtitle) {
  add(box, 'h1', title, 'page-title');
  if (subtitle) add(box, 'p', subtitle, 'page-subtitle');
}
function action(parent, text, className='design-button') {
  const button=add(parent,'button',text,className);
  button.type='button';
  return button;
}
function articleUrl(id) {
  return 'article-detail.html?id='+encodeURIComponent(id);
}
function meta(a) {
  return [a.source,a.pub_date?.slice(0,10).replaceAll('-','.')].filter(Boolean).join(' · ');
}
function promptButtons(parent, callback, includeLabel=false) {
  const row=add(parent,'div','','prompt-row');
  if (includeLabel) add(row,'span','추천 질문','small-note');
  for (const question of prompts.slice(0,includeLabel?4:3)) {
    action(row,question).onclick=()=>callback(question);
  }
}
function cards(parent, items) {
  parent.replaceChildren();
  if (!items.length) {
    add(parent,'p','표시할 기사가 없습니다.','empty-state');
    return;
  }
  const grid=add(parent,'div','','news-grid');
  for (const a of items) {
    const card=add(grid,'article','','news-card');
    const tags=add(card,'div','','news-tags');
    if (a.category) add(tags,'span',a.category);
    if (a.difficulty) add(tags,'span','난이도 '+a.difficulty,'news-tag');
    if (a.caution) add(tags,'span',a.caution,'news-tag');
    const title=add(card,'h3');
    link(title,a.title,articleUrl(a.id),'article-link');
    if (a.summary_first) add(card,'p',a.summary_first,'news-description');
    const footer=add(card,'div','','news-footer');
    add(footer,'span',meta(a));
    saveButton(footer,a.id,true);
  }
}
function pagedCards(parent, items, perPage) {
  let current=1;
  const pages=Math.ceil(items.length/perPage);
  const results=add(parent,'div');
  const nav=add(parent,'div','','pagination');
  nav.setAttribute('aria-label','결과 페이지');
  function draw(moveFocus=false) {
    cards(results, items.slice((current-1)*perPage,current*perPage));
    nav.replaceChildren();
    if (pages<2) return;
    const previous=action(nav,'‹');
    previous.setAttribute('aria-label','이전 페이지');
    previous.disabled=current===1;
    previous.onclick=()=>{current--;draw(true);};
    const first=Math.max(1,Math.min(current-2,pages-4));
    const last=Math.min(pages,first+4);
    const numbers=[...new Set([1,...Array.from({length:last-first+1},(_,i)=>first+i),pages])];
    for (const [index,n] of numbers.entries()) {
      if (index>0 && n-numbers[index-1]>1) add(nav,'span','…');
      const button=action(nav,String(n));
      button.setAttribute('aria-label',n+' 페이지');
      if (current===n) {
        button.setAttribute('aria-current','page');
        if (moveFocus) button.focus();
      }
      button.onclick=()=>{current=n;draw(true);};
    }
    const next=action(nav,'›');
    next.setAttribute('aria-label','다음 페이지');
    next.disabled=current===pages;
    next.onclick=()=>{current++;draw(true);};
  }
  draw();
}
async function showNews(node, q, count, days, draw=cards) {
  const token=Symbol();
  node.token=token;
  node.replaceChildren();
  add(node,'p','기사를 찾는 중입니다…','status busy').setAttribute('role','status');
  try {
    const data=await api('/api/news/search?'+new URLSearchParams({q,count,days}));
    if (node.token===token) draw(node,data.items);
  } catch (error) {
    if (node.token!==token) return;
    node.replaceChildren();
    showError(add(node,'p','','status'),error);
    action(node,'다시 시도').onclick=()=>showNews(node,q,count,days,draw);
  }
}
function topicButtons(section, topics, callback, style='topic-buttons') {
  const row=add(section,'div','',style);
  for (const [title,value] of topics) {
    const button=action(row,title);
    button.onclick=()=>{
      for (const sibling of row.children) sibling.setAttribute('aria-pressed',String(sibling===button));
      callback(value);
    };
  }
  row.firstElementChild?.click();
  return row;
}
function home() {
  const hero=add(main,'section','','home-hero');
  pageTitle(hero,'궁금한 뉴스, 물어보면 찾아줘요','관심 있는 뉴스를 찾고, 쉬운 요약과 단어 풀이로 읽어 보세요.');
  const form=add(hero,'form','','search-line');
  const input=add(form,'input');
  input.placeholder='기사 검색 (예: 금리, 딥페이크)';
  input.setAttribute('aria-label','검색어');
  input.maxLength=200;
  const search=add(form,'button','검색','design-button primary-button');
  search.type='submit';
  const question=action(form,'AI에게 물어보기');
  form.onsubmit=e=>{e.preventDefault();location.href='search.html?q='+encodeURIComponent(input.value.trim());};
  const ask=q=>{location.href='ai-search.html?q='+encodeURIComponent(q.trim());};
  question.onclick=()=>ask(input.value);
  promptButtons(hero,ask);

  const today=add(main,'section','','home-section');
  heading(today,'오늘의 추천');
  showNews(add(today,'div'),'교육',3,1);

  const interests=add(main,'section','','home-section');
  heading(interests,'관심 뉴스');
  const selection=add(interests,'div');
  const interestResults=add(interests,'div');
  topicButtons(selection,[['IT·개발','인공지능 개발'],['의료·보건','보건 의료'],['교육','교육'],['경영·경제','경제'],['디자인·예술','예술 디자인'],['공학·제조','공학 제조'],['법·행정','법률 행정']],
    q=>showNews(interestResults,q,3,7));

  const topics=add(main,'section','','home-section');
  heading(topics,'분야별 뉴스');
  const categoryButtons=add(topics,'div');
  const list=add(topics,'div');
  const queries=['정치 정책','경제','사회','과학 기술','교육 진로','문화 생활','세계','환경'];
  topicButtons(categoryButtons,categories.slice(0,-1).map((name,i)=>[name,queries[i]]), q=>showNews(list,q,5,7,(node,items)=>{
    node.replaceChildren();
    if (!items.length) return cards(node,items);
    const rows=add(node,'ol','','news-rank');
    for (const [i,item] of items.entries()) {
      const row=add(rows,'li');
      add(row,'span',String(i+1),'rank-number');
      const copy=add(row,'div');
      link(copy,item.title,articleUrl(item.id),'article-link');
      add(copy,'p',meta(item),'small-note');
    }
  }),'category-buttons');
}

function newsFilters(parent, isQuestion) {
  const grid=add(parent,'div','','filters search-filters');
  function select(label,name,options) {
    const field=add(add(grid,'label',label),'select');
    field.name=name;
    for (const [text,value] of options) field.add(new Option(text,value));
    return field;
  }
  const scope=isQuestion?select('출처 범위','scope',[
    ['모든 언론사','all'],['연합뉴스·뉴시스·뉴스1','3'],['기타 언론사','other']
  ]):null;
  const source=select('언론사','source',[['전체','']]);
  const category=select('분야','category',[['전체',''],...categories.map(c=>[c,c])]);
  const level=isQuestion?null:select('난이도','level',[['전체',''],...['하','중','상'].map(v=>[v,v])]);
  const days=select('기간','days',[['전체 기간','0'],['최근 24시간','1'],['최근 일주일','7'],['최근 한 달','30']]);
  const sort=select('정렬','sort',[['관련도순','relevant'],['최신순','recent']]);
  const clean=select('제목 필터','clean',[['주의 제목 숨김','on'],['모두 표시','off']]);
  for (const [field,backup] of [[scope,'all'],[days,'7'],[category,''],[level,''],[sort,'relevant'],[clean,'on']]) {
    if (!field) continue;
    const value=params.get(field.name);
    field.value=[...field.options].some(option=>option.value===value)?value:backup;
  }
  function inScope(name) {
    if (scope?.value==='3') return agencies.includes(name);
    if (scope?.value==='other') return Boolean(name) && !agencies.includes(name);
    return true;
  }
  const newsOutlets=['KBS','MBC','SBS','경향신문','한겨레'];
  const nameOf=item=>item.publisher||item.source;
  function setSources(items, selected=source.value) {
    const options=!isQuestion?[...agencies,...newsOutlets,selected]:scope.value==='other'?newsOutlets:agencies;
    const names=[...new Set([...options,...items.map(nameOf)])].filter(name=>name && inScope(name));
    source.length=1;
    for (const name of names.sort((a,b)=>a.localeCompare(b,'ko'))) source.add(new Option(name,name));
    source.value=names.includes(selected)?selected:'';
  }
  setSources([],params.get('source'));
  function query(q) {
    const query=new URLSearchParams({q,count:100,days:days.value,question:isQuestion,agencies:scope?.value==='3',clean:clean.value==='on'});
    if (!isQuestion && source.value) query.set('publisher',source.value);
    return query;
  }
  function url(q) {
    const out=new URLSearchParams({q});
    for (const field of [scope,source,category,level,days,sort,clean]) {
      if (field?.value && (field!==source || inScope(source.value))) out.set(field.name,field.value);
    }
    return out;
  }
  function matches(items) {
    const selected=items.filter(a=>inScope(nameOf(a))
      && (!source.value || nameOf(a)===source.value)
      && (!category.value || a.category===category.value)
      && (!level?.value || a.difficulty===level.value));
    if (sort.value==='recent') selected.sort((a,b)=>(Date.parse(b.pub_date)||0)-(Date.parse(a.pub_date)||0));
    return selected;
  }
  function watch(remote, local) {
    for (const field of [scope,days,clean].filter(Boolean)) field.onchange=remote;
    for (const field of [category,level,sort].filter(Boolean)) field.onchange=local;
    source.onchange=isQuestion?local:remote;
  }
  return {query,url,matches,watch,setSources,days};
}
function searchPage() {
  const box=add(main,'section');
  pageTitle(box,'검색 결과');
  const form=add(box,'form','','search-line');
  const input=add(form,'input');
  input.name='q';
  input.required=true;
  input.maxLength=200;
  input.value=params.get('q')||'';
  input.placeholder='검색어를 입력하세요';
  input.setAttribute('aria-label','검색어');
  add(form,'button','검색','design-button primary-button');
  const filters=newsFilters(box,false);
  const q=input.value.trim();
  const info=add(main,'div','','result-count');
  info.setAttribute('role','status');
  const results=add(main,'section','','results');
  let data;
  function update() {
    if (!data) return;
    results.replaceChildren();
    const selected=filters.matches(data.items);
    info.textContent='“'+q+'” 검색 결과 '+selected.length+'건'+(data.hidden?' · 주의 제목 '+data.hidden+'건 숨김':'');
    if (selected.length) pagedCards(results,selected,15);
    else add(results,'p','조건에 맞는 기사가 없습니다. 검색어를 짧게 바꾸거나 기간과 필터를 조정해 보세요.','empty-state');
  }
  form.onsubmit=e=>{
    e.preventDefault();
    if (input.value.trim()) location.search=filters.url(input.value.trim());
  };
  filters.watch(
    ()=>{if (input.value.trim()) form.requestSubmit();},
    ()=>{if (q) history.replaceState(null,'','?'+filters.url(q));update();}
  );
  async function load() {
    results.replaceChildren();
    info.textContent='기사를 찾고 있어요…';
    info.classList.add('busy');
    try {
      data=await api('/api/news/search?'+filters.query(q));
      filters.setSources(data.items,params.get('source'));
      update();
    } catch (error) {
      showError(info,error);
      action(results,'다시 시도').onclick=load;
    } finally {
      info.classList.remove('busy');
    }
  }
  if (q) load();
}

function aiSearchPage() {
  main.classList.add('chat-page');
  const intro=add(main,'section');
  pageTitle(intro,'AI 기사 찾기','궁금한 것을 편하게 물어보세요. 관련 기사를 골라 드려요.');
  const transcript=add(main,'section','','chat-transcript');
  transcript.setAttribute('aria-label','기사 찾기 대화');
  const composer=add(main,'section','','chat-composer');
  const options=add(composer,'details','','chat-options');
  add(options,'summary','검색 필터');
  const filters=newsFilters(options,true);
  const quick=add(composer,'div');
  const form=add(composer,'form','','search-line');
  const input=add(form,'input');
  input.name='q';
  input.maxLength=200;
  input.required=true;
  input.placeholder='예) 금리가 뭐야? 관련 기사 알려 줘';
  input.setAttribute('aria-label','기사 찾기 질문');
  const send=add(form,'button','보내기','design-button primary-button');
  let active;
  let loading=false;
  let constrainSource=params.get('source')||'';
  function render(turn,limit=1, selected=filters.matches(turn.data.items)) {
    const {answer,data,question}=turn;
    answer.replaceChildren();
    add(answer,'p','“'+question+'” 관련 기사를 '+selected.length+'건 찾았어요.','answer-title').setAttribute('role','status');
    if (data.keywords?.length) {
      const method=data.method==='로컬 AI'?'로컬 AI 검색어':'키워드 검색';
      add(answer,'p',method+' · '+data.keywords.join(', ')+(data.hidden?' · 주의 제목 '+data.hidden+'건 숨김':''),'small-note');
    }
    if (!selected.length) {
      add(answer,'p','검색어를 짧게 바꾸거나 검색 필터를 조정해 보세요.','small-note');
      return;
    }
    for (const item of selected.slice(0,limit)) {
      const row=add(answer,'div','','chat-article');
      const desc=add(row,'div');
      link(desc,item.title,articleUrl(item.id),'article-link');
      add(desc,'p',meta(item),'small-note');
      saveButton(row,item.id,true);
    }
    if (selected.length>limit) action(answer,'기사 더 보기').onclick=()=>render(turn,limit+5,selected);
  }
  async function load(turn) {
    if (loading) return;
    loading=true;
    send.disabled=true;
    const before=filters.url(turn.question);
    for (const field of options.querySelectorAll('select')) field.disabled=true;
    history.replaceState(null,'','?'+before);
    turn.data=null;
    turn.answer.replaceChildren();
    add(turn.answer,'p','질문에서 검색어를 찾고 있어요…','status busy').setAttribute('role','status');
    try {
      turn.data=await api('/api/news/search?'+filters.query(turn.question));
      filters.setSources(turn.data.items,before.get('source')||constrainSource);
      constrainSource='';
      render(turn);
    } catch (error) {
      showError(turn.answer,error);
      action(turn.answer,'다시 시도').onclick=()=>load(turn);
    } finally {
      send.disabled=false;
      for (const field of options.querySelectorAll('select')) field.disabled=false;
      loading=false;
    }
  }
  function ask(question) {
    if (!question || loading) return;
    constrainSource=filters.url('').get('source')||constrainSource;
    const list=add(transcript,'div','','chat-turn');
    add(list,'p',question,'user-message');
    const answer=add(list,'div','','answer-message');
    active={question,answer};
    transcript.scrollTop=list.offsetTop;
    input.value='';
    load(active);
  }
  filters.watch(
    ()=>{if (active) load(active);else filters.setSources([]);},
    ()=>{if (active?.data) {history.replaceState(null,'','?'+filters.url(active.question));render(active);}}
  );
  promptButtons(quick,ask,true);
  form.onsubmit=event=>{event.preventDefault();ask(input.value.trim());};
  const question=params.get('q')?.trim();
  if (question) ask(question);
}

function savedView(items,user) {
  const groups=new Map();
  for (const item of items) {
    const topic=item.category||'분류 없음';
    if (!groups.has(topic)) groups.set(topic,[]);
    groups.get(topic).push(item);
  }
  const browsing=page==='saved-articles-detail';
  const selected=params.get('topic');
  const intro=add(main,'section','','saved-intro');
  pageTitle(intro,browsing && selected?'저장한 기사 - '+selected:'저장한 기사');
  if (browsing) {
    link(intro,'나가기','saved-articles.html','quiet-link');
    const chosen=selected?groups.get(selected)||[]:items;
    pagedCards(add(main,'section'),chosen,9);
    return;
  }
  const overview=add(main,'section','','saved-section');
  const bar=add(overview,'div','','section-bar');
  heading(bar,'저장 기사');
  link(bar,'더보기','saved-articles-detail.html','quiet-link');
  if (!items.length) {
    const empty=add(overview,'div','','empty-state');
    add(empty,'p','아직 저장한 기사가 없어요.');
    link(empty,'기사 찾기','search.html','quiet-link');
    return;
  }
  const topics=add(overview,'div','','news-grid');
  for (const [name,articles] of groups) {
    const tile=link(topics,'','saved-articles-detail.html?'+new URLSearchParams({topic:name}),'topic-tile');
    const title=add(tile,'div','','section-bar');
    add(title,'strong',name);
    add(title,'span',articles.length+'개','small-note');
    add(tile,'p',articles[0].title,'small-note');
  }
  const section=add(main,'section','','saved-section');
  heading(section,'관심 주제');
  const controls=add(section,'div');
  add(section,'p',user?'저장한 기사를 주제별로 볼 수 있어요.':'이 브라우저에서 저장한 기사를 주제별로 볼 수 있어요.','small-note');
  const results=add(section,'div');
  topicButtons(controls,[['전체 '+items.length,null],...[...groups].map(([name,articles])=>[name+' '+articles.length,name])], name=>{
    results.replaceChildren();
    pagedCards(results,name?groups.get(name):items,9);
  });
}

const wordEntries = {
  '기준금리':['중앙은행이 정하는 기본 금리예요. 대출과 예금 금리에 영향을 줘요.','기준금리가 오르면 대출 이자 부담도 커질 수 있어요.','동결','인플레이션','환율'],
  '동결':['지금 수준을 그대로 유지하는 일이에요.','학교가 올해 급식비를 동결했어요.','기준금리','인플레이션'],
  '인플레이션':['상품과 서비스의 전반적인 가격이 계속 오르는 현상이에요.','인플레이션이 이어지면 같은 돈으로 살 수 있는 물건이 줄어요.','기준금리','환율'],
  '환율':['서로 다른 나라의 돈을 바꿀 때 적용되는 비율이에요.','환율에 따라 1달러를 사는 데 필요한 원화가 달라져요.','기준금리','인플레이션'],
  '생성형 AI':['지시를 받아 글, 그림, 소리 같은 결과물을 만들어 내는 인공지능이에요.','생성형 AI로 기사에서 모르는 용어를 쉽게 설명해 달라고 했어요.','알고리즘','딥페이크','인공지능'],
  '알고리즘':['어떤 문제를 해결하기 위해 정해 놓은 절차예요.','검색 서비스는 알고리즘으로 검색 결과의 순서를 정해요.','생성형 AI','인공지능'],
  '고교학점제':['고등학생이 과목을 선택해 듣고 졸업에 필요한 학점을 쌓는 제도예요.','고교학점제로 관심 있는 환경 과목을 선택했어요.','현장 실습','취업률'],
  '딥페이크':['인공지능으로 실제처럼 꾸며 낸 영상, 음성이나 이미지예요.','영상 속 목소리가 달라 원본과 비교해 딥페이크인지 확인했어요.','생성형 AI','저작권'],
  '웨어러블':['몸에 착용해서 쓰는 전자기기를 말해요.','스마트워치는 걸음 수를 기록하는 웨어러블 기기예요.','반도체'],
  '임상 시험':['의약품이나 치료가 사람에게 얼마나 안전하고 효과적인지 확인하는 연구예요.','연구진은 새 치료법의 효과를 알아보기 위해 임상 시험을 진행했어요.'],
  '저작권':['글이나 음악, 그림 등을 만든 사람이 그 창작물에 대해 갖는 권리예요.','보고서에 사진을 넣기 전에 저작권과 사용 조건을 확인했어요.','딥페이크'],
  '보조금':['정부나 기관 등이 일정한 목적을 돕기 위해 지원하는 돈이에요.','시는 전기차를 사는 주민에게 보조금을 지원했어요.','예산안','증액'],
  '반도체':['조건에 따라 전기가 흐르는 정도를 조절할 수 있는 물질이에요.','컴퓨터의 칩은 반도체로 만들어요.','웨어러블'],
  '예산안':['일정 기간 들어오고 나갈 돈을 어떻게 쓸지 정리한 계획안이에요.','국회에서 내년 예산안을 검토하고 있어요.','보조금','증액','예산'],
  '증액':['정해 놓은 금액을 늘린다는 뜻이에요.','시는 도서관 예산을 증액했어요.','예산안','보조금'],
  '키오스크':['직원 도움 없이 화면을 눌러 주문이나 발권을 할 수 있는 기기예요.','영화관에서 키오스크로 표를 뽑았어요.','시범 운영'],
  '시범 운영':['정식으로 시작하기 전에 일부 지역이나 사람을 대상으로 시험해 보는 일이에요.','학교는 새 식단 예약 서비스를 시범 운영했어요.','키오스크'],
  '취업률':['정해진 집단에서 취업한 사람이 차지하는 비율이에요.','대학은 졸업생 취업률을 공개했어요.','현장 실습'],
  '현장 실습':['실제 일하는 곳에서 업무를 경험하고 배우는 과정이에요.','학생들이 병원에서 현장 실습을 했어요.','취업률'],
  '선입금':['물건이나 서비스를 받기 전에 돈을 미리 보내는 일이에요.','예약을 위해 선입금이 필요한지 확인했어요.'],
  '금리':['돈을 빌리거나 맡겼을 때 붙는 이자의 비율이에요.','예금 금리가 오르면 받을 이자가 늘어요.','기준금리','환율'],
  '물가':['여러 상품과 서비스의 전반적인 가격 수준이에요.','물가가 오르면 같은 돈으로 살 수 있는 것이 줄어요.','인플레이션'],
  '인공지능':['컴퓨터가 자료를 바탕으로 학습하고 판단하는 기술이에요.','인공지능이 사진 속 사물을 분류해요.','생성형 AI','알고리즘'],
  '온실가스':['지구에서 나가는 열을 흡수해 지구를 데우는 기체예요.','이산화탄소는 대표적인 온실가스예요.','탄소중립'],
  '탄소중립':['배출한 이산화탄소만큼 흡수하거나 제거해 순 배출을 0으로 만드는 상태예요.','이 도시는 탄소중립을 위해 재생에너지를 늘리고 있어요.','온실가스'],
  '미세플라스틱':['크기가 5mm보다 작은 플라스틱 입자예요.','연구팀이 바닷물 속 미세플라스틱을 조사했어요.'],
  '예산':['일정 기간 들어오고 나갈 돈을 미리 정한 계획이에요.','학급 회의에서 축제 예산을 정했어요.','예산안','보조금'],
  '추경':['이미 정한 예산을 바꾸기 위해 다시 짠 예산이에요.','시는 수해 복구를 위해 추경을 편성했어요.','예산안'],
  '정책':['정부나 기관이 문제를 해결하려고 정한 방향과 방법이에요.','시는 대중교통 이용을 늘리는 정책을 발표했어요.','시행'],
  '시행':['정해 둔 제도나 계획을 실제로 실시하는 일이에요.','새 규칙은 다음 달부터 시행돼요.','정책','추진'],
  '확대':['범위나 규모를 늘리는 일이에요.','학교는 방과 후 수업 대상을 전 학년으로 확대했어요.'],
  '추진':['목표를 이루기 위해 일을 진행하는 일이에요.','학교가 도서관 개선 사업을 추진해요.','정책','시행']
};
function readStorage(store, key, fallback) {
  try {return JSON.parse(store.getItem(key))??fallback;} catch {return fallback;}
}
function writeStorage(store,key,value) {
  try {store.setItem(key,JSON.stringify(value));} catch {}
}
function wordView(userId) {
  main.classList.add('word-page');
  const lead=add(main,'section');
  pageTitle(lead,'단어 학습','뉴스에 나오는 어려운 말을 뜻, 예문, 관련 단어로 익혀요.');
  const columns=add(main,'div','','word-columns');
  const list=add(columns,'aside','','word-sidebar');
  list.setAttribute('aria-label','단어 목록');
  const panel=add(columns,'section','','word-panel');
  const recent=readStorage(sessionStorage,'gichati.article-words',[]);
  const starred=new Set(readStorage(localStorage,'gichati.study-saved',[]));
  const entries=new Map(Object.entries(wordEntries).map(([word,[meaning,example,...related]])=>
    [word,{word,meaning,example,related}]));
  for (const entry of recent) {
    const existing=entries.get(entry.word);
    entries.set(entry.word,{...entry,...existing});
  }
  let current=params.get('word');
  if (!entries.has(current)) current='기준금리';
  const buttons=new Map();
  function select(word) {
    current=word;
    for (const [key,button] of buttons) {
      button.textContent=key+(starred.has(key)?'  ★':'');
      button.setAttribute('aria-pressed',String(key===word));
    }
    panel.replaceChildren();
    const entry=entries.get(word);
    const bar=add(panel,'div','','section-bar');
    add(bar,'h2',entry.word,'page-title');
    const save=action(bar,starred.has(word)?'저장됨':'저장',starred.has(word)?'design-button primary-button':undefined);
    save.setAttribute('aria-pressed',String(starred.has(word)));
    save.onclick=()=>{
      if (starred.has(word)) starred.delete(word);
      else starred.add(word);
      writeStorage(localStorage,'gichati.study-saved',[...starred]);
      select(word);
      panel.querySelector('button').focus();
    };
    for (const [label,value] of [['단어 뜻',entry.meaning],['예문',entry.example]]) {
      const field=add(panel,'div','','word-field');
      add(field,'h3',label);
      add(field,'p',value);
    }
    const related=(entry.related||[]).filter(candidate=>entries.has(candidate));
    if (related.length) {
      const area=add(panel,'div','','word-field');
      add(area,'h3','관련 단어');
      const row=add(area,'div','','topic-buttons');
      for (const candidate of related) action(row,candidate).onclick=()=>go(candidate);
    }
    const source=add(panel,'div','','word-field');
    add(source,'h3',entry.articleId?'이 단어가 나온 기사':'관련 기사');
    link(source,entry.articleTitle||entry.word+' 기사 검색',entry.articleId?articleUrl(entry.articleId):'search.html?q='+encodeURIComponent(entry.word),'quiet-link');
    if (entry.ai) add(panel,'p','AI가 생성한 단어 풀이입니다.','small-note');
  }
  function go(word) {
    history.replaceState(null,'','?'+new URLSearchParams({word}));
    recordProfileActivity(userId,'wordsByDay',word);
    select(word);
  }
  for (const word of entries.keys()) {
    const button=action(list,word);
    buttons.set(word,button);
    button.onclick=()=>go(word);
  }
  select(current);
}

function articleWords(parent,a,userId) {
  const words=a.context.words;
  if (!words.length) return null;
  writeStorage(sessionStorage,'gichati.article-words',words.map(entry=>({...entry,articleId:a.id,articleTitle:a.title})));
  const section=add(parent,'section','','detail-section');
  heading(section,'단어 검색');
  const form=add(section,'form','','search-line');
  const input=add(form,'input');
  input.placeholder='이 기사에서 풀이할 단어';
  input.setAttribute('aria-label','단어 검색');
  add(form,'button','검색','design-button primary-button');
  const tokens=add(section,'div','','prompt-row');
  add(tokens,'span','이 기사의 단어','small-note');
  const result=add(section,'div','','word-result');
  result.hidden=true;
  function explain(entry,moveToResult=false) {
    recordProfileActivity(userId,'wordsByDay',entry.word);
    input.value=entry.word;
    result.hidden=false;
    result.replaceChildren();
    add(result,'h3',entry.word+(entry.ai?' · AI 풀이':''));
    add(result,'p',entry.meaning);
    if (entry.example) add(result,'p','예문 · '+entry.example,'small-note');
    link(result,'단어 학습에서 보기','word-learning.html?'+new URLSearchParams({word:entry.word}),'quiet-link');
    if (moveToResult) {
      result.tabIndex=-1;
      result.focus({preventScroll:true});
      result.scrollIntoView({block:'nearest'});
    }
  }
  for (const entry of words) action(tokens,entry.word).onclick=()=>explain(entry);
  form.onsubmit=e=>{
    e.preventDefault();
    const query=input.value.trim().toLowerCase();
    if (!query) return;
    const entry=words.find(item=>item.word.toLowerCase()===query);
    if (entry) explain(entry);
    else {
      result.hidden=false;
      result.replaceChildren();
      add(result,'p','이 기사에서 풀이할 수 있는 단어 중 일치하는 항목이 없습니다.');
      link(result,'단어 학습 열기','word-learning.html','quiet-link');
    }
  };
  return {section,explain};
}
function markText(parent,a,onWord) {
  const vocabulary=[...a.context.words].sort((x,y)=>y.word.length-x.word.length);
  const highlights=a.analysis?.evidence||a.extracts||[];
  function insert(node,text) {
    let offset=0;
    while (offset<text.length) {
      let closest=text.length;
      let picked;
      for (const entry of vocabulary) {
        const index=text.indexOf(entry.word,offset);
        if (index>=0 && index<closest) {
          closest=index;
          picked=entry;
        }
      }
      node.append(text.slice(offset,closest));
      if (!picked) break;
      action(node,picked.word,'term').onclick=()=>onWord?.(picked,true);
      offset=closest+picked.word.length;
    }
  }
  for (const text of a.paragraphs) {
    const paragraph=add(parent,'p');
    let offset=0;
    const found=highlights.filter(line=>text.includes(line)).sort((x,y)=>text.indexOf(x)-text.indexOf(y));
    for (const line of found) {
      const at=text.indexOf(line,offset);
      if (at<0) continue;
      insert(paragraph,text.slice(offset,at));
      insert(add(paragraph,'mark'),line);
      offset=at+line.length;
    }
    insert(paragraph,text.slice(offset));
  }
}
async function detail(refresh=false,userId=null) {
  main.replaceChildren();
  const back=action(main,'← 목록으로');
  back.onclick=()=>document.referrer.startsWith(location.origin+'/')?history.back():location.assign('/search.html');
  const box=add(main,'div','','detail-layout');
  add(box,'p','원문을 가져오고 요약 근거를 확인하고 있어요…','busy status').setAttribute('role','status');
  try {
    const id=encodeURIComponent(params.get('id')||'missing');
    const a=await api('/api/articles/'+id+(refresh?'?refresh=true':''));
    recordProfileActivity(userId,'articlesByDay',{id:a.id,title:a.title,source:a.source,pub_date:a.pub_date});
    box.replaceChildren();
    const intro=add(box,'section','','detail-intro');
    const context=a.context;
    add(intro,'p',[a.analysis?.category||context.category,
      '난이도 '+(a.analysis?.difficulty||context.level),context.minutes?'약 '+context.minutes+'분 읽기':''
    ].filter(Boolean).join(' · '),'small-note detail-tags');
    pageTitle(intro,a.title);
    const tools=add(intro,'div','','tools');
    add(tools,'span',meta(a),'small-note');
    saveButton(tools,a.id,true);
    const url=a.original_link||a.link;
    if (/^https?:\/\//i.test(url)){
      const original=link(tools,'원문 열기 ↗',url,'quiet-link');
      original.target='_blank';
      original.rel='noopener noreferrer';
    }

    const summary=add(box,'section','','detail-section');
    heading(summary,a.analysis?.summary?.length?(a.analysis.method==='extractive'?'로컬 AI가 고른 핵심 문장':'AI 요약'):a.extracts?.length?'원문에서 뽑은 문장':'요약 안내');
    const notes=add(summary,'div','','story-panel outlined');
    const lines=a.analysis?.summary||a.extracts||[];
    if (lines.length) {
      const list=add(notes,'ul','','story-points');
      for (const [index,line] of lines.entries()) {
        const item=add(list,'li',line);
        if (a.analysis?.evidence?.[index] && a.analysis.method!=='extractive') {
          const proof=add(item,'details','','small-note');
          add(proof,'summary','원문 근거');
          add(proof,'p',a.analysis.evidence[index]);
        }
      }
    }
    if (a.analysis?.easy) {
      const simple=add(notes,'details');
      add(simple,'summary','더 쉽게 읽기');
      add(simple,'p',a.analysis.easy);
    }
    if (a.error) {
      add(notes,'p',a.error,'small-note');
      action(notes,'본문과 요약 다시 시도').onclick=()=>detail(true,userId);
    }

    const article=add(box,'section','','detail-section');
    const bar=add(article,'div','','section-bar');
    heading(bar,'기사 본문 발췌');
    const fontsize=add(bar,'div','','tools');
    const reader=add(article,'div','','story-panel reader outlined');
    let size=16;
    for (const [label,delta] of [['글자 작게',-2],['글자 크게',2]]) {
      action(fontsize,label).onclick=()=>{
        size=Math.max(13,Math.min(27,size+delta));
        reader.style.setProperty('--size',size+'px');
      };
    }
    if (!a.paragraphs.length) add(reader,'p','본문을 가져오지 못했어요. 원문 링크에서 확인해 주세요.');
    else if (context.words.length) add(reader,'p','밑줄 친 단어를 선택하면 풀이를 볼 수 있어요.','small-note');
    const words=articleWords(box,a,userId);
    markText(reader,a,words?.explain);
    readingHelp(box,a);
  } catch (error) {
    box.replaceChildren();
    showError(add(box,'p','','status'),error);
    action(box,'다시 시도').onclick=()=>detail(refresh,userId);
  }
}

function setupUsernameCheck(username) {
  const button=document.querySelector('#check-username');
  const result=document.querySelector('#username-result');
  let latestCheck=0;
  username.addEventListener('input',()=>{
    latestCheck++;
    result.textContent='';
    button.disabled=false;
  });
  button.onclick=async()=>{
    const value=username.value.trim();
    if(!value){
      result.textContent='아이디를 입력하세요.';
      username.focus();
      return;
    }
    const check=++latestCheck;
    button.disabled=true;
    result.textContent='확인 중…';
    try{
      const {available}=await api('/auth/check-username','POST',{username:value});
      if(check===latestCheck){
        result.textContent=available?'사용할 수 있는 아이디입니다.':'이미 사용 중인 아이디입니다.';
      }
    }catch(error){
      if(check===latestCheck) result.textContent=error.message;
    }finally{
      if(check===latestCheck) button.disabled=false;
    }
  };
}
function authForm() {
  const signup=page==='signup';
  const form=main.querySelector('form');
  const username=form.querySelector('[autocomplete="username"]');
  const password=form.querySelector('input[type="password"]');
  const confirm=form.querySelector('#signup-confirm');
  const displayName=form.querySelector('#signup-display-name');
  for(const field of form.querySelectorAll('input')) field.required=true;
  username.maxLength=50;
  if(signup) setupUsernameCheck(username);
  const status=add(form,'p','','text-sm text-sky-700');
  if(params.has('registered')) status.textContent='회원가입이 완료됐습니다. 로그인해 주세요.';
  form.onsubmit=async e=>{
    e.preventDefault();
    const btn=form.querySelector('[type=submit]');
    btn.disabled=true;
    try {
      if(!username.value.trim()) throw Error('아이디를 입력하세요.');
      if(signup){
        if(!displayName.value.trim()){
          displayName.focus();
          throw Error('이름을 입력하세요.');
        }
        const value=password.value;
        const hasLetter=/[A-Za-z]/.test(value);
        const hasSpecial=/[\x21-\x2f\x3a-\x40\x5b-\x60\x7b-\x7e]/.test(value);
        if([...value].length<8 || !hasLetter || !hasSpecial){
          password.focus();
          throw Error('비밀번호는 8글자 이상이며 영문자와 특수문자를 각각 하나 이상 포함해야 합니다.');
        }
        if(new TextEncoder().encode(value).length>72){
          password.focus();
          throw Error('비밀번호는 UTF-8 기준 72바이트 이하여야 합니다.');
        }
        if(value!==confirm.value){
          confirm.focus();
          throw Error('비밀번호가 일치하지 않습니다.');
        }
      }
      const credentials={username:username.value.trim(),password:password.value};
      if(signup) credentials.display_name=displayName.value.trim();
      await api('/auth/'+page,'POST',credentials);
      location.replace(signup?'login.html?registered=1':'mypage.html');
    } catch(e) {showError(status,e);}
    finally {btn.disabled=false;}
  };
}
const interestTopics=['IT·개발','의료·보건','교육','경영·경제','디자인·예술','공학·제조','법·행정'];
const weekdayLabels=['월','화','수','목','금','토','일'];
const dayLength=24*60*60*1000;

function profileStorageKey(userId) {
  return 'gichati.learning-profile.'+userId;
}
function loadProfileActivity(userId) {
  return readStorage(localStorage,profileStorageKey(userId),{}) || {};
}
function studyDate(now=Date.now()) {
  return new Date(now+9*60*60*1000).toISOString().slice(0,10);
}
function recordProfileActivity(userId,field,entry) {
  if (userId==null) return;
  const profile=loadProfileActivity(userId);
  const today=studyDate();
  const history=profile[field]||{};
  const isArticle=field==='articlesByDay';
  const key=isArticle?entry.id:entry;
  if (history[today]?.includes(key)) {
    // Keep the recently opened article order even if today's count stays the same.
    if (!isArticle) return;
  }
  history[today]=[...new Set([...(history[today]||[]),key])];
  const retain=studyDate(Date.now()-28*dayLength);
  for (const date of Object.keys(history)) if (date<retain) delete history[date];
  profile[field]=history;

  if (isArticle) {
    profile.recentArticles=[entry,...(profile.recentArticles||[]).filter(old=>old.id!==entry.id)].slice(0,12);
  } else {
    profile.recentWords=[entry,...(profile.recentWords||[]).filter(old=>old!==entry)].slice(0,30);
  }
  writeStorage(localStorage,profileStorageKey(userId),profile);
}
function weekDates(today,offset=0) {
  const stamp=Date.parse(today+'T00:00:00Z');
  const day=(new Date(stamp).getUTCDay()+6)%7;
  const monday=stamp+(-day+offset*7)*dayLength;
  return weekdayLabels.map((_,index)=>new Date(monday+index*dayLength).toISOString().slice(0,10));
}
function uniqueThisWeek(records,dates) {
  return new Set(dates.flatMap(date=>records[date]||[])).size;
}
function profileInterests(section,userId,profile) {
  heading(section,'관심 분야');
  const selection=new Set(profile.interests||[]);
  const options=add(section,'div','','profile-chips');
  for (const topic of interestTopics) {
    const button=action(options,topic);
    button.setAttribute('aria-pressed',String(selection.has(topic)));
    button.onclick=()=>{
      if (selection.has(topic)) selection.delete(topic);
      else selection.add(topic);
      button.setAttribute('aria-pressed',String(selection.has(topic)));
      const current=loadProfileActivity(userId);
      current.interests=interestTopics.filter(item=>selection.has(item));
      writeStorage(localStorage,profileStorageKey(userId),current);
    };
  }
}

function profileAccount(section,user,personalHeading) {
  heading(section,'회원 정보');
  const card=add(section,'div','','profile-card');
  const list=add(card,'dl','','profile-fields');
  function field(label,value) {
    const row=add(list,'div');
    add(row,'dt',label);
    return add(row,'dd',value);
  }
  function showName(name) {
    personalHeading.textContent=name?name+'님의 마이페이지':'마이페이지';
  }
  const display=field('이름',user.display_name||'이름을 등록해 주세요.');
  field('가입일',user.created_at?String(user.created_at).slice(0,10):'');
  field('로그인 방식','아이디와 비밀번호');

  const controls=add(card,'div','','tools profile-actions');
  const edit=action(controls,user.display_name?'이름 수정':'이름 등록');
  const logout=action(controls,'로그아웃');
  const form=add(card,'form','','profile-name-form');
  form.hidden=true;
  const label=add(form,'label','새 이름','small-note');
  label.htmlFor='profile-display-name';
  const row=add(form,'div','','tools');
  const input=add(row,'input');
  input.id=label.htmlFor;
  input.autocomplete='name';
  input.maxLength=50;
  input.required=true;
  let savedName=user.display_name||'';
  const submit=add(row,'button','저장','design-button primary-button');
  submit.type='submit';
  const cancel=action(row,'취소');
  const status=add(form,'p','','small-note');
  status.setAttribute('role','status');
  function closeEditor() {
    form.hidden=true;
    edit.setAttribute('aria-expanded','false');
    edit.focus();
  }
  edit.setAttribute('aria-expanded','false');
  edit.onclick=()=>{
    input.value=savedName;
    status.textContent='';
    form.hidden=false;
    edit.setAttribute('aria-expanded','true');
    input.focus();
  };
  cancel.onclick=closeEditor;
  form.onsubmit=async event=>{
    event.preventDefault();
    const name=input.value.trim();
    if (!name) { showError(status,Error('이름을 입력하세요.'));input.focus();return; }
    submit.disabled=true;
    try {
      const updated=await api('/me','PATCH',{display_name:name});
      savedName=updated.display_name;
      display.textContent=savedName;
      edit.textContent='이름 수정';
      showName(savedName);
      closeEditor();
    } catch (error) { showError(status,error); }
    finally { submit.disabled=false; }
  };
  logout.onclick=async()=>{
    logout.disabled=true;
    try { await api('/auth/logout','POST');location.replace('/'); }
    catch (error) { alert(error.message);logout.disabled=false; }
  };
  showName(savedName);
}

function profileRecent(section,recentArticles) {
  const bar=add(section,'div','','section-bar profile-section-bar');
  heading(bar,'최근 본 기사');
  link(bar,'저장한 기사','saved-articles.html','quiet-link small-note');
  const card=add(section,'div','','profile-card profile-recent');
  if (!recentArticles.length) {
    add(card,'p','아직 본 기사가 없어요.','small-note');
    link(card,'기사 찾기','search.html','quiet-link small-note');
    return;
  }
  for (const article of recentArticles.slice(0,3)) {
    const entry=add(card,'div');
    link(entry,article.title,articleUrl(article.id),'article-link');
    const metadata=meta(article);
    if (metadata) add(entry,'p',metadata,'small-note');
  }
}

function profileWords(section,words) {
  const bar=add(section,'div','','section-bar profile-section-bar');
  heading(bar,'학습한 단어');
  add(bar,'span',words.length+'개','small-note');
  if (!words.length) {
    add(section,'p','뜻을 확인한 단어가 여기에 표시돼요.','small-note');
    link(section,'단어 학습 열기','word-learning.html','quiet-link small-note');
    return;
  }
  const group=add(section,'div','','profile-chips');
  for (const word of words) {
    if (Object.hasOwn(wordEntries,word)) link(group,word,'word-learning.html?'+new URLSearchParams({word}),'design-button');
    else add(group,'span',word,'design-button');
  }
}

function profileWeek(section,profile) {
  heading(section,'주간 학습 기록');
  const articleDays=profile.articlesByDay||{};
  const wordDays=profile.wordsByDay||{};
  const today=studyDate();
  const thisWeek=weekDates(today);
  const lastWeek=weekDates(today,-1);
  const articles=uniqueThisWeek(articleDays,thisWeek);
  const words=uniqueThisWeek(wordDays,thisWeek);
  const difference=articles-uniqueThisWeek(articleDays,lastWeek);
  const metrics=add(section,'div','','profile-metrics');
  function metric(label,value,unit,description) {
    const card=add(metrics,'div','','profile-card');
    add(card,'h3',label,'profile-label');
    const number=add(card,'p','','profile-metric-value');
    add(number,'strong',String(value));
    number.append(' '+unit);
    add(card,'p',description,'small-note');
  }
  const trend=difference?('지난주 대비 '+(difference>0?'+':'')+difference+'건'):'지난주와 같은 건수';
  metric('읽은 기사',articles,'건',articles||difference?trend:'이번 주에 열어 본 기사');
  metric('학습한 단어',words,'개','이번 주에 뜻을 확인한 단어');

  const figure=add(section,'figure','','profile-card profile-chart');
  add(figure,'figcaption','요일별 기사 열람','small-note');
  const graph=add(figure,'ol','','profile-bars');
  const counts=thisWeek.map(day=>(articleDays[day]||[]).length);
  const maximum=Math.max(1,...counts);
  for (const [index,count] of counts.entries()) {
    const item=add(graph,'li');
    item.setAttribute('aria-label',weekdayLabels[index]+'요일 '+count+'건');
    if (thisWeek[index]===today) item.classList.add('profile-today');
    const column=add(item,'div','','profile-bar-column');
    const bar=add(column,'span','','profile-bar');
    bar.style.height=(count?Math.max(7,count/maximum*100):2)+'%';
    add(item,'span',weekdayLabels[index],'profile-day');
    if (count) bar.title=count+'건';
  }
}

function showProfile(user) {
  const profile=loadProfileActivity(user.id);
  const intro=add(main,'section');
  pageTitle(intro,'마이페이지');
  const columns=add(main,'div','','profile-columns');
  const left=add(columns,'div','','profile-column');
  const right=add(columns,'div','','profile-column');
  profileInterests(add(left,'section'),user.id,profile);
  profileAccount(add(left,'section'),user,intro.querySelector('h1'));
  profileRecent(add(right,'section'),profile.recentArticles||[]);
  profileWords(add(right,'section'),profile.recentWords||[]);
  profileWeek(add(main,'section','','profile-week'),profile);
}

async function start() {
  if(page==='login'||page==='signup') authForm();
  const {user}=await api('/me');
  const nav=document.querySelector('header a[href="login.html"]');
  if(user && nav) nav.hidden=true;
  if(page==='word-learning') {wordView(user?.id);return;}
  if(page==='login'||page==='signup') return;
  if(page==='mypage') {
    if(!user) return location.replace('login.html');
    showProfile(user);
    return;
  }
  if(page.startsWith('saved-')) {
    const result=await api('/api/saved');
    result.items.forEach(a=>saved.add(a.id));
    savedView(result.items,user);
    return;
  }
  (await api('/api/saved/ids')).ids.forEach(id=>saved.add(id));
  if(page==='index') home();
  if(page==='search') searchPage();
  if(page==='ai-search') aiSearchPage();
  if(page==='article-detail') await detail(false,user?.id);
}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
start().catch(e=>{showError(add(main,'p'),e);add(main,'button','다시 시도').onclick=()=>location.reload();});

})();

