const repo = require("../models/transactions.repository");
const exchange = require("./exchange.client");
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
  account: {
    type: "enum",
    values: ["Main", "Cash", "Savings", "Travel", "Study"],
    default: "Main",
  },
  reference: { type: "string", max: 80 },
  note: { type: "string", max: 200 },
};
const query = {
  q: { type: "string", max: 200, default: "" },
  type: { type: "enum", values: types, default: "" },
  sort: { type: "enum", values: sorts, default: "date" },
  order: { type: "enum", values: ["asc", "desc"], default: "desc" },
  page: { type: "integer", min: 1, max: 1000000, default: 1 },
  limit: { type: "integer", min: 1, max: 50 },
};
async function save(fields, id) {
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
  const quote = await exchange.convert(fields.currency, fields.amount);
  return repo.save({ ...fields, amountKzt: quote.amountKzt }, id);
}
async function report(range) {
  if (range.from && range.to && range.from > range.to)
    throw Object.assign(new Error("Invalid date range."), { status: 400 });
  return repo.report(range);
}
module.exports = {
  schema,
  query,
  today,
  list: repo.list,
  find: repo.find,
  save,
  remove: repo.remove,
  report,
};
