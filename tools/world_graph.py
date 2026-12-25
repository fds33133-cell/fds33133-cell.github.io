#!/usr/bin/env python3
"""세계정세 잇기 — 날마다 모은 자료(days/날짜.json)를 나라·흐름·키워드로 이어 graph.json 과 옵시디언 노트를 만든다.

  python3 world_graph.py build <자료 폴더>             graph.json 을 새로 만든다(사이트의 '그래프 보기'가 읽는다)
  python3 world_graph.py notes <자료 폴더> <보관함>    보관함/세계정세 아래에 노트를 만든다. '## 내 메모' 아래는 손대지 않는다
  python3 world_graph.py month <자료 폴더> <세계사 폴더>  업무판 「세계사」 메뉴가 읽는 달 파일(YYYY-MM.json)을 만든다
  python3 world_graph.py pull  <자료 폴더>             깃허브에 올라간 자료를 받아 온다

자료 폴더: days/YYYY-MM-DD.json(그날 새로 넣은 것) · words.json(키워드와 알아보는 말) · countries.json · econ.json(나라별 경제 급변)
새 자료 = 가장 최근 날짜 파일에서 처음 들어온 것. 표준 라이브러리만 쓴다.
"""
import collections, datetime, json, os, pathlib, re, sys, urllib.request

RAW = 'https://raw.githubusercontent.com/fds33133-cell/fds33133-cell.github.io/refs/heads/world-graph/'
KEEP = 30          # 그래프에 남기는 날수. 노트에는 모두 남는다
MEMO = '## 내 메모'


def rd(p, d=None):
    try:
        return json.loads(pathlib.Path(p).read_text(encoding='utf-8'))
    except FileNotFoundError:
        if d is None:
            raise
        return d


def wr(p, s):
    p = pathlib.Path(p); p.parent.mkdir(parents=True, exist_ok=True)
    if not isinstance(s, str):
        s = json.dumps(s, ensure_ascii=False, separators=(',', ':'))
    if p.exists() and p.read_text(encoding='utf-8') == s:
        return 0
    t = p.with_name(p.name + '.tmp'); t.write_text(s, encoding='utf-8', newline='\n'); os.replace(t, p); return 1


def load(root):
    root = pathlib.Path(root)
    days = [rd(f) for f in sorted((root / 'days').glob('20??-??-??.json'))]
    if not days:
        sys.exit('days 폴더에 자료가 없습니다.')
    words, cs = rd(root / 'words.json'), rd(root / 'countries.json')
    pats = {k: re.compile('|'.join(v)) for k, v in words.items()}
    flows, items, ids = [], [], {}
    for d in days:
        if d.get('flows'):
            flows = d['flows']                       # 흐름은 가장 최근 판이 지금 상태다
        for n, x in enumerate(d['items'], 1):
            x = dict(x, id=x.get('id') or f"{d['date']}-{n:02}", added=d['date'])
            key = x.get('url') or x['id']
            x.setdefault('c', [])
            if (key, x['title']) in ids:             # 같은 자료가 여러 나라에 걸리면 하나로 합친다
                y = ids[key, x['title']]; y['c'] += [c for c in x['c'] if c not in y['c']]
                continue
            ids[key, x['title']] = x
            text = x['title'] + ' ' + x.get('say', '')
            x['k'] = list(dict.fromkeys(x.get('k', []) + [k for k, p in pats.items() if p.search(text)]))[:6]
            bad = [c for c in x['c'] if c not in cs] + [k for k in x['k'] if k not in words]
            if bad:
                sys.exit(f"{x['id']}: 모르는 나라 번호나 키워드 {bad}")
            items.append(x)
    if len(flows) > 4:
        sys.exit('핵심 흐름은 4개까지입니다.')
    for x in items:                                  # 흐름을 따로 적지 않았으면 키워드로 잇는다
        if 'f' not in x:
            x['f'] = [f['name'] for f in flows if set(f['words']) & set(x['k'])][:2]
        x['f'] = [f for f in x['f'] if f in {q['name'] for q in flows}]
    return days, flows, items, cs


def summary(days, items):
    """키워드마다: 최근 7일 자료 수, 그 앞 7일 자료 수, 오늘 새로 들어온 수. 날짜는 사건 날짜로 센다."""
    last = datetime.date.fromisoformat(days[-1]['date']); out = []
    cnt = collections.defaultdict(lambda: [0, 0, 0])
    for x in items:
        try:
            age = (last - datetime.date.fromisoformat(x['date'])).days
        except ValueError:
            age = 99
        for k in x['k']:
            cnt[k][0] += 0 <= age < 7; cnt[k][1] += 7 <= age < 14; cnt[k][2] += x['added'] == days[-1]['date']
    for k, (a, b, n) in cnt.items():
        out.append({'k': k, 'n': a, 'p': b if len(days) > 7 else None, 'new': n})   # 앞 7일과 견주기는 이레 넘게 모인 뒤부터
    return sorted(out, key=lambda r: (-r['n'], -r['new'], r['k']))


def build(root):
    root = pathlib.Path(root); days, flows, items, cs = load(root)
    today = days[-1]['date']; lim = (datetime.date.fromisoformat(today) - datetime.timedelta(days=KEEP)).isoformat()
    first = {}
    for x in items:
        for t, vs in (('c', x['c']), ('k', x['k'])):
            for v in vs:
                first.setdefault((t, v), x['added'])
    show = [x for x in items if x['added'] >= lim]; nodes, at, links = [], {}, {}

    def node(t, key, **kw):
        if (t, key) not in at:
            at[t, key] = len(nodes); nodes.append({'t': t, 'id': key, **kw})
        return at[t, key]

    def join(a, b, new):
        k = (min(a, b), max(a, b)); links[k] = max(links.get(k, 0), new)
    for f in flows:
        node('f', f['name'], new=int(f.get('since', '') == today))
    for a, b in days[-1].get('links') or next((d['links'] for d in reversed(days) if d.get('links')), []):
        join(at['f', a], at['f', b], 0)
    for x in show:
        new = int(x['added'] == today); i = node('i', x['id'], new=new)
        for t, vs in (('c', x['c']), ('k', x['k']), ('f', x['f'])):
            for v in vs:
                join(i, node(t, v, new=int(first.get((t, v)) == today)) if t != 'f' else at['f', v], new)
    keep = ('id', 'title', 'say', 'src', 'url', 'date', 'c', 'k', 'f', 'added')
    g = {'date': today, 'prev': days[-2]['date'] if len(days) > 1 else None, 'nodes': nodes, 'links': [[a, b, n] for (a, b), n in sorted(links.items())],
         'items': [{k: x[k] for k in keep if x.get(k)} for x in show], 'flows': flows, 'words': summary(days, items)[:24], 'read': days[-1].get('read', ''),
         'econ': rd(root / 'econ.json', {})}
    wr(root / 'graph.json', g)
    print(f"graph.json {today}: 점 {len(nodes)} · 선 {len(links)} · 자료 {len(show)}(새 {sum(x['added'] == today for x in show)}) · 키워드 {', '.join(w['k'] + str(w['n']) for w in g['words'][:8])}")
    return g


def before(r):
    return '' if r['p'] is None else '앞 7일 %d건, ' % r['p']


def safe(s, n=60):
    return re.sub(r'\s+', ' ', re.sub(r'[\\/:*?"<>|#^\[\]]', ' ', s)).strip()[:n].strip(' .')


def notes(root, vault):
    root = pathlib.Path(root); base = pathlib.Path(vault) / '세계정세'; days, flows, items, cs = load(root)
    today = days[-1]['date']; econ = rd(root / 'econ.json', {}).get('c', {}); wrote = 0
    first, by = {}, collections.defaultdict(list)
    name = {x['id']: f"{x['added']} {safe(x['title'])}" for x in items}
    seen = collections.Counter(name.values())
    for x in items:
        if seen[name[x['id']]] > 1:
            name[x['id']] += ' ' + x['id'][-2:]
        for t, vs in (('나라', [cs[c]['name'] for c in x['c']]), ('키워드', x['k']), ('흐름', x['f'])):
            for v in vs:
                first.setdefault((t, v), x['added']); by[t, v].append(x)

    def ln(t, v, label=None):
        return f'[[세계정세/{t}/{safe(v)}|{label or v}]]'

    def put(t, v, props, body):
        nonlocal wrote
        p = base / t / (safe(v, 90) + '.md'); memo = MEMO + '\n'
        if p.exists():
            old = p.read_text(encoding='utf-8'); i = old.find('\n' + MEMO)
            if i >= 0:
                memo = old[i + 1:]
        tags = ['세계정세/' + t] + (['세계정세/새자료'] if props.pop('new', False) else [])
        head = '---\n' + ''.join(f'{k}: {json.dumps(w, ensure_ascii=False)}\n' for k, w in {**props, 'tags': tags}.items()) + '---\n'
        wrote += wr(p, head + f'# {v}\n\n' + body.strip() + '\n\n' + memo)

    row = lambda x: f"- {x['date']} {ln('자료', name[x['id']], x['title'])}" + (' 🟠' if x['added'] == today else '')
    for x in items:
        put('자료', name[x['id']], {'날짜': x['date'], '넣은날': x['added'], '출처': x['src'], '링크': x.get('url', ''), 'new': x['added'] == today},
            (x.get('say', '') + '\n\n' if x.get('say') else '') + f"출처: " + (f"[{x['src']}]({x['url']})" if x.get('url') else x['src']) + '\n\n## 이어짐\n'
            + '\n'.join([f"- 나라: {', '.join(ln('나라', cs[c]['name']) for c in x['c'])}"] * bool(x['c']) + [f"- 키워드: {', '.join(ln('키워드', k) for k in x['k'])}"] * bool(x['k'])
                        + [f"- 흐름: {', '.join(ln('흐름', f) for f in x['f'])}"] * bool(x['f'])))
    for (t, v), xs in by.items():
        if t == '흐름':
            continue
        extra = ''
        if t == '나라':
            e = next((econ[c] for c in econ if cs.get(c, {}).get('name') == v), None)
            if e:
                extra = f"## 경제 급변 ({e['date']})\n긴급도 {e['sev']}/5\n" + '\n'.join(f"- {q['date']} {q['h']}" for q in e['flows']) + '\n\n'
        near = collections.Counter(k for x in xs for k in x['k'] if k != v).most_common(6)
        put(t, v, {'처음': first[t, v], '자료수': len(xs), 'new': first[t, v] == today}, extra + '## 함께 나오는 키워드\n' + ', '.join(f"{ln('키워드', k)} {n}" for k, n in near)
            + '\n\n## 자료\n' + '\n'.join(row(x) for x in sorted(xs, key=lambda x: x['date'], reverse=True)))
    for f in flows:
        xs = sorted(by['흐름', f['name']], key=lambda x: x['date'], reverse=True)
        put('흐름', f['name'], {'상태': f['state'], '확인': today}, f"{f['read']}\n\n## 가지\n" + '\n'.join(f"- {'🟢 작동' if b['state'] == '작동' else '🔴 아직'} **{b['name']}** — {b['say']}" for b in f['branches'])
            + '\n\n## 자료\n' + '\n'.join(map(row, xs)))
    w = summary(days, items)
    new = [x for x in items if x['added'] == today]
    body = f"{days[-1].get('read', '')}\n\n## 중심 키워드 (최근 7일)\n" + '\n'.join(f"{i}. {ln('키워드', r['k'])} {r['n']}건 ({before(r)}오늘 새로 {r['new']}건)" for i, r in enumerate(w[:10], 1)) \
        + '\n\n## 흐름\n' + '\n'.join(f"- {ln('흐름', f['name'])} {f['state']}" for f in flows) + f'\n\n## 새로 들어온 자료 {len(new)}건\n' + '\n'.join(map(row, new))
    put('하루', today, {'날짜': today}, body)
    wrote += wr(base / '시작.md', f"---\ntags: [\"세계정세/시작\"]\n---\n# 세계정세\n\n마지막 수집: [[세계정세/하루/{today}|{today}]]\n\n그래프 보기에서 주황색이 오늘 새로 들어온 자료입니다. 노트마다 '내 메모' 아래에 적은 글은 다음 수집 때도 그대로 남습니다.\n\n## 날마다\n"
                + '\n'.join(f"- [[세계정세/하루/{d['date']}|{d['date']}]]" for d in reversed(days) if (base / '하루' / f"{d['date']}.md").exists()) + '\n')
    print(f'노트 {wrote}개를 새로 쓰거나 고쳤습니다: {base}')


def month(root, out):
    days, flows, items, _ = load(root); today = days[-1]['date']; p = pathlib.Path(out) / (today[:7] + '.json'); old = rd(p, {})
    mine = {n['이름']: n for c in old.get('핵심', []) for n in [c] + c.get('가지', []) if n.get('상태고친이')}      # 사용자가 정한 상태는 지킨다
    fix = lambda n: {**n, **({'상태': mine[n['이름']]['상태'], '상태고친이': mine[n['이름']]['상태고친이']} if n['이름'] in mine else {})}
    core = []
    for f in flows:
        xs = sorted((x for x in items if f['name'] in x['f'] and x['date'][:7] == today[:7]), key=lambda x: x['date'], reverse=True)[:5]
        core.append(fix({'이름': f['name'], '상태': f['state'], '사실': [{'말': x['title'], '출처': x['src'], '날짜': x['date'], '링크': x.get('url', '')} for x in xs], '해석': f['read'],
                         '가지': [fix({'이름': b['name'], '상태': b['state'], '말': b['say'], '출처': b.get('src', ''), '날짜': b.get('date', ''), '링크': b.get('url', '')}) for b in f['branches']]}))
    nxt = datetime.date.fromisoformat(today) + datetime.timedelta(days=1)
    m = {**old, '달': today[:7], '모은날': today, '모은이': '매일 수집(06:40)', '설명': '날마다 모아 이 달 파일에 덧붙인다. 핵심 트리거는 4개까지. 상태는 AI가 낸 후보이고 사용자가 고친 상태는 그대로 둔다. 분석만 한다(매매·투자 권유 없음).',
         '핵심': core, '보냄': old.get('보냄', []), '다음수집': nxt.isoformat()}
    wr(p, json.dumps(m, ensure_ascii=False, indent=1)); print('달 파일', p)


def pull(root):
    root = pathlib.Path(root)
    get = lambda n: json.loads(urllib.request.urlopen(RAW + n, timeout=30).read().decode('utf-8'))
    for n in ['words.json', 'countries.json', 'econ.json', 'graph.json'] + ['days/' + d for d in get('index.json')]:
        if not (n.startswith('days/') and (root / n).exists() and n[5:15] < datetime.date.today().isoformat()):
            wr(root / n, get(n))
    print('받은 날:', len(list((root / 'days').glob('*.json'))))


if __name__ == '__main__':
    a = sys.argv[1:]
    if not a or a[0] not in ('build', 'notes', 'month', 'pull'):
        sys.exit(__doc__)
    if a[0] == 'build':
        build(a[1]); wr(pathlib.Path(a[1]) / 'index.json', sorted(f.name for f in (pathlib.Path(a[1]) / 'days').glob('20*.json')))
    else:
        {'notes': notes, 'month': month, 'pull': pull}[a[0]](*a[1:])
