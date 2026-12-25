#!/usr/bin/env python3
"""급등 분야 루트 자료 만들기 → tteul/news/surge.json

쓰는 법: python3 tools/surge_build.py 받은자료폴더
받은자료폴더에 넣을 것(원자료는 저장소에 올리지 않는다. 다트머스 자료는 다시 나눠 주는 것을 금한다):
  nyse.csv  예일대 국제금융센터 Old NYSE 월간 주가(1815~1925, 2021-09-04 판)
  49_Industry_Portfolios.csv  다트머스대 케네스 프렌치 자료실 49개 업종 월 수익률(1926~)
  M1109BUSM293NNBR·NASDAQCOM·SPASTT01KRM661N·SPASTT01JPM661N·DTWEXM·DTWEXBGS .csv  미국 연준 FRED
  WTISPLC·DCOILWTICO·DHHNGSP·PCOFFOTMUSDM·PCOCOUSDM·M0477AUS000NYM267NNBR·M0477BUS000NYM267NNBR·CBBTCUSD·CBETHUSD .csv  FRED 원자재·코인 가격

등급 a: 2 = 종목이 3개월 안에 2배(직접 계산 또는 기사), 1 = 업종 평균이 2배(그 안의 한 종목 이상은 2배), 0 = 업종 평균 40~99%(종목 확인 전), -1 = 기사 속 주도 업종(3개월 수치 없음)
자산 종류 k: 없음 = 주식, m = 원자재, c = 코인, i = 인버스(시장이 떨어질 때 오르게 만든 상품)
"""
import csv, datetime, json, math, pathlib, re, sys

SRC = pathlib.Path(sys.argv[1])
OUT = pathlib.Path(__file__).resolve().parent.parent / 'tteul/news/surge.json'
LANES = ['철도·운송', '에너지', '금·광산', '철강·건설·기계', '자동차·항공·방산', '반도체·전기·컴퓨터', '소프트웨어·통신', '바이오·화학', '소비·유통·오락', '금융·부동산', '식량·고무', '코인', '인버스', '보안']  # 보안은 화면에서 소프트웨어 아래에 놓는다(surge.js 의 ORDER)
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


def small_firms(have):
    """회사마다 같은 비중으로 평균한 업종 수익률이 석 달에 2배인 때. 평균이 2배면 2배 넘게 오른 종목이 하나는 있다."""
    lines = (SRC / '49_Industry_Portfolios.csv').read_text().split('\n')
    i = next(k for k, l in enumerate(lines) if 'Average Equal Weighted Returns -- Monthly' in l)
    names, ret = [x.strip() for x in lines[i + 1].split(',')][1:], []
    for l in lines[i + 2:]:
        p = l.split(',')
        if not re.fullmatch(r'\s*\d{6}\s*', p[0]):
            break
        ret.append((p[0].strip(), [float(x) for x in p[1:]]))
    order = lambda ym: int(ym[:4]) * 12 + int(ym[-2:])
    for j, n in enumerate(names):
        run = []
        for i in range(2, len(ret) + 1):
            v = [ret[k][1][j] for k in (i - 2, i - 1, i)] if i < len(ret) else [-99]
            up = math.prod(1 + x / 100 for x in v) - 1 if min(v) > -99 else 0
            if up >= 1:
                run.append((up, ret[i][0]))
            elif run:
                (up, d), run = max(run), []
                ko, g = IND[n] if n in IND else (None, None)
                near = [e for e in have if e['f'] == ko and e['a'] == 1 and abs(order(e['ym']) - order(d)) <= 3]
                if ko and not near:
                    yield {'ym': f'{d[:4]}-{d[4:]}', 'c': 'us', 'g': g, 'f': ko, 'v': round(up * 100), 'a': 1, 's': 'french', 'q': 1}


PRICES = [  # FRED 이름, 우리말 이름, 갈래, 종류, 단위, 이 날짜부터·앞까지만
    ('WTISPLC', '석유(미국 원유)', 1, 'm', '달러', '', '1986-01-02'), ('DCOILWTICO', '석유(미국 원유)', 1, 'm', '달러', '', '9'), ('DHHNGSP', '천연가스(미국)', 1, 'm', '달러', '', '9'),
    ('M0477AUS000NYM267NNBR', '고무', 10, 'm', '센트', '1900', '1913'), ('M0477BUS000NYM267NNBR', '고무', 10, 'm', '센트', '', '9'),
    ('PCOFFOTMUSDM', '커피', 10, 'm', '센트', '', '9'), ('PCOCOUSDM', '코코아', 10, 'm', '달러', '', '9'),
    ('CBBTCUSD', '비트코인', 11, 'c', '달러', '', '9'), ('CBETHUSD', '이더리움', 11, 'c', '달러', '', '9'),
]


def prices():
    """원자재와 코인: 92일 안의 가장 낮은 값과 견줘 2배가 된 구간마다 가장 크게 오른 날 하나."""
    for f, ko, g, kind, unit, since, stop in PRICES:
        p = [(datetime.date.fromisoformat(d), float(v)) for d, v in list(csv.reader(open(SRC / f'{f}.csv')))[1:] if v not in ('', '.') and since <= d < stop and float(v) > 0]
        monthly, run = (p[1][0] - p[0][0]).days > 20, []
        for d, v in [*p, (datetime.date(2999, 1, 1), 0)]:
            if run and (d - run[-1][1]).days > 100:
                up, d1, v1, d0, v0 = max(run)
                run = []
                day = (lambda x: f'{x.year}년 {x.month}월') if monthly else (lambda x: f'{x.year}년 {x.month}월 {x.day}일')
                yield {'ym': f'{d1:%Y-%m}', 'c': 'w', 'g': g, 'f': ko, 'v': round(up * 100 - 100), 'a': 2, 'k': kind, 's': 'fred:' + f, 't': f'{day(d0)} {v0:,.4g}{unit}에서 {day(d1)} {v1:,.4g}{unit}' if v1 < 1000 else f'{day(d0)} {v0:,.0f}{unit}에서 {day(d1)} {v1:,.0f}{unit}'}
            low = min(((w, e) for e, w in p if 0 < (d - e).days <= 92), default=None) if v else None
            if low and v / low[0] >= 2:
                run.append((v / low[0], d, v, low[1], low[0]))


def news(ym, c, g, f, v, s, t=None, to=None, a=2, k=None):
    return {'ym': ym, 'c': c, 'g': g, 'f': f, 'v': v, 'a': a, 's': s, **({'t': t} if t else {}), **({'to': to} if to else {}), **({'k': k} if k else {})}


NEWS = [
    # 1936~2000년: 석 달 안의 두 가격이 출처에 함께 나온 것만. 상장 첫날 자료는 공모가와 첫날 종가의 차이
    *[news(ym, 'us', g, f, v, 'ritter', '공모가 대비 첫날 종가') for ym, g, f, v in [
        ('1980-10', 7, '제넨텍', 104), ('1983-05', 6, '텔러램 통신', 107), ('1983-06', 6, '아텔 통신', 113), ('1983-11', 8, '퍼드러커스(식당)', 100), ('1986-05', 8, '홈쇼핑 네트워크', 165), ('1986-07', 8, 'LA기어(신발)', 107), ('1986-09', 8, 'QVC(홈쇼핑)', 105), ('1992-11', 6, '네트워스(통신망)', 100), ('1993-11', 8, '보스턴 치킨(식당)', 143), ('1994-11', 6, '시바(통신망)', 110), ('1995-03', 6, '티볼리(소프트웨어)', 120), ('1995-04', 6, '프레미시스 통신', 119), ('1995-08', 6, '넷스케이프', 108), ('1995-11', 13, '시큐어 컴퓨팅(정보 보안)', 202), ('1995-11', 6, '아버 소프트웨어', 131), ('1995-12', 6, '시트릭스', 100), ('1996-03', 6, '자일랜(통신망)', 125), ('1996-04', 6, '야후', 154), ('1998-11', 6, '더글로브닷컴', 606), ('1999-09', 6, '파운드리 네트웍스', 525), ('1999-11', 5, '코발트 네트웍스(서버)', 482), ('1999-12', 5, 'VA 리눅스(서버)', 698)]],
    news('1954-03', 'us', 1, '메이플라워(우라늄)', 2100, 'time54', '석 달 만에 2.5센트에서 55센트까지 올랐다가 10센트로 떨어짐. 1954년 4월 기사라 달은 어림'),
    news('1958-08', 'us', 3, 'E.L. 브루스(마루판)', 160, 'time58', '6월 77달러에서 8월 200달러. 경영권 다툼과 공매도 쏠림'),
    news('1960-09', 'us', 5, '아코 일렉트로닉스(전자 부품)', 190, 'sec63', '공모가 5달러에서 한 달 남짓 만에 14.5달러'),
    news('1961-03', 'us', 5, '필름옴(전자 부품)', 456, 'sec63', '공모가 2.25달러에서 두 달 만에 12.5달러'),
    news('1961-04', 'us', 5, '분턴 일렉트로닉스(계측기)', 182, 'sec63', '공모가 5.5달러에서 15.5달러'),
    news('1961-04', 'us', 4, '브리스틀 다이내믹스(미사일 부품)', 229, 'sec63', '공모가 7달러에서 23달러'),
    news('1961-05', 'us', 5, '커스텀 컴포넌츠(전자 부품)', 225, 'sec63', '공모가 3달러에서 열하루 만에 9.75달러'),
    news('1964-07', 'ca', 2, '윈드폴(광산)', 900, 'windfall', '18일 만에 56센트에서 5.6달러. 7월 30일 몇 시간 만에 80센트로 폭락'),
    news('1969-12', 'au', 2, '포세이돈(니켈)', 13650, 'rba', '9월 초 0.8달러에서 12월 18일 110달러'),
    news('1970-01', 'au', 2, '타스미넥스(니켈)', 1329, 'rba', '며칠 만에 2.8달러에서 종가 40달러. 광맥은 끝내 나오지 않음'),
    news('1980-01', 'w', 2, '금값', 128, 'boe', '1979년 11월 초 372.8달러에서 1월 21일 850달러', k='m'),
    news('1980-01', 'w', 2, '은값', 456, 'silver', '1979년 7월 말 약 9달러에서 1980년 1월 50달러 남짓. 여섯 달 전체의 상승률', k='m'),
    news('2001-09', 'us', 13, '인비전(공항 보안 검색 장비)', 221, 'invision', '9월 10일 3.11달러에서 9·11 테러 며칠 뒤 10달러 넘음'),
    *[news('2003-06', 'us', g, f, v, 'forbes03', '2003년 2분기 상승률') for g, f, v in [(0, 'AMR(아메리칸 항공 모회사)', 424), (6, 'NTL(케이블 통신)', 288), (6, '아바야(통신 장비)', 217), (6, '소후닷컴(인터넷)', 211), (5, '코넥산트(반도체)', 181), (9, '아메리크레딧(자동차 대출)', 159), (5, '앰코(반도체 조립)', 155), (5, '샌디스크(메모리)', 141)]],
    news('2008-04', 'w', 10, '쌀', 150, 'rice08', '2008년 1월에서 4월 사이 2.5배. 베트남·태국 등의 수출 제한이 이어진 때', k='m'),
    news('2009-05', 'us', 8, '시리우스XM(위성 라디오)', 700, 'fool09', '2009년 봄 저점 0.05달러에서 5월 초 0.4달러. 금융위기 뒤 반등'),
    news('2011-06', 'w', 11, '비트코인', 3091, 'btc11', '2월 1달러에서 6월 31.91달러. 넉 달 전체의 상승률', k='c'),
    news('2013-04', 'w', 11, '비트코인', 432, 'btc13', '50달러 아래에서 며칠 만에 266달러', k='c'),
    news('2016-11', 'us', 0, '드라이십스(해운)', 1725, 'drys', '나흘 만에 약 4달러에서 11월 15일 종가 73달러. 주식 병합 뒤 공매도 쏠림'),
    news('2018-09', 'us', 7, '틸레이(대마)', 1159, 'tilray', '7월 19일 공모가 17달러에서 9월 19일 종가 214.06달러'),
    news('2020-03', 'us', 12, '석유·가스 회사 인버스(DRIP)', 400, 'inv20', '2020년 1분기 상승률 399.5%. 코로나와 유가 폭락으로 석유 회사 주가가 떨어진 때', k='i'),
    news('2020-06', 'kr', 4, '빅텍(방산)', 200, 'hk2006', '10거래일 만에 3배. 남북 관계가 나빠진 때이며, 기사 제목의 수치만 확인함'),
    news('1998-12', 'us', 8, '이베이', 474, 'ebay', '3분기 최고가와 4분기 최고가를 견준 최소 상승률'),
    news('1998-12', 'us', 6, '야후', 109, 'yahoo', '3분기 최고가와 4분기 최고가를 견준 최소 상승률'),
    news('1999-12', 'us', 6, '야후', 134, 'yahoo', '3분기 최고가와 4분기 최고가를 견준 최소 상승률'),
    news('1999-05', 'hk', 6, '트라이컴(뒤의 PCCW)', 1253, 'scmp', '하루 만에 0.136홍콩달러에서 1.84홍콩달러'),
    news('1999-12', 'hk', 6, '퍼시픽 센추리 사이버웍스(PCCW)', 225, 'pccw', '12월 1일 6홍콩달러에서 28일 19.5홍콩달러'),
    news('1978-05', 'us', 8, '리조트 인터내셔널(카지노)', None, 'resorts', '5월 35달러에서 9월 190달러. 석 달 안의 두 가격이 확인되지 않아 확인 전으로 둠', '1978-09', -1),
    news('1975-01', 'kr', 3, '건설', None, 'etoday', '중동 건설 붐. 1977년 +135%, 1978년 상반기 +99%', '1978-06', -1),
    news('1986-01', 'kr', 9, '건설·금융·무역', None, 'hkmag', '3저 호황의 트로이카 장세', '1989-04', -1),
    news('2000-01', 'kr', 6, '새롬기술(인터넷 전화)', 14821, 'saerom', '1999년 10월 1,890원에서 2000년 3월 28만 2천 원으로 약 149배. 다섯 달 전체의 상승률'),
    news('2005-01', 'kr', 3, '조선·철강·화학', None, 'hkmag', '중국 특수', '2007-10', -1),
    news('2009-01', 'kr', 4, '자동차·화학·정유', None, 'hkmag', '차·화·정 장세', '2011-04', -1),
    news('2020-04', 'kr', 5, '반도체', None, 'hkmag', '개인 투자자 매수 장세', '2021-06', -1),
    # 한국: 기사에 적힌 두 시점의 가격이나 상승률만 쓴다(키움 시세로 계산한 값은 넣지 않는다)
    news('1962-05', 'kr', 9, '대한증권거래소 주식', 285, 'fntimes', '4월 초 9원 60전에서 5월 37원. 이른바 증권 파동으로, 5월 말 거래소가 문을 닫음'),
    news('1992-03', 'kr', 7, '태광산업(섬유·화학)', 104, 'fntimes', '1992년 2월 27일 101,500원(한국일보)에서 5월 21일 207,000원(한국금융신문). 두 기사의 가격으로 계산'),
    news('1999-03', 'kr', 9, '한국개발투자(벤처 투자)', 581, 'hk9905', '1999년 3월 2일부터 5월 17일 무렵까지'), news('1999-03', 'kr', 9, '한국기술투자(벤처 투자)', 394, 'hk9905', '1999년 3월 2일부터 5월 17일 무렵까지'),
    news('1999-07', 'kr', 9, '평화은행 우선주', 2630, 'hk9909', '약 석 달 사이 5,000원에서 136,500원. 회사 실적보다 물량이 적은 우선주에 몰린 투기'),
    news('1999-11', 'kr', 6, '다음커뮤니케이션(인터넷)', 3351, 'fntimes', '11월 11일 등록 뒤 11,200원에서 12월 28일 386,500원'),
    news('2004-11', 'kr', 7, '산성피앤씨(줄기세포)', 2900, 'hk0502', '석 달 사이 30배 넘게 올랐다고 보도'), news('2004-12', 'kr', 6, '서화정보통신(위성 DMB)', 400, 'hk0502', '2004년 말 약 2,000원에서 2005년 1월 하순 1만 원 선'),
    news('2004-12', 'kr', 6, '단암전자통신(와이브로)', 243, 'hk0502', '2004년 말 600~700원에서 2005년 1월 말 2,400원. 높은 쪽 700원으로 계산'),
    news('2007-08', 'kr', 3, '이화공영(대운하 정책 기대)', 2472, 'khan12', '8월 2일 2,620원에서 12월 7일 67,400원. 넉 달 전체의 상승률'),
    news('2000-02', 'kr', 13, '장미디어(정보 보안)', 1095, 'khan02', '2000년 1월 약 1만 원에서 2월 29일 119,500원. 코스닥 거품 때이며 2002년 3월에는 10,950원으로 돌아옴'),
    news('2011-10', 'kr', 13, '안랩(정치 테마)', 300, 'et2011', '당시 이름은 안철수연구소. 9월 말 3만 원 선에서 12월 13만 원대. 보안 사업보다 안철수의 정치 행보에 따라 오름'),
    news('2017-03', 'kr', 13, '안랩(정치 테마)', 120, 'et1704', '3월 14일 67,000원 수준에서 3월 31일 147,300원. 대통령 후보 경선 때'),
    news('2022-03', 'kr', 13, '안랩(정치 테마)', 170, 'sisa2203', '3월 들어 23일까지의 상승률. 종가 175,800원. 안철수 국무총리설이 돌던 때'),
    news('2026-12', 'kr', 13, '안랩(보안)', 195, 'zd2612', '11월 13일 약 111,900원(한국경제의 상승률로 되짚은 값)에서 12월 21일 종가 330,000원. 잇따른 해킹과 AI 해킹 우려로 보안주가 함께 오른 때'),
    news('2026-12', 'kr', 13, '엑스게이트(양자 암호)', 131, 'hk2612', '11월 13일부터 12월 14일까지'), news('2026-12', 'kr', 13, '지니언스(보안)', 116, 'hk2612', '11월 13일부터 12월 14일까지'),
    news('2026-12', 'kr', 13, '아이씨티케이(보안 칩)', 134, 'nw2612', '11월 23일부터 12월 3일까지 8거래일'), news('2026-12', 'kr', 13, '엔키화이트햇(모의 해킹)', 394, 'zd2612', '12월 11일 상장. 공모가 대비 12월 21일 종가 81,500원'),
    news('2015-01', 'kr', 8, '신라섬유', 1215, 'seoul15', '2014년 말 3,510원에서 2월 16일 46,150원. 기사는 뚜렷한 까닭이 없다고 적음'), news('2015-01', 'kr', 7, '진원생명과학(백신)', 378, 'seoul15', '2014년 말부터 2월 16일까지'),
    news('2015-01', 'kr', 8, '한국화장품제조(중국 소비)', 478, 'et1504', '1월 2일 8,040원에서 4월 10일 무렵 46,500원'),
    news('2016-03', 'kr', 8, '코데즈컴바인(의류)', 560, 'seoul16', '2월 말 22,900원에서 3월 15일 151,100원. 시장에 풀린 주식이 아주 적었음'),
    news('2017-09', 'kr', 7, '신라젠(항암제)', 223, 'econo17', '9월 11일 39,400원(아주경제)에서 11월 20일 127,400원(이코노뉴스). 두 기사의 가격으로 계산'),
    news('2017-12', 'kr', 9, 'SCI평가정보(가상화폐)', 412, 'et1712', '2017년 11월 28일부터 12월 19일까지'),
    news('2018-04', 'kr', 3, '부산산업(남북 철도 기대)', 691, 'et1806', '2018년 초 29,600원에서 5월 30일 234,000원. 다섯 달 전체의 상승률'), news('2018-04', 'kr', 3, '대호에이엘(남북 철도 기대)', 530, 'et1806', '2018년 초부터 5월 30일까지. 다섯 달 전체의 상승률'),
    news('2018-04', 'kr', 3, '남광토건(남북 경협 기대)', 343, 'et1806', '2018년 초부터 5월 30일까지. 다섯 달 전체의 상승률'),
    news('2019-10', 'kr', 7, '에이치엘비(항암제)', 289, 'et1910', '9월 27일 46,500원에서 10월 22일 180,800원'),
    news('2020-04', 'kr', 7, '삼성바이오로직스', 119, 'aju2006', '3월 19일 저점부터 6월 12일까지'), news('2020-04', 'kr', 7, '셀트리온', 112, 'aju2006', '3월 19일 저점부터 6월 12일까지'),
    news('2020-04', 'kr', 5, '삼성SDI(배터리)', 107, 'aju2006', '3월 19일 저점부터 6월 12일까지'), news('2020-04', 'kr', 7, 'LG화학(배터리)', 101, 'aju2006', '3월 19일 저점부터 6월 12일까지'),
    news('2020-07', 'kr', 7, '엑세스바이오(코로나 진단)', 585, 'et2009b', '3분기 3,330원에서 22,800원'), news('2020-07', 'kr', 7, '신풍제약(코로나 치료제 기대)', 350, 'et2009', '3분기 30,200원에서 136,000원'),
    news('2020-07', 'kr', 1, '삼강엠앤티(해상 풍력)', 283, 'et2009b', '3분기 상승률'), news('2020-07', 'kr', 1, '두산중공업(해상 풍력)', 166, 'et2009', '3분기 상승률'),
    news('2021-01', 'kr', 6, '데브시스터즈(게임)', 696, 'et2104', '1분기 14,450원에서 115,000원'), news('2021-01', 'kr', 5, '코이즈(광학 필름)', 397, 'et2104', '1분기 1,405원에서 6,980원'),
    news('2021-01', 'kr', 5, '이즈미디어(메타버스)', 217, 'et2104', '1분기 상승률'),
    news('2021-10', 'kr', 6, '게임빌(블록체인 게임)', 310, 'edaily21', '10월부터 12월 12일 집계까지'), news('2021-10', 'kr', 6, '위메이드맥스(블록체인 게임)', 307, 'edaily21', '10월부터 12월 12일 집계까지'),
    news('2022-03', 'kr', 8, '현대사료(곡물값 상승)', 525, 'mt2204', '3월 18일 18,700원에서 3월 30일 116,800원'),
    news('2022-09', 'kr', 5, '하이드로리튬(배터리 소재)', 660, 'sed2212', '8월 말 2,700원 선에서 12월 7일 20,900원'),
    news('2023-01', 'kr', 5, '에코프로(배터리 소재)', 599, 'kmib2304', '2023년 초부터 4월 11일 769,000원까지'),
    news('2023-11', 'kr', 5, '제주반도체(기기 안 AI)', 677, 'dt2401', '2023년 10월 26일 4,010원에서 2024년 1월 26일 31,150원'),
    news('2024-05', 'kr', 8, '실리콘투(화장품 수출)', 200, 'sisae2406', '4월 26일부터 5월 29일까지 약 3배가 됐다고 보도'),
    news('2025-04', 'kr', 3, '상지건설(정치 테마)', 1676, 'sisa2504', '4월 1일 3,165원에서 4월 18일 장중 56,200원. 두 가격으로 계산'),
    news('2025-11', 'kr', 0, '동양고속(터미널 개발 기대)', 1333, 'hk2512', '11월 18일부터 12월 16일 장중까지'), news('2025-11', 'kr', 0, '천일고속(터미널 개발 기대)', 1055, 'hk2512', '11월 18일부터 12월 16일 장중까지'),
    news('2026-03', 'kr', 6, '이노인스트루먼트(광통신)', 1042, 'daum2604', '2월 27일부터 4월 15일까지'), news('2026-03', 'kr', 5, '광전자(광통신 부품)', 774, 'daum2604', '2월 27일부터 4월 15일까지'),
    news('2026-03', 'kr', 6, '대한광통신(광통신)', 384, 'daum2604', '2월 27일부터 4월 15일까지'),
    news('2026-04', 'kr', 5, '대원전선(전력망)', 206, 'fn2605', '4월 한 달 상승률'), news('2026-04', 'kr', 5, '가온전선(전력망)', 148, 'fn2605', '4월 한 달 상승률'), news('2026-04', 'kr', 3, '대우건설', 125, 'fn2605', '4월 한 달 상승률'),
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
    'khan02': ['경향신문, 2002년 3월 장미디어', 'https://www.khan.co.kr/article/200203282018031'],
    'et1704': ['이투데이, 2017년 4월 안랩', 'https://www.etoday.co.kr/news/view/1475377'],
    'sisa2203': ['시사저널, 2022년 3월 안랩', 'https://www.sisajournal.com/news/articleView.html?idxno=235310'],
    'hk2612': ['한국경제, 2026년 12월 14일 보안주', 'https://www.hankyung.com/article/2026121492431'],
    'nw2612': ['뉴스웨이, 2026년 12월 양자 보안주', 'https://newsway.co.kr/news/view?ud=2026120410245006255'],
    'zd2612': ['지디넷코리아, 2026년 12월 21일 보안주', 'https://zdnet.co.kr/view/?no=20261221171443'],
    'silver': ['위키백과, 은의 목요일(1980년)', 'https://en.wikipedia.org/wiki/Silver_Thursday'],
    'invision': ['와이엇 리서치, 인비전 주가', 'https://www.wyattresearch.com/investing/invision-shares-handed-investors-1507-percent-profits/'],
    'forbes03': ['포브스, 2003년 2분기 상승률 상위', 'https://www.forbes.com/2003/07/01/cz_tm_0701sfnew.html'],
    'rice08': ['BSI 이코노믹스, 2007~2008년 쌀 시장 위기', 'https://bsi-economics.org/the-2007-2008-crisis-the-rice-market/'],
    'fool09': ['모틀리풀, 2009년 5월 3배 넘게 오른 주식', 'https://www.fool.com/investing/high-growth/2009/05/05/4-stocks-that-have-more-than-tripled.aspx'],
    'btc11': ['데이브 매뉴얼, 비트코인 가격 역사', 'https://www.davemanuel.com/bitcoin-price-history.php'],
    'btc13': ['IB타임스, 2013년 11월 비트코인 1천 달러', 'https://www.ibtimes.co.uk/bitcoin-value-thousand-dollars-record-mt-gox-525614'],
    'drys': ['나스닥닷컴, 2016년 11월 드라이십스', 'https://www.nasdaq.com/articles/why-dryships-drys-over-2500-percent-2016-11-16'],
    'tilray': ['BIV, 2018년 9월 틸레이', 'https://biv.com/article/2018/09/bc-based-cannabis-grower-tilray-shares-soar-1159-during-first-two-months-nasdaq'],
    'inv20': ['나스닥닷컴, 2020년 1분기 인버스 상품 상위', 'https://www.nasdaq.com/articles/6-best-performing-inverse-etfs-of-q1-2020-04-01'],
    'hk2006': ['한국경제, 2020년 6월 빅텍', 'https://www.hankyung.com/article/202006210511i'],
    **{'fred:' + p[0]: [f'미국 연준 FRED, {p[1]} 가격(직접 계산)', 'https://fred.stlouisfed.org/series/' + p[0]] for p in PRICES},
    'fntimes': ['한국금융신문, 20세기 한국 증시 10대 히트주', 'https://m.fntimes.com/html/view.php?ud=10224'],
    'hk9905': ['한국일보, 1999년 5월 코스닥 벤처 투자사 급등', 'https://www.hankookilbo.com/news/article/199905180095216170'],
    'hk9909': ['한국일보, 1999년 9월 평화은행 우선주', 'https://www.hankookilbo.com/news/article/199909290028301364'],
    'hk0502': ['한국일보, 2005년 2월 코스닥 테마주', 'https://www.hankookilbo.com/news/article/200502180016718920'],
    'khan12': ['경향신문, 대운하 테마주의 결말', 'https://www.khan.co.kr/article/201201041901145'],
    'et2011': ['이투데이, 2011년 코스닥 결산', 'https://www.etoday.co.kr/news/view/525125'],
    'seoul15': ['서울신문, 2015년 2월 주가 상승률 순위', 'https://www.seoul.co.kr/news/economy/securities/2015/02/21/20150221800022'],
    'et1504': ['이투데이, 2015년 4월 화장품주', 'https://www.etoday.co.kr/news/view/1107626'],
    'seoul16': ['서울신문, 2016년 3월 코데즈컴바인', 'https://www.seoul.co.kr/news/economy/securities/2016/03/16/20160316020016'],
    'econo17': ['이코노뉴스, 2017년 11월 신라젠', 'http://www.econonews.co.kr/news/articleView.html?idxno=12853'],
    'et1712': ['이투데이, 2017년 가상화폐 관련주 결산', 'https://www.etoday.co.kr/news/view/1578918'],
    'et1806': ['이투데이, 2018년 6월 남북 경협주', 'https://www.etoday.co.kr/news/view/1628461'],
    'et1910': ['이투데이, 2019년 10월 에이치엘비', 'https://www.etoday.co.kr/news/view/1812534'],
    'aju2006': ['아주경제, 2020년 3월 저점 이후 상승률', 'https://www.ajunews.com/view/20200614141832078'],
    'et2009': ['이투데이, 2020년 3분기 코스피 상승률', 'https://www.etoday.co.kr/news/view/1946169'],
    'et2009b': ['이투데이, 2020년 3분기 코스닥 상승률', 'https://www.etoday.co.kr/news/view/1946234'],
    'et2104': ['이투데이, 2021년 1분기 상승률', 'https://www.etoday.co.kr/news/view/2010920'],
    'edaily21': ['이데일리, 2021년 4분기 게임주', 'https://edaily.co.kr/News/Read?mediaCodeNo=257&newsId=01102086629278192'],
    'mt2204': ['머니투데이, 2022년 4월 현대사료', 'https://www.mt.co.kr/stock/2022/04/04/2022033116355854295'],
    'sed2212': ['서울경제, 2022년 12월 리튬 관련주', 'https://www.sedaily.com/article/13540704'],
    'kmib2304': ['국민일보, 2023년 4월 에코프로', 'https://www.kmib.co.kr/article/20230411500729'],
    'dt2401': ['디지털타임스, 2024년 1월 제주반도체', 'https://www.dt.co.kr/article/11562653'],
    'sisae2406': ['시사저널e, 2024년 6월 실리콘투', 'https://www.sisajournal-e.com/news/articleView.html?idxno=403249'],
    'sisa2504': ['시사저널, 2025년 4월 상지건설', 'https://www.sisajournal.com/news/articleView.html?idxno=330724'],
    'hk2512': ['한국경제, 2025년 12월 고속버스 회사 주가', 'https://www.hankyung.com/article/2025121657766'],
    'daum2604': ['다음 뉴스, 2026년 4월 광통신주', 'https://v.daum.net/v/20260416072747046'],
    'fn2605': ['파이낸셜뉴스, 2026년 4월 상승률 순위', 'https://www.fnnews.com/news/202605020801191781'],
    'ritter': ['제이 리터(플로리다대), 상장 첫날 두 배가 된 기업 목록', 'https://site.warrington.ufl.edu/ritter/files/IPOs-doubling-on-the-first-day.pdf'],
    'time54': ['타임, 1954년 4월 우라늄 동전주', 'https://time.com/archive/6884485/high-finance-pennies-for-uranium/'],
    'time58': ['타임, 1958년 9월 E.L. 브루스', 'https://time.com/archive/6801211/wall-street-shorts-shorted/'],
    'sec63': ['미국 증권거래위원회 1963년 증권시장 특별조사 4장', 'https://www.sechistorical.org/collection/papers/1960/1963_SSMkt_Chapter_04_4.pdf'],
    'windfall': ['새터데이 나이트(1967), 비올라 맥밀런과 토론토 증권거래소', 'https://republicofmining.com/2011/02/23/viola-macmillan-and-the-toronto-stock-exchange-%e2%80%93-by-cameron-darby-saturday-night-magazine-may-1967'],
    'rba': ['호주중앙은행, 호주의 세 가지 자산 거품', 'https://www.rba.gov.au/publications/confs/2003/simon.html'],
    'boe': ['영란은행 분기보고 1980년 1분기', 'https://www.bankofengland.co.uk/-/media/boe/files/quarterly-bulletin/1980/financial-review-qb-1980-q1.pdf'],
    'ebay': ['이베이 1999년 사업보고서(10-K)', 'https://d18rn0p25nwr6d.cloudfront.net/CIK-0001065088/8bc7b163-6345-4ce1-a0e4-84ac3138e822.pdf'],
    'yahoo': ['야후 1999년 사업보고서(10-K)', 'https://www.sec.gov/Archives/edgar/data/1011006/000091205700014598/0000912057-00-014598-d1.html'],
    'scmp': ['사우스차이나모닝포스트, 1999년 5월 트라이컴', 'https://www.scmp.com/article/281012/tricom-rockets-cyberport-interest'],
    'pccw': ['위키백과, PCCW', 'https://en.wikipedia.org/wiki/PCCW'],
    'resorts': ['캐피털 게인스, 리조트 인터내셔널', 'https://capitalgains.thediff.co/p/resorts-international-short-squeeze'],
    'sh92': ['상하이 증시 거래 규제 연구(독일국립도서관)', 'https://d-nb.info/1078907013/34'],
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
    ind = list(industries())
    ev = sorted([*nyse(), *ind, *small_firms(ind), *prices(), *NEWS], key=lambda e: e['ym'])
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
    data['back'].insert(4, {'n': '상하이 지수', 'least': 100, 'e': [['1992-05', 132]]})  # 5월 21일 가격제한 폐지 뒤 나흘. 이 구간만 확인함(출처 sh92)
    # 종목 자료가 얼마나 있는지: all = 전 종목 계산, some = 찾아낸 사례와 업종 평균만(w는 원자재·코인). 적지 않은 해는 자료 없음
    data['cover'] = {'us': [[1900, 1926, 'all'], [1926, 1944, 'some'], [1954, 2027, 'some']], 'kr': [[1962, 1963, 'some'], [1975, 1979, 'some'], [1986, 1990, 'some'], [1992, 1993, 'some'], [1999, 2012, 'some'], [2015, 2027, 'some']],
                     'ca': [[1964, 1965, 'some'], [2026, 2027, 'some']], 'au': [[1969, 1971, 'some']], 'hk': [[1999, 2000, 'some']], 'w': [[1900, 2027, 'some']]}
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), 'utf-8')
    print(len(ev), {a: sum(e['a'] == a for e in ev) for a in (2, 1, 0, -1)}, OUT.stat().st_size, 'B')
    print(route)
    for b in data['back']:
        print(b['n'], b['e'])


if __name__ == '__main__':
    main()
