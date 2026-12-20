// 시험 페이지에서 엔진을 불러옴: engine/files.js의 목록 순서대로 이어서 넣음 (schema·alias·qnet은 페이지가 이미 불러온 것도 다시 넣어도 됨)
(() => {
  const base = document.currentScript.src.replace(/test\/engine\.js.*$/, '');
  const x = new XMLHttpRequest(); x.open('GET', base + 'engine/files.js', false); x.send();
  (0, eval)(x.responseText);
  for (const f of window.PUBFILL_ENGINE_FILES) if (f.startsWith('engine/')) document.write(`<script src="${base}${f}"><\/script>`);
})();
