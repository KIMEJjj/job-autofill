// 증명사진 첨부
(PF => {
  if (PF.has('photo')) return;
  const {
    textOf, norm, describe,
    emit, setFiles
  } = PF;

  // 증명사진 첨부: 칸 설명에 사진·photo가 있는 빈 파일 칸에만(자격증 사본·증명서·포트폴리오·이력서 같은 서류 칸 제외)
  function attachPhoto(run) {
    let photo = 0;
    if (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(run.profile.photo || '')) {
      for (const el of document.querySelectorAll('input[type=file]')) {
        if ((el.files && el.files.length) || el.disabled) continue;
        const acc = (el.accept || '').toLowerCase();
        if (acc && !/image|jpe?g|png|\*/.test(acc)) continue;
        let near = ''; let n = el.parentElement;
        // 주변 글자: 다른 입력 칸을 품지 않는 바깥까지만(옆 칸의 '자격증 사본' 같은 글이 섞이지 않게)
        for (let k = 0; n && k < 3; k++, n = n.parentElement) { if (n.querySelectorAll('input,select,textarea').length > 1) break; const t = textOf(n); if (t.length < 120) near = t; }
        const d = norm([describe(el), el.name, el.id, near].join(' '));
        if (!/사진|photo|picture|프로필이미지|profileimage/.test(d)) continue;
        if (/자격|증빙|증명서|포트폴리오|portfolio|이력서|resume|\bcv\b|자기소개|coverletter|성적|transcript|졸업|재학|경력|어학|서류|document/.test(d)) continue;
        try {
          const b = atob(run.profile.photo.split(',')[1]); const u8 = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u8[i] = b.charCodeAt(i);
          const dt = new DataTransfer(); dt.items.add(new File([u8], 'photo.jpg', { type: 'image/jpeg', lastModified: Date.now() }));
          setFiles(el, dt.files);
          emit(el, new Event('input', { bubbles: true })); emit(el, new Event('change', { bubbles: true }));
          photo++; run.filled++;
        } catch (e) { /* 파일 칸을 바꿀 수 없는 사이트는 건너뜀 */ }
      }
    }
    return photo;
  }

  PF.add('photo', { attachPhoto });
})(window.PubFillEngine);
