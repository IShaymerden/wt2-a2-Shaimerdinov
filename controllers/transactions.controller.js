const service = require("../services/transactions.service");
const missing = require("../middlewares/not-found");
exports.list = async (req, res) => {
  const filters = req.validated;
  filters.limit ||= res.locals.api ? 10 : 8;
  const { rows, total } = await service.list(filters);
  if (res.locals.api)
    return res.json({
      data: rows,
      meta: { page: filters.page, limit: filters.limit, total },
    });
  const link = (page) =>
    "/transactions?" + new URLSearchParams({ ...filters, page });
  res.render("transactions/list", {
    rows,
    total,
    filters,
    link,
    query: service.query,
    deleted: req.query.msg === "deleted",
  });
};
exports.show = (req, res) => {
  if (res.locals.api) return res.json(req.item);
  const notice =
    req.query.msg === "created"
      ? "Transaction created"
      : req.query.msg === "updated"
        ? "Transaction updated"
        : "";
  res.render("transactions/show", { item: req.item, notice });
};
exports.prepare = (req, res, next) => {
  const defaults = req.item || {
    type: "expense",
    currency: "KZT",
    account: "Main",
    date: service.today(),
  };
  const values = req.method === "POST" ? req.body || {} : defaults;
  Object.assign(res.locals, {
    formView: "transactions/form",
    item: req.item,
    values,
    schema: service.schema,
    errors: {},
  });
  next();
};
exports.form = (req, res) => res.render("transactions/form");
exports.save = async (req, res, next) => {
  const item = await service.save(req.validated, req.item?.id);
  if (!item) return missing(req, res, next);
  if (res.locals.api) {
    if (req.item) return res.json(item);
    return res
      .location("/api/transactions/" + item.id)
      .status(201)
      .json(item);
  }
  res.redirect(
    303,
    "/transactions/" + item.id + "?msg=" + (req.item ? "updated" : "created"),
  );
};
exports.remove = async (req, res, next) => {
  if (!(await service.remove(req.item.id))) return missing(req, res, next);
  if (res.locals.api) return res.status(204).end();
  res.redirect(303, "/transactions?msg=deleted");
};
