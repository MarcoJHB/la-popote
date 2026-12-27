// Everything personal lives in this browser: small stuff in localStorage, your photos in IndexedDB.
import { tidyDiary, tidyMeals, tidyTargets } from './nutri.js';
const KEY = 'popote.v1';
const fresh = () => ({ fav: {}, made: {}, rate: {}, serves: {}, units: 'spoons', people: 2, awake: true, list: [], custom: [], diary: {}, meals: [], targets: null });
const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
export function shape(d) {
  const s = fresh(); if (!isObj(d)) return s;
  for (const k of ['fav', 'made', 'rate', 'serves']) if (isObj(d[k])) s[k] = d[k];
  for (const k of ['list', 'custom']) if (Array.isArray(d[k])) s[k] = d[k].filter(isObj);
  s.diary = tidyDiary(d.diary); s.meals = tidyMeals(d.meals); s.targets = tidyTargets(d.targets);
  if (['spoons', 'ml', 'g'].includes(d.units)) s.units = d.units;
  if (Number.isInteger(d.people) && d.people >= 0 && d.people <= 20) s.people = d.people;
  if (typeof d.awake === 'boolean') s.awake = d.awake;
  return s;
}
export let S = fresh();
export function load() { try { S = shape(JSON.parse(localStorage.getItem(KEY))); } catch { S = fresh(); } }
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch { return false; } }
export function replace(d) { S = shape(d); return save(); }

let dbp;
const db = () => dbp ||= new Promise((ok, no) => { const r = indexedDB.open('popote', 1); r.onupgradeneeded = () => r.result.createObjectStore('photos'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (mode, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('photos', mode), q = f(t.objectStore('photos')); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); };
export const urls = new Map(); // recipe id -> object URL of your own photo
export async function loadPhotos() {
  try { const [k, v] = [await tx('readonly', s => s.getAllKeys()), await tx('readonly', s => s.getAll())]; k.forEach((id, i) => urls.set(id, URL.createObjectURL(toBlob(v[i])))); } catch { /* private mode: photos just won't persist */ }
}
// Stored as bytes, because older Safari versions lose Blobs kept in IndexedDB
const toBlob = v => v instanceof Blob ? v : new Blob([v.b], { type: v.t });
export async function setPhoto(id, blob) {
  await tx('readwrite', s => s.put({ b: blob.buf, t: blob.type }, id));
  if (urls.has(id)) URL.revokeObjectURL(urls.get(id));
  urls.set(id, URL.createObjectURL(new Blob([blob.buf], { type: blob.type })));
  navigator.storage?.persist?.().catch(() => {});
}
export async function delPhoto(id) { await tx('readwrite', s => s.delete(id)); if (urls.has(id)) URL.revokeObjectURL(urls.get(id)); urls.delete(id); }
export async function allPhotos() {
  const out = {};
  for (const [id, u] of urls) { const b = await (await fetch(u)).blob(); out[id] = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); }); }
  return out;
}
export async function restorePhotos(o) {
  for (const id of [...urls.keys()]) await delPhoto(id);
  for (const [id, d] of Object.entries(o || {})) if (/^data:image\/(jpeg|png|webp);base64,/.test(d)) { const b = Uint8Array.from(atob(d.split(',')[1]), c => c.charCodeAt(0)); await setPhoto(id, { buf: b.buffer, type: d.slice(5, d.indexOf(';')) }); }
}
// Phone photos are huge. 1600 px is plenty and keeps things quick.
export async function shrink(file, max = 1600) {
  const u = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = u; await im.decode();
    const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
    const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .85)); if (!b) throw Error('blank');
    return { buf: await b.arrayBuffer(), type: 'image/jpeg' };
  } finally { URL.revokeObjectURL(u); }
}
