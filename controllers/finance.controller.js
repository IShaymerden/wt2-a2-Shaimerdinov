const service = require("../services/transactions.service");
const exchange = require("../services/exchange.client");
const receipts = require("../models/receipts.repository");
const accounts = require("../models/accounts.repository");
const categories = require("../models/categories.repository");
exports.listReceipts = async (req, res) =>
  res.json(await receipts.list(req.item.id));
exports.addReceipt = async (req, res) =>
  res
    .status(201)
    .json(await receipts.create(req.item.id, req.validated.reference));
exports.report = async (req, res) =>
  res.json(await service.report(req.validated));
exports.quote = async (req, res) =>
  res.json(await exchange.convert(req.validated.q, req.validated.amount));
exports.accounts = async (req, res) => res.json(await accounts.list());
exports.categories = async (req, res) => res.json(await categories.list());
exports.overview = async (req, res) => {
  const filters = req.validated;
  const report = await service.report(filters);
  const quote = filters.q
    ? await exchange.convert(filters.q, filters.amount)
    : null;
  res.render("finance", {
    accounts: await accounts.list(),
    report,
    filters,
    quote,
    codes: service.schema.currency.values,
  });
};
