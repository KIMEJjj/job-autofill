// 채우기 흐름(팝업 버튼과 단축키가 함께 씀). 문구는 result-message.js: 엔진 주입 → 1차 채우기 → 주소 검색 → 2차 채우기(새로 나타난 칸) → 선택 목록·실제 키 입력 → 결과 문구.
// 팝업(popup.html)과 백그라운드(background.js, importScripts)에서 모두 불러 씀. 화면(DOM)은 건드리지 않고 결과만 돌려줌.
// 내 정보 값은 이 확장 안에서 지원서 탭으로만 전달하며 밖으로 보내지 않음.
(function (root) {
  const wait = ms => new Promise(r => setTimeout(r, ms));

  async function inject(tabId) {
    // 모든 프레임에 엔진 주입 (다른 주소의 프레임은 크롬이 막을 수 있음)
    await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, files: root.PUBFILL_ENGINE_FILES });
    // javascript: 링크를 대신 눌러 주는 코드(사이트 쪽). 넣지 못해도 나머지 채우기는 그대로 됨
    await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, world: 'MAIN', files: ['page-press.js'] }).catch(() => {});
    // 크롬은 중간 파일이 깨져도 성공으로 답하고 나머지를 실행함 → 빠진 모듈이 있으면 일부만 채우지 않고 멈춤
    const res = await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, func: () => (window.PubFillEngine ? window.PubFillEngine.missing() : ['base']) });
    const lost = [...new Set(res.flatMap(r => r.result || []))];
    if (lost.length) throw new Error('채우기 프로그램 일부를 불러오지 못했습니다: ' + lost.join(', '));
  }

  // o: { tab, profile, fieldMappings, overwrite, call(msg) → 백그라운드 일(선택 목록·실제 키 입력), status(text), copyText(text) → 성공 여부 }
  // 돌려줌: { filled, check, msg }
  async function run(o) {
    const { tab, profile, fieldMappings = {} } = o;
    const status = o.status || (() => {});
    // 페이지에 보낼 정보: 예전 버전이 남긴 지원 기록(applications)은 채우기에 필요 없어 뺌
    const pageProfile = { ...profile }; delete pageProfile.applications;
    await inject(tab.id);
    let res = await chrome.scripting.executeScript({
      target: { tabId: tab.id, allFrames: true },
      func: (p, opt) => (window.__pubFill ? window.__pubFill(p, opt) : null),
      args: [pageProfile, { overwrite: !!o.overwrite, fieldMappings, records: false }],
    });
    if (res.some(r => r.result && r.result.addressSearchOpenRequested)) {
      await wait(300);
      await inject(tab.id);
      const addressOnlyProfile = { address1: profile.address1, zip: profile.zip, address2: profile.address2 };
      const addressResults = await chrome.scripting.executeScript({
        target: { tabId: tab.id, allFrames: true },
        func: p => (window.__pubFill ? window.__pubFill(p, { addressOnly: true }) : null),
        args: [addressOnlyProfile],
      });
      res = [...res, ...addressResults];
      if (!res.some(r => r.result && r.result.addressSearchDone)) {
        const pending = res.find(r => r.result && r.result.addressSearchOpenRequested);
        if (pending) {
          pending.result.addrSearch = true;
          pending.result.check = (pending.result.check || 0) + 1;
          pending.result.addressSearchReason = '우편번호 탭을 눌렀지만 검색칸이 열리지 않았습니다.';
        }
      }
    }
    let filled = 0, check = 0; const missing = new Set(), nochoice = new Set();
    let addrSearch = false, addressSearchDone = false, schoolSearch = false, addressSearchReason = '', schoolSearchReason = '';
    for (const r of res) if (r.result) {
      filled += r.result.filled;
      if (r.result.addrSearch) addrSearch = true;
      if (r.result.addressSearchDone) addressSearchDone = true;
      if (r.result.schoolSearchReason) schoolSearchReason = r.result.schoolSearchReason;
      if (r.result.addressSearchReason) addressSearchReason = r.result.addressSearchReason;
      if (r.result.schoolSearch) schoolSearch = true;
      (r.result.missing || []).forEach(m => missing.add(m));
      (r.result.nochoice || []).forEach(m => nochoice.add(m));
    }
    // 선택 버튼을 고르면 새 칸이 나타나는 사이트를 위해 잠시 뒤 빈 칸만 한 번 더 채움
    let lastRes = res;
    const waitingForSchool = results => results.some(r => r.result && r.result.schoolPopupOpen);
    if (filled && !waitingForSchool(res)) {
      await wait(700);
      const res2 = await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, func: (p, m, addressDone) => (window.__pubFill ? window.__pubFill(p, { overwrite: false, keepMarks: true, records: false, fieldMappings: m, addressState: { searched: true, handled: true, detail: addressDone } }) : null), args: [pageProfile, fieldMappings, addressSearchDone] });
      for (const r of res2) if (r.result) {
        filled += r.result.filled - (r.result.revertedButtons || 0);
        check += r.result.check;
        if (r.result.schoolSearchReason) schoolSearchReason = r.result.schoolSearchReason;
      }
      lastRes = res2;
    } else for (const r of res) if (r.result) check += r.result.check;
    // React 선택 목록(Greenhouse 등): 마지막 채우기에서 표시한 칸을 백그라운드가 크롬 디버거로 고름 (최상위 화면만)
    const paused = waitingForSchool(lastRes);
    const rsTargets = paused ? [] : ((lastRes.find(r => r.frameId === 0) || {}).result || {}).rsTargets || [];
    let listFailed = [], listError = null;
    if (rsTargets.length) {
      status('선택 목록 고르는 중... (크롬 위 "디버깅 중" 안내는 끝나면 사라집니다)');
      const rr = await o.call({ type: 'reactSelect', tabId: tab.id, targets: rsTargets });
      if (rr && rr.ok) { filled += rr.done; check += rr.failed.length; listFailed = rr.failed; }
      else { check += rsTargets.length; listError = (rr && rr.error) || ''; }
    }
    // JS 합성 입력이 거부되어 비어 있는 일반 입력칸: 크롬 디버거 실제 키 입력으로 재시도
    const tiTargets = paused ? [] : lastRes.flatMap(r => (r.result && r.result.tiTargets) || []);
    if (tiTargets.length) {
      status('실제 키 입력으로 남은 칸 채우는 중... (크롬 위 "디버깅 중" 안내는 끝나면 사라집니다)');
      const origin = (() => { try { return new URL(tab.url).origin; } catch { return ''; } })();
      const tr = await o.call({ type: 'trustedInput', tabId: tab.id, targets: tiTargets, origin });
      if (tr && tr.ok) { filled += tr.done; check = Math.max(0, check - tr.done); }
    }
    // 디버거 입력까지 끝난 뒤 확장이 고른 학교의 최종값 확인. 프레임에서 실패 건수만 받음.
    const verifyFrames = [...new Set([...res, ...lastRes].filter(r => r.result?.verifySchools).map(r => r.frameId))];
    if (verifyFrames.length) {
      const checks = await chrome.scripting.executeScript({
        target: { tabId: tab.id, frameIds: verifyFrames },
        func: () => window.PubFillEngine?.checkSchoolResults?.() ?? 1
      }).catch(() => []);
      const failed = verifyFrames.reduce((sum, id) => sum + (checks.find(x => x.frameId === id)?.result ?? 1), 0);
      if (failed) {
        filled = Math.max(0, filled - failed);
        check = Math.max(check, failed);
        schoolSearchReason = '최종 학교명과 소재지가 내 정보와 일치하는지 확인할 수 없습니다. 직접 확인해 주세요.';
      }
    }
    // 증명사진 첨부(1·2차 채우기 합): 사이트에서 미리보기·자르기 창이 뜨면 직접 확인
    const photos = [...res, ...(lastRes !== res ? lastRes : [])].reduce((n, r) => n + ((r.result && r.result.photo) || 0), 0);
    // 주소는 사이트의 검색 창에서 골라야 하는 경우: 내 주소를 클립보드에 복사(복사할 수 있는 곳에서만)
    const addressLeft = !paused && addrSearch && !addressSearchDone && !!profile.address1;
    const copied = addressLeft && o.copyText ? await o.copyText(profile.address1).then(() => true, () => false) : false;
    const msg = root.PubResultMessage.fillMessage({ filled, check, listFailed, listLeft: rsTargets.length, listError, photos, missing, nochoice, schoolSearch, schoolSearchReason, addressLeft, addressSearchReason, copied });
    return { filled, check, msg: paused ? msg + '\n학교를 직접 선택한 후 남은 칸은 다시 채우기를 눌러 주세요.' : msg };
  }

  // 동의 항목 모두 체크(팝업 버튼·옵션+3 단축키). 내용은 사용자가 직접 읽어야 함. 잠긴(약관을 끝까지 내려야 풀리는) 항목은 누르지 않음
  async function agreeAll(tabId) {
    await inject(tabId);
    const res = await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, func: () => (window.__pubAgreeAll ? window.__pubAgreeAll() : null) });
    let c = 0, a = 0, d = 0, opt = 0, onlyAll = false;
    for (const r of res) if (r.result) { c += r.result.checked; a += r.result.already; d += r.result.disabled; opt += r.result.optional; onlyAll = onlyAll || !!r.result.onlyAll; }
    const msg = root.PubResultMessage.agreeMessage({ checked: c, already: a, disabled: d, optional: opt, onlyAll });
    return { checked: c, already: a, disabled: d, msg };
  }

  root.PubFillFlow = { inject, run, agreeAll };
})(typeof self !== 'undefined' ? self : this);
