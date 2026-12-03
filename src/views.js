const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const BASE = require('./base');
const page = (title, body) => `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<style>*{box-sizing:border-box}body{font-family:Calibri,Carlito,system-ui,sans-serif;margin:0;color:#1e2323;background:#f6f8f7;border-top:8px solid #c9a227}
main{max-width:960px;margin:auto;padding:20px}h1,h2{color:#0f3d2e}.card{background:#fff;border:1px solid #dde5e1;border-radius:10px;padding:16px;margin-bottom:16px;overflow-x:auto}
table{border-collapse:collapse;width:100%}th{background:#0f3d2e;color:#fff}th,td{border:1px solid #dde5e1;padding:6px 8px;text-align:left}
input,select,button,.btn{font:inherit;padding:8px 10px;border:1px solid #bbc8c2;border-radius:6px}button,.btn{background:#0f3d2e;color:#fff;cursor:pointer;text-decoration:none;display:inline-block}
input[type=number]{width:84px}form.inline{display:inline-flex;gap:6px;flex-wrap:wrap;margin:2px 0}.msg{background:#fff4d6;padding:10px;border-radius:6px}
.hero{text-align:center;padding-top:9vh}nav{display:flex;border-bottom:2px solid #0f3d2e;margin-bottom:12px}nav a{flex:1;text-align:center;padding:12px;text-decoration:none;color:#0f3d2e;font-weight:bold}nav a.on{background:#0f3d2e;color:#fff;border-radius:8px 8px 0 0}.filter{display:flex;flex-wrap:wrap;gap:10px;align-items:end}.filter label{display:flex;flex-direction:column;flex:1 1 150px}.filter select,.filter input{width:100%}.angka{display:flex;gap:8px}.angka .card{flex:1;text-align:center}.angka b{display:block;font-size:1.6em;color:#0f3d2e}small{color:#667}.hero .btn{margin:6px;min-width:170px;padding:16px;font-weight:bold}</style></head><body><main>${body}</main></body></html>`.replace(/(href|action)="\//g, `$1="${BASE}/`);
const tabs = aktif => `<nav>${[['rekap', '/', 'Unduh Rekap'], ['harian', '/laporan', 'Laporan Harian']].map(([k, u, t]) => `<a href="${u}"${k === aktif ? ' class="on"' : ''}>${t}</a>`).join('')}</nav>`;

const home = diperbarui => page('Pusat Data PMB UIKA', `${tabs('rekap')}<div class="hero"><p>UNIVERSITAS IBN KHALDUN BOGOR</p><h1>Pusat Data PMB</h1>
<p>Unduh dokumen Perkembangan Mahasiswa Baru</p>
<a class="btn" href="/unduh/html">Unduh HTML</a><a class="btn" href="/unduh/pptx">Unduh PPTX</a><a class="btn" href="/unduh/pdf">Unduh PDF</a><p><small>Data terakhir diperbarui:<br><b>${diperbarui ? esc(diperbarui) : 'belum ada pembaruan sejak pencatatan aktif'}</b></small></p></div>`);

const login = (csrf, msg) => page('Login Admin', `<div class="card" style="max-width:360px;margin:12vh auto"><h2>Login Admin</h2>${msg ? `<p class="msg">${esc(msg)}</p>` : ''}
<form method="post"><input type="hidden" name="_csrf" value="${csrf}"><p><input name="user" placeholder="Nama pengguna" required></p>
<p><input name="password" type="password" placeholder="Kata sandi" required></p><button>Masuk</button></form></div>`);

function dashboard({ csrf, msg, years, fak, jalur, ppg, totals, prodi, user, peran }) {
  const admin = peran === 'admin';
  const form = (action, inner, cls = 'inline') => `<form class="${cls}" method="post" action="${action}"><input type="hidden" name="_csrf" value="${csrf}">${inner}</form>`;
  const kat = (j) => j.jenis === 'S1' ? `<select name="kategori">${['reguler', 'beasiswa'].map(k => `<option${k === j.kategori ? ' selected' : ''}>${k}</option>`).join('')}</select>` : '<input type="hidden" name="kategori" value="reguler">periode';
  return page('Kelola Data PMB', `<h1>Kelola Data PMB</h1><p>Masuk sebagai <b>${esc(user)}</b> (${peran})${admin ? ' · <a href="/admin/log">Log perubahan</a> · <a href="/admin/pengguna">Akun operator</a>' : ''}</p>${msg ? `<p class="msg">${esc(msg)}</p>` : ''}
<div class="card"><h2>Tahun</h2><table><tr><th>Tahun</th><th>Total</th><th>Input data</th><th>PPG</th><th>Tanggal data &amp; status</th></tr>
${years.map(y => `<tr><td><b>${y.tahun}</b></td><td>${totals[y.tahun] || 0}</td>
<td>${fak.map(f => `<a href="/admin/input/${y.tahun}/${f.id}">${esc(f.kode)}</a>`).join(' · ')}</td>
<td>${form('/admin/ppg', `<input type="hidden" name="tahun" value="${y.tahun}"><input type="number" min="0" name="jumlah" value="${ppg[y.tahun] ?? ''}"><button>Simpan</button>`)}</td>
<td>${form('/admin/tahun/ubah', `<input type="hidden" name="tahun" value="${y.tahun}"><input name="tanggal" value="${esc(y.tanggal_data)}" placeholder="19 November 2026"><label><input type="checkbox" name="terbit"${y.terbit ? ' checked' : ''}> terbit</label><button>Simpan</button>`)}</td></tr>`).join('')}</table>
<p>${form('/admin/tahun/tambah', '<button>+ Tambah tahun berikutnya</button>')}</p>
<p>Dokumen memuat 10 tahun terbit terakhir. Tahun baru tidak tampil sebelum dicentang <b>terbit</b>.</p></div>
${admin ? `<div class="card"><h2>Jalur PMB</h2><table><tr><th>Jenjang</th><th>Nama &amp; kategori</th></tr>
${jalur.map(j => `<tr><td>${j.jenis}</td><td>${form('/admin/jalur/ubah', `<input type="hidden" name="id" value="${j.id}"><input name="nama" value="${esc(j.nama)}" required>${kat(j)}<button>Simpan</button>`)} ${form('/admin/jalur/hapus', `<input type="hidden" name="id" value="${j.id}"><button>Hapus</button>`)}</td></tr>`).join('')}</table>
<p>${form('/admin/jalur/tambah', '<input name="nama" placeholder="Nama jalur baru" required><select name="jenis"><option value="S1">S1</option><option value="PASCA">Pascasarjana</option></select><select name="kategori"><option>reguler</option><option>beasiswa</option></select><button>+ Tambah jalur</button>')}</p></div>
<div class="card"><h2>Program studi</h2><table><tr><th>Fakultas</th><th>Nama program studi</th></tr>
${prodi.map(p => `<tr><td>${esc(p.kode)}</td><td>${form('/admin/prodi/ubah', `<input type="hidden" name="id" value="${p.id}"><input name="nama" size="40" value="${esc(p.nama)}" required><button>Simpan</button>`)} ${form('/admin/prodi/hapus', `<input type="hidden" name="id" value="${p.id}"><button>Hapus</button>`)}</td></tr>`).join('')}</table>
<p>${form('/admin/prodi/tambah', `<select name="fakultas">${fak.map(f => `<option value="${f.id}">${esc(f.nama)}</option>`).join('')}</select><input name="nama" placeholder="Nama prodi, sertakan (S2)/(S3) bila pascasarjana" size="44" required><button>+ Tambah</button>`)}</p></div>` : ''}
<p><a href="/" >Halaman depan</a></p>${form('/admin/logout', '<button>Keluar</button>')}`);
}

const input = ({ csrf, msg, tahun, fak, prodi, jalur, val }) => page(`Input ${fak.nama} ${tahun}`, `<p><a href="/admin">← Kembali</a></p><h1>${esc(fak.nama)} — ${tahun}</h1>${msg ? `<p class="msg">${esc(msg)}</p>` : ''}
<form method="post" class="card"><input type="hidden" name="_csrf" value="${csrf}"><table><tr><th>Program studi</th>${jalur.map(j => `<th>${esc(j.nama)}</th>`).join('')}<th>Total</th></tr>
${prodi.map(p => `<tr><td>${esc(p.nama)}</td>${jalur.map(j => `<td><input type="number" min="0" max="100000" step="1" name="n_${p.id}_${j.id}" value="${val[p.id + '_' + j.id] ?? 0}"></td>`).join('')}<td>${jalur.reduce((s, j) => s + (val[p.id + '_' + j.id] || 0), 0)}</td></tr>`).join('')}</table><p><button>Simpan</button></p></form>`);

const pengguna = ({ csrf, msg, list }) => page('Akun Operator', `<p><a href="/admin">← Kembali</a></p><h1>Akun Operator</h1>${msg ? `<p class="msg">${esc(msg)}</p>` : ''}
<div class="card"><table><tr><th>Nama pengguna</th><th>Status &amp; kata sandi</th></tr>
${list.map(u => `<tr><td>${esc(u.username)}</td><td><form class="inline" method="post" action="/admin/pengguna/ubah"><input type="hidden" name="_csrf" value="${csrf}"><input type="hidden" name="id" value="${u.id}"><label><input type="checkbox" name="aktif"${u.aktif ? ' checked' : ''}> aktif</label><input type="password" name="password" placeholder="Sandi baru (opsional)" autocomplete="new-password"><button>Simpan</button></form></td></tr>`).join('')}</table></div>
<div class="card"><h2>Tambah operator</h2><form class="inline" method="post" action="/admin/pengguna/tambah"><input type="hidden" name="_csrf" value="${csrf}"><input name="username" placeholder="Nama pengguna" required><input type="password" name="password" placeholder="Kata sandi (min. 10)" minlength="10" autocomplete="new-password" required><button>+ Tambah</button></form></div>`);

function log({ rows, lagi, dari, sampai, hal }) {
  const hari = [...new Set(rows.map(r => r.hari))];
  const link = (n, t) => `<a href="/admin/log?dari=${dari}&sampai=${sampai}&hal=${n}">${t}</a>`;
  const judul = h => new Intl.DateTimeFormat('id-ID', { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(h));
  return page('Log Perubahan', `<p><a href="/admin">← Kembali</a></p><h1>Log Perubahan</h1>
<form class="card inline"><label>Dari <input type="date" name="dari" value="${dari}"></label><label>Sampai <input type="date" name="sampai" value="${sampai}"></label><button>Tampilkan</button></form>
${hari.map(h => `<div class="card"><h2>${judul(h)}</h2><table><tr><th>Jam (WIB)</th><th>Pengguna</th><th>Aksi</th><th>Rincian (lama → baru)</th></tr>
${rows.filter(r => r.hari === h).map(r => `<tr><td>${r.jam}</td><td>${esc(r.username)} (${esc(r.peran)})</td><td>${esc(r.aksi)}</td><td style="white-space:pre-line">${esc(r.detail)}</td></tr>`).join('')}</table></div>`).join('') || '<p>Tidak ada catatan pada rentang ini.</p>'}
<p>${hal > 1 ? link(hal - 1, '← Lebih baru') : ''} ${lagi ? link(hal + 1, 'Lebih lama →') : ''}</p>`);
}

module.exports = { tabs, page, home, login, dashboard, input, pengguna, log, esc };
