// Food diary maths. No DOM in here, tested by tools/test-core.mjs.
export const KEYS = ['kcal', 'protein', 'carbs', 'fat', 'fibre', 'salt'];
export const NAMES = ['Energy', 'Protein', 'Carbs', 'Fat', 'Fibre', 'Salt'];
export const SLOTS = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snacks' };
// EU reference intakes for an average adult, with 30 g fibre (Anses) and 5 g salt as the most (WHO)
export const REFERENCE = [2000, 50, 260, 70, 30, 5];
export const MIN_KCAL = 1200;
export const ACTIVITY = [['Mostly sitting', 1.4, .83], ['A bit active, 1 to 2 workouts a week', 1.55, 1], ['Active, 3 to 5 workouts a week', 1.7, 1.3], ['Very active, training most days', 1.9, 1.6]];

// Accepts 12.5 and 12,5. Empty is null, nonsense is NaN.
export function num(x) { const s = String(x ?? '').trim().replace(/\s/g, '').replace(',', '.'); return s === '' ? null : /^\d*\.?\d+$|^\d+\.$/.test(s) ? parseFloat(s) : NaN; }
export function readValues(get, max = 1e4) {
  const v = KEYS.map(k => num(get(k)));
  const bad = v.findIndex(x => x != null && (!Number.isFinite(x) || x > max));
  if (bad >= 0) throw Error(`Check the number for ${NAMES[bad].toLowerCase()}.`);
  return v;
}
// Labels in French shops are per 100 g, so convert those to one portion
export const perPortion = (v, basis, grams) => basis === '100' ? v.map(x => x == null ? null : x * grams / 100) : v;
export function totals(list) {
  const t = [0, 0, 0, 0, 0, 0], miss = [0, 0, 0, 0, 0, 0];
  for (const e of list) e.v.forEach((x, i) => { if (x == null) miss[i]++; else t[i] += x * e.q; });
  return { t, miss };
}
// Mifflin-St Jeor resting energy x activity = roughly what keeps your weight steady
export function targetsFor({ sex, age, height, weight, activity }) {
  const ok = (x, a, b) => Number.isFinite(x) && x >= a && x <= b;
  if (!ok(age, 18, 100)) throw Error('This formula is for adults, so the age has to be 18 or more.');
  if (!ok(height, 120, 230)) throw Error('Height should be in cm, for example 178.');
  if (!ok(weight, 35, 300)) throw Error('Weight should be in kg, for example 75.');
  const [, f, pk] = ACTIVITY[activity], rest = 10 * weight + 6.25 * height - 5 * age + (sex === 'f' ? -161 : 5);
  const kcal = Math.max(MIN_KCAL, Math.round(rest * f / 50) * 50), p = Math.round(pk * weight), fat = Math.round(kcal * .35 / 9);
  return [kcal, p, Math.max(0, Math.round((kcal - p * 4 - fat * 9) / 4)), fat, 30, 5];
}
export function checkTargets(v) {
  if (v.some(x => x == null)) throw Error('Fill in all six numbers.');
  if (v[0] < MIN_KCAL) throw Error(`Less than ${MIN_KCAL} kcal a day is something to do only with a doctor, so I can't set that.`);
  if (v.some((x, i) => x <= 0 || x > [8000, 500, 1200, 400, 150, 30][i])) throw Error('One of those numbers looks off.');
  return v;
}
export const show = (x, i) => i === 0 ? String(Math.round(x)) : i === 5 ? x.toFixed(1) : String(Math.round(x));
// Protein and fibre are "at least", salt is "at most", the rest is "around"
export function verdict(x, goal, i, past = false) {
  const u = i ? ' g' : ' kcal', d = goal - x;
  if (i === 5) return x <= goal ? { k: 'ok', t: `${show(d, i)} g left` } : { k: 'over', t: `${show(-d, i)} g over the limit` };
  if (i === 1 || i === 4) return x >= goal * .95 ? { k: 'ok', t: 'Enough' } : { k: 'low', t: `${show(d, i)}${u} ${past ? 'short' : 'to go'}` };
  if (Math.abs(d) <= goal * .1) return { k: 'ok', t: 'About right' };
  return d > 0 ? { k: 'low', t: `${show(d, i)}${u} ${past ? 'under' : 'to go'}` } : { k: 'over', t: `${show(-d, i)}${u} over` };
}
export const key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const shift = (k, n) => { const [y, m, d] = k.split('-').map(Number); return key(new Date(y, m - 1, d + n, 12)); };
export const week = (diary, end) => { const days = Array.from({ length: 7 }, (_, i) => shift(end, i - 6)).map(k => ({ k, l: diary[k] || [] })).map(x => ({ ...x, ...totals(x.l) })); const on = days.filter(d => d.l.length); return { days, on: on.length, avg: on.length ? on[0].t.map((_, i) => on.reduce((a, d) => a + d.t[i], 0) / on.length) : null }; };
export const slotNow = h => h < 11 ? 'breakfast' : h < 15 ? 'lunch' : h < 18 ? 'snack' : 'dinner';

// Keeps only sane data when loading a saved diary or a backup
const vals = v => Array.isArray(v) && v.length === 6 ? v.map(x => Number.isFinite(x) && x >= 0 && x < 1e5 ? x : null) : null;
export function tidyDiary(d) {
  const o = {}; if (!d || typeof d !== 'object' || Array.isArray(d)) return o;
  for (const [k, l] of Object.entries(d)) if (/^\d{4}-\d\d-\d\d$/.test(k) && Array.isArray(l)) {
    const x = l.filter(e => e && vals(e.v) && e.q > 0 && e.q <= 1e4 && e.id).map(e => ({ id: String(e.id), s: SLOTS[e.s] ? e.s : 'snack', t: String(e.t || 'Meal').slice(0, 120), q: +e.q, u: ['g', 'piece'].includes(e.u) ? e.u : 'portion', v: vals(e.v), ...(e.r ? { r: String(e.r) } : {}) }));
    if (x.length) o[k] = x;
  }
  return o;
}
export const tidyMeals = l => (Array.isArray(l) ? l : []).filter(m => m && m.id && m.name && vals(m.v)).map(m => ({ id: String(m.id), name: String(m.name).slice(0, 120), info: String(m.info || '').slice(0, 80), v: vals(m.v) }));
export const tidyTargets = t => { const v = vals(t); try { return v && checkTargets(v); } catch { return null; } };
