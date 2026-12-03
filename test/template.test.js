// Dengan data awal, semua teks dan tabel hasil harus sama persis dengan template.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const JSZip = require('jszip');
const { pool } = require('../src/db');
const { loadReport } = require('../src/report');
const { buildPptx } = require('../src/pptx');
const texts = async buf => {
  const z = await JSZip.loadAsync(buf), out = {};
  for (const f of Object.keys(z.files).filter(f => /ppt\/(slides\/slide|charts\/chart)\d+\.xml$/.test(f))) {
    const s = await z.file(f).async('string');
    out[f] = f.includes('slides')
      ? (s.match(/<a:p>[\s\S]*?<\/a:p>|<a:p\/>/g) || []).map(p => (p.match(/<a:t>[^<]*/g) || []).map(t => t.slice(5)).join(''))
      : (s.match(/<c:v>[^<]*/g) || []).map(x => x.replace(/\.(\d)0{6,}\d*$/, '.$1'));
  }
  return out;
};
(async () => {
  const a = await texts(fs.readFileSync(path.join(__dirname, '../template/template.pptx')));
  const b = await texts(await buildPptx(await loadReport()));
  let diff = 0;
  for (const f in a) try { assert.deepStrictEqual(b[f], a[f]); } catch {
    diff++; console.log(f, a[f].map((x, i) => [x, b[f][i]]).filter(([x, y]) => x !== y).slice(0, 12));
  }
  console.log(Object.keys(a).length, 'bagian diperiksa,', diff, 'berbeda');
  await pool.end();
  process.exitCode = diff ? 1 : 0;
})();
