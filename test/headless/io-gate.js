(() => {
  const PF = window.PubFillEngine, $ = s => [...document.querySelectorAll(s)], hit = s => $(s).map(b => b.dataset.n || 0).join('');
  for (const b of $('.no,.yes')) { PF.press(b); PF.fireAt0(b.firstElementChild || b); PF.emit(b, new MouseEvent('click', { bubbles: true })); }
  PF.emit(document.querySelector('form'), new Event('submit', { bubbles: true, cancelable: true }));
  PF.pressConfirm(document.querySelector('#c1 button')); PF.pressConfirm(document.querySelector('#c2 button'));
  for (const id of ['pw', 'otp', 'nm']) { const el = document.getElementById(id); PF.nativeSet(el, 'x'); PF.setPlain(el, 'x'); PF.typeChar(el, 'y', 1, 1); }
  return `refused=${hit('.no')} pressed=${hit('.yes')} confirm=${hit('#c1 button')}${hit('#c2 button')} submits=${window.submits} values=${['pw', 'otp', 'nm'].map(i => document.getElementById(i).value).join('/')}`;
})()
