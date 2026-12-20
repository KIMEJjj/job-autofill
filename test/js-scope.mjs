// 이름 풀이: 어떤 이름이 바깥에서 온 것인지 정확히 찾음 (Node에 들어 있는 acorn 사용, 설치할 것 없음)
// node --expose-internals 로 실행해야 함
import { createRequire } from 'module';
const acorn = createRequire(import.meta.url)('internal/deps/acorn/acorn/dist/acorn');
export const parse = src => acorn.parse(src, { ecmaVersion: 'latest', locations: true, allowAwaitOutsideFunction: true });
export const names = p => !p ? [] : p.type === 'Identifier' ? [p.name] : p.type === 'ObjectPattern' ? p.properties.flatMap(q => names(q.value || q.argument)) : p.type === 'ArrayPattern' ? p.elements.flatMap(names) : p.type === 'AssignmentPattern' ? names(p.left) : p.type === 'RestElement' ? names(p.argument) : [];
function declare(list, set) { for (const n of list) { if (!n) continue; if (n.type === 'VariableDeclaration') n.declarations.forEach(d => names(d.id).forEach(x => set.add(x))); else if (n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') set.add(n.id.name); } }
// node 안에서 선언되지 않은 이름 쓰임을 모두 돌려줌: [{ name, start, end, line, shorthand }]
export function refs(node) {
  const out = [];
  const id = (n, sc, shorthand) => { if (!sc.some(s => s.has(n.name))) out.push({ name: n.name, start: n.start, end: n.end, line: n.loc.start.line, shorthand }); };
  const pat = (p, sc) => { if (!p) return; if (p.type === 'AssignmentPattern') { pat(p.left, sc); walk(p.right, sc); } else if (p.type === 'ObjectPattern') p.properties.forEach(q => { if (q.computed) walk(q.key, sc); pat(q.value || q.argument, sc); }); else if (p.type === 'ArrayPattern') p.elements.forEach(e => pat(e, sc)); else if (p.type === 'RestElement') pat(p.argument, sc); };
  const walk = (n, sc) => {
    if (!n || typeof n !== 'object') return; if (Array.isArray(n)) { n.forEach(x => walk(x, sc)); return; } if (!n.type) return;
    switch (n.type) {
      case 'Identifier': id(n, sc); return;
      case 'MemberExpression': walk(n.object, sc); if (n.computed) walk(n.property, sc); return;
      case 'Property': if (n.computed) walk(n.key, sc); if (n.shorthand && n.value.type === 'Identifier') id(n.value, sc, true); else walk(n.value, sc); return;
      case 'LabeledStatement': walk(n.body, sc); return;
      case 'BreakStatement': case 'ContinueStatement': return;
      case 'FunctionDeclaration': case 'FunctionExpression': case 'ArrowFunctionExpression': { const s = new Set(n.type === 'ArrowFunctionExpression' ? [] : ['arguments']); if (n.id) s.add(n.id.name); n.params.forEach(p => names(p).forEach(x => s.add(x))); const c = [...sc, s]; n.params.forEach(p => pat(p, c)); if (n.body.type === 'BlockStatement') { declare(n.body.body, s); n.body.body.forEach(x => walk(x, c)); } else walk(n.body, c); return; }
      case 'BlockStatement': case 'Program': { const s = new Set(); declare(n.body, s); n.body.forEach(x => walk(x, [...sc, s])); return; }
      case 'ForStatement': case 'ForOfStatement': case 'ForInStatement': { const s = new Set(); declare([n.init || n.left], s); for (const k of ['init', 'left', 'test', 'update', 'right', 'body']) walk(n[k], [...sc, s]); return; }
      case 'SwitchStatement': { walk(n.discriminant, sc); const s = new Set(); n.cases.forEach(c => declare(c.consequent, s)); n.cases.forEach(c => { walk(c.test, [...sc, s]); walk(c.consequent, [...sc, s]); }); return; }
      case 'CatchClause': walk(n.body, [...sc, new Set(names(n.param))]); return;
      case 'VariableDeclarator': pat(n.id, sc); walk(n.init, sc); return;
    }
    for (const k in n) if (!['type', 'loc', 'start', 'end'].includes(k)) walk(n[k], sc);
  };
  walk(node, []); return out;
}
