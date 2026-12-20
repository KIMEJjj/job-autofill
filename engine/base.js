// 지원서 화면의 칸을 찾아 내 정보로 채우는 엔진의 바탕: 버전, 모듈 등록, 공유 상태, 어디서나 쓰는 작은 함수.
// 엔진은 네트워크 요청을 하지 않고, 제출 버튼을 누르지 않습니다.
// 바깥에서 쓰는 이름: __pubFill(profile, { overwrite:false }) · __pubScan() · __pubRecords() · __pubAgreeAll() · __pubTeachStart()
(root => {
  // 같은 버전이 이미 있으면 다시 만들지 않음(두 번째 채우기가 기억하는 값을 지우지 않게). 확장을 고친 뒤에는 페이지 새로고침 없이도 새 엔진 사용
  const ENGINE = '0.5.160';
  if (root.PubFillEngine && root.PubFillEngine.ENGINE === ENGINE) return;

  const added = new Set();
  const PF = root.PubFillEngine = {
    ENGINE,
    has: name => added.has(name),
    add(name, parts) {
      for (const k of Object.keys(parts)) if (k in PF) throw new Error(`엔진 이름이 겹침: ${k} (${name})`);
      Object.assign(PF, parts); added.add(name);
    },
    // 빠진 모듈 이름. 크롬은 중간 파일이 깨져도 나머지를 그대로 실행하므로, 채우기 전에 반드시 확인함
    missing: () => root.PUBFILL_ENGINE_MODULES.filter(m => !added.has(m)),
  };

  const { SCALAR, LISTS } = root.PUBFILL_SCHEMA;
  const SCALAR_FIELDS = SCALAR.flatMap(g => g.fields);
  // 항목 key → 항목 정의(맨 처음 것)
  const SCALAR_BY_KEY = new Map(); for (const f of SCALAR_FIELDS) if (!SCALAR_BY_KEY.has(f.key)) SCALAR_BY_KEY.set(f.key, f);
  const scalarField = k => SCALAR_BY_KEY.get(k);

  // norm은 칸 지문(사용자가 알려 준 연결의 열쇠)에 쓰임. 바꾸면 저장된 연결이 모두 끊김
  const norm = s => (s || '').toLowerCase().replace(/[\s*:：·※\u200b-\u200d\ufeff]/g, '').replace(/필수|선택입력/g, '');
  const n2 = s => norm(s).replace(/[()\[\]{}\-_/&+.,'"“”]/g, '');
  const textOf = el => (el ? (el.innerText || el.textContent || '') : '').replace(/[\u200b-\u200d\ufeff]/g, '').replace(/\s+/g, ' ').trim();
  const visible = el => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length) && (el.ownerDocument.defaultView || window).getComputedStyle(el).visibility !== 'hidden';
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // 이번 채우기에서만 쓰는 상태
  const state = {
    curMappings: {},        // 이 사이트에서 사용자가 알려 준 연결
    rowOf: new WeakMap(),   // 각 칸이 몇 번째 줄(학력·경력 등) 값을 받았는지. 뒤 단계(달력·입력 틀)가 같은 줄을 쓰게 함
    rowNameEls: null,       // 자격증·어학 이름 칸 목록
    visCache: null,         // 화면 좌표 기반 이름표(200ms만 유지)
    ariaCache: null,        // 한 번 훑을 때 라디오·목록 두 모양이 ariaTargets()를 함께 씀
  };
  // 두 번째 채우기에서 다시 하지 않으려고 기억하는 값. 페이지가 읽을 수 있는 data- 속성에 개인정보 값을 남기지 않도록 확장 쪽 WeakMap에 둠
  const calPicked = new WeakMap(), maskTyped = new WeakMap(), choiceMemo = new WeakMap(), modalAddrDone = new WeakMap();
  // 1차 채우기에서 눌러도 주소 창이 열리지 않은 버튼 → 실패 이유. 2차에서 다시 기다리지 않음(약 3초). 사용자가 다시 채우면 새로 시도
  const addrOpenFailed = new WeakMap();

  Object.assign(PF, { SCALAR, LISTS, SCALAR_FIELDS, scalarField, norm, n2, textOf, visible, sleep, state, calPicked, maskTyped, choiceMemo, modalAddrDone, addrOpenFailed });
})(typeof window !== 'undefined' ? window : globalThis);
