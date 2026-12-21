const router = require("express").Router();
const c = require("../controllers/transactions.controller");
const validate = require("../middlewares/validate");
const { query } = require("../services/transactions.service");
router.use((req, res, next) => {
  res.locals.api = true;
  next();
});
router.get("/transactions", validate(query, "query"), c.list);
router.get("/transactions/:id", require("../middlewares/load-item"), c.show);
router.get("/calculate", require("../controllers/calculator.controller"));
module.exports = router;
