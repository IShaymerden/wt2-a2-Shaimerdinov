const { calculateDeposit } = require("../lib/calculator");
const { validateDeposit } = require("../lib/validate");
module.exports = (req, res, next) => {
  const values = req.query;
  if (!res.locals.api && !Object.keys(values).length)
    return res.render("calculator", {
      values: {
        initialAmount: 100000,
        monthlyTopUp: 10000,
        annualRate: 12,
        months: 12,
        capitalization: "monthly",
      },
      errors: {},
      result: null,
    });
  const checked = validateDeposit(values);
  if (!checked.ok) {
    Object.assign(res.locals, { formView: "calculator", values, result: null });
    return next(
      Object.assign(new Error("Check the calculator inputs."), {
        status: 400,
        errors: checked.errors,
      }),
    );
  }
  const result = calculateDeposit(checked.values);
  if (res.locals.api)
    return res.json({
      input: checked.values,
      result,
      calculatedAt: new Date().toISOString(),
    });
  res.render("calculator", { values, errors: {}, result });
};
