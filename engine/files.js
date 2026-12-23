// 엔진 파일 목록. 순서가 곧 의존 방향: 위에 있는 파일은 아래 파일을 부르지 않음(test/check-names.mjs가 검사).
// 확장(fillflow.js)·시험 페이지(test/engine.js)·시험 도구가 모두 이 목록 하나만 읽음. 새 파일은 여기에 한 줄.
(root => {
  const MODULES = ['quirks', 'values', 'read', 'io', 'rules', 'layout', 'input', 'choices', 'school', 'ark-aria', 'calendar',
    'address/postcodify', 'address/popup', 'address/modal', 'address/index', 'registry', 'shape', 'teach', 'agree', 'photo', 'fields', 'steps', 'run'];
  root.PUBFILL_ENGINE_MODULES = MODULES;
  root.PUBFILL_ENGINE_FILES = ['schema.js', 'alias.js', 'qnet.js', 'engine/files.js', 'engine/base.js', ...MODULES.map(m => `engine/${m}.js`)];
})(typeof globalThis !== 'undefined' ? globalThis : self);
