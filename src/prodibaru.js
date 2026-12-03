// Menambah 6 slide "prodi baru" (tabel + grafik untuk S1/D4, S2, S3) di akhir dokumen.
// Prodi baru = tahun pertama punya mahasiswa lebih dari 2018.
const BATAS = 2018;
const WARNA = ['2A78D6', 'EB6834', '1BAF7A', 'EDA100', 'E87BA4', '008300', '6250D6', '8C6D46', 'B23A48', '4C9F9F', '6B7A8F', 'A3B18A'];
const STRATA = [['S1', 'S1/D4'], ['S2', 'S2'], ['S3', 'S3']];
const strataDari = nama => (/\bS3\b/.test(nama) ? 'S3' : /\bS2\b/.test(nama) ? 'S2' : 'S1');

function pilih(r, strata) {
  return r.faculties.flatMap(f => f.prodi.map(p => ({ ...p, fak: f.kode })))
    .filter(p => strataDari(p.nama) === strata && p.mulai > BATAS && p.mulai <= r.years[9])
    .sort((a, b) => a.mulai - b.mulai);
}

async function tambahSlide(zip, r, h) {
  const { parse, ser, all, kids, fmt, setPara, fillTable, fillChart, sum } = h;
  const read = f => zip.file(f).async('string');
  let types = await read('[Content_Types].xml');
  let pres = await read('ppt/presentation.xml');
  let rels = await read('ppt/_rels/presentation.xml.rels');
  let nSlide = 25, nChart = 20, id = Math.max(...[...pres.matchAll(/<p:sldId id="(\d+)"/g)].map(m => +m[1]));

  async function salin(sumber, ubah) {
    const n = ++nSlide, file = `ppt/slides/slide${n}.xml`;
    let rel = await read(`ppt/slides/_rels/slide${sumber}.xml.rels`);
    let chart;
    const lama = rel.match(/charts\/(chart\d+)\.xml/);
    if (lama) {
      chart = `ppt/charts/chart${++nChart}.xml`;
      const cRel = await read(`ppt/charts/_rels/${lama[1]}.xml.rels`);
      const emb = cRel.match(/embeddings\/([^"]+)"/)[1];
      zip.file(chart, await read(`ppt/charts/${lama[1]}.xml`));
      zip.file(`ppt/embeddings/prodibaru${nChart}.xlsx`, await zip.file('ppt/embeddings/' + emb).async('nodebuffer'));
      zip.file(`ppt/charts/_rels/chart${nChart}.xml.rels`, cRel.replace(emb, `prodibaru${nChart}.xlsx`));
      rel = rel.replace(lama[0], `charts/chart${nChart}.xml`);
      types = types.replace('</Types>', `<Override PartName="/${chart}" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/></Types>`);
    }
    zip.file(`ppt/slides/_rels/slide${n}.xml.rels`, rel);
    const doc = parse(await read(file.replace(`slide${n}`, `slide${sumber}`)));
    await ubah(doc, chart);
    zip.file(file, ser(doc));
    types = types.replace('</Types>', `<Override PartName="/${file}" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/></Types>`);
    rels = rels.replace('</Relationships>', `<Relationship Id="rIdBaru${n}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${n}.xml"/></Relationships>`);
    pres = pres.replace('</p:sldIdLst>', `<p:sldId id="${++id}" r:id="rIdBaru${n}"/></p:sldIdLst>`);
  }
  const judul = (doc, teks) => {
    const sp = all(doc, 'p:sp').find(s => all(s, 'p:cNvPr')[0].getAttribute('name') === 'TextBox 6');
    const [p, ...sisa] = all(sp, 'a:p');
    setPara(p, teks);
    sisa.forEach(x => x.parentNode.removeChild(x));
  };

  for (const [kode, label] of STRATA) {
    const list = pilih(r, kode);
    const total = r.years.map((_, i) => sum(list.map(p => p.v[i])));
    // Tabel (disalin dari slide tabel FEB)
    await salin(18, async doc => {
      judul(doc, `Jumlah Mahasiswa Prodi Baru ${label} ${r.years[0]}-${r.years[9]}`);
      const tbl = all(doc, 'a:tbl')[0];
      fillTable(tbl, [['No.', 'Program Studi', ...r.years],
        ...list.map((p, i) => [i + 1, `${p.nama} – ${p.fak}`, ...p.v.map((v, k) => (r.years[k] < p.mulai ? '–' : fmt(v)))]),
        ['', list.length ? 'TOTAL' : 'Belum ada prodi baru', ...total.map(fmt)]]);
      // Nama prodi diberi ruang lebih; bila barisnya banyak, huruf diperkecil agar muat satu slide.
      const cols = all(tbl, 'a:gridCol');
      cols.forEach((c, i) => { if (i) c.setAttribute('w', String(+c.getAttribute('w') + (i === 1 ? 1200000 : -70000))); });
      const rows = kids(tbl, 'a:tr');
      if (rows.length > 9) for (const tag of ['a:rPr', 'a:endParaRPr']) all(tbl, tag).forEach(x => x.setAttribute('sz', '1200'));
      const tinggi = Math.min(420000, Math.floor(4300000 / rows.length));
      rows.forEach(tr => tr.setAttribute('h', String(tinggi)));
    });
    // Grafik (disalin dari slide grafik FEB)
    const awal = Math.max(0, Math.min(8, ...list.map(p => r.years.indexOf(Math.max(p.mulai, r.years[0])))));
    const cats = r.years.slice(awal).map(String);
    const series = list.map(p => ({ nama: p.nama, v: p.v.slice(awal).map((v, k) => (r.years[awal + k] < p.mulai ? null : v)) }));
    const pakaiTotal = list.length !== 1;
    if (pakaiTotal) series.push({ nama: `Total Prodi Baru ${label}`, v: total.slice(awal) });
    await salin(19, async (doc, chart) => {
      judul(doc, `Pertumbuhan Prodi Baru ${label} ${cats[0]}-${r.years[9]}`);
      const c = parse(await read(chart));
      const els = all(c, 'c:ser'), akhir = els[els.length - 1];
      const buang = el => el.parentNode.removeChild(el);
      els.slice(Math.max(0, series.length - (pakaiTotal ? 1 : 0)), -1).forEach(buang);
      if (!pakaiTotal) buang(akhir);
      zip.file(chart, ser(c));
      await fillChart(zip, chart, cats, series);
      // Warna berbeda tiap prodi; bila garisnya banyak, angka hanya ditampilkan pada total.
      const d = parse(await read(chart));
      all(d, 'c:ser').forEach((el, i) => {
        if (pakaiTotal && i === series.length - 1) return;
        for (const tag of ['c:spPr', 'c:marker']) for (const n of kids(el, tag))
          all(n, 'a:srgbClr').filter(x => x.getAttribute('val') !== 'FFFFFF').forEach(x => x.setAttribute('val', WARNA[i % WARNA.length]));
        if (series.length > 4) kids(el, 'c:dLbls').forEach(buang);
      });
      // Sumbu mengikuti data prodi baru, bukan batas dari grafik asal.
      for (const ax of all(d, 'c:valAx')) {
        for (const tag of ['c:max', 'c:majorUnit']) all(ax, tag).forEach(buang);
        all(ax, 'c:min').forEach(m => m.setAttribute('val', '0'));
      }
      zip.file(chart, ser(d));
    });
  }
  zip.file('[Content_Types].xml', types);
  zip.file('ppt/presentation.xml', pres);
  zip.file('ppt/_rels/presentation.xml.rels', rels);
}
module.exports = { tambahSlide, strataDari };
