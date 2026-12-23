// 사이트 쪽(페이지 세계)에서 도는 유일한 코드. href="javascript:…" 링크는 확장이 누르면 크롬이 막아서(확장 보안 정책) 사이트 쪽에서 대신 누름.
// 받는 것은 '이 요소를 눌러라' 신호뿐이고 내 정보 값은 오지 않음. 누르면 안 되는 버튼은 신호를 보내기 전에 engine/io.js가 거름
(() => {
  if (window.__pubPagePress) return;
  Object.defineProperty(window, '__pubPagePress', { value: true });
  window.addEventListener('pubfill-press', e => {
    const a = e.target && e.target.closest && e.target.closest('a[href]');
    if (!a || !/^\s*javascript:/i.test(a.getAttribute('href'))) return; // 다른 요소는 확장이 직접 누름
    e.preventDefault(); // 받았다는 표시
    e.stopImmediatePropagation();
    e.target.click();
  }, true);
})();
