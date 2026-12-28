const router = require("express").Router();
const c = require("../controllers/transactions.controller");
const finance = require("../controllers/finance.controller");
const validate = require("../middlewares/validate");
const load = require("../middlewares/load-item");
const { query, schema } = require("../services/transactions.service");
router.use((req, res, next) => {
  res.locals.api = true;
  next();
});
const submit = validate(schema);
router.get("/transactions", validate(query, "query"), c.list);
router.post("/transactions", submit, c.save);
router.get("/transactions/:id", load, c.show);
router.put("/transactions/:id", load, submit, c.save);
router.delete("/transactions/:id", load, c.remove);
router.get("/transactions/:id/receipts", load, finance.listReceipts);
router.post(
  "/transactions/:id/receipts",
  load,
  validate({ reference: { type: "string", required: true, max: 80 } }),
  finance.addReceipt,
);
router.get("/accounts", finance.accounts);
router.get("/categories", finance.categories);
router.get(
  "/reports/categories",
  validate({ from: { type: "date" }, to: { type: "date" } }, "query"),
  finance.report,
);
router.get(
  "/external/rates",
  validate(
    {
      q: { type: "enum", values: schema.currency.values, required: true },
      amount: { ...schema.amount, required: false, default: 1 },
    },
    "query",
  ),
  finance.quote,
);
router.get("/calculate", require("../controllers/calculator.controller"));
module.exports = router;
