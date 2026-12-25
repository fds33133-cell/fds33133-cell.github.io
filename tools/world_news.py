#!/usr/bin/env python3
"""뜰과 공방 「정보수집」 탭 — 세계 소식을 언론사 공식 RSS에서 모아 world.json 한 장으로 만든다.

표준 라이브러리만 쓴다. 제목·링크·날짜·출처만 담고 기사 본문은 옮기지 않는다.
쓰는 법: python3 tools/world_news.py OUT.json [--prev 지난번.json]
"""
import argparse, datetime as dt, email.utils, html, json, pathlib, re, sys, time, urllib.request
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parent.parent
KEEP_DAYS, PER_COUNTRY, TOTAL, MAX_BYTES = 3, 8, 240, 5_000_000

# (이름, 주소, 언어, 나라를 못 찾았을 때 넣을 지역. None 이면 '세계')
FEEDS = [
    ('연합뉴스', 'https://www.yna.co.kr/rss/international.xml', 'ko', None),
    ('BBC 코리아', 'https://feeds.bbci.co.uk/korean/rss.xml', 'ko', None),
    ('경향신문', 'https://www.khan.co.kr/rss/rssdata/kh_world.xml', 'ko', None),
    ('동아일보', 'https://rss.donga.com/international.xml', 'ko', None),
    ('글로벌 보이스', 'https://globalvoices.org/feed/', 'en', None),
    ('유엔 뉴스', 'https://news.un.org/feed/subscribe/en/news/all/rss.xml', 'en', None),
    ('BBC 아프리카', 'https://feeds.bbci.co.uk/news/world/africa/rss.xml', 'en', 'africa'),
    ('BBC 중남미', 'https://feeds.bbci.co.uk/news/world/latin_america/rss.xml', 'en', 'samerica'),
    ('BBC 중동', 'https://feeds.bbci.co.uk/news/world/middle_east/rss.xml', 'en', 'mideast'),
]


def words(countries):
    """나라 이름 낱말을 긴 것부터 늘어놓는다(남수단이 수단보다, 남아프리카가 아프리카보다 먼저 걸리게)."""
    pairs = [(k.strip(), cid) for cid, c in countries.items() for k in c['kw']]
    out = []
    for k, cid in sorted(pairs, key=lambda p: -len(p[0])):
        ascii_word = k.isascii()
        # 영어는 낱말 단위로(India 가 Indiana 에 걸리지 않게. Indian·Israeli 같은 꼴은 받는다), 한글은 앞 글자가 한글이 아닐 때만(남수단의 수단 제외)
        pat = rf'\b{re.escape(k)}(?:ns?|is?)?(?!\w)' if ascii_word and k != 'Palestin' else rf'\b{re.escape(k)}' if ascii_word else rf'(?<![가-힣]){re.escape(k)}'
        out.append((re.compile(pat), cid))
    return out


def find_country(text, table):
    """제목에서 가장 앞에 나온 나라. 같은 자리면 긴 낱말이 이긴다."""
    best = None
    for pat, cid in table:
        m = pat.search(text)
        if m and (best is None or m.start() < best[0]):
            best = (m.start(), cid)
    return best[1] if best else None


def bits(title):
    """제목을 두 글자 조각 모음으로. (종합)·[속보] 같은 꼬리표는 뺀다."""
    t = re.sub(r'\([^)]*\)|\[[^\]]*\]|\W', '', title.lower())
    return {t[i:i + 2] for i in range(len(t) - 1)}


def same_story(a, b):
    """제목이 거의 같은 두 소식(고쳐 다시 낸 기사, 여러 언론사가 낸 같은 일)인지."""
    return bool(a and b) and len(a & b) / min(len(a), len(b)) >= 0.55


def clean(t):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', t or ''))).strip()


def when(t):
    """RSS 날짜 글을 초 단위 시각으로. 시간대가 없으면 한국 시각으로 본다. 못 읽으면 None."""
    t = (t or '').strip()
    try:
        d = email.utils.parsedate_to_datetime(t)
    except (TypeError, ValueError):
        try:
            d = dt.datetime.fromisoformat(t.replace('Z', '+00:00'))
        except ValueError:
            return None
    if d.tzinfo is None:
        d = d.replace(tzinfo=dt.timezone.utc if t.endswith('-0000') else dt.timezone(dt.timedelta(hours=9)))
    return int(d.timestamp())


def parse(raw):
    """RSS 2.0 · RDF · Atom 에서 (제목, 링크, 시각)을 꺼낸다."""
    if b'<!ENTITY' in raw[:4000]:
        raise ValueError('ENTITY 선언이 있는 문서는 읽지 않는다')
    for el in ET.fromstring(raw).iter():
        if el.tag.rsplit('}', 1)[-1] not in ('item', 'entry'):
            continue
        got = {}
        for ch in el:
            k = ch.tag.rsplit('}', 1)[-1]
            v = ch.text or (ch.get('href') if k == 'link' else '')
            if v and k not in got:
                got[k] = v
        yield clean(got.get('title')), (got.get('link') or '').strip(), when(got.get('pubDate') or got.get('date') or got.get('published') or got.get('updated'))


def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (compatible; world-news-reader/1.0)', 'Accept': 'application/rss+xml, application/xml, text/xml, */*'})
    with urllib.request.urlopen(req, timeout=25) as r:
        raw = r.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES:
        raise ValueError('너무 큰 문서')
    return raw


def collect(feeds, countries, prev, now, get=fetch):
    table, seen, report = words(countries), {}, []
    for it in prev.get('items', []):
        seen[it['url']] = it
    for name, url, lang, region in feeds:
        try:
            n = 0
            for title, link, t in parse(get(url)):
                if not title or not link.startswith(('https://', 'http://')) or t is None or t > now + 3600:
                    continue
                n += 1
                link = re.sub(r'^http://', 'https://', link)
                c = find_country(title, table)
                seen[link] = {'c': c, 'r': countries[c]['region'] if c else region or 'world', 'title': title[:160], 'url': link, 'src': name, 'lang': lang, 't': t}
            report.append({'name': name, 'ok': n > 0, 'n': n})
        except Exception as e:  # 한 곳이 막혀도 나머지는 모은다
            report.append({'name': name, 'ok': False, 'n': 0, 'why': f'{type(e).__name__}: {e}'[:120]})
    items, count, told = [], {}, {}
    for it in sorted(seen.values(), key=lambda x: -x['t']):
        key = it['c'] or it['r']
        if it['t'] < now - KEEP_DAYS * 86400 or count.get(key, 0) >= PER_COUNTRY:
            continue
        b = bits(it['title'])
        if any(same_story(b, o) for o in told.setdefault(key, [])):
            continue
        told[key].append(b)
        count[key] = count.get(key, 0) + 1
        items.append(it)
    return {'updated': now, 'sources': report, 'items': items[:TOTAL]}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('out')
    ap.add_argument('--prev')
    a = ap.parse_args()
    prev = {}
    if a.prev and pathlib.Path(a.prev).exists():
        try:
            prev = json.loads(pathlib.Path(a.prev).read_text('utf-8'))
        except ValueError:
            print('지난번 파일을 읽지 못해 새로 시작합니다', file=sys.stderr)
    countries = json.loads((ROOT / 'tteul/news/countries.json').read_text('utf-8'))
    data = collect(FEEDS, countries, prev, int(time.time()))
    for s in data['sources']:
        print(('✓' if s['ok'] else '✗'), s['name'], s['n'], s.get('why', ''))
    if not any(s['ok'] for s in data['sources']):
        sys.exit('모든 출처에서 실패했습니다. 지난번 자료를 그대로 둡니다.')
    pathlib.Path(a.out).write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), 'utf-8')
    print(len(data['items']), '건 저장')


if __name__ == '__main__':
    main()
