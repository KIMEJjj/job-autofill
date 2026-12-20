// 칸 알려 주기: 사용자가 칸과 항목을 직접 연결
(PF => {
  if (PF.has('teach')) return;
  const {
    state, LISTS, SCALAR, mappedField, widgetScan
  } = PF;

  // 팝업의 "칸 알려 주기" 버튼에서 시작합니다. 페이지에 값은 읽거나 전달하지 않습니다.
  // 노란 칸뿐 아니라 화면의 모든 입력칸·목록·라디오·버튼 묶음·버튼형 목록을 고를 수 있고, Esc를 누를 때까지 여러 칸을 이어서 알려 줄 수 있습니다.
  window.__pubTeachStart = function (mappings) {
    if (window.__pubTeachCancel) window.__pubTeachCancel();
    state.curMappings = (mappings && mappings[location.host]) || {};
    const labelOf = path => { if (path === '__skip__') return '건너뛰기'; const m = mappedField(path); return m ? (m.list ? (LISTS.find(l => l.key === m.list).label + ' · ') : '') + m.field.label : ''; };
    // 지문 붙이기 (채우기를 먼저 안 눌러도 됨)
    const targets = new Map(); // 화면 요소 → { fp, now }. 칸 모양 등록표에서 알려 줄 수 있는 모양을 모두 가져옴
    for (const { w, t } of widgetScan(state.curMappings)) {
      const tt = w.teachTarget && w.teachTarget(t);
      if (tt && tt.el && tt.fp && !targets.has(tt.el)) targets.set(tt.el, { fp: tt.fp, now: tt.now });
    }
    const makeNotice = (text, ms = 4500) => {
      const host = document.createElement('div');
      host.style.cssText = 'all:initial;position:fixed;z-index:2147483647;top:14px;right:14px';
      const shadow = host.attachShadow({ mode: 'closed' });
      const box = document.createElement('div');
      box.textContent = text;
      box.style.cssText = 'font:14px/1.5 -apple-system,BlinkMacSystemFont,sans-serif;background:#20252b;color:#fff;padding:11px 15px;border-radius:9px;box-shadow:0 4px 18px #0005;max-width:360px';
      shadow.append(box); document.documentElement.append(host);
      setTimeout(() => host.remove(), ms);
    };
    if (!targets.size) { makeNotice('이 화면에서 알려 줄 수 있는 칸을 찾지 못했습니다.'); return { ok: false, reason: 'no-fields' }; }
    // 고를 수 있는 칸에 파란 점선 표시
    const saved = new Map();
    for (const el of targets.keys()) { saved.set(el, el.style.boxShadow); el.style.boxShadow = '0 0 0 2px #1f5eff88'; }
    let active = true, overlay = null;
    const unhighlight = () => { for (const [el, v] of saved) el.style.boxShadow = v || ''; };
    const removeWaiters = () => { document.removeEventListener('click', onClick, true); document.removeEventListener('keydown', onKey, true); };
    const stop = () => { if (!active) return; active = false; removeWaiters(); if (overlay) overlay.remove(); unhighlight(); delete window.__pubTeachCancel; };
    const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); stop(); makeNotice('칸 알려 주기를 마쳤습니다. 팝업에서 다시 채우기를 눌러 주세요.'); } };
    const showChooser = (el, info) => {
      document.removeEventListener('click', onClick, true);
      overlay = document.createElement('div');
      overlay.style.cssText = 'all:initial;position:fixed;z-index:2147483647;inset:0;pointer-events:none';
      const shadow = overlay.attachShadow({ mode: 'closed' });
      const panel = document.createElement('section');
      panel.style.cssText = 'pointer-events:auto;position:absolute;top:18px;left:50%;transform:translateX(-50%);width:min(400px,calc(100vw - 32px));box-sizing:border-box;background:#fff;color:#20252b;border:1px solid #d9dee5;border-radius:12px;padding:16px;font:14px/1.45 -apple-system,BlinkMacSystemFont,sans-serif;box-shadow:0 8px 32px #0004';
      const title = document.createElement('strong');
      title.textContent = '이 칸에 넣을 내 정보 항목을 골라 주세요.';
      title.style.cssText = 'display:block;margin-bottom:6px;font-size:15px';
      const now = document.createElement('div');
      now.textContent = '지금: ' + (labelOf(info.now) || '인식 못 함') + (state.curMappings[info.fp] ? ' (알려 준 연결)' : ' (자동 인식)');
      now.style.cssText = 'color:#1f5eff;font-size:13px;margin-bottom:6px';
      const note = document.createElement('div');
      note.textContent = '저장되는 것은 "이 사이트의 이 칸 = 항목" 연결뿐이며 입력값은 저장하지 않습니다.';
      note.style.cssText = 'color:#59636e;font-size:12px;margin-bottom:10px';
      const select = document.createElement('select');
      select.style.cssText = 'box-sizing:border-box;width:100%;padding:9px;border:1px solid #cbd2da;border-radius:7px;font:inherit;background:#fff';
      const opt = (v, t, parent) => { const o = new Option(t, v); (parent || select).append(o); };
      opt('', '항목 선택');
      const special = document.createElement('optgroup'); special.label = '특별'; select.append(special);
      opt('__skip__', '이 칸은 건너뛰기 (채우지 않음)', special);
      opt('__clear__', '알려 준 연결 지우기 (자동 인식으로)', special);
      for (const group of SCALAR) { const og = document.createElement('optgroup'); og.label = group.group; select.append(og); for (const f of group.fields) if (!f.hidden) opt(f.key, f.label, og); }
      for (const list of LISTS) { const og = document.createElement('optgroup'); og.label = list.label; select.append(og); for (const f of list.fields) if (!f.hidden) opt(list.key + '.' + f.key, f.label, og); }
      const actions = document.createElement('div');
      actions.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;margin-top:12px';
      const done = document.createElement('button'), cancel = document.createElement('button'), save = document.createElement('button');
      done.type = cancel.type = save.type = 'button'; done.textContent = '끝내기'; cancel.textContent = '다른 칸 고르기'; save.textContent = '저장';
      for (const b of [done, cancel, save]) b.style.cssText = 'font:inherit;padding:8px 12px;border:1px solid #cbd2da;border-radius:7px;background:#fff;cursor:pointer';
      save.style.cssText += ';background:#1f5eff;color:#fff;border-color:#1f5eff;font-weight:600';
      actions.append(done, cancel, save); panel.append(title, now, note, select, actions); shadow.append(panel); document.documentElement.append(overlay);
      const back = () => { overlay.remove(); overlay = null; if (active) document.addEventListener('click', onClick, true); };
      done.addEventListener('click', () => { stop(); makeNotice('칸 알려 주기를 마쳤습니다. 팝업에서 다시 채우기를 눌러 주세요.'); });
      cancel.addEventListener('click', back);
      save.addEventListener('click', () => {
        if (!select.value) { select.focus(); return; }
        if (!chrome.runtime || !chrome.runtime.sendMessage) { stop(); makeNotice('연결을 저장하지 못했습니다. 확장 프로그램을 새로고침해 주세요.'); return; }
        chrome.runtime.sendMessage({ type: 'saveFieldMapping', host: location.host, fingerprint: info.fp, item: select.value }).then(result => {
          if (result && result.ok) {
            if (select.value === '__clear__') delete state.curMappings[info.fp]; else state.curMappings[info.fp] = select.value;
            info.now = select.value === '__clear__' ? '' : select.value;
            el.style.boxShadow = '0 0 0 2px #22a35a';
            makeNotice('저장했습니다. 다른 칸을 계속 누르거나, Esc로 마치세요.', 3000);
            back();
          } else { stop(); makeNotice('연결을 저장하지 못했습니다. 확장 프로그램을 새로고침해 주세요.'); }
        }).catch(() => { stop(); makeNotice('연결을 저장하지 못했습니다. 확장 프로그램을 새로고침해 주세요.'); });
      });
      select.focus();
    };
    const onClick = e => {
      const path = e.composedPath();
      if (overlay && path.includes(overlay)) return;
      const el = path.find(n => n && n.nodeType === 1 && targets.has(n));
      if (!el) return;
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      showChooser(el, targets.get(el));
    };
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('click', onClick, true);
    window.__pubTeachCancel = stop;
    makeNotice('파란 테두리 칸을 누르면 넣을 항목을 고를 수 있습니다. 여러 칸을 이어서 알려 줄 수 있고, Esc로 마칩니다.', 6000);
    return { ok: true, fields: targets.size };
  };

  PF.add('teach', {});
})(window.PubFillEngine);
