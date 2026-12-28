const { pool } = require("./db/pool");
const app = require("./app");
const server = app.listen(process.env.PORT || 3000, () =>
  console.log("Ledger http://localhost:" + server.address().port),
);
function shutdown() {
  server.close(() => pool.end());
}
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
