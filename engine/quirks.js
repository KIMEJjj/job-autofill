// 화면 구조만으로 알 수 없어 사이트 주소로 판단하는 것. 본문에 주소 조건을 쓰지 않고 이 표에만 둠.
// 화면 구조로 판단할 수 있게 되면 그 줄을 지움. 줄마다 이유(why)와 시험(test)을 적음
(PF => {
  if (PF.has('quirks')) return;

  const QUIRKS = [
    { id: 'postcodify', host: /^kli\.recruiter\.co\.kr$/, why: '주소 칸을 Postcodify 검색 창으로만 넣는 사이트. 검색 창이 닫혀 있으면 화면만으로 알 수 없음', test: 'kli-address' },
    { id: 'certificate-name-required', host: /^kordi1\.applyin\.co\.kr$/, why: '자격증명이 빈 줄에는 첫 자격증을 대신 넣지 않음', test: 'cert-name-gate (opts.requireCertificateName)' },
    { id: 'in-page-address-search', host: /(^|\.)recruiter\.co\.kr$/, why: '주소 버튼이 화면 안 검색 창을 엶. 누르기 전에는 검색 칸이 없음', test: 'trinity, costco-address' },
  ];
  const siteHas = id => QUIRKS.some(q => q.id === id && q.host.test(location.hostname));

  PF.add('quirks', { siteHas });
})(window.PubFillEngine);
