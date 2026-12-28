module.exports = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  const conflict = err.code === "CATEGORY_MISMATCH";
  const dbErrors = {
    23001: [409, 'A receipt references this transaction.'],
    23505: [409, "This reference already exists.", "reference"],
    23503:
      req.method === "DELETE" || req.path.endsWith("/delete")
        ? [409, "A receipt references this transaction."]
        : [400, "Unknown related record."],
    23514: [
      400,
      err.constraint === "no_overdraft"
        ? "Insufficient account balance."
        : "Value violates a database constraint.",
      "amount",
    ],
    "22P02": [400, "Invalid ID or input format."],
    22003: [400, "Amount is outside the allowed range.", "amount"],
    22001: [400, "Text is too long."],
    23502: [400, "A required value is missing."],
  };
  const mapped = dbErrors[err.code];
  const status = mapped?.[0] ?? (conflict ? 409 : err.status || 500);
  if (mapped || status === 500) console.error(err.stack);
  const message =
    mapped?.[1] ??
    (status === 500
      ? "Internal server error."
      : err.type === "entity.parse.failed"
        ? "Invalid JSON body."
        : err.message);
  const field = conflict ? "category" : mapped?.[2];
  const errors = field ? { [field]: message } : err.errors;
  const error =
    {
      400: "BadRequest",
      404: "NotFound",
      409: "Conflict",
      502: "BadGateway",
      504: "GatewayTimeout",
    }[status] || "ServerError";
  res.status(status);
  if (/^\/api(?:\/|$)/i.test(req.path))
    return res.json({ error, message, errors });
  if (errors && res.locals.formView)
    return res.render(res.locals.formView, { errors });
  res.render("error", { status, message, errors });
};

