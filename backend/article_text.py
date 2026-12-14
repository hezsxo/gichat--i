"""언론사 기사 페이지에서 본문 텍스트를 뽑아 내는 모듈."""

import re

import requests
from selectolax.lexbor import LexborHTMLParser as HTMLParser

MAX_BODY_CHARS = 3000

_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) gichati-news/1.0",
    "Accept-Language": "ko-KR,ko;q=0.9",
}
_WS_RE = re.compile(r"\s+")

# 흔한 본문 컨테이너를 구체적인 것부터 순서대로 시도한다
_CANDIDATE_SELECTORS = (
    "#articleBody", "#articeBody", "#article-body", "#newsct_article",
    "#dic_area", "[itemprop=articleBody]", ".article-body", ".article_body",
    ".news_body", ".article_txt", ".story-news", ".article-view-content-div",
    ".articleBody", ".article_content", "#article-view-content-div", "article",
)


def fetch_article_text(url: str, timeout: float = 10.0, max_chars: int = MAX_BODY_CHARS) -> str:
    """기사 본문 텍스트를 돌려준다. 실패하면 빈 문자열."""
    try:
        resp = requests.get(url, headers=_HEADERS, timeout=timeout)
        resp.raise_for_status()
    except requests.RequestException:
        return ""

    # 인코딩이 잘못 잡히는 사이트가 있어 apparent_encoding 으로 보정
    if resp.encoding is None or resp.encoding.lower() in ("iso-8859-1", "ascii"):
        resp.encoding = resp.apparent_encoding

    tree = HTMLParser(resp.text)
    # 페이지 전체에서 문단을 모으면 추천 기사 제목이 섞일 수 있다.
    for selector in ("script, style, noscript, iframe", "nav, header, footer, aside, figure",
                     ".thumCont, .article_photo, .related, .related-news, .ad, .copyright, .reporter"):
        for tag in reversed(tree.css(selector)):
            tag.decompose()
    for selector in _CANDIDATE_SELECTORS:
        for node in tree.css(selector):
            for br in node.css("br"):
                br.replace_with("\n")
            paragraphs = [p.text(strip=False) for p in node.css("p")]
            if sum(map(len,paragraphs)) < 250:
                paragraphs = node.text(strip=False).splitlines()
            parts = [_WS_RE.sub(" ", p).strip() for p in paragraphs]
            text = "\n".join(dict.fromkeys(p for p in parts if len(p)>=18 and "@" not in p and not re.search(r"^(?:등록 |수정 |◎|입력 |저작권|무단전재)|email protected",p)))
            if len(text)>=160:
                return text[:max_chars]
    return ""
