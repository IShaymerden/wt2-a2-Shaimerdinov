const { pool } = require("./pool");
const path = require("node:path");
async function setup() {
  const { runner } = await import("node-pg-migrate");
  const dbClient = await pool.connect();
  try {
    await runner({
      dbClient,
      dir: path.join(__dirname, "migrations"),
      direction: "up",
      migrationsTable: "ledger_migrations",
    });
  } finally {
    dbClient.release();
  }
}
if (require.main === module)
  setup()
    .catch((err) => {
      console.error(err.message);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
module.exports = setup;
