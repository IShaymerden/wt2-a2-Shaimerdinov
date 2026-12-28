const router = require("express").Router();
const { schema } = require("../services/transactions.service");
const validate = require("../middlewares/validate");
router.get("/", (req, res) => res.render("home"));
router.get("/about", (req, res) => res.render("about"));
const filters = {
  from: { type: "date", default: "" },
  to: { type: "date", default: "" },
  q: { type: "enum", values: schema.currency.values, default: "" },
  amount: { ...schema.amount, required: false, default: 10 },
};
router.get(
  "/finance",
  validate(filters, "query"),
  require("../controllers/finance.controller").overview,
);
module.exports = router;
