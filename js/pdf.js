// One recipe on one A4 page. Lays the page out at full size, and shrinks the type a little only if it doesn't fit.
import * as C from './core.js';
let ready;
const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(Error('PDF library missing')); document.head.append(s); });
const b64 = async u => { const r = await fetch(u); if (!r.ok) throw Error('Font missing'); const a = new Uint8Array(await r.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192)); return btoa(s); };
const prep = () => ready ||= Promise.all([window.jspdf ? 0 : script('vendor/jspdf.umd.min.js'), b64('fonts/figtree-400.ttf'), b64('fonts/figtree-700.ttf')]).catch(e => { ready = null; throw e; });
async function cover(src, w, h) {
  for (const u of src) try {
    const im = new Image(); if (/^https:/.test(u)) im.crossOrigin = 'anonymous'; im.src = u;
    await Promise.race([im.decode(), new Promise((_, no) => setTimeout(() => no(Error('slow')), 9000))]);
    const c = document.createElement('canvas'), k = 7; c.width = w * k; c.height = h * k;
    const s = Math.max(c.width / im.naturalWidth, c.height / im.naturalHeight), W = im.naturalWidth * s, H = im.naturalHeight * s, x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, (c.width - W) / 2, (c.height - H) / 2, W, H); return c.toDataURL('image/jpeg', .86);
  } catch { /* try the next source */ }
  return null;
}
// The embedded font covers French and English. Swap anything else for something it can draw.
const safe = s => String(s ?? '').replace(/[\u2010-\u2012]/g, '-').replace(/[^\u0020-\u007e\u00a0-\u00ff\u0152\u0153\u0178\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026\u20ac\u2153\u2154]/g, '');
export async function makePDF(r, entries, { serves, units, photos }) {
  const [, f4, f7] = await prep(), k = serves / r.serves, M = 13, PW = 210, PH = 297, W = PW - 2 * M;
  const iw = 62, ih = 46, pic = await cover(photos, iw, ih), n = C.nutrition(r, entries);
  const make = () => { const d = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true }); d.addFileToVFS('4.ttf', f4); d.addFont('4.ttf', 'F', 'normal'); d.addFileToVFS('7.ttf', f7); d.addFont('7.ttf', 'F', 'bold'); return d; };
  const draw = (d, z) => {
    let y = M; const mm = pt => pt * .3528;
    const ink = c => d.setTextColor(...c), INK = [20, 33, 43], MUT = [86, 101, 112], SEA = [11, 122, 104];
    const text = (s, x, w, pt, { bold, col = INK, lh = 1.32, right } = {}) => { d.setFont('F', bold ? 'bold' : 'normal'); d.setFontSize(pt); ink(col); const l = d.splitTextToSize(safe(s), w); l.forEach((t, i) => d.text(t, right ? x + w : x, y + mm(pt) * (.8 + i * lh), right ? { align: 'right' } : {})); return l.length * mm(pt) * lh; };
    const tw = pic ? W - iw - 7 : W, y0 = y;
    if (pic) d.addImage(pic, 'JPEG', PW - M - iw, y0, iw, ih);
    y += text(r.name, M, tw, 23 * z, { bold: true, lh: 1.1 }) + 1;
    if (r.fr && r.fr !== r.name) y += text(r.fr, M, tw, 12.5 * z, { col: SEA }) + .5;
    if (r.blurb) y += text(r.blurb, M, tw, 10 * z, { col: MUT }) + 1.5;
    const heat = [r.oven && `Oven ${r.oven.c}°C${r.oven.mode ? ' ' + r.oven.mode : ''} (${C.thermostat(r.oven.c)})`, r.airfryer && `Air fryer ${r.airfryer.c}°C`].filter(Boolean).join('  •  ');
    y += text([`Serves ${serves}${r.yield && k === 1 ? ' (' + r.yield + ')' : ''}`, r.prep && 'Prep ' + C.mins(r.prep), r.cook && 'Cook ' + C.mins(r.cook), r.rest && 'Rest ' + C.mins(r.rest), 'Total ' + C.mins(C.totalTime(r))].filter(Boolean).join('  •  '), M, tw, 10 * z, { bold: true }) + .5;
    if (heat) y += text(heat, M, tw, 10 * z, { bold: true, col: SEA });
    if (r.equip?.length) y += text('You need: ' + r.equip.map(x => C.EQUIP[x]).join(', '), M, tw, 9 * z, { col: MUT });
    y = Math.max(y, y0 + (pic ? ih : 0)) + 4;
    d.setDrawColor(255, 198, 41); d.setLineWidth(1); d.line(M, y, PW - M, y); y += 5;
    const top = y, lw = 66, gx = 8, rx = M + lw + gx, rw = W - lw - gx, aw = 24;
    y += text('Ingredients', M, lw, 13 * z, { bold: true }) + 1.5;
    for (const e of entries) {
      const a = C.amount(e, k, units), pt = 9.2 * z, start = y;
      const ah = a ? text(a, M, aw - 2, pt, { bold: true }) : 0;
      let h = text(C.label(e, k) + (e.note ? ', ' + C.noteFor(e.note, k) : ''), M + aw, lw - aw, pt); y += h;
      if (e.def.fr && e.id !== 'water') { h = text(e.def.fr, M + aw, lw - aw, 8 * z, { col: SEA }); y += h; }
      y = Math.max(y, start + ah) + 1.1 * z;
    }
    if (n && n.v[0] != null) {
      y += 2; y += text('Nutrition per serving (estimate)', M, lw, 10 * z, { bold: true }) + .8;
      ['Energy', 'Protein', 'Carbs', 'Fat', 'Fibre', 'Salt'].forEach((t, i) => { if (n.v[i] == null) return; text(i ? n.v[i].toFixed(i === 5 ? 1 : 0) + ' g' : Math.round(n.v[i]) + ' kcal', M, lw - 4, 8.8 * z, { bold: true, right: true }); y += text(t, M, 40, 8.8 * z); });
      if (n.known < n.total) y += text(`Covers ${n.known} of ${n.total} ingredients.`, M, lw, 7.6 * z, { col: MUT });
    }
    const left = y; y = top;
    y += text('Method', rx, rw, 13 * z, { bold: true }) + 1.5;
    r.steps.forEach((s, i) => { text(String(i + 1), rx, 6, 10.4 * z, { bold: true, col: SEA }); y += text(C.stepParts(s[0], entries, k, units).map(p => p.t).join(''), rx + 6.5, rw - 6.5, 10 * z) + 1.7 * z; });
    if (r.tip) { y += 1.5; y += text('Tip', rx, rw, 10 * z, { bold: true }); y += text(r.tip, rx, rw, 9.4 * z) + 1; }
    if (r.history) { y += 1.5; y += text('A bit of history', rx, rw, 10 * z, { bold: true }); y += text(r.history, rx, rw, 9.4 * z); }
    return Math.max(left, y);
  };
  let z = 1.24, d; do { z -= .04; d = make(); } while (draw(d, z) > PH - M - 4 && z > .4);
  d.setFont('F', 'normal'); d.setFontSize(7.5); d.setTextColor(120, 130, 138); d.text('La Popote', M, PH - 8);
  while (d.getNumberOfPages() > 1) d.deletePage(d.getNumberOfPages());
  d.setProperties({ title: r.name });
  return { blob: d.output('blob'), scale: z, fits: z > .4 };
}
