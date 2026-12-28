const { pool } = require("../db/pool");
exports.list = async () =>
  (
    await pool.query(
      'SELECT id,name,balance_kzt::text AS "balanceKzt" FROM accounts ORDER BY name',
    )
  ).rows;
exports.lock = async (client, names) => {
  const rows = (
    await client.query(
      "SELECT id,name FROM accounts WHERE name=ANY($1::text[]) ORDER BY id FOR UPDATE",
      [names],
    )
  ).rows;
  return new Map(rows.map((r) => [r.name, r.id]));
};
exports.adjust = async (client, id, delta) =>
  client.query(
    "UPDATE accounts SET balance_kzt=balance_kzt+$2::numeric WHERE id=$1",
    [id, delta],
  );
