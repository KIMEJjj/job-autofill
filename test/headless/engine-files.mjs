// 시험 도구가 페이지에 직접 넣을 파일 목록(engine/files.js에서 읽음). profile:true면 가짜 프로필(test/sample.js)도 포함
import fs from 'fs'; import path from 'path';
export function engineFiles(dir, { profile = false } = {}) {
  (0, eval)(fs.readFileSync(path.join(dir, 'engine/files.js'), 'utf8'));
  const list = globalThis.PUBFILL_ENGINE_FILES;
  return profile ? [...list.slice(0, 3), 'test/sample.js', ...list.slice(3)] : [...list];
}
