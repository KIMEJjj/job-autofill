#!/bin/bash
# 전체 자동 시험. 서로 기대지 않는 묶음을 동시에 돌리고, 끝나면 묶음별 결과를 차례로 보여 줌
# 화면 시험의 사례와 기대값은 test/cases.json, 칸별 정답은 test/headless/golden-deep/ (바꾸는 법: docs/절차/시험.md)
# 사용: test/headless/all.sh   (로컬 서버가 없으면 직접 띄웠다가 끝나면 종료합니다)
# 하나라도 기준과 다르면 0이 아닌 값으로 끝납니다. FORCE_FAIL=1이면 실패 감지 자체를 시험합니다.
set -u

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
PORT="${PORT:-9337}"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
FAIL=0
SERVER_PID=""
DOC_TEMPLATE_BACKUP="$(mktemp -d "${TMPDIR:-/tmp}/pubfill-doc-templates.XXXXXX")"
DOC_TEMPLATES=(prose.docx resume.docx resume.hwpx resume.pptx resume_named.docx resume_photo.docx resume_short.docx resume_teach.docx shapes.docx)
for f in "${DOC_TEMPLATES[@]}"; do
  [ ! -f "test/docfill/$f" ] || cp -p "test/docfill/$f" "$DOC_TEMPLATE_BACKUP/$f"
done

say()  { printf '%s\n' "$*"; }
ok()   { printf '  ok   %s\n' "$*"; }
bad()  { printf '  FAIL %s\n' "$*" >&2; FAIL=1; }

cleanup() {
  if [ -n "$SERVER_PID" ]; then
    kill "$SERVER_PID" 2>/dev/null || true
    wait "$SERVER_PID" 2>/dev/null || true
  fi
  pkill -f "user-data-dir=/private/tmp/claude-501/cdpprof" 2>/dev/null || true
  for f in "${DOC_TEMPLATES[@]}"; do
    if [ -f "$DOC_TEMPLATE_BACKUP/$f" ]; then
      cp -p "$DOC_TEMPLATE_BACKUP/$f" "test/docfill/$f"
    else
      rm -f "test/docfill/$f"
    fi
    rm -f "$DOC_TEMPLATE_BACKUP/$f"
  done
  rmdir "$DOC_TEMPLATE_BACKUP" 2>/dev/null || true
}
trap cleanup EXIT

say "== 0. 준비 =="
if [ ! -x "$CHROME" ]; then bad "Chrome을 찾을 수 없습니다: $CHROME"; else ok "Chrome"; fi

# 이 폴더를 제공하는 서버를 빈 포트에 띄움(다른 작업 폴더의 시험과 겹치지 않음)
WEB=$(python3 -c "import socket; s=socket.socket(); s.bind(('127.0.0.1',0)); print(s.getsockname()[1])")
export WEB # 시험 도구들이 읽음
python3 -c "
import http.server, sys
class S(http.server.ThreadingHTTPServer): request_queue_size = 256  # 여러 크롬이 한꺼번에 불러도 끊지 않게
S(('127.0.0.1', int(sys.argv[1])), http.server.SimpleHTTPRequestHandler).serve_forever()" "$WEB" >/dev/null 2>&1 &
SERVER_PID=$!
for _ in $(seq 1 40); do curl -fsS -o /dev/null "http://127.0.0.1:$WEB/test/form.html" 2>/dev/null && break; sleep 0.25; done
if curl -fsS -o /dev/null "http://127.0.0.1:$WEB/test/form.html" 2>/dev/null; then ok "로컬 서버 $WEB"; else bad "로컬 서버 응답 없음"; fi

MANIFEST_V=$(python3 -c "import json;print(json.load(open('manifest.json'))['version'])" 2>/dev/null)
ENGINE_V=$(sed -n "s/^[[:space:]]*const ENGINE = '\([^']*\)';.*/\1/p" engine/base.js | head -1)
if [ -n "$MANIFEST_V" ] && [ "$MANIFEST_V" = "$ENGINE_V" ]; then ok "버전 일치 $MANIFEST_V"; else bad "버전 불일치 manifest=$MANIFEST_V engine=$ENGINE_V"; fi

say "== 1. 원칙 검사·엔진 이름 검사 =="
if OUT=$(python3 test/guard.py 2>&1); then ok "guard 통과"; else bad "guard 실패: $OUT"; fi
if OUT=$(node --expose-internals test/check-names.mjs 2>&1); then ok "$OUT"; else bad "엔진 이름: $OUT"; fi

if OUT=$(node --test test/fill-performance.mjs test/vault-conflict.mjs 2>&1); then ok "선택·대기·저장 충돌 회귀"; else bad "선택·대기·저장 회귀: $OUT"; fi

# ── 동시에 돌리는 묶음 ── 묶음마다 자기 출력 파일에 쓰고, 하나라도 FAIL이면 1로 끝남
LOGS="$(mktemp -d "${TMPDIR:-/tmp}/pubfill-all.XXXXXX")"
part_cases() {
  if OUT=$(node test/headless/run-cases.mjs "$ROOT" all 2>&1); then ok "화면 시험 $(printf '%s' "$OUT" | tail -1)"; else bad "화면 시험"; printf '%s\n' "$OUT"; fi
}
part_photo() {
PHOTO=$(node test/headless/cdp.mjs "$ROOT" "http://127.0.0.1:$WEB/test/photo.html" 9369 test/headless/photo.js 2>&1)
PHOTO_CHECK=$(printf '%s' "$PHOTO" | python3 -c '
import json,sys
raw=sys.stdin.read().strip()
try: d=json.loads(raw)
except Exception: print("FAIL parse:"+raw[:120]); sys.exit(0)
files=d.get("files") or []
photo_ok = d.get("photo")==2 and d.get("name")=="filled" and len(files)==6
for f in files:
    name, _, n = f.partition(":")
    if name in ("ph1","profilePhoto"):
        photo_ok = photo_ok and n=="1"
    else:
        photo_ok = photo_ok and n=="0"
print(("ok" if photo_ok else "FAIL")+" photo="+str(d.get("photo"))+" files="+",".join(files))
' 2>&1)
case "$PHOTO_CHECK" in
  ok*) ok "${PHOTO_CHECK#ok }" ;;
  *)   bad "$PHOTO_CHECK" ;;
esac
}
part_next() {
NX=$LOGS/next; mkdir -p "$NX"
for q in "" "?ref=1"; do
  echo "http://127.0.0.1:$WEB/test/next-step.html$q" > "$NX/list.txt"
  NEXT=1 PORT=9391 timeout 300 node test/headless/diagnose.mjs "$ROOT" "$NX/list.txt" "$NX/out" 1 >/dev/null 2>&1
  line=$(grep "next-step.html" "$NX/out/diagnose.md" | grep "누름" | head -1)
  if [ -z "$q" ]; then want="'다음' 누름 · 막은 요청 0 · 페이지 이동 없음 · 경고창 추천인을 입력하세요 · 화면 안내 추천인을 입력해 주세요. · 빈 필수 칸 referrerX"; else want="'다음' 누름 · 막은 요청 1 · 페이지 이동 없음 · 경고창 없음 · 화면 안내 없음 · 빈 필수 칸 없음"; fi
  case "$line" in *"$want"*) ok "next-step$q ${line#*: }";; *) bad "next-step$q 기대 $want / 실제 $line";; esac
done
rm -rf "$NX"
}
part_docs() {
if python3 test/docfill/make_templates.py >/tmp/pubfill-all-templates.log 2>&1; then ok "양식 만들기"; else bad "make_templates.py 실패"; fi
# 지난 실행의 결과 파일로 통과하지 않도록 결과 폴더를 비우고 시작
rm -rf test/docfill/out
DOC_LOG=$(FILES=resume.docx,resume.pptx,resume.hwpx,shapes.docx node test/headless/docfill-test.mjs "$ROOT" 9361 2>&1); DOC_RC=$?
if [ "$DOC_RC" != "0" ] || printf '%s' "$DOC_LOG" | grep -q '"error"'; then bad "docfill-test 오류(rc=$DOC_RC): $(printf '%s' "$DOC_LOG" | tail -1)"; else ok "docfill-test 4종"; fi
if python3 test/docfill/verify.py test/docfill/out/resume_채움.* test/docfill/out/shapes_채움.docx >/tmp/pubfill-all-verify.log 2>&1; then
  ok "$(grep -h '줄 일치' /tmp/pubfill-all-verify.log | tr '\n' ' ' | sed 's/[[:space:]]*$//')"
else
  bad "verify.py 불일치"; tail -5 /tmp/pubfill-all-verify.log | sed 's/^/       /' >&2
fi

RESUME=$(node test/headless/resume-test.mjs "$ROOT" 9365 2>&1 | tail -1)
if printf '%s' "$RESUME" | grep -q '"name"'; then ok "resume-test"; else bad "resume-test: $RESUME"; fi
if printf '%s' "$RESUME" | grep -q '"twitter":"https://x.com/test-user"' && printf '%s' "$RESUME" | grep -q '"twitterEn":"https://x.com/test-user"'; then
  ok "Twitter/X 한국어·영문 이력서 포함"
else
  bad "Twitter/X 이력서 연결: $RESUME"
fi
if python3 - test/docfill/out/cv.docx test/docfill/out/cv_en.docx <<'PY'
import sys,zipfile,xml.etree.ElementTree as ET
for p in sys.argv[1:]:
    with zipfile.ZipFile(p) as z:
        root=ET.fromstring(z.read('word/document.xml'))
    text=''.join((x.text or '') for x in root.iter() if x.tag.split('}')[-1]=='t')
    if 'Twitter / X' not in text or 'https://x.com/test-user' not in text:
        print('Twitter/X not present in',p); sys.exit(1)
print('Twitter/X present in both Word files')
PY
then ok "Twitter/X 주소가 한국어·영문 DOCX에 기록됨"
else bad "Twitter/X DOCX 확인 실패"; fi
for f in cv.docx cv.pdf cv_en.docx cv_en.pdf; do
  p="test/docfill/out/$f"
  if [ -s "$p" ]; then ok "$f"; else bad "$f 없음/빈 파일"; fi
done
if [ -s test/docfill/out/cv.pdf ] && [ "$(head -c 4 test/docfill/out/cv.pdf)" = "%PDF" ]; then ok "cv.pdf 형식"; else bad "cv.pdf 형식 아님"; fi
}
part_ui() {
UI=$(node test/headless/ui-check.mjs "$ROOT" 9366 2>&1 | tail -1)
if printf '%s' "$UI" | grep -q '"ok":true'; then ok "팝업 버튼 7개 · Twitter/X 설정 항목 · 콘솔 오류 0"; else bad "ui-check: $UI"; fi
}
part_ext() {
RX=$(timeout 400 node test/headless/real-ext.mjs "$ROOT" ${GH_URLS:-} 2>&1 | tail -1)
if printf '%s' "$RX" | python3 -c 'import json,sys; sys.exit(0 if json.load(sys.stdin).get("ok") is True else 1)' 2>/dev/null; then ok "real-ext $(printf '%s' "$RX" | python3 -c 'import json,sys; d=json.load(sys.stdin)["steps"]; print("사진·Twitter 유지, 지원 기록 없음, 알려 주기", d["teach"]["marked"], "칸, 채움", d["fill"]["filled"], "칸, 단축키 채움", d["shortcut"]["filledOnPage"], "칸 배지", d["shortcut"]["badge"], *[g["url"].split("/")[3]+" 목록 "+str(len(g["picked"])) for g in d.get("greenhouse",[])])')"; else bad "real-ext: $RX"; fi
}

PARTS=(cases:"화면 시험 (한 줄 기대값 + 모든 페이지 칸별 정답)" photo:"사진 첨부" next:"진단 도구 NEXT=1 (저장 요청 차단, 제출 안 함)" docs:"양식 채우기·이력서 내보내기" ui:"팝업·설정 화면" ext:"실제 확장 (시험용 크롬에 올려 툴바 팝업·단축키로)")
for p in "${PARTS[@]}"; do n="${p%%:*}"; ( FAIL=0; "part_$n"; exit $FAIL ) >"$LOGS/$n.log" 2>&1 & eval "PID_$n=$!"; done
for p in "${PARTS[@]}"; do
  n="${p%%:*}"; eval "wait \$PID_$n" || FAIL=1
  say "== ${p#*:} =="; cat "$LOGS/$n.log"
done
rm -rf "$LOGS"

if [ "${FORCE_FAIL:-0}" = "1" ]; then bad "FORCE_FAIL=1 자기 시험"; fi
say "== 결과 =="
if [ "$FAIL" -eq 0 ]; then say "전체 통과"; exit 0; else say "실패 있음"; exit 1; fi
