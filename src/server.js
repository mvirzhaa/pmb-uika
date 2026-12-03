const crypto = require('crypto');
const express = require('express');
const session = require('express-session');
const PgStore = require('connect-pg-simple')(session);
const { pool, q, tx } = require('./db');
const init = require('./init-db');
const { getFile } = require('./output');
const v = require('./views');
const BASE = require('./base');
const { laporan } = require('./harian');

const { SESSION_SECRET, ADMIN_PASSWORD, ADMIN_USER = 'admin', PORT = 3000 } = process.env;
if (!SESSION_SECRET || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 10)
  throw new Error('Isi SESSION_SECRET dan ADMIN_PASSWORD (minimal 10 karakter).');

const server = express();
const app = express.Router();
server.use((req, res, next) => {
  const go = res.redirect.bind(res);
  res.redirect = u => go(BASE + u);
  next();
});
if (process.env.TRUST_PROXY) server.set('trust proxy', 1);
app.use(express.urlencoded({ extended: false, limit: '200kb', parameterLimit: 5000 }));

app.get('/', async (req, res, next) => {
  try {
    const [r] = await q(`SELECT waktu FROM log WHERE aksi <> 'Login' AND aksi NOT LIKE '%operator' ORDER BY id DESC LIMIT 1`);
    res.send(v.home(r && new Intl.DateTimeFormat('id-ID', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(r.waktu) + ' WIB'));
  } catch (e) { next(e); }
});
app.get('/laporan', async (req, res, next) => {
  try { res.send(await laporan(req.query)); } catch (e) { next(e); }
});
app.get('/unduh/:ext', async (req, res, next) => {
  if (!['html', 'pptx', 'pdf'].includes(req.params.ext)) return res.sendStatus(404);
  try { const f = await getFile(req.params.ext); res.download(f.file, f.name); } catch (e) { next(e); }
});

const admin = express.Router();
admin.use(session({
  store: new PgStore({ pool }), secret: SESSION_SECRET, resave: false, saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'strict', secure: process.env.COOKIE_SECURE === 'true', maxAge: 8 * 3600e3 },
}));
admin.use((req, res, next) => {
  req.session.csrf ||= crypto.randomBytes(24).toString('hex');
  if (req.method === 'POST' && req.body?._csrf !== req.session.csrf) return res.status(403).send('Sesi kedaluwarsa, muat ulang halaman.');
  next();
});

const fails = new Map();
const scrypt = require('util').promisify(crypto.scrypt);
const hash = async (pw, salt = crypto.randomBytes(16).toString('hex')) => `${salt}:${(await scrypt(String(pw), salt, 32)).toString('hex')}`;
const cocok = async (pw, stored) => same(await hash(pw, stored.split(':')[0]), stored);
const catat = (c, req, aksi, detail = '', who = req.session) =>
  c.query('INSERT INTO log(username,peran,aksi,detail) VALUES($1,$2,$3,$4)', [who.user, who.peran, aksi, detail]);
const same = (a, b) => crypto.timingSafeEqual(...[a, b].map(s => crypto.createHash('sha256').update(String(s)).digest()));
admin.get('/login', (req, res) => res.send(v.login(req.session.csrf)));
admin.post('/login', async (req, res, next) => {
  try {
    const f = fails.get(req.ip);
    const baru = f && Date.now() - f.t < 15 * 60e3;
    if (baru && f.n >= 5) return res.status(429).send(v.login(req.session.csrf, 'Terlalu banyak percobaan. Coba lagi 15 menit.'));
    const user = String(req.body.user || '').trim().toLowerCase(), pw = String(req.body.password || '');
    let who = null;
    if (user === ADMIN_USER.toLowerCase()) {
      if (same(pw, ADMIN_PASSWORD)) who = { user, peran: 'admin' };
    } else {
      const [u] = await q('SELECT * FROM pengguna WHERE username=$1 AND aktif', [user]);
      if (u && await cocok(pw, u.password)) who = { user, peran: 'operator', uid: u.id, tanda: u.password };
    }
    if (!who) {
      fails.set(req.ip, { n: baru ? f.n + 1 : 1, t: Date.now() });
      return res.status(401).send(v.login(req.session.csrf, 'Nama pengguna atau kata sandi salah.'));
    }
    fails.delete(req.ip);
    req.session.regenerate(async e => {
      if (e) return next(e);
      Object.assign(req.session, who);
      try { await catat(pool, req, 'Login'); res.redirect('/admin'); } catch (x) { next(x); }
    });
  } catch (e) { next(e); }
});
// Akun operator diperiksa di setiap permintaan, agar penonaktifan dan ganti sandi langsung berlaku.
admin.use(async (req, res, next) => {
  try {
    const s = req.session;
    if (s.peran === 'admin') return next();
    if (s.peran === 'operator' && (await q('SELECT 1 FROM pengguna WHERE id=$1 AND aktif AND password=$2', [s.uid, s.tanda])).length) return next();
    res.redirect('/admin/login');
  } catch (e) { next(e); }
});
admin.post('/logout', (req, res) => req.session.destroy(() => res.redirect('/')));
// Master data prodi, jalur, akun, dan log hanya untuk admin.
admin.use(['/jalur', '/prodi', '/pengguna', '/log'], (req, res, next) =>
  req.session.peran === 'admin' ? next() : res.status(403).send(v.page('Ditolak', '<p>Hanya admin yang boleh mengakses bagian ini.</p><p><a href="/admin">Kembali</a></p>')));

const flash = req => { const m = req.session.msg; delete req.session.msg; return m; };
class Pesan extends Error {}
const action = fn => async (req, res, next) => {
  try { await fn(req); req.session.msg = 'Tersimpan.'; }
  catch (e) {
    if (e instanceof Pesan) req.session.msg = e.message;
    else if (e.code === '23505') req.session.msg = 'Nama tersebut sudah ada.';
    else if (e.code === '23503') req.session.msg = 'Tidak bisa dihapus karena sudah memiliki data.';
    else return next(e);
  }
  res.redirect(/^\/(input|pengguna)/.test(req.path) ? '/admin' + req.path.replace(/\/(tambah|ubah)$/, '') : '/admin');
};
const int = (s, max = 100000) => { const n = Number(s); if (String(s).trim() === '' || !Number.isInteger(n) || n < 0 || n > max) throw new Pesan('Angka tidak valid.'); return n; };
const nama = s => { const t = String(s || '').trim(); if (!t || t.length > 80) throw new Pesan('Nama wajib diisi (maks. 80 karakter).'); return t; };

admin.get('/', async (req, res, next) => {
  try {
    const totals = Object.fromEntries((await q('SELECT tahun, sum(jumlah)::int t FROM nilai GROUP BY 1')).map(r => [r.tahun, r.t]));
    res.send(v.dashboard({
      csrf: req.session.csrf, msg: flash(req), totals, user: req.session.user, peran: req.session.peran,
      prodi: await q('SELECT p.*, f.kode FROM prodi p JOIN fakultas f ON f.id=p.fakultas_id ORDER BY f.urutan, p.urutan'),
      years: await q('SELECT * FROM tahun ORDER BY tahun DESC'),
      fak: await q('SELECT * FROM fakultas ORDER BY urutan'),
      jalur: await q('SELECT * FROM jalur ORDER BY jenis DESC, id'),
      ppg: Object.fromEntries((await q('SELECT * FROM ppg')).map(r => [r.tahun, r.jumlah])),
    }));
  } catch (e) { next(e); }
});

const row = async (c, sql, p) => { const r = (await c.query(sql, p)).rows[0]; if (!r) throw new Pesan('Data tidak ditemukan.'); return r; };
const status = t => (t ? 'terbit' : 'draf');

admin.post('/tahun/tambah', action(req => tx(async c => {
  const r = await row(c, 'INSERT INTO tahun(tahun) SELECT max(tahun)+1 FROM tahun RETURNING tahun');
  await catat(c, req, 'Tambah tahun', String(r.tahun));
})));
admin.post('/tahun/ubah', action(req => tx(async c => {
  const y = int(req.body.tahun, 3000), terbit = !!req.body.terbit, tgl = String(req.body.tanggal || '').trim().slice(0, 40);
  const lama = await row(c, 'SELECT * FROM tahun WHERE tahun=$1 FOR UPDATE', [y]);
  if (terbit && !(await c.query('SELECT 1 FROM nilai WHERE tahun=$1 AND jumlah>0 LIMIT 1', [y])).rowCount)
    throw new Pesan('Isi data tahun ini dahulu sebelum diterbitkan.');
  await c.query('UPDATE tahun SET tanggal_data=$2, terbit=$3 WHERE tahun=$1', [y, tgl, terbit]);
  if ((await c.query('SELECT 1 FROM tahun WHERE terbit')).rowCount < 10) throw new Pesan('Minimal 10 tahun harus tetap terbit.');
  if (lama.terbit !== terbit || lama.tanggal_data !== tgl)
    await catat(c, req, `Ubah tahun ${y}`, `status: ${status(lama.terbit)} → ${status(terbit)}; tanggal data: "${lama.tanggal_data}" → "${tgl}"`);
})));
admin.post('/ppg', action(req => tx(async c => {
  const y = int(req.body.tahun, 3000);
  const baru = req.body.jumlah === '' ? null : int(req.body.jumlah);
  const lama = (await c.query('SELECT jumlah FROM ppg WHERE tahun=$1 FOR UPDATE', [y])).rows[0]?.jumlah ?? null;
  if (lama === baru) return;
  if (baru === null) await c.query('DELETE FROM ppg WHERE tahun=$1', [y]);
  else await c.query('INSERT INTO ppg VALUES($1,$2) ON CONFLICT (tahun) DO UPDATE SET jumlah=$2', [y, baru]);
  await catat(c, req, `Ubah PPG ${y}`, `${lama ?? '–'} → ${baru ?? '–'}`);
})));

const kategori = s => { if (!['reguler', 'beasiswa'].includes(s)) throw new Pesan('Kategori tidak valid.'); return s; };
admin.post('/jalur/tambah', action(req => tx(async c => {
  if (!['S1', 'PASCA'].includes(req.body.jenis)) throw new Pesan('Jenjang tidak valid.');
  const n = nama(req.body.nama), k = kategori(req.body.kategori);
  await c.query('INSERT INTO jalur(nama,jenis,kategori) VALUES($1,$2,$3)', [n, req.body.jenis, k]);
  await catat(c, req, 'Tambah jalur', `${req.body.jenis}: ${n} (${k})`);
})));
admin.post('/jalur/ubah', action(req => tx(async c => {
  const id = int(req.body.id, 1e9), n = nama(req.body.nama), k = kategori(req.body.kategori);
  const l = await row(c, 'SELECT * FROM jalur WHERE id=$1 FOR UPDATE', [id]);
  if (l.nama === n && l.kategori === k) return;
  await c.query('UPDATE jalur SET nama=$2, kategori=$3 WHERE id=$1', [id, n, k]);
  await catat(c, req, 'Ubah jalur', `${l.nama} (${l.kategori}) → ${n} (${k})`);
})));
admin.post('/jalur/hapus', action(req => tx(async c => {
  const id = int(req.body.id, 1e9);
  const l = await row(c, 'SELECT * FROM jalur WHERE id=$1', [id]);
  await c.query('DELETE FROM nilai WHERE jalur_id=$1 AND jumlah=0', [id]);
  await c.query('DELETE FROM jalur WHERE id=$1', [id]);
  await catat(c, req, 'Hapus jalur', l.nama);
})));
admin.post('/prodi/tambah', action(req => tx(async c => {
  const f = int(req.body.fakultas, 1e9), n = nama(req.body.nama);
  const fak = await row(c, 'SELECT * FROM fakultas WHERE id=$1 FOR UPDATE', [f]);
  if ((await c.query('SELECT 1 FROM prodi WHERE fakultas_id=$1', [f])).rowCount >= 12) throw new Pesan('Maksimal 12 program studi per fakultas agar muat di slide.');
  if (fak.jenis === 'PASCA' && !/\bS[23]\b/.test(n)) throw new Pesan('Nama prodi Pascasarjana harus memuat S2 atau S3.');
  await c.query('INSERT INTO prodi(fakultas_id,nama,urutan) SELECT $1::int,$2,coalesce(max(urutan),0)+1 FROM prodi WHERE fakultas_id=$1::int', [f, n]);
  await catat(c, req, 'Tambah prodi', `${fak.kode}: ${n}`);
})));
admin.post('/prodi/ubah', action(req => tx(async c => {
  const id = int(req.body.id, 1e9), n = nama(req.body.nama);
  const l = await row(c, 'SELECT * FROM prodi WHERE id=$1 FOR UPDATE', [id]);
  if (l.nama === n) return;
  await c.query('UPDATE prodi SET nama=$2 WHERE id=$1', [id, n]);
  await catat(c, req, 'Ubah prodi', `${l.nama} → ${n}`);
})));
admin.post('/prodi/hapus', action(req => tx(async c => {
  const id = int(req.body.id, 1e9);
  const l = await row(c, 'SELECT * FROM prodi WHERE id=$1 FOR UPDATE', [id]);
  if ((await c.query('SELECT 1 FROM prodi WHERE fakultas_id=$1', [l.fakultas_id])).rowCount <= 2) throw new Pesan('Minimal 2 program studi per fakultas.');
  await c.query('DELETE FROM nilai WHERE prodi_id=$1 AND jumlah=0', [id]);
  await c.query('DELETE FROM prodi WHERE id=$1', [id]);
  await catat(c, req, 'Hapus prodi', l.nama);
})));

const sandi = s => { if (String(s || '').length < 10) throw new Pesan('Kata sandi minimal 10 karakter.'); return String(s); };
admin.get('/pengguna', async (req, res, next) => {
  try { res.send(v.pengguna({ csrf: req.session.csrf, msg: flash(req), list: await q('SELECT * FROM pengguna ORDER BY username') })); } catch (e) { next(e); }
});
admin.post('/pengguna/tambah', action(async req => {
  const u = String(req.body.username || '').trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,30}$/.test(u) || u === ADMIN_USER.toLowerCase()) throw new Pesan('Nama pengguna 3-30 karakter (huruf, angka, . _ -) dan bukan nama admin.');
  const h = await hash(sandi(req.body.password));
  await tx(async c => {
    await c.query('INSERT INTO pengguna(username,password) VALUES($1,$2)', [u, h]);
    await catat(c, req, 'Tambah operator', u);
  });
}));
admin.post('/pengguna/ubah', action(async req => {
  const id = int(req.body.id, 1e9), aktif = !!req.body.aktif;
  const h = req.body.password ? await hash(sandi(req.body.password)) : null;
  await tx(async c => {
    const l = await row(c, 'SELECT * FROM pengguna WHERE id=$1 FOR UPDATE', [id]);
    await c.query('UPDATE pengguna SET aktif=$2, password=coalesce($3,password) WHERE id=$1', [id, aktif, h]);
    const d = [l.aktif !== aktif && (aktif ? 'diaktifkan' : 'dinonaktifkan'), h && 'kata sandi diganti'].filter(Boolean);
    if (d.length) await catat(c, req, 'Ubah operator', `${l.username}: ${d.join(', ')}`);
  });
}));

const TGL = /^\d{4}-\d{2}-\d{2}$/;
admin.get('/log', async (req, res, next) => {
  try {
    const hariIni = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
    const ambil = (s, d) => (TGL.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s) ? s : d);
    const sampai = ambil(req.query.sampai, hariIni);
    const dari = ambil(req.query.dari, new Date(Date.parse(sampai) - 29 * 864e5).toISOString().slice(0, 10));
    const hal = Math.max(1, parseInt(req.query.hal, 10) || 1);
    const rows = await q(`SELECT username, peran, aksi, detail,
        to_char(waktu AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS hari, to_char(waktu AT TIME ZONE 'Asia/Jakarta', 'HH24:MI:SS') AS jam
      FROM log WHERE waktu >= ($1::date::timestamp AT TIME ZONE 'Asia/Jakarta') AND waktu < (($2::date + 1)::timestamp AT TIME ZONE 'Asia/Jakarta')
      ORDER BY id DESC LIMIT 101 OFFSET $3`, [dari, sampai, (hal - 1) * 100]);
    res.send(v.log({ rows: rows.slice(0, 100), lagi: rows.length > 100, dari, sampai, hal }));
  } catch (e) { next(e); }
});

async function inputData(req) {
  const tahun = Number(req.params.tahun) | 0, id = Number(req.params.fak) | 0;
  const [fak] = await q('SELECT * FROM fakultas WHERE id=$1', [id]);
  if (!fak || !(await q('SELECT 1 FROM tahun WHERE tahun=$1', [tahun])).length) return null;
  const prodi = await q('SELECT * FROM prodi WHERE fakultas_id=$1 ORDER BY urutan', [id]);
  const jalur = await q('SELECT * FROM jalur WHERE jenis=$1 ORDER BY id', [fak.jenis]);
  return { tahun, fak, prodi, jalur };
}
admin.get('/input/:tahun/:fak', async (req, res, next) => {
  try {
    const d = await inputData(req);
    if (!d) return res.sendStatus(404);
    const rows = await q('SELECT * FROM nilai WHERE tahun=$1', [d.tahun]);
    res.send(v.input({ ...d, csrf: req.session.csrf, msg: flash(req), val: Object.fromEntries(rows.map(r => [`${r.prodi_id}_${r.jalur_id}`, r.jumlah])) }));
  } catch (e) { next(e); }
});
admin.post('/input/:tahun/:fak', action(async req => {
  const d = await inputData(req);
  if (!d) throw new Pesan('Data tidak ditemukan.');
  await tx(async c => {
    await c.query('SELECT 1 FROM tahun WHERE tahun=$1 FOR UPDATE', [d.tahun]);
    const lama = Object.fromEntries((await c.query('SELECT * FROM nilai WHERE tahun=$1', [d.tahun])).rows.map(r => [`${r.prodi_id}_${r.jalur_id}`, r.jumlah]));
    const ubah = [];
    for (const p of d.prodi) for (const j of d.jalur) {
      const s = req.body[`n_${p.id}_${j.id}`];
      if (s === undefined) continue;
      const baru = s === '' ? 0 : int(s), dulu = lama[`${p.id}_${j.id}`] ?? 0;
      if (baru === dulu) continue;
      await c.query('INSERT INTO nilai VALUES($1,$2,$3,$4) ON CONFLICT (prodi_id,tahun,jalur_id) DO UPDATE SET jumlah=$4', [p.id, d.tahun, j.id, baru]);
      await c.query('INSERT INTO riwayat(tahun,prodi_id,jalur_id,prodi,jalur,lama,baru) VALUES($1,$2,$3,$4,$5,$6,$7)', [d.tahun, p.id, j.id, p.nama, j.nama, dulu, baru]);
      ubah.push(`${p.nama} / ${j.nama}: ${dulu} → ${baru}`);
    }
    if (ubah.length) await catat(c, req, `Ubah data ${d.fak.kode} ${d.tahun}`, ubah.join('\n'));
  });
}));
app.use('/admin', admin);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).send(v.page('Kesalahan', '<p>Terjadi kesalahan pada server. Silakan coba lagi.</p>'));
});

if (BASE) server.use(BASE, app);
server.use(app); // juga melayani bila reverse proxy sudah membuang prefiks
init().then(() => server.listen(PORT, () => console.log(`http://localhost:${PORT}`))).catch(e => { console.error(e); process.exit(1); });
