// Mengisi template PPT asli dengan data, sehingga tata letak dan gaya tetap sama.
const fs = require('fs');
const path = require('path');
const JSZip = require('jszip');
const { DOMParser, XMLSerializer } = require('@xmldom/xmldom');
const { sum } = require('./report');
const { tambahSlide } = require('./prodibaru');

const TEMPLATE = path.join(__dirname, '..', 'template', 'template.pptx');
const WARNA = ['7A4FBF', '8C6D46', '4C9F9F', 'B23A48', '6B7A8F', 'A3B18A'];
const parse = s => new DOMParser().parseFromString(s, 'text/xml');
const ser = d => new XMLSerializer().serializeToString(d);
const all = (n, tag) => Array.from(n.getElementsByTagName(tag));
const kids = (n, tag) => Array.from(n.childNodes).filter(c => c.nodeName === tag);
const fmt = n => n.toLocaleString('id-ID');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function setPara(p, text) {
  const t = all(p, 'a:t');
  if (!t.length) return;
  t[0].textContent = text;
  t.slice(1).forEach(x => { x.textContent = ''; });
}
function setCell(tc, text) {
  const p = all(tc, 'a:p')[0];
  if (all(p, 'a:t').length) return setPara(p, String(text));
  if (text === '') return;
  const r = p.ownerDocument.createElement('a:r'), t = p.ownerDocument.createElement('a:t');
  t.textContent = String(text); r.appendChild(t);
  p.insertBefore(r, kids(p, 'a:endParaRPr')[0] || null);
}
function fillTable(tbl, data) {
  let rows = kids(tbl, 'a:tr');
  const height = sum(rows.map(r => +r.getAttribute('h')));
  const changed = rows.length !== data.length;
  while (rows.length < data.length) {
    tbl.insertBefore(rows[rows.length - 2].cloneNode(true), rows[rows.length - 1]);
    rows = kids(tbl, 'a:tr');
  }
  while (rows.length > data.length) { tbl.removeChild(rows[rows.length - 2]); rows = kids(tbl, 'a:tr'); }
  rows.forEach((tr, i) => {
    if (changed) tr.setAttribute('h', String(Math.floor(height / rows.length)));
    kids(tr, 'a:tc').forEach((tc, j) => setCell(tc, data[i][j]));
  });
}

function setTitles(doc, r) {
  const y = r.years, a = y[0], z = y[9];
  const sumber = a === 2017 && z === 2026 ? '2016–2021 dan 2022–2026' : `${a}–${y[4]} dan ${y[5]}–${z}`;
  const per = r.tanggal ? `Data ${z} per ${r.tanggal}` : `Data ${z}`;
  const rules = [
    [/2016–2021 dan 2022–2026/g, '\u0001'], [/Data 2026 per 19 November 2026/g, '\u0002'],
    [/2017 – 2026/g, `${a} – ${z}`], [/2017-2026/g, `${a}-${z}`], [/2018-2026/g, `${y[1]}-${z}`],
    [/2017-2021/g, `${a}-${y[4]}`], [/2022-2026/g, `${y[5]}-${z}`],
    [/\u0001/g, sumber], [/\u0002/g, per]];
  for (const sp of all(doc, 'p:sp')) for (const p of all(sp, 'a:p')) {
    const old = all(p, 'a:t').map(t => t.textContent).join('');
    const neu = rules.reduce((s, [re, to]) => s.replace(re, to), old);
    if (neu !== old) setPara(p, neu);
  }
}

// ---------- grafik ----------
function setCache(cache, values) {
  all(cache, 'c:pt').forEach(p => cache.removeChild(p));
  const d = cache.ownerDocument;
  const count = kids(cache, 'c:ptCount')[0];
  count.setAttribute('val', String(values.length));
  const after = count.nextSibling;
  values.forEach((v, i) => {
    if (v === null) return;
    const pt = d.createElement('c:pt'), c = d.createElement('c:v');
    pt.setAttribute('idx', String(i)); c.textContent = String(v); pt.appendChild(c);
    cache.insertBefore(pt, after);
  });
}
const col = i => String.fromCharCode(66 + i);
async function updateWorkbook(zip, chartPath, cats, series) {
  const rel = await zip.file(chartPath.replace('charts/', 'charts/_rels/') + '.rels').async('string');
  const target = 'ppt/' + rel.match(/Target="\.\.\/(embeddings\/[^"]+)"/)[1];
  const x = await JSZip.loadAsync(await zip.file(target).async('nodebuffer'));
  const str = (ref, s) => `<c r="${ref}" t="inlineStr"><is><t>${esc(s)}</t></is></c>`;
  const lines = [`<row r="1">${series.map((s, i) => str(col(i) + 1, s.nama)).join('')}</row>`,
    ...cats.map((c, r) => `<row r="${r + 2}">${str('A' + (r + 2), c)}${series.map((s, i) => `<c r="${col(i)}${r + 2}"><v>${s.v[r] ?? ''}</v></c>`).join('')}</row>`)];
  const sheet = await x.file('xl/worksheets/sheet1.xml').async('string');
  x.file('xl/worksheets/sheet1.xml', sheet.replace(/<dimension [^>]*\/>/, '')
    .replace(/<sheetData>[\s\S]*<\/sheetData>/, () => `<sheetData>${lines.join('')}</sheetData>`)
    .replace(/<tableParts[\s\S]*<\/tableParts>/, ''));
  zip.file(target, await x.generateAsync({ type: 'nodebuffer' }));
}
async function fillChart(zip, chartPath, cats, series) {
  const doc = parse(await zip.file(chartPath).async('string'));
  let els = all(doc, 'c:ser');
  // Prodi baru: tambah garis sebelum garis total.
  for (let n = 0; els.length < series.length; n++) {
    const total = els[els.length - 1], copy = els[els.length - 2].cloneNode(true);
    all(copy, 'a:srgbClr').filter(c => c.parentNode.parentNode.nodeName !== 'a:defRPr' && c.getAttribute('val') !== 'FFFFFF')
      .forEach(c => c.setAttribute('val', WARNA[n % WARNA.length]));
    all(copy, 'c:dLbl').forEach(l => l.parentNode.removeChild(l));
    total.parentNode.insertBefore(copy, total);
    els = all(doc, 'c:ser');
  }
  els.forEach((el, i) => {
    const s = series[i];
    for (const tag of ['c:idx', 'c:order']) kids(el, tag)[0].setAttribute('val', String(i));
    const tx = kids(el, 'c:tx')[0], cat = kids(el, 'c:cat')[0], val = kids(el, 'c:val')[0];
    all(tx, 'c:f')[0].textContent = `Sheet1!$${col(i)}$1`;
    setCache(all(tx, 'c:strCache')[0], [s.nama]);
    setCache(all(cat, 'c:strCache')[0], cats);
    all(val, 'c:f')[0].textContent = `Sheet1!$${col(i)}$2:$${col(i)}$${cats.length + 1}`;
    setCache(all(val, 'c:numCache')[0], s.v);
    if (s.tanda) kids(el, 'c:dPt').forEach(pt => {
      const k = +kids(pt, 'c:idx')[0].getAttribute('val');
      all(pt, 'a:srgbClr')[0].setAttribute('val', s.v[k] < 0 ? 'EB6834' : '0F3D2E');
    });
  });
  // Lepas batas sumbu bila data baru melewatinya.
  const nilai = series.flatMap(s => s.v);
  for (const ax of all(doc, 'c:valAx')) {
    const max = all(ax, 'c:max')[0], min = all(ax, 'c:min')[0];
    if (max && Math.max(...nilai) > +max.getAttribute('val') * 0.97) {
      max.parentNode.removeChild(max);
      all(ax, 'c:majorUnit').forEach(m => m.parentNode.removeChild(m));
    }
    if (min && Math.min(...nilai) < +min.getAttribute('val')) min.parentNode.removeChild(min);
  }
  zip.file(chartPath, ser(doc));
  await updateWorkbook(zip, chartPath, cats, series);
}
async function chartsOf(zip, n, doc) {
  const rels = parse(await zip.file(`ppt/slides/_rels/slide${n}.xml.rels`).async('string'));
  const map = Object.fromEntries(all(rels, 'Relationship').map(r => [r.getAttribute('Id'), r.getAttribute('Target')]));
  return all(doc, 'c:chart').map(c => 'ppt/' + map[c.getAttribute('r:id')].replace('../', ''));
}

async function buildPptx(r) {
  const zip = await JSZip.loadAsync(fs.readFileSync(TEMPLATE));
  const years = r.years.map(String);
  const f = kode => r.faculties.find(x => x.kode === kode);
  const PRODI_SLIDE = { PASCA: 12, FKIP: 14, FH: 16, FEB: 18, FAI: 20, FTS: 22, FIKES: 24 };
  const TOTAL_NAMA = { PASCA: 'Total Pascasarjana' };

  const ringkas = (a, pisah) => {
    const part = x => x.slice(a, a + 5);
    const head = ['Kelompok', ...part(years)];
    const s1 = pisah ? [['S1 (6 fakultas) (Reguler)', ...part(r.reguler).map(fmt)], ['S1 (6 fakultas) (Beasiswa)', ...part(r.beasiswa).map(fmt)]]
      : [['S1 (6 fakultas)', ...part(r.s1).map(fmt)]];
    return [head, ...s1, ['Sekolah Pascasarjana (S2/S3)', ...part(r.pasca).map(fmt)], ['TOTAL', ...part(r.total).map(fmt)]];
  };
  const py = r.years.slice(4);
  const ppgTotal = sum(Object.entries(r.ppg).filter(([y]) => +y <= r.years[9]).map(([, v]) => v));
  const tables = {
    2: [ringkas(0, false)],
    3: [ringkas(5, false), [['Periode', ...py, 'Total'], ['Ganjil / September', ...py.map(y => (y in r.ppg ? fmt(r.ppg[y]) : '–')), fmt(ppgTotal)]]],
    4: [ringkas(0, true)],
    5: [ringkas(5, true)],
    8: [[['No.', 'Fakultas/SPs', ...years], ...r.faculties.map((x, i) => [i + 1, x.nama, ...x.v.map(fmt)]), ['', 'TOTAL', ...r.total.map(fmt)]]],
  };
  const charts = {
    6: [[years, [{ nama: 'Total', v: r.total }, { nama: 'S1 (6 fakultas)', v: r.s1 }, { nama: 'Sekolah Pascasarjana (S2/S3)', v: r.pasca }]]],
    7: [[years.slice(1), [{ nama: 'Pertumbuhan YoY (%)', tanda: true,
      v: r.total.slice(1).map((v, i) => (r.total[i] ? Math.round((v / r.total[i] - 1) * 1000) / 10 : 0)) }]]],
    9: [[years, r.faculties.map(x => ({ nama: x.nama, v: x.v }))]],
  };
  const labels = r.faculties.map(x => (x.kode === 'PASCA' ? 'Pascasarjana' : x.nama));
  [10, 11].forEach((n, k) => {
    charts[n] = [0, 1, 2, 3, 4].map(i => [labels, [{ nama: years[k * 5 + i], v: r.faculties.map(x => x.v[k * 5 + i]) }]]);
  });
  for (const [kode, n] of Object.entries(PRODI_SLIDE)) {
    const x = f(kode);
    tables[n] = [[['No.', 'Program Studi', ...years], ...x.prodi.map((p, i) => [i + 1, p.nama, ...p.v.map(fmt)]), ['', 'TOTAL', ...x.v.map(fmt)]]];
    charts[n + 1] = [[years, [...x.prodi, { nama: TOTAL_NAMA[kode] || `Total ${x.nama}`, v: x.v }]]];
  }

  for (let n = 1; n <= 25; n++) {
    const file = `ppt/slides/slide${n}.xml`;
    const doc = parse(await zip.file(file).async('string'));
    setTitles(doc, r);
    const tbl = all(doc, 'a:tbl');
    (tables[n] || []).forEach((data, i) => fillTable(tbl[i], data));
    // Tabel PPG: bila jendela tahun bergeser, samakan lebar kolom tahun agar angka tidak terpotong.
    if (n === 3 && r.years[9] !== 2026) {
      const cols = all(tbl[1], 'a:gridCol').slice(1);
      const w = Math.floor(sum(cols.map(c => +c.getAttribute('w'))) / cols.length);
      cols.forEach(c => c.setAttribute('w', String(w)));
    }
    if (n === 10 || n === 11) {
      const boxes = all(doc, 'p:sp').map(sp => all(sp, 'a:p')).filter(p => p.length === 2 && /^20\d\d$/.test(p[0].textContent.trim()));
      boxes.forEach((p, i) => { const k = (n - 10) * 5 + i; setPara(p[0], years[k]); setPara(p[1], fmt(r.total[k])); });
    }
    if (charts[n]) {
      const paths = await chartsOf(zip, n, doc);
      for (const [i, [cats, series]] of charts[n].entries()) await fillChart(zip, paths[i], cats, series);
    }
    zip.file(file, ser(doc));
  }
  await tambahSlide(zip, r, { parse, ser, all, kids, fmt, setPara, fillTable, fillChart, sum });
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
module.exports = { buildPptx };
