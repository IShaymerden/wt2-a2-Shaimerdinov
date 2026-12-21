const router = require("express").Router();
router.get("/", require("../controllers/calculator.controller"));
module.exports = router;
