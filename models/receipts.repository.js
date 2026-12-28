const { pool } = require("../db/pool");
const fields =
  'id,transaction_id AS "transactionId",reference,created_at AS "createdAt"';
exports.list = async (id) =>
  (
    await pool.query(
      "SELECT " +
        fields +
        " FROM receipts WHERE transaction_id=$1 ORDER BY created_at",
      [id],
    )
  ).rows;
exports.create = async (id, reference) =>
  (
    await pool.query(
      "INSERT INTO receipts(transaction_id,reference) VALUES ($1,$2) RETURNING " +
        fields,
      [id, reference],
    )
  ).rows[0];
