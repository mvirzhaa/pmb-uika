const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const BASE = require('./base');

const CSS = `
:root{--g:#0f3d2e;--g2:#165440;--gold:#c9a227;--bg:#f3f6f4;--card:#fff;--bd:#dce4df;--tx:#1b2420;--mut:#5b6b63;--red:#b42318;--red-bg:#fef3f2}
*{box-sizing:border-box}
body{font-family:Calibri,Carlito,'Segoe UI',system-ui,sans-serif;margin:0;color:var(--tx);background:var(--bg);border-top:5px solid var(--gold);font-size:15px;line-height:1.45}
main{max-width:1120px;margin:0 auto;padding:18px 20px 36px}
h1,h2,h3{color:var(--g);margin:0 0 10px;line-height:1.25}
h1{font-size:1.45rem}h2{font-size:1.12rem}h3{font-size:1rem}
a{color:var(--g);text-decoration:none}a:hover{text-decoration:underline}
.topbar{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid var(--bd)}
.brand{display:flex;align-items:center;gap:10px}
.brand-badge{background:var(--g);color:var(--gold);font-weight:700;font-size:.78rem;padding:4px 9px;border-radius:6px;letter-spacing:.5px}
.topbar-actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
.card{background:var(--card);border:1px solid var(--bd);border-radius:10px;padding:16px;margin-bottom:14px;box-shadow:0 1px 3px rgba(15,61,46,.05);overflow-x:auto}
.card-head{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px}
.card-head h2{margin:0}
table{border-collapse:collapse;width:100%;font-size:.93rem}
th{background:var(--g);color:#fff;font-weight:600;white-space:nowrap}
th,td{border-bottom:1px solid var(--bd);padding:7px 10px;text-align:left;vertical-align:middle}
tbody tr:nth-child(even){background:#fafcfb}
tbody tr:hover{background:#f1f6f3}
input,select,button,.btn{font:inherit;padding:6px 10px;border:1px solid #c2cec7;border-radius:6px;background:#fff;color:var(--tx)}
input:focus,select:focus{outline:2px solid rgba(15,61,46,.2);border-color:var(--g)}
button,.btn{background:var(--g);border-color:var(--g);color:#fff;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;font-weight:600;white-space:nowrap;transition:background .15s}
button:hover,.btn:hover{background:var(--g2);text-decoration:none}
.btn-out,button.btn-out{background:#fff;color:var(--g);border-color:#c2cec7}
.btn-out:hover,button.btn-out:hover{background:#eef3f0;border-color:var(--g)}
button.btn-del{background:var(--red-bg);color:var(--red);border-color:#fecdca;padding:5px 9px;font-size:.86rem}
button.btn-del:hover{background:#fee4e2}
.btn-sm,button.btn-sm{padding:5px 10px;font-size:.86rem}
input[type=number]{width:82px;text-align:right}
input[type=checkbox]{width:auto;margin:0 4px 0 0;accent-color:var(--g)}
form.inline{display:inline-flex;gap:6px;flex-wrap:wrap;align-items:center;margin:0}
.msg{background:#fff7e0;border:1px solid #f0d78c;color:#664d03;padding:9px 13px;border-radius:8px;margin-bottom:12px;font-weight:500}
.pill{display:inline-block;padding:2px 8px;border-radius:99px;font-size:.78rem;font-weight:600;background:#e8f1ec;color:var(--g)}
.pill-off{background:#f2f4f3;color:var(--mut)}
.fak-links{display:flex;flex-wrap:wrap;gap:4px}
.fak-links a{padding:2px 7px;border-radius:5px;background:#eef4f0;color:var(--g);font-size:.82rem;font-weight:600;border:1px solid #d4e2da}
.fak-links a:hover{background:var(--g);color:#fff;text-decoration:none}
nav.tabs{display:flex;gap:4px;border-bottom:2px solid var(--g);margin-bottom:16px}
nav.tabs a,nav.tabs button.tab-btn{flex:1;max-width:220px;text-align:center;padding:10px 14px;text-decoration:none;color:var(--g);font-weight:600;background:transparent;border:none;border-radius:8px 8px 0 0;cursor:pointer}
nav.tabs a:hover,nav.tabs button.tab-btn:hover{background:#e7efea}
nav.tabs a.on,nav.tabs button.tab-btn.on{background:var(--g);color:#fff}
.hero-wrap{max-width:860px;margin:24px auto 0}
.hero-head{text-align:center;margin-bottom:20px}
.hero-kicker{font-size:.82rem;font-weight:700;letter-spacing:1.2px;color:var(--mut);text-transform:uppercase;margin:0 0 6px}
.dl-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;margin-bottom:16px}
.dl-card{background:#fff;border:1px solid var(--bd);border-radius:10px;padding:18px;display:flex;flex-direction:column;justify-content:space-between;gap:12px;box-shadow:0 1px 3px rgba(15,61,46,.05);transition:transform .15s,border-color .15s}
.dl-card:hover{transform:translateY(-2px);border-color:var(--g)}
.dl-fmt{display:inline-block;font-size:.75rem;font-weight:700;padding:2px 8px;border-radius:5px;background:#eef4f0;color:var(--g);align-self:flex-start}
.dl-card h3{margin:0;font-size:1.1rem}
.dl-card p{margin:0;font-size:.88rem;color:var(--mut)}
.dl-card .btn{width:100%;padding:10px}
.meta-foot{text-align:center;color:var(--mut);font-size:.88rem}
.filter{display:flex;flex-wrap:wrap;gap:10px;align-items:end}
.filter label{display:flex;flex-direction:column;gap:4px;flex:1 1 140px;font-size:.85rem;font-weight:600;color:var(--mut)}
.filter select,.filter input{width:100%;color:var(--tx)}
.angka{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin-bottom:14px}
.angka .card{margin:0;text-align:center;padding:12px}
.angka b{display:block;font-size:1.55rem;color:var(--g);margin-top:2px}
.chart-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(380px,1fr));gap:16px}
.panel-hide{display:none}
.subnote{color:var(--mut);font-size:.88rem;margin:8px 0 0}
.sticky-th th{position:sticky;top:0;z-index:1}
small{color:var(--mut)}
@media(max-width:640px){main{padding:12px}.chart-grid{grid-template-columns:1fr}nav.tabs a,nav.tabs button.tab-btn{max-width:none;padding:9px 8px;font-size:.9rem}}
`;

const page = (title, body) => `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<style>${CSS}</style></head><body><main>${body}</main></body></html>`.replace(/(href|action)="\//g, `$1="${BASE}/`);

const tabs = aktif => `<div class="topbar"><div class="brand"><span class="brand-badge">UIKA BOGOR</span><b>Pusat Data PMB</b></div><a class="btn btn-out btn-sm" href="/admin">Kelola Data</a></div>
<nav class="tabs">${[['rekap', '/', 'Unduh Rekap'], ['harian', '/laporan', 'Laporan Harian']].map(([k, u, t]) => `<a href="${u}"${k === aktif ? ' class="on"' : ''}>${t}</a>`).join('')}</nav>`;

const home = diperbarui => page('Pusat Data PMB UIKA', `${tabs('rekap')}
<div class="hero-wrap">
  <div class="hero-head">
    <p class="hero-kicker">Universitas Ibn Khaldun Bogor</p>
    <h1>Perkembangan Mahasiswa Baru</h1>
    <p class="subnote">Pilih format dokumen rekapitulasi PMB yang ingin diunduh.</p>
  </div>
  <div class="dl-grid">
    <div class="dl-card"><div><span class="dl-fmt">HTML</span><h3 style="margin-top:8px">Tampilan Web</h3><p>Halaman interaktif siap baca dan cetak langsung dari browser.</p></div><a class="btn" href="/unduh/html">Unduh HTML</a></div>
    <div class="dl-card"><div><span class="dl-fmt">PPTX</span><h3 style="margin-top:8px">Presentasi</h3><p>Slide PowerPoint resmi dengan grafik dan tabel per fakultas.</p></div><a class="btn" href="/unduh/pptx">Unduh PPTX</a></div>
    <div class="dl-card"><div><span class="dl-fmt">PDF</span><h3 style="margin-top:8px">Dokumen PDF</h3><p>Berkas portabel siap cetak dan dibagikan untuk rapat pimpinan.</p></div><a class="btn" href="/unduh/pdf">Unduh PDF</a></div>
  </div>
  <p class="meta-foot">Data terakhir diperbarui: <b>${diperbarui ? esc(diperbarui) : 'belum ada pembaruan sejak pencatatan aktif'}</b></p>
</div>`);

const login = (csrf, msg) => page('Login Admin · PMB UIKA', `<div class="card" style="max-width:380px;margin:10vh auto;padding:24px">
  <p class="hero-kicker" style="margin-bottom:4px">Pusat Data PMB UIKA</p>
  <h2 style="margin-bottom:14px">Masuk Pengelola</h2>
  ${msg ? `<p class="msg">${esc(msg)}</p>` : ''}
  <form method="post" style="display:flex;flex-direction:column;gap:10px">
    <input type="hidden" name="_csrf" value="${csrf}">
    <input name="user" placeholder="Nama pengguna" autocomplete="username" required>
    <input name="password" type="password" placeholder="Kata sandi" autocomplete="current-password" required>
    <button style="margin-top:4px;padding:9px">Masuk</button>
  </form>
  <p class="subnote" style="text-align:center;margin-top:14px"><a href="/">← Kembali ke halaman publik</a></p>
</div>`);

function dashboard({ csrf, msg, years, fak, jalur, ppg, totals, prodi, user, peran }) {
  const admin = peran === 'admin';
  const form = (action, inner, cls = 'inline') => `<form class="${cls}" method="post" action="${action}"><input type="hidden" name="_csrf" value="${csrf}">${inner}</form>`;
  const kat = (j) => j.jenis === 'S1'
    ? `<select name="kategori">${['reguler', 'beasiswa'].map(k => `<option${k === j.kategori ? ' selected' : ''}>${k}</option>`).join('')}</select>`
    : '<input type="hidden" name="kategori" value="reguler"><span class="pill pill-off">periode</span>';
  const kodeList = [...new Set(prodi.map(p => p.kode))];

  return page('Kelola Data PMB', `
<div class="topbar">
  <div class="brand">
    <span class="brand-badge">ADMIN PMB</span>
    <div><h1 style="margin:0;font-size:1.2rem">Kelola Data PMB</h1><small>Masuk sebagai <b>${esc(user)}</b> (${peran})</small></div>
  </div>
  <div class="topbar-actions">
    ${admin ? '<a class="btn btn-out btn-sm" href="/admin/log">Log Perubahan</a><a class="btn btn-out btn-sm" href="/admin/pengguna">Akun Operator</a>' : ''}
    <a class="btn btn-out btn-sm" href="/">Halaman Publik</a>
    ${form('/admin/logout', '<button class="btn-out btn-sm">Keluar</button>')}
  </div>
</div>
${msg ? `<p class="msg">${esc(msg)}</p>` : ''}
${admin ? `<nav class="tabs" id="adm-tabs">
  <button type="button" class="tab-btn on" data-tab="tahun">Tahun &amp; Input (${years.length})</button>
  <button type="button" class="tab-btn" data-tab="jalur">Jalur PMB (${jalur.length})</button>
  <button type="button" class="tab-btn" data-tab="prodi">Program Studi (${prodi.length})</button>
</nav>` : ''}

<section id="panel-tahun" class="card">
  <div class="card-head">
    <div><h2>Data Tahun &amp; Input Fakultas</h2><p class="subnote" style="margin:2px 0 0">Dokumen memuat 10 tahun terbit terakhir. Tahun baru tampil setelah dicentang <b>terbit</b>.</p></div>
    ${form('/admin/tahun/tambah', '<button class="btn-sm">+ Tambah Tahun Berikutnya</button>')}
  </div>
  <table class="sticky-th">
    <tr><th>Tahun</th><th>Total</th><th>Input Data Fakultas</th><th>PPG</th><th>Tanggal Data &amp; Status</th></tr>
    ${years.map(y => `<tr>
      <td><b>${y.tahun}</b></td>
      <td><b>${(totals[y.tahun] || 0).toLocaleString('id-ID')}</b></td>
      <td><div class="fak-links">${fak.map(f => `<a href="/admin/input/${y.tahun}/${f.id}">${esc(f.kode)}</a>`).join('')}</div></td>
      <td>${form('/admin/ppg', `<input type="hidden" name="tahun" value="${y.tahun}"><input type="number" min="0" name="jumlah" value="${ppg[y.tahun] ?? ''}" placeholder="–"><button class="btn-sm">Simpan</button>`)}</td>
      <td>${form('/admin/tahun/ubah', `<input type="hidden" name="tahun" value="${y.tahun}"><input name="tanggal" value="${esc(y.tanggal_data)}" placeholder="19 November 2026" style="width:155px"><label style="display:inline-flex;align-items:center;font-size:.88rem"><input type="checkbox" name="terbit"${y.terbit ? ' checked' : ''}> terbit</label><button class="btn-sm">Simpan</button>`)}</td>
    </tr>`).join('')}
  </table>
</section>

${admin ? `
<section id="panel-jalur" class="card panel-hide">
  <div class="card-head">
    <h2>Jalur PMB</h2>
    ${form('/admin/jalur/tambah', '<input name="nama" placeholder="Nama jalur baru" required><select name="jenis"><option value="S1">S1</option><option value="PASCA">Pascasarjana</option></select><select name="kategori"><option>reguler</option><option>beasiswa</option></select><button class="btn-sm">+ Tambah Jalur</button>')}
  </div>
  <table>
    <tr><th>Jenjang</th><th>Nama &amp; Kategori</th><th style="width:90px">Hapus</th></tr>
    ${jalur.map(j => `<tr>
      <td><span class="pill">${j.jenis}</span></td>
      <td>${form('/admin/jalur/ubah', `<input type="hidden" name="id" value="${j.id}"><input name="nama" value="${esc(j.nama)}" required>${kat(j)}<button class="btn-sm">Simpan</button>`)}</td>
      <td>${form('/admin/jalur/hapus', `<input type="hidden" name="id" value="${j.id}"><button class="btn-del">Hapus</button>`)}</td>
    </tr>`).join('')}
  </table>
</section>

<section id="panel-prodi" class="card panel-hide">
  <div class="card-head">
    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
      <h2>Program Studi</h2>
      <select id="filter-fak" style="font-size:.88rem"><option value="">Semua Fakultas (${prodi.length})</option>${kodeList.map(k => `<option value="${esc(k)}">${esc(k)}</option>`).join('')}</select>
    </div>
    ${form('/admin/prodi/tambah', `<select name="fakultas">${fak.map(f => `<option value="${f.id}">${esc(f.nama)}</option>`).join('')}</select><input name="nama" placeholder="Nama prodi, sertakan (S2)/(S3) bila pasca" size="34" required><button class="btn-sm">+ Tambah Prodi</button>`)}
  </div>
  <table>
    <tr><th style="width:90px">Fakultas</th><th>Nama Program Studi</th><th style="width:90px">Hapus</th></tr>
    ${prodi.map(p => `<tr data-fak="${esc(p.kode)}">
      <td><span class="pill">${esc(p.kode)}</span></td>
      <td>${form('/admin/prodi/ubah', `<input type="hidden" name="id" value="${p.id}"><input name="nama" size="42" value="${esc(p.nama)}" required><button class="btn-sm">Simpan</button>`)}</td>
      <td>${form('/admin/prodi/hapus', `<input type="hidden" name="id" value="${p.id}"><button class="btn-del">Hapus</button>`)}</td>
    </tr>`).join('')}
  </table>
</section>

<script>
(function(){
  var btns = document.querySelectorAll('#adm-tabs [data-tab]');
  function show(t){
    btns.forEach(function(b){ b.classList.toggle('on', b.dataset.tab === t); });
    ['tahun','jalur','prodi'].forEach(function(k){
      var el = document.getElementById('panel-' + k);
      if (el) el.classList.toggle('panel-hide', k !== t);
    });
    try { sessionStorage.setItem('pmb_adm_tab', t); } catch(e){}
  }
  btns.forEach(function(b){ b.addEventListener('click', function(){ show(b.dataset.tab); }); });
  try {
    var saved = sessionStorage.getItem('pmb_adm_tab');
    if (saved && document.getElementById('panel-' + saved)) show(saved);
  } catch(e){}
  var f = document.getElementById('filter-fak');
  if (f) f.addEventListener('change', function(){
    document.querySelectorAll('#panel-prodi tr[data-fak]').forEach(function(r){
      r.style.display = !f.value || r.dataset.fak === f.value ? '' : 'none';
    });
  });
})();
</script>` : ''}
`);
}

const input = ({ csrf, msg, tahun, fak, prodi, jalur, val }) => page(`Input ${fak.nama} ${tahun}`, `
<div class="topbar">
  <div class="brand"><span class="brand-badge">${esc(fak.kode)} ${tahun}</span><h1 style="margin:0;font-size:1.25rem">${esc(fak.nama)}</h1></div>
  <a class="btn btn-out btn-sm" href="/admin">← Kembali ke Dasbor</a>
</div>
${msg ? `<p class="msg">${esc(msg)}</p>` : ''}
<form method="post" class="card">
  <input type="hidden" name="_csrf" value="${csrf}">
  <table class="sticky-th">
    <tr><th>Program Studi</th>${jalur.map(j => `<th style="text-align:right">${esc(j.nama)}</th>`).join('')}<th style="text-align:right">Total</th></tr>
    ${prodi.map(p => `<tr><td><b>${esc(p.nama)}</b></td>${jalur.map(j => `<td style="text-align:right"><input type="number" min="0" max="100000" step="1" name="n_${p.id}_${j.id}" value="${val[p.id + '_' + j.id] ?? 0}"></td>`).join('')}<td style="text-align:right"><b>${jalur.reduce((s, j) => s + (val[p.id + '_' + j.id] || 0), 0).toLocaleString('id-ID')}</b></td></tr>`).join('')}
  </table>
  <div style="margin-top:12px;display:flex;justify-content:flex-end"><button>Simpan Perubahan</button></div>
</form>`);

const pengguna = ({ csrf, msg, list }) => page('Akun Operator', `
<div class="topbar">
  <div class="brand"><span class="brand-badge">ADMIN PMB</span><h1 style="margin:0;font-size:1.25rem">Akun Operator</h1></div>
  <a class="btn btn-out btn-sm" href="/admin">← Kembali ke Dasbor</a>
</div>
${msg ? `<p class="msg">${esc(msg)}</p>` : ''}
<div class="card">
  <div class="card-head">
    <h2>Daftar Operator</h2>
    <form class="inline" method="post" action="/admin/pengguna/tambah"><input type="hidden" name="_csrf" value="${csrf}"><input name="username" placeholder="Nama pengguna baru" required><input type="password" name="password" placeholder="Kata sandi (min. 10)" minlength="10" autocomplete="new-password" required><button class="btn-sm">+ Tambah Operator</button></form>
  </div>
  <table>
    <tr><th>Nama Pengguna</th><th>Status &amp; Ganti Kata Sandi</th></tr>
    ${list.map(u => `<tr><td><b>${esc(u.username)}</b></td><td><form class="inline" method="post" action="/admin/pengguna/ubah"><input type="hidden" name="_csrf" value="${csrf}"><input type="hidden" name="id" value="${u.id}"><label style="display:inline-flex;align-items:center"><input type="checkbox" name="aktif"${u.aktif ? ' checked' : ''}> aktif</label><input type="password" name="password" placeholder="Sandi baru (opsional)" autocomplete="new-password"><button class="btn-sm">Simpan</button></form></td></tr>`).join('')}
  </table>
</div>`);

function log({ rows, lagi, dari, sampai, hal }) {
  const hari = [...new Set(rows.map(r => r.hari))];
  const link = (n, t) => `<a class="btn btn-out btn-sm" href="/admin/log?dari=${dari}&sampai=${sampai}&hal=${n}">${t}</a>`;
  const judul = h => new Intl.DateTimeFormat('id-ID', { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(h));
  return page('Log Perubahan', `
<div class="topbar">
  <div class="brand"><span class="brand-badge">AUDIT LOG</span><h1 style="margin:0;font-size:1.25rem">Log Perubahan</h1></div>
  <a class="btn btn-out btn-sm" href="/admin">← Kembali ke Dasbor</a>
</div>
<form class="card filter" style="margin-bottom:14px"><label>Dari <input type="date" name="dari" value="${dari}"></label><label>Sampai <input type="date" name="sampai" value="${sampai}"></label><button style="align-self:end">Tampilkan</button></form>
${hari.map(h => `<div class="card"><h2>${judul(h)}</h2><table><tr><th style="width:90px">Jam (WIB)</th><th style="width:160px">Pengguna</th><th style="width:200px">Aksi</th><th>Rincian (lama → baru)</th></tr>
${rows.filter(r => r.hari === h).map(r => `<tr><td>${r.jam}</td><td><b>${esc(r.username)}</b> <small>(${esc(r.peran)})</small></td><td>${esc(r.aksi)}</td><td style="white-space:pre-line">${esc(r.detail)}</td></tr>`).join('')}</table></div>`).join('') || '<div class="card"><p class="subnote" style="margin:0">Tidak ada catatan pada rentang tanggal ini.</p></div>'}
<div style="display:flex;gap:8px">${hal > 1 ? link(hal - 1, '← Lebih baru') : ''} ${lagi ? link(hal + 1, 'Lebih lama →') : ''}</div>`);
}

module.exports = { tabs, page, home, login, dashboard, input, pengguna, log, esc };
