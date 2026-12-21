module.exports = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  const mismatch = err.code === "CATEGORY_MISMATCH";
  const status = mismatch ? 409 : err.status || 500;
  if (status >= 500) console.error(err.stack);
  const message =
    status >= 500
      ? "Something went wrong. Please try again."
      : err.type === "entity.parse.failed"
        ? "Invalid JSON body."
        : err.message;
  const errors = mismatch ? { category: message } : err.errors;
  const error =
    { 400: "BadRequest", 404: "NotFound", 409: "Conflict" }[status] ||
    "ServerError";
  res.status(status);
  if (/^\/api(?:\/|$)/i.test(req.path))
    return res.json({ error, message, errors });
  if (errors && res.locals.formView)
    return res.render(res.locals.formView, { errors });
  res.render("error", { status, message, errors });
};
