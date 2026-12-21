function check(value, rule) {
  if (rule.type === "enum" && !rule.values.includes(value))
    return "Choose a valid option.";
  if (rule.type === "date") {
    const d = new Date(value);
    if (
      !/^\d{4}-\d\d-\d\d$/.test(value) ||
      value.startsWith("0000") ||
      isNaN(d) ||
      d.toISOString().slice(0, 10) !== value
    )
      return "Enter a valid calendar date.";
  }
  const numeric = ["number", "integer"].includes(rule.type);
  if (numeric) {
    if (!/^-?\d+(\.\d+)?$/.test(value) || !Number.isFinite(+value))
      return "Enter a number.";
    if (rule.type === "integer" && !Number.isSafeInteger(+value))
      return "Enter a whole number.";
    if (rule.decimal && (value.split(".")[1] || "").length > 2)
      return "Use at most two decimal places.";
  }
  const size = rule.type === "string" ? value.length : numeric ? +value : value;
  const unit = rule.type === "string" ? " characters" : "";
  if (size < rule.min) return "Minimum is " + rule.min + unit + ".";
  if (size > rule.max) return "Maximum is " + rule.max + unit + ".";
}
module.exports = function validate(schema, source = "body") {
  return (req, res, next) => {
    const raw = req[source] || {};
    const values = {},
      errors = {};
    for (const [key, rule] of Object.entries(schema)) {
      const input = raw[key];
      if (input !== undefined && !["string", "number"].includes(typeof input)) {
        errors[key] = "Supply one value.";
        continue;
      }
      if (rule.type === "string" && typeof input === "number") {
        errors[key] = "Enter text.";
        continue;
      }
      const value = String(input ?? "").trim();
      if (
        input === undefined ||
        (!value && (source === "body" || rule.default === ""))
      ) {
        if (rule.required) errors[key] = "This field is required.";
        else values[key] = rule.default ?? "";
        continue;
      }
      const error = check(value, rule);
      if (error) errors[key] = error;
      else
        values[key] = ["number", "integer"].includes(rule.type)
          ? Number(value)
          : value;
    }
    if (Object.keys(errors).length)
      return next(
        Object.assign(new Error("Check the highlighted fields."), {
          status: 400,
          errors,
        }),
      );
    req.validated = values;
    next();
  };
};
