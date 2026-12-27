// Pure logic: amounts, unit conversion, nutrition, parsing. No DOM in here, so it can be tested with node.
export const COURSES = { apero: 'Apéro', starter: 'Starters', breakfast: 'Breakfast', main: 'Mains', dessert: 'Desserts' };
export const COURSE_ONE = { apero: 'Apéro', starter: 'Starter', breakfast: 'Breakfast', main: 'Main', dessert: 'Dessert' };
export const PROTEINS = { chicken: 'Chicken', beef: 'Beef', pork: 'Pork', duck: 'Duck', fish: 'Fish', seafood: 'Seafood', egg: 'Eggs', cheese: 'Cheese', pulses: 'Beans & lentils', none: 'No main protein' };
export const EQUIP = { 'air fryer': 'Air fryer', oven: 'Oven', hob: 'Gas hob', blender: 'Blender', 'food processor': 'Food processor', 'electric whisk': 'Electric whisk', 'soup maker': 'Soup maker' };
export const WHERE = {
  market: ['Market or greengrocer', 'Marché, primeur'], fish: ['Fishmonger', 'Poissonnerie'], butcher: ['Butcher', 'Boucherie'],
  cheese: ['Cheese counter', 'Fromagerie'], bakery: ['Bakery', 'Boulangerie'], fridge: ['Chilled section', 'Rayon frais'],
  aisle: ['Dry goods aisles', 'Épicerie'], world: ['World food aisle', 'Cuisine du monde'], freezer: ['Frozen section', 'Surgelés'],
  drinks: ['Wine and spirits', 'Vins et spiritueux'], tap: ['Your tap', 'Robinet'], other: ['Everything else', 'Divers'],
};
const UNIT_WORD = { garlic: ['clove', 'cloves'] };

export const norm = s => String(s ?? '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ').replace(/\s+/g, ' ').trim();

/* ---------- ingredients ---------- */
// Turns a stored line (array or object) into { id, def, q, u, note }
export function entry(x, ING) {
  if (Array.isArray(x)) x = { i: x[0], q: x[1], u: x[2], note: x[3] };
  const def = x.i && Object.hasOwn(ING, x.i) ? ING[x.i] : { en: x.en || x.i || '', fr: x.fr || '', where: 'other', custom: true };
  return { id: def.custom ? null : x.i, def, q: x.q ?? null, u: x.u || 'pc', note: x.note || '' };
}
export const grams = e => e.q == null ? null : e.u === 'g' ? e.q : e.u === 'ml' ? (e.def.d ? e.q * e.def.d : e.def.custom ? null : e.q) : e.def.pc ? e.q * e.def.pc : null;

const FR = [[0, ''], [.25, '¼'], [1 / 3, '⅓'], [.5, '½'], [2 / 3, '⅔'], [.75, '¾'], [1, '']];
export function frac(n) {
  let w = Math.floor(n + 1e-9), r = n - w, b = FR.reduce((a, c) => Math.abs(c[0] - r) < Math.abs(a[0] - r) ? c : a);
  if (b[0] === 1) w++;
  if (!w && !b[1]) return '¼';
  return (w || '') + b[1];
}
const trim = n => String(+n.toFixed(2));
function weight(v, u) {
  if (v >= 1000) return trim(Math.round(v / 10) / 100) + (u === 'g' ? ' kg' : ' L');
  const r = v < 1 ? Math.max(.25, Math.round(v * 4) / 4) : v < 10 ? Math.round(v * 2) / 2 : v < (u === 'ml' ? 30 : 100) ? Math.round(v) : Math.round(v / 5) * 5;
  return r === 1000 ? '1 ' + (u === 'g' ? 'kg' : 'L') : trim(r) + ' ' + u;
}
export function spoons(ml) {
  if (ml < 1) return 'a pinch';
  if (ml < 13) { const t = ml / 5, r = t < 1 ? Math.max(.25, Math.round(t * 4) / 4) : Math.round(t * 2) / 2; return frac(r) + ' tsp'; }
  const h = Math.round(ml / 7.5) / 2;
  if (Math.abs(h * 15 - ml) / ml <= .06) return frac(h) + ' tbsp';
  let T = Math.floor(ml / 15), t = Math.round((ml - T * 15) / 2.5) / 2;
  if (t >= 3) { T++; t = 0; }
  if (!T) return '1 tbsp';
  return T + ' tbsp' + (t ? ' + ' + frac(t) + ' tsp' : '');
}
export const SPOON_MAX = 120; // ml. Above 8 tablespoons nobody wants to count
export function amount(e, k = 1, mode = 'spoons') {
  if (e.q == null) return '';
  const q = e.q * k, d = e.def.d;
  if (e.u === 'pc') { const w = UNIT_WORD[e.id]; return frac(q) + (w ? ' ' + w[q > 1.01 ? 1 : 0] : ''); }
  if (!d) {
    if (e.u === 'ml' && mode === 'spoons' && q <= SPOON_MAX) return spoons(q);
    return weight(q, e.u);
  }
  const g = e.u === 'g' ? q : q * d, ml = e.u === 'ml' ? q : q / d;
  if (mode === 'g') return weight(g, 'g');
  if (mode === 'ml') return weight(ml, 'ml');
  return ml <= SPOON_MAX ? spoons(ml) : weight(q, e.u);
}
export const canConvert = e => e.u !== 'pc' && (!!e.def.d || e.u === 'ml');
export function label(e, k = 1) {
  const many = e.u === 'pc' && e.q * k > 1.01;
  return (many && e.def.pl ? e.def.pl : e.def.en);
}
// "1 tin" or "in 8 slices" in a note has to follow the servings too
export function noteFor(note, k) {
  if (!note || Math.abs(k - 1) < 1e-6) return note;
  return note.replace(/\b(\d+|half a) (thick )?(tin|bottle|sachet|pot|slice|steak|portion|fillet)s?\b/g, (_, n, t, w) => { const v = (n === 'half a' ? .5 : +n) * k; return frac(v) + ' ' + (t || '') + w + (v > 1.01 ? 's' : ''); });
}
export const short = s => s.replace(/\s*\([^)]*\)/g, '').trim();
export const phrase = (e, k, mode) => { const a = amount(e, k, mode); return (a ? a + ' ' : '') + short(label(e, k)); };
export const noArticle = fr => fr.replace(/^(les|le|la)\s+/i, '').replace(/^l['’]/i, '');

export function stepParts(text, entries, k, mode) {
  const by = Object.fromEntries(entries.filter(e => e.id).map(e => [e.id, e])), out = []; let last = 0;
  for (const m of text.matchAll(/\{(\w+)\}/g)) {
    if (m.index > last) out.push({ t: text.slice(last, m.index) });
    out.push(by[m[1]] ? { t: phrase(by[m[1]], k, mode), e: by[m[1]] } : { t: m[1].replace(/_/g, ' ') });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ t: text.slice(last) });
  return out;
}

/* ---------- nutrition ---------- */
export function nutrition(r, entries) {
  const s = r.serves || 1;
  if (r.nutrition) { const n = r.nutrition; return { v: ['kcal', 'protein', 'carbs', 'fat', 'fibre', 'salt'].map(k => n[k] == null ? null : +n[k]), known: entries.length, total: entries.length, given: true }; }
  const t = [0, 0, 0, 0, 0, 0]; let known = 0, total = 0;
  for (const e of entries) {
    if (e.q == null) continue;
    total++;
    const g = grams(e);
    if (g == null || !e.def.n) continue;
    known++;
    for (let i = 0; i < 6; i++) t[i] += g * (e.def.ed ?? 1) * e.def.n[i] / 100;
  }
  return known ? { v: t.map(x => x / s), known, total } : null;
}

// Whole bakes, dips and full tins open at their own size. Everything else opens at your usual number of people.
export const isBatch = r => r.batch ?? (!!r.custom && ['dessert', 'apero'].includes(r.course));
export const defaultServes = (r, people) => people && !isBatch(r) ? people : r.serves;

export const totalTime = r => (r.prep || 0) + (r.cook || 0) + (r.rest || 0);
export const activeTime = r => (r.prep || 0) + (r.cook || 0);
export function mins(m) { if (m < 60) return m + ' min'; const h = Math.floor(m / 60), r = m % 60; return h + ' h' + (r ? ' ' + String(r).padStart(2, '0') : ''); }
export function thermostat(c) { const x = c / 30, f = Math.floor(x + 1e-9); return x - f < .17 ? 'th. ' + f : x - f > .84 ? 'th. ' + (f + 1) : 'th. ' + f + '-' + (f + 1); }

/* ---------- search and filters ---------- */
export function searchText(r, entries) { return norm([r.name, r.fr, r.blurb, COURSE_ONE[r.course], PROTEINS[r.protein], ...(r.equip || []), ...entries.flatMap(e => [e.def.en, e.def.pl, e.def.fr])].join(' ')); }
export function matches(r, f, st, text) {
  if (f.course && r.course !== f.course) return false;
  if (f.protein.length && !f.protein.includes(r.protein)) return false;
  if (f.veg && !r.veg) return false;
  if (f.local && !r.local) return false;
  if (f.time && totalTime(r) > f.time) return false;
  if (f.equip.length && !f.equip.every(x => (r.equip || []).includes(x))) return false;
  if (f.fav && !st.fav[r.id]) return false;
  if (f.made === 'yes' && !st.made[r.id]) return false;
  if (f.made === 'no' && st.made[r.id]) return false;
  if (f.stars && (st.rate[r.id] || 0) < f.stars) return false;
  if (f.q) { const t = text; if (!norm(f.q).split(' ').every(w => t.includes(w))) return false; }
  return true;
}

/* ---------- typing in ingredients by hand ---------- */
const ALIAS = {
  butter: 'butter', 'salted butter': 'butter_salted', milk: 'milk', 'creme fraiche': 'creme', cream: 'cream', eggs: 'egg', 'large eggs': 'egg', comte: 'comte', 'comte rape': 'comte', yoghurt: 'yogurt', yogurt: 'yogurt',
  flour: 'flour', 'all-purpose flour': 'flour', farine: 'flour', sugar: 'sugar', 'white sugar': 'sugar', sucre: 'sugar', salt: 'salt', 'sea salt': 'salt', sel: 'salt', pepper: 'pepper', poivre: 'pepper', chocolate: 'chocolate',
  oats: 'oats', almonds: 'almonds', walnuts: 'walnuts', mustard: 'mustard', moutarde: 'mustard', 'curry powder': 'curry', 'coconut milk': 'coconut_milk', rice: 'rice', chickpeas: 'chickpeas', 'red lentils': 'lentils', 'chopped tomatoes': 'tomatoes_tin', 'tinned tomatoes': 'tomatoes_tin',
  'tomato paste': 'tomato_paste', onions: 'onion', onion: 'onion', oignon: 'onion', oignons: 'onion', garlic: 'garlic', ail: 'garlic', shallots: 'shallot', carrots: 'carrot', potatoes: 'potato', potato: 'potato', 'pommes de terre': 'potato', tomatoes: 'tomato', courgettes: 'courgette', zucchini: 'courgette', aubergines: 'aubergine', eggplant: 'aubergine',
  mushrooms: 'mushrooms', parsley: 'parsley', persil: 'parsley', chives: 'chives', coriander: 'coriander', cilantro: 'coriander', ginger: 'ginger', lemons: 'lemon', apples: 'apple', salmon: 'salmon', 'salmon fillet': 'salmon', mussels: 'mussels', moules: 'mussels', prawns: 'prawns', shrimp: 'prawns', lardons: 'lardons', bacon: 'lardons', ham: 'ham', jambon: 'ham',
  'chicken thighs': 'chicken_thigh', beef: 'beef_stew', steak: 'steak', vanilla: 'vanilla_sugar', cinnamon: 'cinnamon', thyme: 'thyme', rosemary: 'rosemary', 'bay leaves': 'bay', capers: 'capers', honey: 'honey', miel: 'honey', water: 'water', eau: 'water', 'white wine': 'white_wine', 'red wine': 'red_wine', 'puff pastry': 'puff_pastry', 'shortcrust pastry': 'short_pastry', cherries: 'cherries', olives: 'olives', 'black olives': 'olives', paprika: 'paprika', cumin: 'cumin',
};
let index;
export function findIngredient(name, ING) {
  if (!index || index.src !== ING) {
    index = new Map(); index.src = ING;
    for (const [id, d] of Object.entries(ING)) for (const n of [d.en, d.pl, short(d.en), noArticle(d.fr), id.replace(/_/g, ' ')]) if (n && !index.has(norm(n))) index.set(norm(n), id);
    for (const [a, id] of Object.entries(ALIAS)) if (ING[id]) index.set(a, id);
  }
  return index.get(norm(name)) || null;
}
const UN = { g: ['g', 1], gr: ['g', 1], gram: ['g', 1], grams: ['g', 1], grammes: ['g', 1], kg: ['g', 1000], ml: ['ml', 1], cl: ['ml', 10], dl: ['ml', 100], l: ['ml', 1000], litre: ['ml', 1000], litres: ['ml', 1000],
  tbsp: ['ml', 15], tablespoon: ['ml', 15], tablespoons: ['ml', 15], 'c. à s.': ['ml', 15], 'càs': ['ml', 15], cas: ['ml', 15], tsp: ['ml', 5], teaspoon: ['ml', 5], teaspoons: ['ml', 5], 'c. à c.': ['ml', 5], 'càc': ['ml', 5], cac: ['ml', 5],
  clove: ['pc', 1], cloves: ['pc', 1], gousse: ['pc', 1], gousses: ['pc', 1] };
const VF = { '½': .5, '¼': .25, '¾': .75, '⅓': 1 / 3, '⅔': 2 / 3 };
export function parseLine(line, ING) {
  const s = line.trim().replace(/^[-•*]\s*/, ''); if (!s) return null;
  const units = Object.keys(UN).sort((a, b) => b.length - a.length).map(x => x.replace(/\./g, '\\.')).join('|');
  const m = s.match(new RegExp(`^(\\d+\\s+\\d+/\\d+|\\d+/\\d+|\\d+(?:[.,]\\d+)?\\s*[½¼¾⅓⅔]?|[½¼¾⅓⅔])\\s*(?:(${units})(?=\\s|$)\\s*)?(?:of\\s+|de\\s+|d['’])?(.+)$`, 'i'));
  let q = null, u = null, rest = s;
  if (m) {
    const n = m[1].trim(); let w = n.match(/^(\d+)\s+(\d+)\/(\d+)$/), f = n.match(/^(\d+)\/(\d+)$/);
    q = w ? +w[1] + w[2] / w[3] : f ? f[1] / f[2] : [...n].reduce((a, c) => a + (VF[c] || 0), 0) + (parseFloat(n.replace(',', '.')) || 0);
    if (!Number.isFinite(q)) q = null;
    if (m[2]) { const c = UN[m[2].toLowerCase()]; u = c[0]; q *= c[1]; }
    rest = m[3];
  }
  const cut = rest.search(/,\s/), name = (cut > 0 ? rest.slice(0, cut) : rest).trim(), note = cut > 0 ? rest.slice(cut + 1).trim() : '';
  const id = findIngredient(name, ING), def = id && ING[id];
  const o = { q, u: u || 'pc' }; if (note) o.note = note;
  const ok = def && (q == null || (o.u === 'g') || (o.u === 'pc' && def.pc) || (o.u === 'ml' && def.d));
  if (ok) o.i = id; else { o.en = name; if (def) o.fr = def.fr; }
  return o;
}
export function lineOf(e) {
  const n = short(e.def.en), q = e.q == null ? '' : e.u === 'pc' ? trim(e.q) + ' ' : trim(e.q) + ' ' + e.u + ' ';
  return q + n + (e.note ? ', ' + e.note : '');
}

/* ---------- importing recipes ---------- */
export const slug = s => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'recipe';
const num = (v, d, min = 0, max = 1e5) => { const n = +v; return v != null && v !== '' && Number.isFinite(n) && n >= min && n <= max ? n : d; };
const str = (v, max = 600) => v == null ? '' : String(v).slice(0, max).trim();
export function readImport(text, ING) {
  let t = String(text).trim(); const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i); if (fence) t = fence[1].trim();
  const a = t.search(/[[{]/); if (a > 0) t = t.slice(a);
  const z = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']')); if (z > 0) t = t.slice(0, z + 1);
  let d; try { d = JSON.parse(t); } catch { throw Error("That isn't complete recipe code. Copy the whole block from { to } and try again."); }
  const list = Array.isArray(d) ? d : d.recipes || [d];
  if (!Array.isArray(list) || !list.length) throw Error('No recipe found in there.');
  return list.map(r => clean(r, ING));
}
export function clean(r, ING) {
  if (!r || typeof r !== 'object') throw Error('One of the recipes is empty.');
  const name = str(r.name, 120); if (!name) throw Error('The recipe needs a name.');
  const need = (ok, m) => { if (!ok) throw Error(`“${name}”: ${m}`); };
  need(Array.isArray(r.ing) && r.ing.length, 'no ingredients found.'); need(Array.isArray(r.steps) && r.steps.length, 'no steps found.');
  const ing = r.ing.map(x => {
    if (typeof x === 'string') return parseLine(x, ING);
    if (Array.isArray(x)) x = { i: x[0], q: x[1], u: x[2], note: x[3] };
    if (!x || typeof x !== 'object') return null;
    const o = { q: x.q == null || x.q === '' ? null : num(x.q, null), u: ['g', 'ml', 'pc'].includes(x.u) ? x.u : 'pc' };
    if (x.note) o.note = str(x.note, 120);
    const known = x.i && Object.hasOwn(ING, x.i) && ING[x.i];
    if (known && (o.q == null || o.u === 'g' || (o.u === 'pc' && known.pc) || (o.u === 'ml' && known.d))) o.i = x.i;
    else { o.en = str(x.en || (known ? known.en : String(x.i || '').replace(/_/g, ' ')), 80); o.fr = str(x.fr || (known ? known.fr : ''), 80); if (!o.en) return null; }
    return o;
  }).filter(Boolean);
  need(ing.length, "I couldn't read the ingredients.");
  const steps = r.steps.map(s => typeof s === 'string' ? [str(s, 1500)] : Array.isArray(s) ? [str(s[0], 1500), num(s[1], 0, 0, 2880)] : s && typeof s === 'object' ? [str(s.text ?? s.t, 1500), num(s.min ?? s.m, 0, 0, 2880)] : ['']).filter(s => s[0]).map(s => s[1] ? s : [s[0]]);
  need(steps.length, "I couldn't read the steps.");
  const o = { id: 'my-' + slug(r.id ? String(r.id).replace(/^my-/, '') : name), custom: true, name, fr: str(r.fr, 120), course: COURSES[r.course] ? r.course : 'main', protein: PROTEINS[r.protein] ? r.protein : 'none', veg: !!r.veg, local: !!r.local,
    equip: (Array.isArray(r.equip) ? r.equip : []).filter(x => EQUIP[x]), prep: num(r.prep, 0, 0, 2880), cook: num(r.cook, 0, 0, 2880), rest: num(r.rest, 0, 0, 5760), serves: Math.max(1, Math.round(num(r.serves, 4, 1, 100))), blurb: str(r.blurb), history: str(r.history), tip: str(r.tip), ing, steps };
  if (r.yield) o.yield = str(r.yield, 60);
  for (const k of ['oven', 'airfryer']) if (r[k] && num(r[k].c, 0, 30, 300)) o[k] = { c: num(r[k].c, 180, 30, 300), ...(r[k].mode ? { mode: str(r[k].mode, 12) } : {}) };
  if (r.nutrition && typeof r.nutrition === 'object') { const n = {}; for (const k of ['kcal', 'protein', 'carbs', 'fat', 'fibre', 'salt']) if (num(r.nutrition[k], null) != null) n[k] = +r.nutrition[k]; if (n.kcal != null) o.nutrition = n; }
  if (/^https:\/\//.test(r.photo || '')) o.photo = str(r.photo, 1000);
  return o;
}
export function claudePrompt(ING) {
  return `Turn the recipe I give you (link, photo or text) into code for my cooking site. Reply with ONE JSON code block and nothing else.

Rules
- Metric and Celsius only. I have a gas hob, oven, XXL air fryer, blender, food processor, electric whisk and soup maker.
- Simple friendly English. I'm a beginner. Always give the French name of ingredients I can buy in France.
- "ing" lines are [id, quantity, unit, note] when the id is in the list below. If it isn't, use {"en":"","fr":"le/la ...","q":0,"u":"g","note":""}.
- unit is "g", "ml" or "pc" (pieces). Never cups or ounces.
- "steps" lines are ["text", minutes]. Leave minutes out if there's nothing to time. Write {id} in the text to show the amount and name of an ingredient from the list.
- course: ${Object.keys(COURSES).join(', ')}. protein: ${Object.keys(PROTEINS).join(', ')}. equip: ${Object.keys(EQUIP).join(', ')}.
- prep, cook and rest are minutes. "history" is one short true sentence, only if the dish is French. Leave it out otherwise.
- nutrition is per serving. Leave it out if every ingredient is in the list, the site works it out.

Example
{"name":"","fr":"","course":"main","protein":"chicken","veg":false,"equip":["hob"],"prep":10,"cook":20,"rest":0,"serves":4,"oven":{"c":180,"mode":"fan"},"blurb":"","history":"","tip":"","ing":[["butter",30,"g","soft"],{"en":"leek","fr":"le poireau","q":2,"u":"pc"}],"steps":[["Melt {butter} in a pan.",2]],"nutrition":{"kcal":0,"protein":0,"carbs":0,"fat":0,"fibre":0,"salt":0},"photo":"https://... (optional)"}

Ingredient ids: ${Object.entries(ING).map(([id, d]) => id + (d.pc ? '(pc)' : d.d ? '(g/ml)' : '(g)')).join(', ')}

Here's the recipe:
`;
}
