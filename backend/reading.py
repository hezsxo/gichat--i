import re


TOPICS = {
    '환경': '환경 기후 탄소 온실가스 플라스틱 오염 재활용 생태',
    '교육·진로': '교사 교육 학생 학교 학과 진로 대학 채용 취업 수능 입시',
    '정치·정책': '국회 대통령 정부 정당 장관 선거 정책 의원',
    '경제': '금리 경제 물가 금융 은행 주식 환율 증시 기업 부동산 투자',
    '과학·IT': 'ai 인공지능 과학 반도체 기술 로봇 소프트웨어 우주 개발자',
    '문화·생활': '문화 공연 영화 축제 여행 예술 운동 스포츠 미술',
    '세계': '미국 중국 일본 국제 유럽 정상회담 해외',
    '사회': '사회 복지 경찰 안전 병원 의료 노동 시민 지역',
}
def classify(title):
    scores = {name: sum(w in title.lower() for w in words.split()) for name, words in TOPICS.items()}
    return max(scores, key=scores.get) if any(scores.values()) else '기타'

def level(title):
    terms = re.findall(r'기준금리|통화정책|인플레이션|환율|온실가스|반도체|법률|재정|[A-Z]{2,}|[가-힣]{6,}',title)
    points = len(terms) + (len(title)>35) + (len(title)>55)
    return ['하','중','상'][min(points,2)]

def sentences(text):
    return list(dict.fromkeys(x.strip() for x in re.split(r'(?<=[.!?])\s+|\n+',text) if 24<=len(x.strip())<=240))

def extracts(title,text):
    lines=sentences(text)
    terms=set(re.findall(r'[가-힣a-zA-Z]{2,}',title))
    ranked=sorted(range(len(lines)),key=lambda i: sum(t in lines[i] for t in terms)+2/(i+1),reverse=True)
    return [lines[i] for i in sorted(ranked[:3])]

