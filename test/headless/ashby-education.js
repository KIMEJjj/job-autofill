(async () => {
  const result = await window.__pubFill(window.SAMPLE, {});
  const ids = ['hs-start-month', 'hs-start-year', 'hs-end-month', 'hs-end-year', 'uni-start-month', 'uni-start-year', 'uni-end-month', 'uni-end-year'];
  const picked = Object.fromEntries(ids.map(id => [id, document.getElementById(id).value]));
  return JSON.stringify({ result: result.filled + '/' + result.check, picked });
})()
