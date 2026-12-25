#!/usr/bin/env python3
"""「세계 경제 급변 지도」의 snapshot.json 에서 나라별 경제 흐름만 골라 econ.json 을 만든다.
  python3 world_econ.py <snapshot.json> <countries.json> <econ.json>
정치 지형·지지율·기업 칸은 옮기지 않는다."""
import json, sys

ISO = dict(USA='us', CHN='cn', JPN='jp', KOR='kr', IND='in', DEU='de', FRA='fr', GBR='uk', ITA='it', RUS='ru', SAU='sa', IRN='ir', ISR='il', TUR='tr', BRA='br', IDN='id', MEX='mx', ARE='ae',
           QAT='qa', ARG='ar', PAK='pk', BGD='bd', PHL='ph', EGY='eg', NGA='ng', ZAF='za', KEN='ke', ETH='et', LKA='lk', THA='th', SSD='ss', TWN='tw')
S = json.load(open(sys.argv[1], encoding='utf-8')); cs = json.load(open(sys.argv[2], encoding='utf-8')); out, miss = {}, []
for c in S['countries'].values():
    cc = ISO.get(c['iso3'])
    if cc not in cs:
        miss.append(c['iso3']); continue
    fl = [f for f in c['flows'] if f['category'] != 'politics'][:3]
    if fl:
        out[cc] = {'sev': c['severity'], 'date': S['date'], 'flows': [{'h': f['headline'], 'd': f['detail'][:260], 'cat': S['categories'].get(f['category'], ''), 'date': f['date'], 'sev': f['severity'],
                   'src': (f['sources'] or [{}])[0].get('title', ''), 'url': (f['sources'] or [{}])[0].get('url', '')} for f in fl]}
json.dump({'date': S['date'], 'c': out}, open(sys.argv[3], 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('econ.json', S['date'], len(out), '개 나라', '· 모르는 나라 ' + ', '.join(miss) if miss else '')
