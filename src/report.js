const { q } = require('./db');
const sum = a => a.reduce((x, y) => x + y, 0);

async function loadReport() {
  const terbit = await q('SELECT tahun, tanggal_data FROM tahun WHERE terbit ORDER BY tahun DESC LIMIT 10');
  if (terbit.length < 10) throw new Error('Minimal 10 tahun harus berstatus terbit.');
  terbit.reverse();
  const years = terbit.map(r => r.tahun);
  const fak = await q('SELECT * FROM fakultas ORDER BY urutan');
  const prodi = await q('SELECT * FROM prodi ORDER BY urutan, id');
  const rows = await q(`SELECT n.prodi_id, n.tahun, j.kategori, sum(n.jumlah)::int AS v
    FROM nilai n JOIN jalur j ON j.id = n.jalur_id WHERE n.tahun = ANY($1) GROUP BY 1,2,3`, [years]);
  const mulai = Object.fromEntries((await q('SELECT prodi_id, min(tahun) AS t FROM nilai WHERE jumlah > 0 GROUP BY 1')).map(r => [r.prodi_id, r.t]));
  const val = (pid, y, kat) => sum(rows.filter(r => r.prodi_id === pid && r.tahun === y && (!kat || r.kategori === kat)).map(r => r.v));
  const faculties = fak.map(f => {
    const list = prodi.filter(p => p.fakultas_id === f.id).map(p => ({ nama: p.nama, v: years.map(y => val(p.id, y)), id: p.id, mulai: mulai[p.id] }));
    return { ...f, prodi: list, v: years.map((_, i) => sum(list.map(p => p.v[i]))) };
  });
  const s1 = faculties.filter(f => f.jenis === 'S1');
  const byKat = kat => years.map(y => sum(s1.flatMap(f => f.prodi.map(p => val(p.id, y, kat)))));
  const pasca = faculties.find(f => f.jenis === 'PASCA').v;
  const s1Total = years.map((_, i) => sum(s1.map(f => f.v[i])));
  const ppg = Object.fromEntries((await q('SELECT * FROM ppg')).map(r => [r.tahun, r.jumlah]));
  return { years, tanggal: terbit[9].tanggal_data, faculties, reguler: byKat('reguler'), beasiswa: byKat('beasiswa'),
    s1: s1Total, pasca, total: years.map((_, i) => s1Total[i] + pasca[i]), ppg };
}
module.exports = { loadReport, sum };
