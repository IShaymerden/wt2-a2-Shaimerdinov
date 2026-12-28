const { pool } = require("../db/pool");
exports.list = async () =>
  (await pool.query("SELECT id,name,kind FROM categories ORDER BY name")).rows;
exports.resolve = async (client, name, type) =>
  (
    await client.query(
      "SELECT id FROM categories WHERE name=$1 AND kind IN ($2,'both')",
      [name, type],
    )
  ).rows[0]?.id;
