#!/usr/bin/env python3
"""급등 분야 루트 자료 만들기 → tteul/news/surge.json

쓰는 법: python3 tools/surge_build.py 받은자료폴더
받은자료폴더에 넣을 것(원자료는 저장소에 올리지 않는다. 다트머스 자료는 다시 나눠 주는 것을 금한다):
  nyse.csv  예일대 국제금융센터 Old NYSE 월간 주가(1815~1925, 2021-09-04 판)
  49_Industry_Portfolios.csv  다트머스대 케네스 프렌치 자료실 49개 업종 월 수익률(1926~)
  M1109BUSM293NNBR·NASDAQCOM·SPASTT01KRM661N·SPASTT01JPM661N·DTWEXM·DTWEXBGS .csv  미국 연준 FRED

등급 a: 2 = 종목이 3개월 안에 2배(직접 계산 또는 기사), 1 = 업종 평균이 2배(그 안의 한 종목 이상은 2배), 0 = 업종 평균 40~99%(종목 확인 전), -1 = 기사 속 주도 업종(3개월 수치 없음)
"""
import csv, json, math, pathlib, re, sys

SRC = pathlib.Path(sys.argv[1])
OUT = pathlib.Path(__file__).resolve().parent.parent / 'tteul/news/surge.json'
LANES = ['철도·운송', '에너지', '금·광산', '철강·건설·기계', '자동차·항공·방산', '반도체·전기·컴퓨터', '소프트웨어·통신', '바이오·화학', '소비·유통·오락', '금융·부동산']
IND = {  # 업종 약자: (이름, 갈래)
    'Trans': ('운송', 0), 'Oil': ('석유·가스', 1), 'Coal': ('석탄', 1), 'Util': ('전력·가스 공급', 1), 'Gold': ('귀금속 광산', 2), 'Mines': ('비철 광산', 2),
    'Steel': ('철강', 3), 'Mach': ('기계', 3), 'FabPr': ('금속 가공', 3), 'BldMt': ('건축 자재', 3), 'Cnstr': ('건설', 3),
    'Autos': ('자동차', 4), 'Aero': ('항공기', 4), 'Ships': ('조선·철도 차량', 4), 'Guns': ('방산', 4),
    'ElcEq': ('전기 장비', 5), 'Chips': ('반도체·전자', 5), 'Hardw': ('컴퓨터', 5), 'LabEq': ('계측 장비', 5), 'Softw': ('소프트웨어', 6), 'Telcm': ('통신', 6), 'BusSv': ('기업 서비스', 6),
    'Drugs': ('제약', 7), 'Hlth': ('의료 서비스', 7), 'MedEq': ('의료 기기', 7), 'Chems': ('화학', 7), 'Rubbr': ('고무·플라스틱', 7),
    'Agric': ('농업', 8), 'Food': ('식품', 8), 'Soda': ('음료·과자', 8), 'Beer': ('맥주·주류', 8), 'Smoke': ('담배', 8), 'Toys': ('여가 용품', 8), 'Fun': ('오락', 8), 'Books': ('출판', 8), 'Hshld': ('생활용품', 8), 'Clths': ('의류', 8), 'Txtls': ('섬유', 8), 'Paper': ('종이', 8), 'Boxes': ('포장재', 8), 'Whlsl': ('도매', 8), 'Rtail': ('소매', 8), 'Meals': ('식당·호텔', 8), 'PerSv': ('개인 서비스', 8),
    'Banks': ('은행', 9), 'Insur': ('보험', 9), 'RlEst': ('부동산', 9), 'Fin': ('증권·투자', 9),
}
# 예일대 자료에서 기준에 걸린 종목의 우리말 이름과 갈래. 여기 없으면 철도로 본다(아래에서 이름을 확인해 멈춘다)
FIRM = {
    'Inter. Silver': ('인터내셔널 실버(은식기)', 8), 'Am Grass T': ('아메리칸 그래스 트와인(끈)', 8), 'U.S. Leather': ('U.S. 레더(가죽)', 8), 'U.S. Pipe': ('U.S. 파이프(주철관)', 3),
    'General Motors': ('제너럴 모터스', 4), 'Inter. Paper': ('인터내셔널 페이퍼(종이)', 8), 'Ontario Mining': ('온타리오 광산(은)', 2), 'Pac Coast': ('퍼시픽 코스트(석탄·해운)', 0),
    'Erie': ('이리 철도', 0), 'Erie 2nd pf': ('이리 철도 우선주', 0), 'New York, Chi & St L': ('뉴욕·시카고·세인트루이스 철도', 0), 'St. Louis & San Francisco': ('세인트루이스·샌프란시스코 철도', 0),
    'Wabash & Pacific': ('워배시 철도', 0), 'Northern Pacific': ('노던 퍼시픽 철도', 0), 'Chicago & Alton R': ('시카고·올턴 철도', 0), 'Minn & St L': ('미니애폴리스·세인트루이스 철도', 0), 'Minn & St L new': ('미니애폴리스·세인트루이스 철도', 0),
    'Denver & R G 1st pf': ('덴버·리오그란데 철도 우선주', 0), 'Texas & Pacific': ('텍사스·퍼시픽 철도', 0), 'Peoria & East': ('피오리아·이스턴 철도', 0), 'Lake Erie & West': ('레이크이리·웨스턴 철도', 0), 'Lake Erie & West pf.': ('레이크이리·웨스턴 철도 우선주', 0),
    'Mo, Kansas & Texas pf.': ('미주리·캔자스·텍사스 철도 우선주', 0), 'Mo, Kansas & Texas (4/78)': ('미주리·캔자스·텍사스 철도', 0),
}
NYSE_SKIP = {('General Motors', 1923), ('Pac Coast 1st pf', 1923)}  # 한 달만 튄 값이라 입력 잘못으로 봄 / 앞 가격이 없어 확인 불가


def num(v):
    try:
        return float(v) if float(v) > 0 else None
    except ValueError:
        return None


def nyse():
    r = list(csv.reader(open(SRC / 'nyse.csv', encoding='utf-8-sig')))
    names, rows = r[1][1:], r[-1332:]
    assert rows[0][0] == 'Jan-1815'
    for j, name in enumerate(names):
        p, last = [num(x[j + 1]) for x in rows], -99
        for i in range(1020, 1332):
            pre = [(p[i] / p[i - k], k) for k in (1, 2, 3) if p[i] and p[i - k]]
            if not pre or max(pre)[0] < 2:
                continue
            again, last = i - last <= 3, i
            if again:
                continue
            up, k = max(pre)
            start, after = p[i - k], [v for v in p[i + 1:i + 5] if v]
            before = p[i - k - 1] if k < 4 else None
            steady = start >= 5 and after and after[0] >= .7 * p[i] and (not before or start / 1.6 <= before <= start * 1.6)
            y, m = 1815 + i // 12, i % 12 + 1
            if (steady or name == 'Northern Pacific') and (name, y) not in NYSE_SKIP:  # 노던 퍼시픽은 1901년 5월 매집 뒤 기록이 끊겼지만 다른 기록으로 확인됨
                ko, g = FIRM[name]
                yield {'ym': f'{y}-{m:02}', 'c': 'us', 'g': g, 'f': ko, 'v': round(up * 100 - 100), 'a': 2, 's': 'yale'}


def industries():
    lines = (SRC / '49_Industry_Portfolios.csv').read_text().split('\n')

    def table(title):
        i = next(k for k, l in enumerate(lines) if title in l)
        out = []
        for l in lines[i + 2:]:
            p = l.split(',')
            if not re.fullmatch(r'\s*\d{6}\s*', p[0]):
                return [x.strip() for x in lines[i + 1].split(',')][1:], out
            out.append((p[0].strip(), [float(x) for x in p[1:]]))
    names, ret = table('Average Value Weighted Returns -- Monthly')
    _, firms = table('Number of Firms in Portfolios')
    for j, n in enumerate(names):
        up = [None, None] + [math.prod(1 + ret[k][1][j] / 100 for k in (i - 2, i - 1, i)) - 1 if min(ret[k][1][j] for k in (i - 2, i - 1, i)) > -99 else None for i in range(2, len(ret))]
        hot = [u is not None and u >= .4 and firms[i][1][j] >= 5 for i, u in enumerate(up)]
        i = 0
        while i < len(up):
            if not hot[i]:
                i += 1
                continue
            e = i
            while any(hot[e + 1:e + 4]):
                e += 1
            b = max((k for k in range(i, e + 1) if hot[k]), key=lambda k: up[k])
            if n in IND:
                ko, g = IND[n]
                yield {'ym': f'{ret[b][0][:4]}-{ret[b][0][4:]}', 'c': 'us', 'g': g, 'f': ko, 'v': round(up[b] * 100), 'a': 1 if up[b] >= 1 else 0, 's': 'french', 'n': int(firms[b][1][j])}
            i = e + 1


def news(ym, c, g, f, v, s, t=None, to=None, a=2):
    return {'ym': ym, 'c': c, 'g': g, 'f': f, 'v': v, 'a': a, 's': s, **({'t': t} if t else {}), **({'to': to} if to else {})}


NEWS = [
    news('1975-01', 'kr', 3, '건설', None, 'etoday', '중동 건설 붐. 1977년 +135%, 1978년 상반기 +99%', '1978-06', -1),
    news('1986-01', 'kr', 9, '건설·금융·무역', None, 'hkmag', '3저 호황의 트로이카 장세', '1989-04', -1),
    news('2000-01', 'kr', 6, '새롬기술(인터넷 전화)', 14821, 'saerom', '1999년 10월 1,890원에서 2000년 3월 28만 2천 원으로 약 149배. 다섯 달 전체의 상승률'),
    news('2005-01', 'kr', 3, '조선·철강·화학', None, 'hkmag', '중국 특수', '2007-10', -1),
    news('2009-01', 'kr', 4, '자동차·화학·정유', None, 'hkmag', '차·화·정 장세', '2011-04', -1),
    news('2020-04', 'kr', 5, '반도체', None, 'hkmag', '개인 투자자 매수 장세', '2021-06', -1),
    news('2026-03', 'kr', 6, '우리로(광통신)', 571, 'newsis26'), news('2026-03', 'kr', 6, '빛과전자(광통신)', 420, 'newsis26'),
    news('2026-03', 'kr', 7, '삼천당제약', 409, 'newsis26'), news('2026-03', 'kr', 4, '에이치엠넥스(차량 LED)', 616, 'newsis26'),
    news('2025-09', 'us', 5, '샌디스크(메모리)', 150, 'bz25'), news('2025-09', 'us', 5, '아스테라랩스(AI 연결 칩)', 111, 'bz25'), news('2025-09', 'us', 5, '웨스턴디지털(저장장치)', 104, 'vw25'),
    news('2026-03', 'us', 5, 'AXT(반도체 소재)', 240, 'im26'), news('2026-03', 'us', 5, '샌디스크(메모리)', 131, 'im26'), news('2026-03', 'us', 7, '이라스카(항암제)', 351, 'im26'), news('2026-03', 'us', 7, '이뮤니티바이오', 280, 'im26'),
    news('2026-03', 'us', 6, '패스틀리(클라우드)', 185, 'im26'), news('2026-03', 'us', 1, '벤처글로벌(LNG)', 124, 'im26'),
    news('2026-06', 'us', 5, '마이크론(메모리)', 240, 'bk26'), news('2026-06', 'us', 5, '인텔', 216, 'ax26'), news('2026-06', 'us', 5, 'AMD', 186, 'ax26'), news('2026-06', 'us', 5, 'Arm', 134, 'bk26'),
    news('2026-06', 'ca', 6, '블랙베리(보안·차량 SW)', 268, 'ms26a'), news('2026-06', 'ca', 5, '킬 인프라(데이터센터)', 209, 'ms26a'), news('2026-06', 'ca', 5, '헛8(데이터센터)', 160, 'ms26a'),
    news('2026-09', 'ca', 2, '벤즈마이닝(금)', 118, 'ms26b'),
]
SOURCES = {
    'yale': ['예일대 국제금융센터, 옛 뉴욕증권거래소 월간 주가 1815~1925', 'https://som.yale.edu/centers/international-center-for-finance/data/historical-financial-research-data/new-york-exchange'],
    'french': ['다트머스대 케네스 프렌치 자료실, 49개 업종 월 수익률(직접 계산)', 'https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html'],
    'fred': ['미국 연준 FRED, 지수와 달러(직접 계산)', 'https://fred.stlouisfed.org/'],
    'etoday': ['이투데이, 투기가 부른 증시 흑역사 건설주 파동', 'https://www.etoday.co.kr/news/view/1374299'],
    'hkmag': ['한경비즈니스, 코스피 1만 시대를 맞이하는 법', 'https://magazine.hankyung.com/business/article/202606257372b'],
    'saerom': ['뉴시스, 역대 가장 많이 오른 주식은', 'https://www.newsis.com/view/NISX20210122_0001315003'],
    'newsis26': ['뉴시스, 2026년 1분기 상승률 상위', 'https://www.newsis.com/view/NISX20260331_0003570657'],
    'bz25': ['벤징가, 2025년 3분기 러셀 1000 최대 상승', 'https://kr.benzinga.com/news/usa/stocks/퀀텀스케이프앱러빈-등-3분기-러셀-1000-지수-최대-상승/'],
    'vw25': ['밸류워크, 2025년 3분기 S&P 500 상위', 'https://www.valuewalk.com/news/the-top-3-sp-500-stocks-in-q3/'],
    'im26': ['인사이더몽키, 2026년 1분기 상위 10', 'https://www.insidermonkey.com/blog/10-best-performing-stocks-of-q1-2026-to-watch-for-q2-1732114/?amp=1'],
    'bk26': ['블로코노미, 2026년 2분기 반도체주', 'https://blockonomi.com/chip-stocks-explode-micron-intel-and-amd-mu-intc-amd-surge-2-trillion-in-q2-2026/'],
    'ax26': ['악시오스, 2026년 2분기 반도체주', 'https://axios.com/2026/07/01/semiconductor-ai-stocks-chips'],
    'ms26a': ['머니센스, 2026년 2분기 캐나다 상위', 'https://www.moneysense.ca/?p=374207'],
    'ms26b': ['머니센스, 2026년 3분기 캐나다 상위', 'https://www.moneysense.ca/?p=376632'],
}


def back(name, files, least):
    """배경 줄: 석 달 상승률이 least 이상인 구간마다 가장 높은 달 하나."""
    out = []
    for f, stop in files:
        p = {}
        for d, v in list(csv.reader(open(SRC / f'{f}.csv')))[1:]:
            if v not in ('', '.') and (not stop or d < stop):
                p[d[:7]] = float(v)
        k, run = sorted(p), []
        for i in range(3, len(k) + 1):
            up = p[k[i]] / p[k[i - 3]] - 1 if i < len(k) else -1
            if up >= least:
                run.append((up, k[i]))
            elif run:
                out.append([max(run)[1], round(max(run)[0] * 100)])
                run = []
    return {'n': name, 'least': round(least * 100), 'e': sorted(out)}


def main():
    ev = sorted([*nyse(), *industries(), *NEWS], key=lambda e: e['ym'])
    assert all(e['s'] in SOURCES for e in ev)
    # 큰 줄기: 10년마다 석 달 상승률이 가장 높았던 미국 분야. 1925년까지는 종목, 1926년부터는 회사가 15곳 이상인 업종끼리 견준다
    route = []
    for y in range(1900, 2030, 10):
        pool = [e for e in ev if y <= int(e['ym'][:4]) < y + 10 and (e['s'] == 'yale' or e.get('n', 0) >= 15)]
        if pool:
            e = max(pool, key=lambda e: e['v'])
            route.append({k: e[k] for k in ('ym', 'g', 'f', 'v')})
    data = {'made': '2026-12-25', 'lanes': LANES, 'route': route, 'events': ev, 'sources': SOURCES, 'back': [
        back('다우', [('M1109BUSM293NNBR', None)], .2), back('나스닥', [('NASDAQCOM', None)], .25), back('한국 지수', [('SPASTT01KRM661N', None)], .25), back('일본 지수', [('SPASTT01JPM661N', None)], .2),
        back('달러', [('DTWEXM', '2006-01'), ('DTWEXBGS', None)], .05)]}
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), 'utf-8')
    print(len(ev), {a: sum(e['a'] == a for e in ev) for a in (2, 1, 0, -1)}, OUT.stat().st_size, 'B')
    print(route)
    for b in data['back']:
        print(b['n'], b['e'])


if __name__ == '__main__':
    main()
