// 엔진 파일 검사: 정의되지 않은 이름, 목록에 없는 파일, 아래 파일을 거꾸로 부르는 곳, 쓰지 않는 가져오기
// 사용: node --expose-internals test/check-names.mjs [폴더]
import fs from 'fs'; import path from 'path'; import { parse, refs, names } from './js-scope.mjs';
const dir = path.resolve(process.argv[2] || '.'), bad = [];
(0, eval)(fs.readFileSync(path.join(dir, 'engine/files.js'), 'utf8'));
const files = globalThis.PUBFILL_ENGINE_FILES.filter(f => f.startsWith('engine/') && f !== 'engine/files.js');
const disk = fs.readdirSync(path.join(dir, 'engine'), { recursive: true }).filter(f => f.endsWith('.js')).map(f => 'engine/' + f);
for (const f of disk) if (f !== 'engine/files.js' && !files.includes(f)) bad.push(`${f}: engine/files.js 목록에 없음`);
const GLOBAL = new Set('Array Boolean CSS DataTransfer Date Error Event File FocusEvent HTMLInputElement HTMLTextAreaElement Infinity InputEvent JSON KeyboardEvent Map Math MouseEvent CustomEvent Node NodeFilter Number Object Option PointerEvent Promise RegExp Set String Uint8Array WeakMap atob chrome document getComputedStyle globalThis location parseInt setTimeout undefined window'.split(' '));
const given = new Set(['ENGINE', 'has', 'add', 'missing']);
const walk = (n, f) => { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(x => walk(x, f)); if (n.type) f(n); for (const k in n) if (k !== 'loc') walk(n[k], f); };
for (const f of files) {
  if (!disk.includes(f)) { bad.push(`${f}: 파일 없음`); continue; }
  let ast; try { ast = parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { bad.push(`${f}: 문법 오류 ${e.message}`); continue; }
  for (const r of refs(ast)) if (!GLOBAL.has(r.name)) bad.push(`${f}:${r.line} 정의되지 않은 이름 ${r.name}`);
  const add = []; let imported = [];
  walk(ast, n => {
    if (n.type === 'VariableDeclarator' && n.init?.type === 'Identifier' && n.init.name === 'PF') imported = n.id.properties.map(p => p.key.name);
    if (n.type === 'MemberExpression' && n.object.name === 'PF' && !n.computed && f !== 'engine/base.js' && !given.has(n.property.name)) bad.push(`${f}:${n.loc.start.line} 앞 파일에 없는 PF.${n.property.name}`);
    if (n.type === 'CallExpression' && n.callee.object?.name === 'PF' && n.callee.property.name === 'add') add.push(...n.arguments[1].properties.map(p => p.key.name));
    if (f === 'engine/base.js' && n.type === 'CallExpression' && n.callee.property?.name === 'assign' && n.arguments[0].name === 'PF' && n.arguments[1].properties) add.push(...n.arguments[1].properties.map(p => p.key.name));
  });
  for (const x of imported) if (!given.has(x)) bad.push(`${f}: 앞 파일이 주지 않은 이름 ${x} (목록에서 아래에 있는 파일을 부르는지 확인)`);
  const src = fs.readFileSync(path.join(dir, f), 'utf8'); for (const x of imported) if ((src.match(new RegExp(`(?<![\\w$])${x.replace('$', '\\$')}(?![\\w$])`, 'g')) || []).length < 2) bad.push(`${f}: 쓰지 않는 가져오기 ${x}`);
  add.forEach(x => given.add(x));
}
console.log(bad.length ? bad.join('\n') : '엔진 이름 검사 통과'); process.exit(bad.length ? 1 : 0);
