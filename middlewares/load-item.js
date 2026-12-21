const service = require("../services/transactions.service");
const missing = require("./not-found");
module.exports = async (req, res, next) => {
  req.item = await service.find(req.params.id);
  if (!req.item) return missing(req, res, next);
  next();
};
