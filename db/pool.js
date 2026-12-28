require("dotenv").config({ quiet: true });
const { Pool } = require("pg");
if (!process.env.DATABASE_URL)
  throw new Error("Set DATABASE_URL in .env first");
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 5000,
});
pool.on("error", (err) => console.error("PostgreSQL pool:", err.message));
async function transaction(work) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
module.exports = { pool, transaction };
