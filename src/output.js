const fs = require('fs/promises');
const path = require('path');
const os = require('os');
const { execFile } = require('child_process');
const { promisify } = require('util');
const { q } = require('./db');
const { loadReport } = require('./report');
const { buildPptx } = require('./pptx');
const run = promisify(execFile);

const CACHE = process.env.CACHE_DIR || path.join(os.tmpdir(), 'pmb-cache');
const NAME = 'Perkembangan Mahasiswa Baru';
let queue = Promise.resolve();

async function generate(dir) {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'pmb-'));
  try {
    const report = await loadReport();
    const pptx = path.join(tmp, 'laporan.pptx');
    await fs.writeFile(pptx, await buildPptx(report));
    await run(process.env.SOFFICE || 'soffice', [`-env:UserInstallation=file://${tmp}/profile`, '--headless',
      '--convert-to', 'pdf', '--outdir', tmp, pptx], { timeout: 180000 });
    await run('pdftoppm', ['-png', '-r', '144', path.join(tmp, 'laporan.pdf'), path.join(tmp, 'hal')], { timeout: 180000 });
    const pages = (await fs.readdir(tmp)).filter(f => /^hal-\d+\.png$/.test(f)).sort();
    const img = await Promise.all(pages.map(async (f, i) =>
      `<img alt="Slide ${i + 1}" src="data:image/png;base64,${(await fs.readFile(path.join(tmp, f))).toString('base64')}">`));
    const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${NAME} ${report.years[0]}-${report.years[9]}</title><style>body{margin:0;background:#333;padding:12px}img{display:block;width:100%;max-width:1280px;margin:0 auto 12px;background:#fff}
@media print{@page{size:13.333in 7.5in;margin:0}body{padding:0}img{margin:0;max-width:none;break-after:page}}</style></head><body>${img.join('\n')}</body></html>`;
    await fs.rm(CACHE, { recursive: true, force: true });
    await fs.mkdir(dir, { recursive: true });
    await fs.copyFile(pptx, path.join(dir, 'laporan.pptx'));
    await fs.copyFile(path.join(tmp, 'laporan.pdf'), path.join(dir, 'laporan.pdf'));
    await fs.writeFile(path.join(dir, 'laporan.html'), html);
  } finally { await fs.rm(tmp, { recursive: true, force: true }); }
}

// Dibuat sekali per versi data; permintaan bersamaan diantrekan.
function getFile(ext) {
  const job = queue.then(async () => {
    const [{ nomor }] = await q('SELECT nomor FROM versi');
    const dir = path.join(CACHE, 'slide31-v' + nomor);
    const file = path.join(dir, 'laporan.' + ext);
    await fs.access(file).catch(() => generate(dir));
    return { file, name: `${NAME}.${ext}` };
  });
  queue = job.catch(() => {});
  return job;
}
module.exports = { getFile };
