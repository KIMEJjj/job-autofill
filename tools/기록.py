#!/usr/bin/env python3
"""AI 작업 기록 도구. 형식은 docs/절차/기록.md.

  status                    지금 상태 (버전, 진행 중, 기록 없는 변경, 확인 대기, 할 일)
  start "제목" [도구]       진행 중 기록 만들기
  done <W-id> <버전>        변경 파일이 있으면 진행 중 기록을 그 파일 끝에 붙이고 지움
  check                     머리말·링크·개인정보 검사
"""
import datetime, json, os, re, subprocess, sys

def git(*a, cwd='.'):
    r = subprocess.run(['git', '-c', 'core.quotepath=false', *a], cwd=cwd, capture_output=True, text=True)
    return r.stdout.strip() if r.returncode == 0 else ''

HERE = git('rev-parse', '--show-toplevel') or os.getcwd()
common = git('rev-parse', '--path-format=absolute', '--git-common-dir')
MAIN = os.path.dirname(common) if common else HERE          # 원본 폴더
LOCAL = os.path.join(HERE, '기록')
REC = os.path.join(MAIN, '기록') if os.path.isdir(os.path.join(MAIN, '기록')) else LOCAL
NEED = {
    '변경': ['id', 'date', 'tool', 'type', 'feature', 'site', 'tested', 'golden_changed', 'site_check', 'issue', 'approval', 'commit', 'source', 'next'],
    '할일': ['id', 'status', 'feature', 'site', 'needs_approval', 'source'],
    '진행중': ['id', 'title', 'tool', 'status', 'base', 'workspace', 'updated', 'next'],
}
ENUM = {'tested': {'all-pass', 'partial', 'none', 'unknown'}, 'site_check': {'pending', 'ok', 'partial', 'fail', 'none'}}
FEATURES = set('field-detect rows teach widget address calendar photo docfill resume ocr storage keychain shortcut agree test docs release'.split())

def read(p):
    with open(p, encoding='utf-8') as f: return f.read()

def head(text):
    m = re.match(r'---\n(.*?)\n---', text, re.S)
    if not m: return {}
    out = {}
    for line in m.group(1).split('\n'):
        k = re.match(r'([a-z_]+):\s*(.*)$', line)
        if k: out[k.group(1)] = re.sub(r'\s+#.*$', '', k.group(2)).strip()
    return out

def items(kind, rec=None):
    d = os.path.join(rec or REC, kind)
    for n in sorted(os.listdir(d)) if os.path.isdir(d) else []:
        if n.endswith('.md'):
            t = read(os.path.join(d, n)); yield n, head(t), t

def title(t):
    m = re.search(r'^# (.+)$', t, re.M); return m.group(1) if m else ''

def changed(folder):
    """폴더에서 커밋과 다른 코드 파일 (진단 보고서·시험 산출물 제외)"""
    raw = subprocess.run(['git', '-c', 'core.quotepath=false', 'status', '--short', '-uall'], cwd=folder, capture_output=True, text=True).stdout
    return [l[3:] for l in raw.split('\n') if l and not re.search(r'report-|test/docfill/.*\.(docx|hwpx|pptx)$', l)]

def status():
    print('버전      ', json.load(open(os.path.join(HERE, 'manifest.json'), encoding='utf-8'))['version'], '(이 폴더)',
          json.load(open(os.path.join(MAIN, 'manifest.json'), encoding='utf-8'))['version'], '(원본 폴더)')
    print('이 폴더   ', HERE, '브랜치', git('branch', '--show-current'))
    if not os.path.isdir(REC): print('기록 폴더 없음(비공개 기록이 없는 사본)'); return
    print('기록 위치 ', REC)
    print('\n[진행 중]')
    doing, now = set(), datetime.datetime.now()
    for n, h, t in items('진행중'):
        doing.add(h.get('workspace', ''))
        try: old = (now - datetime.datetime.fromisoformat(h.get('updated', ''))).total_seconds() / 3600
        except ValueError: old = 0
        print(f"  {h.get('id')} {h.get('title')} | 다음: {h.get('next')}" + (f' | 중단 의심({old:.0f}시간 갱신 없음)' if old > 3 else ''))
    if not doing: print('  없음')
    print('\n[작업 폴더별 커밋 안 된 변경]')
    for line in git('worktree', 'list', '--porcelain').split('\n'):
        if not line.startswith('worktree '): continue
        w = line[9:]
        if not os.path.isdir(w): continue
        ch = changed(w)
        rel = os.path.relpath(w, MAIN)
        # 원본 폴더와도 다른 것만 '이 폴더에만 있는 변경'
        only = []
        for f in ch:
            a, b = os.path.join(w, f), os.path.join(MAIN, f)
            if w == MAIN or not os.path.isfile(a): continue
            if not os.path.isfile(b) or open(a, 'rb').read() != open(b, 'rb').read(): only.append(f)
        mark = '' if w == MAIN or not only or rel in doing else '  ← 진행 중 기록 없음'
        print(f'  {rel}: {len(ch)}개' + (f', 여기에만 있는 것 {len(only)}개: ' + ', '.join(only[:6]) if only else '') + mark)
    print('\n[실제 사이트 확인 대기]')
    for n, h, t in items('변경'):
        if h.get('site_check') in ('pending', 'partial', 'fail'): print(f"  {n[:-3]} {h['site_check']} {h.get('site')} {title(t)}")
    print('\n[할 일]')
    for n, h, t in items('할일'):
        if h.get('status') != 'done': print(f"  {h.get('status')} {h.get('id')} {title(t)}" + (' (허락 필요)' if h.get('needs_approval') == 'true' else ''))

def save(p, text, new=False):
    try:
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, 'x' if new else 'w', encoding='utf-8') as f: f.write(text)
        print('썼음', p)
    except PermissionError:
        print('쓸 수 없는 폴더입니다. 아래 내용을', p, '에 저장하세요.\n' + text)

def snapshot(msg):
    """기록/ 안의 로컬 깃에 이력을 남김. 원격은 쓰지 않음"""
    if os.path.isdir(os.path.join(REC, '.git')):
        git('add', '-A', cwd=REC); git('commit', '-q', '-m', msg, cwd=REC)

def start(name, tool='claude-code'):
    n = datetime.datetime.now(); wid = f"W-{n:%Y%m%d-%H%M}-{tool.split('-')[0]}"
    v = json.load(open(os.path.join(HERE, 'manifest.json'), encoding='utf-8'))['version']
    save(os.path.join(REC, '진행중', wid + '.md'), f"""---
id: {wid}
title: {name}
tool: {tool}
status: doing
base: {v} (커밋 {git('rev-parse', '--short', 'HEAD')})
workspace: {os.path.relpath(HERE, MAIN)}
feature: []
site: []
approval: null
updated: {n:%Y-%m-%dT%H:%M}
next: 
---
| 단계 | 상태 | 파일 | 시험 |
|---|---|---|---|

## 알아낸 것
""", new=True)
    snapshot('시작 ' + wid)

def done(wid, version):
    w, c = os.path.join(REC, '진행중', wid + '.md'), os.path.join(REC, '변경', version + '.md')
    if not os.path.isfile(w): sys.exit('진행 중 기록이 없습니다: ' + w)
    if not os.path.isfile(c): sys.exit('변경 파일을 먼저 쓰세요: ' + c)
    body = re.sub(r'^---\n.*?\n---\n', '', read(w), flags=re.S).strip()
    save(c, read(c).rstrip() + f'\n\n## 작업 과정 ({wid})\n{body}\n')
    os.remove(w); snapshot(f'끝 {wid} → {version}')

def check():
    bad, ids = [], {}
    if os.path.isdir(REC):
        for kind, need in NEED.items():
            for n, h, t in items(kind):
                p = f'기록/{kind}/{n}'
                for k in need:
                    if k not in h: bad.append(f'{p}: {k} 없음')
                for k, ok in ENUM.items():
                    if kind == '변경' and h.get(k) not in ok: bad.append(f'{p}: {k} 값 {h.get(k)!r}')
                for f in re.findall(r'[a-z-]+', h.get('feature', '')):
                    if f not in FEATURES: bad.append(f'{p}: 모르는 기능 id {f}')
                if h.get('id') in ids: bad.append(f'{p}: id가 {ids[h["id"]]}와 겹침')
                ids[h.get('id')] = p
                for row in re.findall(r'^\|.*$', t.split('\n## ')[0], re.M):
                    if kind == '변경' and len(re.findall(r'(?<!\\)\|', row)) != 6 and '증상' in t: bad.append(f'{p}: 표 칸 수가 다름: {row[:50]}')
    docs = [os.path.join(d, f) for d, _, fs in os.walk(os.path.join(HERE, 'docs')) for f in fs if f.endswith('.md')]
    docs += [os.path.join(HERE, f) for f in ('AGENTS.md', 'GEMINI.md', 'CLAUDE.md')]
    words = []
    p = os.path.join(REC, '비공개단어.txt')
    if os.path.isfile(p): words = [w for w in read(p).split('\n') if w.strip() and not w.startswith('#')]
    for p in docs:
        t, rel = read(p), os.path.relpath(p, HERE)
        if rel.startswith('docs') and 'id' not in head(t): bad.append(f'{rel}: 머리말 id 없음')
        for m in re.findall(r'`((?:docs|test|tools|engine)/[^`*<>…\s]+\.(?:md|py|sh|js|mjs|html|json))`', t):
            if not os.path.exists(os.path.join(HERE, m)) and '설계' not in rel: bad.append(f'{rel}: 없는 파일 {m}')
        for w in words:
            if w in t: bad.append(f'{rel}: 비공개 단어 "{w}"')
    print('\n'.join(bad) if bad else '기록 검사 통과'); sys.exit(bool(bad))

if __name__ == '__main__':
    a = sys.argv[1:] or ['status']
    fn = {'status': status, 'start': start, 'done': done, 'check': check}.get(a[0])
    if not fn: sys.exit(__doc__)
    fn(*a[1:])
