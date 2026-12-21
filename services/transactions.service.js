const repo = require("../models/transactions.repository");
const { randomUUID } = require("node:crypto");
const groups = {
  income: ["Salary", "Freelance", "Gift"],
  expense: [
    "Groceries",
    "Dining",
    "Transport",
    "Housing",
    "Education",
    "Health",
  ],
  both: ["Other"],
};
const types = ["income", "expense"];
const currencies = Intl.supportedValuesOf("currency");
const sorts = ["date", "amount", "category", "createdAt"];
function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
const schema = {
  amount: {
    type: "number",
    required: true,
    min: 0.01,
    max: 999999999999.99,
    decimal: true,
  },
  type: { type: "enum", required: true, values: types },
  category: {
    type: "enum",
    required: true,
    values: Object.values(groups).flat(),
  },
  date: {
    type: "date",
    required: true,
    get max() {
      return today();
    },
  },
  currency: { type: "enum", required: true, values: currencies },
  note: { type: "string", max: 200 },
};
const query = {
  q: { type: "string", max: 200, default: "" },
  type: { type: "enum", values: types, default: "" },
  sort: { type: "enum", values: sorts, default: "date" },
  order: { type: "enum", values: ["asc", "desc"], default: "desc" },
  page: { type: "integer", min: 1, max: 1000000, default: 1 },
  limit: { type: "integer", min: 1, max: 100 },
};
async function list({ q, type, sort, order, page, limit }) {
  const rows = (await repo.read()).filter(
    (row) =>
      (!type || type === row.type) &&
      [row.note, row.category, row.type, row.currency, row.date].some((s) =>
        s.toLowerCase().includes(q.toLowerCase()),
      ),
  );
  rows.sort((a, b) => {
    const diff =
      sort === "amount" ? a.amount - b.amount : a[sort].localeCompare(b[sort]);
    return order === "asc" ? diff : -diff;
  });
  const start = (page - 1) * limit;
  return { rows: rows.slice(start, start + limit), total: rows.length };
}
async function find(id) {
  return (await repo.read()).find((row) => row.id === id);
}
function save(fields, id) {
  if (
    !groups[fields.type].includes(fields.category) &&
    !groups.both.includes(fields.category)
  ) {
    throw Object.assign(
      new Error(
        fields.category +
          " cannot be used for " +
          fields.type +
          ". Choose a matching category.",
      ),
      { code: "CATEGORY_MISMATCH" },
    );
  }
  return repo.change((rows) => {
    const now = new Date().toISOString();
    if (!id) {
      const item = {
        ...fields,
        id: randomUUID(),
        createdAt: now,
        updatedAt: now,
      };
      rows.push(item);
      return item;
    }
    const item = rows.find((row) => row.id === id);
    if (item) Object.assign(item, fields, { updatedAt: now });
    return item;
  });
}
function remove(id) {
  return repo.change((rows) => {
    const i = rows.findIndex((row) => row.id === id);
    return i === -1 ? null : rows.splice(i, 1)[0];
  });
}
module.exports = { schema, query, today, list, find, save, remove };
