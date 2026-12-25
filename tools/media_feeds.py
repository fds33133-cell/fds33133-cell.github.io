#!/usr/bin/env python3
"""아침 조사용 재료 — 선정 매체의 공식 RSS에서 제목·링크·날짜만 모아 media.json 한 장으로 만든다.

사이트 화면에는 쓰지 않는다. 기사 본문과 요약은 담지 않는다. Bloomberg는 RSS 자동 읽기를 막아 두어 넣지 않는다.
쓰는 법: python3 tools/media_feeds.py OUT.json
"""
import json, pathlib, re, sys, time

from world_news import fetch, parse

PER_FEED = 40

# (매체, 갈래, 주소, 며칠 치). 이코노미스트는 주간지라 8일 치를 본다.
MEDIA = [
    ('The New York Times', '세계', 'https://rss.nytimes.com/services/xml/rss/nyt/World.xml', 2),
    ('The New York Times', '세계', 'https://rss.nytimes.com/services/xml/rss/nyt/Business.xml', 2),
    ('The Economist', '세계', 'https://www.economist.com/international/rss.xml', 8),
    ('The Economist', '세계', 'https://www.economist.com/finance-and-economics/rss.xml', 8),
    ('Financial Times', '세계', 'https://www.ft.com/world?format=rss', 2),
    ('Financial Times', '세계', 'https://www.ft.com/rss/home', 2),
    ('WSJ', '세계', 'https://feeds.content.dowjones.io/public/rss/RSSWorldNews', 2),
    ('연합뉴스', '국내', 'https://www.yna.co.kr/rss/economy.xml', 2),
    ('연합뉴스', '국내', 'https://www.yna.co.kr/rss/politics.xml', 2),
    ('연합인포맥스', '국내', 'https://news.einfomax.co.kr/rss/allArticle.xml', 2),
    ('한국경제', '국내', 'https://www.hankyung.com/feed/economy', 2),
    ('매일경제', '국내', 'https://www.mk.co.kr/rss/30100041/', 2),
    ('매일경제', '세계', 'https://www.mk.co.kr/rss/30300018/', 2),
]


def collect(media, now, get=fetch):
    seen, report = {}, []
    for name, group, url, days in media:
        try:
            rows = []
            for title, link, t in parse(get(url)):
                link = re.sub(r'^http://', 'https://', link)
                if title and link.startswith('https://') and t is not None and now - days * 86400 <= t <= now + 3600:
                    rows.append({'src': name, 'group': group, 'title': title[:160], 'url': link, 't': t})
            rows.sort(key=lambda r: -r['t'])
            for r in rows[:PER_FEED]:
                seen.setdefault(r['url'], r)
            report.append({'name': name, 'url': url, 'ok': bool(rows), 'n': len(rows)})
        except Exception as e:  # 한 곳이 막혀도 나머지는 모은다
            report.append({'name': name, 'url': url, 'ok': False, 'n': 0, 'why': f'{type(e).__name__}: {e}'[:120]})
    return {'updated': now, 'sources': report, 'items': sorted(seen.values(), key=lambda r: -r['t'])}


def main():
    data = collect(MEDIA, int(time.time()))
    for s in data['sources']:
        print(('✓' if s['ok'] else '✗'), s['name'], s['n'], s.get('why', ''))
    if not data['items']:
        sys.exit('모든 매체에서 실패했습니다.')
    pathlib.Path(sys.argv[1]).write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), 'utf-8')
    print(len(data['items']), '건 저장')


if __name__ == '__main__':
    main()
