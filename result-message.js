// 채우기·동의 체크 결과를 사용자에게 보여 줄 문구. 실행 흐름(fillflow.js)은 숫자와 상태만 넘김
(function (root) {
  function fillMessage({ filled, check, listFailed, listLeft, listError, photos, missing, nochoice, schoolSearch, schoolSearchReason, addressLeft, addressSearchReason, copied }) {
    let msg = `채운 칸: ${filled}개\n직접 확인할 항목: ${check}개`;
    if (listFailed.length) msg += `\n\n목록에서 못 고른 값(노란 테두리):\n${listFailed.join(', ')}`;
    if (listError != null) msg += `\n\n선택 목록 ${listLeft}칸은 직접 골라 주세요.` + (listError ? ` (${listError})` : '');
    if (photos) msg += `\n\n증명사진 ${photos}곳 첨부(사진이 맞게 올라갔는지 확인해 주세요)`;
    if (missing.size) msg += `\n\n내 정보에 비어 있어 건너뛴 항목:\n${[...missing].join(', ')}`;
    if (nochoice.size) msg += `\n\n선택지를 못 찾은 항목:\n${[...nochoice].join(', ')}`;
    if (schoolSearch) msg += `\n\n학교명은 검색 칸에 넣고 검색까지 했습니다. 검색 결과에서 학교를 클릭해 주세요.`;
    if (schoolSearchReason) msg += `\n\n학교 검색 창: ${schoolSearchReason}`;
    if (addressLeft) {
      if (addressSearchReason) msg += `\n\n자동 검색 상태: ${addressSearchReason}`;
      msg += copied ? `\n\n주소 검색이 자동으로 끝나지 않았습니다. 우편번호/주소 검색 창을 열고 검색 칸에 ⌘+V 한 뒤, 맞는 결과를 직접 골라 주세요. 주소는 클립보드에 복사해 두었습니다.`
        : `\n\n주소는 사이트의 '우편번호 검색'에서 직접 골라 주세요.`;
    }
    return msg;
  }
  function agreeMessage({ checked: c, already: a, disabled: d, optional, onlyAll }) {
    return `동의 체크: ${c}개` + (a ? ` (이미 체크됨 ${a}개)` : '') + (optional ? `\n선택 동의 ${optional}개는 체크하지 않았습니다.` : '') + (onlyAll ? `\n'전체 동의'만 눌렀습니다. 나머지 항목이 함께 체크됐는지 확인해 주세요.` : '') + (d ? `\n잠겨 있어 못 누른 항목 ${d}개: 약관을 끝까지 내리거나 '내용 확인'을 누른 뒤 다시 눌러 주세요.` : '') + (c + a === 0 && !d ? '\n이 화면에서 동의 항목을 찾지 못했습니다.' : '');
  }
  root.PubResultMessage = { fillMessage, agreeMessage };
})(typeof self !== 'undefined' ? self : this);
