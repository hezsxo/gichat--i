import re
from urllib.parse import urlsplit
from reading import classify,level
from news_analyzer import LocalAIUnavailable, search_keywords

AGENCIES={'yna.co.kr':'연합뉴스','newsis.com':'뉴시스','news1.kr':'뉴스1'}
AGENCY_QUERY=' (site:yna.co.kr OR site:newsis.com OR site:news1.kr)'
PUBLISHER_DOMAINS = {
    **{name: domain for domain, name in AGENCIES.items()},
    'KBS': 'news.kbs.co.kr',
    'MBC': 'imnews.imbc.com',
    'SBS': 'news.sbs.co.kr',
    '한겨레': 'hani.co.kr',
    '경향신문': 'khan.co.kr',
}
GLOSSARY={
 '기준금리':('중앙은행이 정하는 기본 금리예요.','기준금리 변화는 대출 이자에 영향을 줘요.'),
 '금리':('돈을 빌리거나 맡겼을 때 이자가 붙는 비율이에요.','예금 금리가 오르면 받을 이자가 늘어요.'),
 '동결':('현재 수준을 그대로 유지한다는 뜻이에요.','학교가 올해 급식비를 동결했어요.'),
 '물가':('여러 상품과 서비스의 전반적인 가격 수준이에요.','물가가 오르면 같은 돈으로 살 수 있는 것이 줄어요.'),
 '환율':('서로 다른 나라의 돈을 바꾸는 비율이에요.','환율에 따라 1달러를 살 때 필요한 원화가 달라져요.'),
 '고교학점제':('진로와 관심에 맞게 과목을 선택하고 학점을 쌓아 졸업하는 제도예요.','고교학점제로 관심 있는 과학 과목을 선택했어요.'),
 '인공지능':('컴퓨터가 자료를 바탕으로 학습하고 판단하는 기술이에요.','인공지능이 사진 속 사물을 분류해요.'),
 '온실가스':('지구에서 나가는 열을 흡수하는 기체예요.','이산화탄소는 대표적인 온실가스예요.'),
 '탄소중립':('배출한 이산화탄소와 흡수하거나 제거한 양이 균형을 이루는 상태예요.','탄소중립을 위해 에너지 사용을 줄이고 있어요.'),
 '미세플라스틱':('크기가 5mm보다 작은 플라스틱 조각이에요.','연구팀이 바닷물 속 미세플라스틱을 조사했어요.'),
 '예산':('일정 기간 들어오고 나갈 돈을 미리 정한 계획이에요.','학급 회의에서 축제 예산을 정했어요.'),
 '추경':('이미 정한 예산을 바꾸기 위해 다시 짜는 추가경정예산이에요.','시는 수해 복구를 위한 추경을 편성했어요.'),
 '정책':('정부나 기관이 문제를 해결하려고 정한 방향과 방법이에요.','시는 대중교통 이용을 늘리는 정책을 발표했어요.'),
 '시행':('정해 둔 제도나 계획을 실제로 실시하는 일이에요.','새 규칙은 다음 달부터 시행돼요.'),
 '확대':('범위나 규모를 늘리는 일이에요.','방과 후 수업 대상을 전 학년으로 확대했어요.'),
 '추진':('목표를 이루기 위해 일을 진행하는 것이에요.','학교가 도서관 개선 사업을 추진해요.'),
 '반도체':('조건에 따라 전기가 흐르는 정도를 조절할 수 있는 물질이에요.','컴퓨터의 칩은 반도체로 만들어요.'),
}
def host(url):
    try:return (urlsplit(url or '').hostname or '').lower().rstrip('.')
    except ValueError:return ''

def agency(url):
    domain=host(url)
    return next((name for suffix,name in AGENCIES.items() if domain==suffix or domain.endswith('.'+suffix)),None)

def publisher_name(article):
    domain = host(article.get("origin"))
    for name, suffix in PUBLISHER_DOMAINS.items():
        if domain == suffix or domain.endswith("." + suffix):
            return name
    return article["source"]


def caution(title):
    if re.search(r'협찬|유료광고|특별할인|구매혜택|선착순 특가|\[광고\]',title):return '광고성 표현'
    if re.search(r'충격|경악|알고 보니|발칵|소름|무조건 클릭|난리 났|[!?]{3}',title):return '자극적인 표현'
    if re.search(r'잔혹|성착취|유혈|시신|참수|선정적',title):return '민감한 소재'
    return None

def fallback(q):
    words=[]
    for word in re.findall(r'[가-힣a-zA-Z0-9]+',q):
        word=re.sub(r'(.{2,}?)(?:에선|으로|에서|에게|이란|이랑|대한|에는|과의|와의|인가요|이야|관련|에|의|을|를|은|는|이|가|과|와)$',r'\1',word)
        if len(word)<2 or re.match(r'^(알려|찾아|보여|추천|관련|뭐야|어떤|어떻|어떻게|바뀌|궁금|때문|수행평가|보고서|자료|최근|최신|관한|대한|해야|하는데|도움|설명|주세요|기사|뉴스|주제|대해|우리|위해|문제|준비|있어|정리|해서|해줘|좋은|싶어|변화하고)',word):continue
        if word not in words:words.append(word)
    return words[:3] or [q[:40]]

def interpret(q):
    purpose = ('학업' if re.search('과제|수행평가|보고서|발표|고교학점제|과목', q)
               else '진로' if re.search('취업|진로|전공|면접', q) else '시사')
    try:
        return search_keywords(q), '로컬 AI', purpose
    except (LocalAIUnavailable, ValueError):
        return fallback(q), '키워드 규칙', purpose


def terms(title):
    return set(re.findall('[가-힣A-Za-z]{2,}',title.lower()))-{'위한','관련','대상','올해','지원','기자','통해','한다','개최','발표','추진','확대'}

def context(conn,row,content,analysis):
    meta=conn.execute('SELECT origin FROM sources WHERE id=?',(row['id'],)).fetchone()
    origin=meta[0] if meta else ''
    name=agency(origin)
    title=row['title']
    related=[]
    seen={row['source']}
    keys=terms(title)
    if row['pub_date']:
        for other in conn.execute("""SELECT id,title,source FROM articles WHERE id<>?
                AND abs(julianday(pub_date)-julianday(?))<=7 ORDER BY pub_date DESC LIMIT 600""",(row['id'],row['pub_date'])):
            shared=keys & terms(other['title'])
            if other['source'] not in seen and len(shared)>=2 and not caution(other['title']):
                related.append({**dict(other),'shared':sorted(shared)})
                seen.add(other['source'])
                if len(related)==3:break
    words=[{'word':w,'meaning':m,'example':e} for w,(m,e) in GLOSSARY.items() if w in content]
    for entry in (analysis or {}).get('words',[]) or []:
        if isinstance(entry,dict) and all(isinstance(entry.get(k),str) and 1<=len(entry[k])<=120 for k in ('word','meaning','example')) and entry['word'] in content and entry['word'] not in GLOSSARY:
            words.append({**entry,'ai':True})
    return {'domain':host(origin),'agency':name if row['source']==name else None,
            'original_domain':host(row['original_link']),'related':related,'caution':caution(title),
            'minutes':max(1,(len(content)+499)//500) if content else 0,
            'words':words[:8],'level':level(title),'category':classify(title)}

