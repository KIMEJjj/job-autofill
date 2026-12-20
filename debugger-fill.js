// 크롬 디버거로 하는 일(백그라운드에서만 불러 씀): React 선택 목록 고르기, 합성 입력을 거부하는 칸의 실제 키 입력.
// 페이지에서 실행되는 코드는 글자로 넘기므로 engine/의 함수를 쓸 수 없음. 제출 버튼은 누르지 않음

// 크롬 디버거를 탭에 붙여 일을 시키고, 끝나면(오류가 나도) 반드시 떼는 공통 틀.
// 붙어 있는 동안 크롬 위에 '디버깅 중' 띠가 뜸. 붙이지 못하면 { ok:false, error }를 돌려줌
async function withDebugger(tabId, work) {
  const t = { tabId };
  const cmd = (method, params = {}) => chrome.debugger.sendCommand(t, method, params);
  const ev = async expr => { const r = await cmd('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r && r.result ? r.result.value : undefined; };
  try { await chrome.debugger.attach(t, '1.3'); } catch (e) { return { ok: false, error: '디버거 연결 실패: ' + e.message }; }
  try {
    await cmd('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {});
    return await work(cmd, ev);
  } finally { await chrome.debugger.detach(t).catch(() => {}); }
}

// React 선택 목록(Greenhouse 등) 고르기: 합성 이벤트로는 목록이 열리지 않아, 크롬 디버거로 실제 키 입력을 보냄.
// 붙어 있는 동안 크롬 위에 '디버깅 중' 띠가 뜨고, 끝나면 바로 뗌. 제출 버튼은 누르지 않음.
async function reactSelectFill(tabId, targets) {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const done = [], failed = [];
  return withDebugger(tabId, async (cmd, ev) => {
    const key = async (k, code, vk) => { await cmd('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: k, code, windowsVirtualKeyCode: vk }); await cmd('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk }); };
    for (const x of targets) {
      if (!x || typeof x.key !== 'string' || !/^rs\d+$/.test(x.key) || typeof x.value !== 'string') continue;
      const sel = JSON.stringify(`[data-pubfill-rs="${x.key}"]`);
      const words = [...new Set([x.value, ...(Array.isArray(x.alts) ? x.alts : [])].filter(w => typeof w === 'string' && w).slice(0, 6))];
      const wantJ = JSON.stringify(words.map(w => w.toLowerCase().replace(/\s+/g, '')));
      // 후보 고르기: 내 값(동의어)으로 시작 → 포함 → 내 값이 '비대상·없음' 같은 부정이면 '않음·아니·없음' 후보
      const pick = `(() => {
        const want = ${wantJ}; const n = s => (s || '').toLowerCase().replace(/\\s+/g, '');
        const neg = /^(비|미|무|불|해당없|아니|없|no$|n$)/.test(want[0]);
        const i = document.querySelector(${sel}); const lb = i && i.getAttribute('aria-controls') && document.getElementById(i.getAttribute('aria-controls'));
        const opts = [...(lb || document).querySelectorAll('[id*="-option-"], [role="option"]')].filter(o => !o.closest('.iti__country-list'));
        const t = o => n(o.textContent);
        const o = opts.find(o => want.some(w => t(o) === w)) || opts.find(o => want.some(w => t(o).startsWith(w))) || opts.find(o => want.some(w => w.length > 1 && t(o).includes(w)))
          || (neg ? (opts.find(o => /않|아니|없음|비해당|미해당/.test(t(o))) || opts.find(o => /^no\\b|notapplicable/.test(t(o)) && !/foreign/.test(t(o)))) : null);
        if (!o) return opts.length ? 'none' : 'empty'; o.click(); return 'ok';
      })()`;
      const focus = () => ev(`(() => { const i = document.querySelector(${sel}); if (!i) return false; i.scrollIntoView({ block: 'center' }); i.focus(); return document.activeElement === i; })()`);
      let ok = false;
      if (await focus()) {
        // 1) 목록을 열어 보이는 후보 중에서 고르기 (고정 목록)
        await key('ArrowDown', 'ArrowDown', 40); await sleep(500);
        ok = (await ev(pick)) === 'ok';
        // 2) 못 찾으면 글자를 입력해 후보를 불러온 뒤 고르기 (도시처럼 검색해야 나오는 목록)
        for (const w of ok ? [] : words) {
          await focus();
          await cmd('Input.insertText', { text: w });
          for (let k = 0; k < 24 && !ok; k++) { await sleep(250); const pr = await ev(pick); ok = pr === 'ok'; if (globalThis.__rsDebug) console.log('pick', w, k, pr, await ev(`(() => { const i = document.querySelector(${sel}); return i && (i.value + '|' + i.getAttribute('aria-expanded') + '|' + (document.activeElement === i)); })()`)); }
          if (ok) break;
          for (let k = 0; k < w.length; k++) await key('Backspace', 'Backspace', 8);
        }
        if (!ok) await key('Escape', 'Escape', 27);
      }
      const color = ok ? '#2e7d32' : '#f9a825';
      await ev(`(() => { const i = document.querySelector(${sel}); if (i) { i.removeAttribute('data-pubfill-rs'); const c = i.closest('[class*="control"]'); if (c) c.style.outline = '2px solid ${color}'; } })()`);
      (ok ? done : failed).push(x.value);
    }
    return { ok: true, done: done.length, failed };
  });
}

// JS 합성 이벤트(isTrusted:false)를 거부하는 일반 입력칸을 크롬 디버거의 실제 마우스 클릭·키 입력으로 채움.
// 같은 출처 iframe 안의 칸도 최상위 뷰포트 좌표로 변환해 클릭하며, 끝나면 즉시 디버거를 뗌. 제출 버튼은 누르지 않음.
async function trustedInputFill(tabId, targets, origin) {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const done = [], failed = [];
  return withDebugger(tabId, async (cmd, ev) => {
    for (const x of targets) {
      if (!x || typeof x.key !== 'string' || !/^ti\d+$/.test(x.key) || typeof x.value !== 'string' || !x.value || x.value.length > 500) continue;
      // 채우기를 누른 사이트에서 다른 주소로 넘어갔으면 내 정보를 치지 않고 멈춤
      if (origin && (await ev('location.origin')) !== origin) { failed.push(...targets.slice(targets.indexOf(x)).map(y => (y && (y.label || y.key)) || '')); break; }
      const sel = JSON.stringify(`[data-pubfill-ti="${x.key}"]`);
      const pt = await ev(`(() => {
        const find = (doc, ox, oy) => {
          const el = doc.querySelector(${sel});
          if (el) {
            // 글자를 받는 칸만(버튼·제출·파일 칸 제외)
            const textLike = el.isContentEditable || el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !/^(submit|button|image|reset|file|checkbox|radio|hidden|password)$/i.test(el.type));
            if (!textLike) return { bad: 1 };
            el.scrollIntoView({ block: 'center', inline: 'center' });
            el.focus();
            const r = el.getBoundingClientRect();
            const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
            // 그 자리를 실제로 누르면 이 칸(또는 이 칸의 이름표)이 눌리는지 확인. 다른 요소가 덮고 있으면 마우스는 보내지 않고 초점만 씀
            const hit = doc.elementFromPoint(cx, cy);
            const lab = hit && hit.closest && hit.closest('label');
            const clickOk = !!hit && (hit === el || el.contains(hit) || (lab && lab.control === el));
            return { x: Math.round(ox + cx), y: Math.round(oy + cy), clickOk, focused: doc.activeElement === el };
          }
          for (const fr of doc.querySelectorAll('iframe,frame')) {
            try {
              const cd = fr.contentDocument; if (!cd) continue;
              const frR = fr.getBoundingClientRect();
              const hit = find(cd, ox + frR.left, oy + frR.top);
              if (hit) return hit;
            } catch {}
          }
          return null;
        };
        return find(document, 0, 0);
      })()`);
      let ok = false;
      if (pt && !pt.bad && Number.isFinite(pt.x) && Number.isFinite(pt.y) && (pt.clickOk || pt.focused)) {
        if (pt.clickOk) {
          await cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pt.x, y: pt.y });
          await cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x: pt.x, y: pt.y, button: 'left', clickCount: 1 });
          await cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pt.x, y: pt.y, button: 'left', clickCount: 1 });
        }
        await sleep(60);
        await cmd('Input.insertText', { text: x.value });
        await sleep(60);
        await cmd('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
        await cmd('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
        await sleep(80);
        ok = !!(await ev(`(() => {
          const check = doc => {
            const el = doc.querySelector(${sel});
            if (el) {
              const good = !!el.value && el.value.trim().length > 0;
              el.removeAttribute('data-pubfill-ti');
              el.style.outline = '2px solid ' + (good ? '#2e7d32' : '#f9a825');
              return good;
            }
            for (const fr of doc.querySelectorAll('iframe,frame')) {
              try { const cd = fr.contentDocument; if (cd) { const r = check(cd); if (r !== null) return r; } } catch {}
            }
            return null;
          };
          return check(document) === true;
        })()`));
      }
      (ok ? done : failed).push(x.label || x.key);
    }
    return { ok: true, done: done.length, failed };
  });
}
