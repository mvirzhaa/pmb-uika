// Laporan harian: total tiap tanggal dihitung mundur dari data sekarang dikurangi perubahan sesudahnya.
const { q } = require('./db');
const { page, esc, tabs } = require('./views');

const WIB = 'Asia/Jakarta';
const hariIni = () => new Intl.DateTimeFormat('en-CA', { timeZone: WIB }).format(new Date());
const geser = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
const valid = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
const tgl = (d, o = { day: 'numeric', month: 'short', year: 'numeric' }) => new Intl.DateTimeFormat('id-ID', { ...o, timeZone: 'UTC' }).format(new Date(d));
const num = n => n.toLocaleString('id-ID');
const selisih = n => (n > 0 ? '+' : '') + num(n);
const jumlah = (a, f) => a.reduce((s, x) => s + f(x), 0);

async function data(query) {
  const now = hariIni();
  const daftar = (await q('SELECT tahun FROM tahun ORDER BY tahun DESC')).map(r => r.tahun);
  const tahun = daftar.includes(+query.tahun) ? +query.tahun : daftar.find(t => t <= +now.slice(0, 4)) ?? daftar[0];
  const [{ awal }] = await q(`SELECT to_char(min(waktu) AT TIME ZONE '${WIB}', 'YYYY-MM-DD') AS awal
    FROM (SELECT waktu FROM log UNION ALL SELECT waktu FROM riwayat) x`);
  const mulai = awal && awal < now ? awal : now;
  const jepit = d => (d < mulai ? mulai : d > now ? now : d);
  const sampai = jepit(valid(query.sampai) ? query.sampai : now);
  let dari = jepit(valid(query.dari) ? query.dari : geser(sampai, -29));
  if (dari > sampai) dari = sampai;
  if (dari < geser(sampai, -1095)) dari = geser(sampai, -1095);
  const per = ['hari', 'minggu', 'bulan'].includes(query.per) ? query.per : 'hari';

  const semua = await q(`SELECT p.id, p.nama, f.kode, coalesce(sum(n.jumlah),0)::int AS kini
    FROM prodi p JOIN fakultas f ON f.id=p.fakultas_id LEFT JOIN nilai n ON n.prodi_id=p.id AND n.tahun=$1
    GROUP BY p.id, f.kode, f.urutan ORDER BY f.urutan, p.urutan`, [tahun]);
  const saring = String(query.saring || '');
  const prodi = semua.filter(p => !saring || saring === p.kode || saring === `p${p.id}`);
  const ids = new Set(prodi.map(p => p.id));
  const ubah = (await q(`SELECT to_char(r.waktu AT TIME ZONE '${WIB}', 'YYYY-MM-DD') AS hari, r.prodi_id, r.jalur_id,
      coalesce(j.nama, r.jalur) AS jalur, r.lama, r.baru
    FROM riwayat r LEFT JOIN jalur j ON j.id=r.jalur_id WHERE r.tahun=$1 ORDER BY r.id`, [tahun])).filter(r => ids.has(r.prodi_id));

  const dalam = ubah.filter(r => r.hari >= dari && r.hari <= sampai);
  const sesudah = (list, d) => jumlah(list.filter(r => r.hari > d), r => r.baru - r.lama);
  const kini = jumlah(prodi, p => p.kini);

  const periode = [];
  for (let d = dari; d <= sampai; d = geser(d, 1)) {
    const kunci = per === 'hari' ? d : per === 'bulan' ? d.slice(0, 7) : geser(d, -((new Date(d).getUTCDay() + 6) % 7));
    const akhir = periode[periode.length - 1];
    if (akhir?.kunci === kunci) akhir.ke = d; else periode.push({ kunci, dari: d, ke: d });
  }
  for (const p of periode) {
    p.total = kini - sesudah(ubah, p.ke);
    p.ubah = jumlah(dalam.filter(r => r.hari >= p.dari && r.hari <= p.ke), r => r.baru - r.lama);
    p.label = per === 'hari' ? tgl(p.ke, { day: 'numeric', month: 'short' }) : per === 'bulan' ? tgl(p.ke, { month: 'short', year: 'numeric' })
      : `${tgl(p.dari, { day: 'numeric', month: 'short' })} – ${tgl(p.ke, { day: 'numeric', month: 'short' })}`;
  }

  const rekap = prodi.map(p => {
    const milik = ubah.filter(r => r.prodi_id === p.id);
    const akhir = p.kini - sesudah(milik, sampai);
    const delta = jumlah(milik.filter(r => r.hari >= dari && r.hari <= sampai), r => r.baru - r.lama);
    return { ...p, awal: akhir - delta, delta, akhir };
  });

  // Rincian: beberapa koreksi pada hari, prodi, dan jalur yang sama digabung.
  const gabung = new Map();
  for (const r of dalam) {
    const k = `${r.hari}|${r.prodi_id}|${r.jalur_id}`;
    if (gabung.has(k)) gabung.get(k).baru = r.baru; else gabung.set(k, { ...r });
  }
  const rinci = [...gabung.values()].filter(r => r.baru !== r.lama).sort((a, b) => b.hari.localeCompare(a.hari) || a.prodi_id - b.prodi_id);
  return { tahun, daftar, mulai, now, dari, sampai, per, saring, semua, periode, rekap, rinci };
}

function grafik(judul, titik, nilai) {
  const W = 600, H = 280, L = 52, R = 24, T = 24, B = 34;
  let lo = Math.min(...nilai), hi = Math.max(...nilai);
  const jarak = Math.max(1, Math.ceil((hi - lo) / 8));
  lo -= jarak; hi += jarak;
  const x = i => (titik.length === 1 ? (L + W - R) / 2 : L + (i * (W - L - R)) / (titik.length - 1));
  const y = v => T + ((hi - v) * (H - T - B)) / (hi - lo);
  const garis = [0, 1, 2, 3, 4].map(i => Math.round(lo + ((hi - lo) * i) / 4));
  const lompat = Math.ceil(titik.length / 5);
  const n = titik.length;
  const tampil = i => (n - 1 - i) % lompat === 0;
  return `<h3>${judul}</h3><svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${judul}" font-size="13">
${[...new Set(garis)].map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#dde5e1"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" fill="#52514e">${num(v)}</text>`).join('')}
<polyline fill="none" stroke="#0f3d2e" stroke-width="2.5" points="${nilai.map((v, i) => `${x(i)},${y(v)}`).join(' ')}"/>
${nilai.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="${n > 60 ? 2 : 4}" fill="#c9a227"><title>${titik[i]}: ${num(v)}</title></circle>${tampil(i) ? `<text x="${x(i)}" y="${y(v) - 9}" text-anchor="middle" fill="#1e2323">${num(v)}</text><text x="${x(i)}" y="${H - 10}" text-anchor="${i === n - 1 && n > 1 ? 'end' : 'middle'}" fill="#52514e" font-size="11">${titik[i].split(' – ')[0]}</text>` : ''}`).join('')}</svg>`;
}

function tampilan(d) {
  const opsi = (v, t, s) => `<option value="${v}"${v === s ? ' selected' : ''}>${esc(t)}</option>`;
  const kode = [...new Set(d.semua.map(p => p.kode))];
  const label = d.periode.map(p => p.label);
  const nama = Object.fromEntries(d.semua.map(p => [p.id, p]));
  const awal = d.periode[0].total - d.periode[0].ubah, akhir = d.periode[d.periode.length - 1].total;
  const satuan = { hari: 'Harian', minggu: 'Mingguan', bulan: 'Bulanan' }[d.per];
  const hari = [...new Set(d.rinci.map(r => r.hari))];
  return page(`Laporan Harian PMB ${d.tahun}`, `${tabs('harian')}
<div class="card-head">
  <div><h1 style="margin:0">Laporan Harian PMB ${d.tahun}</h1><p class="subnote" style="margin:2px 0 0">Periode ${tgl(d.dari)} – ${tgl(d.sampai)} · Pencatatan dimulai ${tgl(d.mulai)} · PPG tidak termasuk</p></div>
</div>
<form class="card filter" action="/laporan">
<label>Tahun PMB <select name="tahun">${d.daftar.map(t => opsi(t, t, d.tahun)).join('')}</select></label>
<label>Dari <input type="date" name="dari" value="${d.dari}" min="${d.mulai}" max="${d.now}"></label>
<label>Sampai <input type="date" name="sampai" value="${d.sampai}" min="${d.mulai}" max="${d.now}"></label>
<label>Tampilan <select name="per">${opsi('hari', 'Hari ke hari', d.per)}${opsi('minggu', 'Minggu ke minggu', d.per)}${opsi('bulan', 'Bulan ke bulan', d.per)}</select></label>
<label>Fakultas / prodi <select name="saring">${opsi('', 'Semua', d.saring)}${kode.map(k => `<optgroup label="${esc(k)}">${opsi(k, 'Semua ' + k, d.saring)}${d.semua.filter(p => p.kode === k).map(p => opsi('p' + p.id, p.nama, d.saring)).join('')}</optgroup>`).join('')}</select></label>
<button>Tampilkan</button></form>
<div class="angka"><div class="card"><small>Awal periode</small><b>${num(awal)}</b></div><div class="card"><small>Perubahan</small><b>${selisih(akhir - awal)}</b></div><div class="card"><small>Akhir periode</small><b>${num(akhir)}</b></div></div>
<div class="card"><div class="chart-grid"><div>${grafik(`Perkembangan Total Mahasiswa Baru (${satuan})`, label, d.periode.map(p => p.total))}</div><div>${grafik(`Penambahan / Pengurangan (${satuan})`, label, d.periode.map(p => p.ubah))}</div></div></div>
<nav class="tabs" id="lap-tabs">
  <button type="button" class="tab-btn on" data-ltab="periode">Ringkasan Periode (${d.periode.length})</button>
  <button type="button" class="tab-btn" data-ltab="prodi">Rekap Prodi (${d.rekap.length})</button>
  <button type="button" class="tab-btn" data-ltab="rinci">Rincian Harian (${d.rinci.length})</button>
</nav>
<div id="lpanel-periode" class="card"><h2>Ringkasan per periode</h2><table><tr><th>Periode</th><th>Perubahan</th><th>Total</th></tr>
${[...d.periode].reverse().map(p => `<tr><td>${p.label}</td><td>${selisih(p.ubah)}</td><td><b>${num(p.total)}</b></td></tr>`).join('')}</table></div>
<div id="lpanel-prodi" class="card panel-hide"><h2>Rekap per program studi</h2><table><tr><th>Program studi</th><th>Awal</th><th>Ubah</th><th>Akhir</th></tr>
${d.rekap.map(p => `<tr><td><b>${esc(p.nama)}</b> <small>· ${esc(p.kode)}</small></td><td>${num(p.awal)}</td><td>${selisih(p.delta)}</td><td><b>${num(p.akhir)}</b></td></tr>`).join('')}</table></div>
<div id="lpanel-rinci" class="card panel-hide"><h2>Rincian perubahan harian</h2>${hari.map(h => `<h3 style="margin-top:12px">${tgl(h, { dateStyle: 'full' })}</h3><table><tr><th>Program studi / jalur</th><th>Lama → baru</th><th>Selisih</th></tr>
${d.rinci.filter(r => r.hari === h).map(r => `<tr><td><b>${esc(nama[r.prodi_id].nama)}</b> <small>· ${esc(nama[r.prodi_id].kode)} · ${esc(r.jalur)}</small></td><td>${num(r.lama)} → ${num(r.baru)}</td><td><b>${selisih(r.baru - r.lama)}</b></td></tr>`).join('')}</table>`).join('') || '<p class="subnote">Tidak ada perubahan data pada rentang ini.</p>'}</div>
<script>
(function(){
  var btns = document.querySelectorAll('#lap-tabs [data-ltab]');
  btns.forEach(function(b){
    b.addEventListener('click', function(){
      var t = b.dataset.ltab;
      btns.forEach(function(x){ x.classList.toggle('on', x.dataset.ltab === t); });
      ['periode','prodi','rinci'].forEach(function(k){
        var el = document.getElementById('lpanel-' + k);
        if (el) el.classList.toggle('panel-hide', k !== t);
      });
    });
  });
})();
</script>`);
}
module.exports = { laporan: async query => tampilan(await data(query)) };
