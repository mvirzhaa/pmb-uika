const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const q = async (sql, p) => (await pool.query(sql, p)).rows;
async function tx(fn) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const r = await fn(c);
    await c.query('UPDATE versi SET nomor = nomor + 1');
    await c.query('COMMIT');
    return r;
  } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
}
module.exports = { pool, q, tx };
