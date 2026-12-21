module.exports = (req, res, next) =>
  next(
    Object.assign(
      new Error("The requested page or transaction could not be found."),
      { status: 404 },
    ),
  );
