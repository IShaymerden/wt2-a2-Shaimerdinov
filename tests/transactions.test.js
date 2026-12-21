const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const request = require("supertest");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ledger-"));
const file = path.join(dir, "transactions.json");
process.env.TRANSACTIONS_FILE = file;
fs.copyFileSync(path.join(__dirname, "../data/transactions.json"), file);
after(() => fs.rmSync(dir, { recursive: true, force: true }));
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
    body.map((t) => t.amount),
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
  const detail = await client.get(api + "/" + body[0].id).expect(200);
  assert.deepEqual(detail.body, body[0]);
  for (const url of [api + "/missing", "/api/unknown"]) {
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
  assert.ok(
    JSON.parse(fs.readFileSync(file)).some(
      (t) => t.id === result.body.id && t.amount === 42,
    ),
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
test("API returns all rows by default and paginates on request", async () => {
  const all = await client.get(api).expect(200);
  const page = await client.get(api + "?page=2").expect(200);
  assert.deepEqual(page.body, all.body.slice(8, 16));
});
test("concurrent inserts both survive the repository write queue", async () => {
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
