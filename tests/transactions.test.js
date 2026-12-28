const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const request = require("supertest");
const schema = "test_" + require("node:crypto").randomBytes(8).toString("hex");
process.env.PGOPTIONS = "-c search_path=" + schema + ",public";
const { pool } = require("../db/pool");
before(async () => {
  await pool.query("CREATE SCHEMA " + schema);
  assert.equal(
    (await pool.query("SELECT current_schema() AS name")).rows[0].name,
    schema,
  );
  for (const name of ["schema", "seed"])
    await pool.query(
      fs.readFileSync(path.join(__dirname, "../db/" + name + ".sql"), "utf8"),
    );
});
after(async () => {
  try {
    await pool.query("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
  } finally {
    await pool.end();
  }
});
const app = require("../app");
const client = request(app);
const api = "/api/transactions";
const base = "/transactions";
const sample = {
  type: "income",
  category: "Salary",
  currency: "KZT",
  date: "2025-04-01",
  amount: "100.15",
  note: "<script>alert(1)</script>",
};
test("both list endpoints reject invalid sort, order, enum and pagination", async () => {
  for (const suffix of [
    "sort=password",
    "order=",
    "order=reverse",
    "type=credit",
    "page=0",
    "limit=1.2",
    "q=x&q=y",
  ]) {
    await client
      .get(api + "?" + suffix)
      .expect(400)
      .expect("Content-Type", /json/);
    await client
      .get(base + "?" + suffix)
      .expect(400)
      .expect("Content-Type", /html/);
  }
});
test("case insensitive search and amount order", async () => {
  const { body } = await client
    .get(api + "?q=GrOcErIeS&type=expense&sort=amount&order=asc")
    .expect(200);
  assert.deepEqual(
    body.data.map((t) => t.amount),
    [8200, 8650],
  );
});
test("pagination preserves filters and order", async () => {
  const { text } = await client
    .get(base + "?type=income&limit=1&sort=amount&order=asc")
    .expect(200);
  assert.match(text, /type=income.*sort=amount.*order=asc.*page=2.*limit=1/);
});
test("loader returns a record or JSON NotFound", async () => {
  const { body } = await client.get(api).expect(200);
  const detail = await client.get(api + "/" + body.data[0].id).expect(200);
  assert.equal(detail.body.id, body.data[0].id);
  assert.equal(detail.body.receipts.length, 1);
  await client.get(api + "/bad").expect(400);
  for (const url of [
    api + "/00000000-0000-0000-0000-000000000001",
    "/api/unknown",
  ]) {
    const r = await client.get(url).expect(404);
    assert.equal(r.body.error, "NotFound");
  }
  await client.get("/missing").expect(404).expect("Content-Type", /html/);
});
test("validator reports all errors and preserves valid input", async () => {
  const r = await client
    .post(base)
    .type("form")
    .send({
      ...sample,
      amount: "1.234",
      date: "2026-02-30",
      currency: "XYZ",
      note: "Keep me",
    })
    .expect(400);
  for (const part of [
    "decimal places",
    "calendar date",
    "Choose a valid option",
    "Keep me",
  ])
    assert.ok(r.text.includes(part));
});
test("reject future dates and nonpositive amounts", async () => {
  const r = await client
    .post(base)
    .send({ ...sample, date: "2999-01-01", amount: 0 })
    .expect(400);
  assert.match(r.text, /Maximum is/);
  assert.match(r.text, /Minimum is/);
});
test("category conflict returns 409 on the form", async () => {
  const r = await client
    .post(base)
    .send({ ...sample, type: "expense" })
    .expect(409);
  assert.match(r.text, /Salary cannot be used for expense/);
});
test("create, escape script, edit, persist and delete", async () => {
  const created = await client.post(base).type("form").send(sample).expect(303);
  const url = created.headers.location.split("?")[0];
  const detail = await client.get(created.headers.location).expect(200);
  assert.match(detail.text, /Transaction created/);
  assert.ok(!detail.text.includes(sample.note));
  assert.ok(detail.text.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
  await client.get(url + "/edit").expect(200);
  await client
    .post(url)
    .send({ ...sample, amount: -4 })
    .expect(400);
  await client
    .post(url)
    .send({ ...sample, amount: 42 })
    .expect(303);
  const result = await client.get("/api" + url).expect(200);
  assert.equal(result.body.amount, 42);
  assert.equal(
    (
      await pool.query("SELECT amount FROM transactions WHERE id=$1", [
        result.body.id,
      ])
    ).rows[0].amount,
    "42.00",
  );
  await client
    .post(url + "/delete")
    .expect(303)
    .expect("Location", "/transactions?msg=deleted");
  await client.get(url).expect(404);
  await client.post(url + "/delete").expect(404);
});
test("A1 deposit API and HTML schedule", async () => {
  const input = {
    initialAmount: 1000,
    monthlyTopUp: 10,
    annualRate: 12,
    months: 2,
    capitalization: "monthly",
  };
  const { body } = await client.get("/api/calculate").query(input).expect(200);
  assert.equal(body.result.finalBalance, 1040.2);
  await client
    .get("/calculator")
    .query(input)
    .expect(200)
    .expect(/1,040.20/);
  await client.get("/api/calculate").expect(400);
  await client.get("/calculator?months=-1").expect(400);
});
test("API returns metadata and a bounded page", async () => {
  const all = await client.get(api).expect(200);
  const page = await client.get(api + "?page=2").expect(200);
  assert.deepEqual(all.body.meta, { page: 1, limit: 10, total: 12 });
  assert.equal(page.body.data.length, 2);
  await client.get(api + "?limit=51").expect(400);
});
test("concurrent inserts both survive the row locks", async () => {
  const responses = await Promise.all(
    [1, 2].map((i) =>
      client
        .post(base)
        .send({ ...sample, note: "queue " + i })
        .expect(303),
    ),
  );
  for (const response of responses) {
    const url = response.headers.location.split("?")[0];
    await client.get(url).expect(200);
    await client.post(url + "/delete").expect(303);
  }
});

const expense = {
  ...sample,
  type: "expense",
  category: "Dining",
  account: "Cash",
  amount: 50,
  note: "demo",
};
const balance = async (name) =>
  Number(
    (await pool.query("SELECT balance_kzt FROM accounts WHERE name=$1", [name]))
      .rows[0].balance_kzt,
  );
test("rollback after the account CHECK fails leaves no transaction", async () => {
  const start = await balance("Cash");
  const r = await client
    .post(api)
    .send({ ...expense, amount: start + 1, reference: "rollback" })
    .expect(400);
  assert.equal(r.body.message, "Insufficient account balance.");
  assert.equal(await balance("Cash"), start);
  assert.equal(
    (await pool.query("SELECT id FROM transactions WHERE reference='rollback'"))
      .rowCount,
    0,
  );
});
test("JSON CRUD, duplicate reference and changing accounts preserve balances", async () => {
  const start = await balance("Cash"),
    other = await balance("Main");
  const row = { ...expense, reference: "demo-ref" };
  const r = await client.post(api).send(row).expect(201);
  const url = r.headers.location;
  assert.equal(url, api + "/" + r.body.id);
  await client.post(api).send(row).expect(409);
  assert.equal(await balance("Cash"), start - 50);
  await client
    .put(url)
    .send({ ...row, amount: 70, account: "Main" })
    .expect(200);
  assert.equal(await balance("Cash"), start);
  assert.equal(await balance("Main"), other - 70);
  await client.delete(url).expect(204);
  assert.equal(await balance("Main"), other);
  await client.delete(url).expect(404);
});
test("linked receipts forbid deletion, including on HTML pages", async () => {
  const {
    headers: { location: url },
  } = await client.post(api).send(expense).expect(201);
  await client
    .post(url + "/receipts")
    .send({ reference: "CHK1" })
    .expect(201);
  assert.equal(
    (await client.get(url + "/receipts").expect(200)).body[0].reference,
    "CHK1",
  );
  assert.equal((await client.get(url).expect(200)).body.receipts.length, 1);
  await client.delete(url).expect(409);
  await client.post(url.slice(4) + "/delete").expect(409);
});
test("report respects inclusive dates and rejects reversed periods", async () => {
  const url = "/api/reports/categories";
  const r = await client
    .get(url + "?from=2026-12-18&to=2026-12-18")
    .expect(200);
  assert.equal(r.body[0].totalKzt, "8650.00");
  await client.get(url + "?from=2026-12-18&to=2026-12-17").expect(400);
});
test("provider cache reuses a rate with different amounts and enriches foreign purchases", async (t) => {
  process.env.EXCHANGE_BASE_URL = "https://example.invalid/rates";
  const fetchMock = t.mock.method(global, "fetch", async () =>
    Response.json({ result: "success", base_code: "USD", rates: { KZT: 500 } }),
  );
  await client.get("/api/external/rates?q=bad").expect(400);
  const r = await client.get("/api/external/rates?q=USD&amount=2").expect(200);
  assert.equal(r.body.amountKzt, "1000.00");
  const row = await client
    .post(api)
    .send({ ...expense, currency: "USD", amount: 3 })
    .expect(201);
  assert.equal(row.body.amountKzt, "1500.00");
  assert.equal(fetchMock.mock.callCount(), 1);
});
test("upstream missing, bad JSON, 5xx and timeout map to safe responses", async (t) => {
  const replies = [
    new Response("", { status: 404 }),
    new Response("bad"),
    new Response("", { status: 500 }),
  ];
  t.mock.method(global, "fetch", async () => {
    if (replies.length) return replies.shift();
    throw new DOMException("timeout", "TimeoutError");
  });
  for (const status of [404, 502, 502, 504])
    await client.get("/api/external/rates?q=EUR").expect(status);
});
