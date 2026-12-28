const { pool } = require("../db/pool");
const memory = new Map();
const ttl = 10 * 60 * 1000;
function failure(status, message) {
  return Object.assign(new Error(message), { status });
}
async function lookup(currency) {
  const base = process.env.EXCHANGE_BASE_URL?.replace(/\/+$/, "");
  if (!base) throw failure(502, "Exchange provider is not configured.");
  const key = base + "/" + currency;
  const entry = memory.get(key);
  if (entry && Date.now() - entry.time < ttl)
    return { ...entry.payload, cache: "memory" };
  const stored = (
    await pool.query(
      "SELECT payload,fetched_at FROM api_cache WHERE key=$1 AND fetched_at>now()-interval '10 minutes'",
      [key],
    )
  ).rows[0];
  if (stored) {
    memory.set(key, {
      payload: stored.payload,
      time: stored.fetched_at.getTime(),
    });
    return { ...stored.payload, cache: "postgres" };
  }
  let data;
  try {
    const response = await fetch(key, { signal: AbortSignal.timeout(5000) });
    if (response.status === 404) throw failure(404, "Currency not found.");
    if (!response.ok) throw failure(502, "Exchange provider unavailable.");
    data = await response.json();
  } catch (e) {
    if (e.name === "TimeoutError" || e.name === "AbortError")
      throw failure(504, "Exchange provider timed out.");
    if (e.status === 404) throw e;
    throw failure(502, "Exchange provider unavailable or invalid response.");
  }
  if (
    data?.["error-type"] === "unsupported-code" ||
    (data?.result === "success" && data.rates && data.rates.KZT === undefined)
  )
    throw failure(404, "No KZT rate found.");
  const rate = data?.rates?.KZT;
  if (
    data?.result !== "success" ||
    data.base_code !== currency ||
    !Number.isFinite(rate) ||
    rate <= 0
  )
    throw failure(502, "Invalid exchange data.");
  const payload = { currency, rateKzt: rate };
  await pool.query(
    `INSERT INTO api_cache(key,payload) VALUES ($1,$2)
 ON CONFLICT(key) DO UPDATE SET payload=excluded.payload,fetched_at=now()`,
    [key, payload],
  );
  memory.set(key, { payload, time: Date.now() });
  return { ...payload, cache: "miss" };
}
async function convert(currency, amount) {
  if (!/^[A-Z]{3}$/.test(currency) || !Number.isFinite(amount) || amount <= 0)
    throw failure(400, "Supply a currency and positive amount.");
  const quote =
    currency === "KZT"
      ? { currency, rateKzt: 1, cache: "local" }
      : await lookup(currency);
  const amountKzt = (
    await pool.query("SELECT round($1::numeric*$2::numeric,2)::text AS value", [
      amount,
      quote.rateKzt,
    ])
  ).rows[0].value;
  return { ...quote, amount, amountKzt };
}
module.exports = { convert };
