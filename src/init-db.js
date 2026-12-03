const fs = require('fs');
const path = require('path');
const { pool, q, tx } = require('./db');
const read = f => fs.readFileSync(path.join(__dirname, '..', 'db', f), 'utf8');

async function init() {
  await pool.query(read('schema.sql'));
  if ((await q('SELECT 1 FROM fakultas LIMIT 1')).length) return;
  const seed = JSON.parse(read('seed.json'));
  await tx(async c => {
    const one = async (s, p) => (await c.query(s, p)).rows[0];
    const prodi = {}, jalur = {}, jenis = {};
    for (const [nama, j, k] of [['Reguler','S1','reguler'], ['Beasiswa KIP','S1','beasiswa'], ['Kerjasama','S1','reguler'],
      ['Beasiswa Lain','S1','beasiswa'], ['Februari','PASCA','reguler'], ['September','PASCA','reguler']])
      jalur[j + nama] = (await one('INSERT INTO jalur(nama,jenis,kategori) VALUES($1,$2,$3) RETURNING id', [nama, j, k])).id;
    for (const [i, f] of seed.fakultas.entries()) {
      const { id } = await one('INSERT INTO fakultas(kode,nama,jenis,urutan) VALUES($1,$2,$3,$4) RETURNING id', [f.kode, f.nama, f.jenis, i + 1]);
      jenis[f.kode] = f.jenis;
      for (const [n, nama] of f.prodi.entries())
        prodi[f.kode + nama] = (await one('INSERT INTO prodi(fakultas_id,nama,urutan) VALUES($1,$2,$3) RETURNING id', [id, nama, n + 1])).id;
    }
    for (let y = 2017; y <= 2026; y++)
      await c.query('INSERT INTO tahun VALUES($1,$2,true)', [y, y === 2026 ? '19 November 2026' : '']);
    for (const [kode, nama, y, j, v] of seed.nilai)
      await c.query('INSERT INTO nilai VALUES($1,$2,$3,$4)', [prodi[kode + nama], y, jalur[jenis[kode] + j], v]);
    for (const [y, v] of [[2024, 1329], [2025, 1879], [2026, 566]]) await c.query('INSERT INTO ppg VALUES($1,$2)', [y, v]);
  });
  console.log('Data awal 2017-2026 dimuat.');
}
module.exports = init;
if (require.main === module) init().then(() => pool.end());
