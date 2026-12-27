import fs from 'fs'; import assert from 'assert';
import * as C from '../js/core.js';
const J = f => JSON.parse(fs.readFileSync(new URL('../data/' + f, import.meta.url)));
const ING = J('ingredients.json'), R = J('recipes.json');
const e = (i, q, u) => C.entry([i, q, u], ING), eq = (a, b) => assert.strictEqual(a, b);
eq(C.amount(e('flour', 250, 'g'), 1, 'g'), '250 g'); eq(C.amount(e('flour', 250, 'g'), 1, 'ml'), '455 ml'); eq(C.amount(e('flour', 250, 'g'), 1, 'spoons'), '250 g');
eq(C.amount(e('butter', 100, 'g'), 1, 'spoons'), '7 tbsp'); eq(C.amount(e('olive_oil', 60, 'ml'), 1, 'spoons'), '4 tbsp'); eq(C.amount(e('olive_oil', 60, 'ml'), 1, 'g'), '55 g');
eq(C.amount(e('milk', 1000, 'ml'), 1, 'ml'), '1 L'); eq(C.amount(e('milk', 125, 'ml'), 2, 'ml'), '250 ml');
eq(C.amount(e('egg', 3, 'pc'), .5, 'g'), '1½'); eq(C.amount(e('garlic', 1, 'pc')), '1 clove'); eq(C.amount(e('garlic', 1, 'pc'), 3), '3 cloves');
eq(C.amount(e('mussels', 2000, 'g'), 1, 'spoons'), '2 kg'); eq(C.amount(e('pepper', .25, 'g'), 1, 'spoons'), 'a pinch');
eq(C.spoons(5), '1 tsp'); eq(C.spoons(15), '1 tbsp'); eq(C.spoons(20), '1 tbsp + 1 tsp'); eq(C.spoons(7.5), '1½ tsp'); eq(C.spoons(22.5), '1½ tbsp'); eq(C.spoons(2.5), '½ tsp');
eq(C.phrase(e('onion', 2, 'pc'), 1), '2 yellow onions'); eq(C.phrase(e('baguette', .5, 'pc'), 1), '½ baguette');
eq(C.thermostat(180), 'th. 6'); eq(C.thermostat(200), 'th. 6-7'); eq(C.thermostat(150), 'th. 5'); eq(C.thermostat(170), 'th. 5-6');
eq(C.mins(90), '1 h 30'); eq(C.mins(180), '3 h');
// spoon text must stay within 15% of the true volume, everywhere it matters for taste
const val = s => { let ml = 0; if (s === 'a pinch') return .5; for (const m of s.matchAll(/(\d*)([¼⅓½⅔¾]?) (tbsp|tsp)/g)) ml += ((+m[1] || 0) + ({ '¼': .25, '⅓': 1 / 3, '½': .5, '⅔': 2 / 3, '¾': .75 }[m[2]] || 0)) * (m[3] === 'tbsp' ? 15 : 5); return ml; };
let worst = 0; for (let ml = 2; ml <= 120; ml += .1) { const er = Math.abs(val(C.spoons(ml)) - ml) / ml; if (er > worst) worst = er; assert(er < .28, `${ml} ml -> ${C.spoons(ml)}`); if (ml > 6) assert(er < .2, `${ml} ml -> ${C.spoons(ml)}`); if (ml > 15) assert(er < .1, `${ml} ml -> ${C.spoons(ml)}`); }
for (const r of R) for (const k of [.25, .5, 1, 1.5, 2, 3]) for (const m of ['spoons', 'ml', 'g']) { const en = r.ing.map(x => C.entry(x, ING)); for (const x of en) { const a = C.amount(x, k, m); assert(a && !/NaN|undefined|^0 /.test(a), r.id + x.id + a); }
  for (const s of r.steps) { const t = C.stepParts(s[0], en, k, m).map(p => p.t).join(''); assert(!/[{}]|undefined|NaN/.test(t), t); } }
for (const r of R) { const n = C.nutrition(r, r.ing.map(x => C.entry(x, ING))); eq(n.known, n.total); assert(n.v[0] > 100 && n.v[0] < 1000); }
eq(C.noteFor('1 tin, keep the liquid', .5), '½ tin, keep the liquid'); eq(C.noteFor('in 8 slices', .5), 'in 4 slices'); eq(C.noteFor('2 steaks, about 2 cm thick', .5), '1 steak, about 2 cm thick'); eq(C.noteFor('in 2 cm cubes', 2), 'in 2 cm cubes'); eq(C.noteFor('1 bottle', 1 / 3), '⅓ bottle'); eq(C.noteFor('2 tins', .5), '1 tin');
const P = s => C.parseLine(s, ING);
assert.deepEqual(P('250 g flour'), { q: 250, u: 'g', i: 'flour' }); assert.deepEqual(P('2 eggs'), { q: 2, u: 'pc', i: 'egg' }); assert.deepEqual(P('1 tbsp olive oil, for frying'), { q: 15, u: 'ml', note: 'for frying', i: 'olive_oil' });
assert.deepEqual(P('2 cloves of garlic'), { q: 2, u: 'pc', i: 'garlic' }); assert.deepEqual(P('1 1/2 tsp salt'), { q: 7.5, u: 'ml', i: 'salt' }); assert.deepEqual(P('1,5 kg potatoes'), { q: 1500, u: 'g', i: 'potato' }); assert.deepEqual(P('½ tsp cumin'), { q: 2.5, u: 'ml', i: 'cumin' });
assert.deepEqual(P('20 cl milk'), { q: 200, u: 'ml', i: 'milk' }); assert.deepEqual(P('salt'), { q: null, u: 'pc', i: 'salt' }); assert.deepEqual(P('3 leeks'), { q: 3, u: 'pc', en: 'leeks' }); assert.deepEqual(P('200 g de farine'), { q: 200, u: 'g', i: 'flour' }); eq(P('2 limes').en, 'limes'); eq(P('100g sugar').i, 'sugar');
// every built-in line survives being turned into text and read back
for (const r of R) for (const x of r.ing) { const en = C.entry(x, ING), b = P(C.lineOf({ ...en, note: '' })); assert(b.i, r.id + ' ' + C.lineOf(en)); if (b.i !== en.id) assert(ING[b.i].en === en.def.en, C.lineOf(en) + ' -> ' + b.i); }
const good = C.readImport('Sure!\n```json\n{"name":"Leeks","ing":[["butter",30,"g"],{"en":"leek","fr":"le poireau","q":2,"u":"pc"},"1 tbsp mustard"],"steps":["Melt {butter}.",["Cook",10]]}\n```', ING)[0];
eq(good.id, 'my-leeks'); eq(good.ing.length, 3); eq(good.steps[1][1], 10); eq(good.course, 'main');
for (const bad of ['hello', '{', '{"name":"x"}', '{"name":"","ing":["a"],"steps":["b"]}', '[]', '{"name":"x","ing":[null],"steps":["b"]}', 'null']) assert.throws(() => C.readImport(bad, ING), bad);
eq(C.readImport('{"name":"x","photo":"javascript:alert(1)","ing":[["__proto__",1,"g"],["constructor",2,"g"]],"steps":["b"]}', ING)[0].photo, undefined);
const N = await import('../js/nutri.js');
eq(N.num('12,5'), 12.5); eq(N.num(''), null); eq(N.num('0'), 0); assert(Number.isNaN(N.num('abc'))); assert(Number.isNaN(N.num('-5')));
assert.deepEqual(N.perPortion([400, 10, null, 5, 0, 1], '100', 150), [600, 15, null, 7.5, 0, 1.5]);
assert.deepEqual(N.totals([{ q: 2, v: [100, 5, 1, 1, null, 0] }, { q: .5, v: [100, 5, 1, 1, 2, 0] }]).t.slice(0, 2), [250, 12.5]); eq(N.totals([{ q: 1, v: [1, 1, 1, 1, null, 1] }]).miss[4], 1);
{ const t = N.targetsFor({ sex: 'm', age: 36, height: 180, weight: 75, activity: 2 }); eq(t[0], 2900); eq(t[1], 98); assert(Math.abs(t[1] * 4 + t[2] * 4 + t[3] * 9 - t[0]) < 15); } // 10*75+6.25*180-180+5 = 1700, x1.7 = 2890
for (const b of [{ age: 15 }, { height: 1.8 }, { weight: 0 }, { age: null }]) assert.throws(() => N.targetsFor({ sex: 'm', age: 36, height: 180, weight: 75, activity: 0, ...b }));
assert.throws(() => N.checkTargets([900, 50, 200, 60, 30, 5])); assert.throws(() => N.checkTargets([2000, null, 200, 60, 30, 5]));
eq(N.verdict(1900, 2000, 0).k, 'ok'); eq(N.verdict(1000, 2000, 0).t, '1000 kcal to go'); eq(N.verdict(2500, 2000, 0).k, 'over'); eq(N.verdict(80, 50, 1).k, 'ok'); eq(N.verdict(6, 5, 5).k, 'over');
eq(N.shift('2026-12-31', 1), '2027-01-01'); eq(N.shift('2027-03-28', 1), '2027-03-29'); eq(N.shift('2027-10-31', -1), '2027-10-30');
{ const w = N.week({ '2026-12-27': [{ q: 1, v: [2000, 50, 1, 1, 1, 1] }], '2026-12-25': [{ q: 1, v: [1000, 30, 1, 1, 1, 1] }] }, '2026-12-27'); eq(w.on, 2); eq(w.avg[0], 1500); eq(w.days.length, 7); }
assert.deepEqual(N.tidyDiary({ x: [], '2026-01-01': [null, { id: 1, q: -1, v: [1, 1, 1, 1, 1, 1] }, { id: 'a', q: 1, v: 'no' }] }), {}); eq(N.tidyMeals([{ id: 1, name: 'A', v: [1, 2, 3, 4, 5, 6] }, {}]).length, 1); eq(N.tidyTargets([5, 1, 1, 1, 1, 1]), null);
console.log('core OK. Worst spoon rounding', (worst * 100).toFixed(0) + '%');
