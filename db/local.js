// Optional Windows launcher for an isolated PostgreSQL 18 demo cluster.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const local = path.resolve(".ledger-db");
const bin =
  process.env.PG_BIN ||
  path.join(
    process.env.ProgramFiles || "C:/Program Files",
    "PostgreSQL",
    "18",
    "bin",
  );
const run = (cmd, ...args) =>
  execFileSync(path.join(bin, cmd + ".exe"), args, {
    stdio: "inherit",
    windowsHide: true,
  });
const port = "55443";
if (!fs.existsSync(".env")) {
  const pass = randomUUID();
  const passwordFile = path.resolve(randomUUID() + ".tmp");
  fs.writeFileSync(passwordFile, pass + "\n", { flag: "wx" });
  try {
    run(
      "initdb",
      "-D",
      local,
      "-U",
      "ledger",
      "--auth=scram-sha-256",
      "--pwfile=" + passwordFile,
      "--locale=C",
      "-E",
      "UTF8",
    );
  } finally {
    fs.unlinkSync(passwordFile);
  }
  fs.writeFileSync(
    ".env",
    [
      "DATABASE_URL=postgresql://ledger:" +
        pass +
        "@127.0.0.1:" +
        port +
        "/postgres",
      "EXCHANGE_BASE_URL=https://open.er-api.com/v6/latest",
      "PORT=3003",
      "LEDGER_PGDATA=.ledger-db",
      "",
    ].join("\n"),
    { flag: "wx" },
  );
}
require("dotenv").config({ quiet: true });
const data = process.env.LEDGER_PGDATA;
if (!data)
  throw Error("Custom .env detected. Use npm run db:setup and npm start.");
const dir = path.resolve(data);
if (!fs.existsSync(path.join(dir, "PG_VERSION")))
  throw Error("Missing local cluster.");
const { spawnSync } = require("node:child_process");
const status = spawnSync(path.join(bin, "pg_ctl.exe"), ["status", "-D", dir], {
  windowsHide: true,
});
if (status.status !== 0)
  run(
    "pg_ctl",
    "-D",
    dir,
    "-l",
    path.join(dir, "ledger.log"),
    "-o",
    "-h 127.0.0.1 -p " + (new URL(process.env.DATABASE_URL).port || port),
    "-w",
    "start",
  );
execFileSync(process.execPath, [path.join(__dirname, "setup.js")], {
  stdio: "inherit",
});
require("../server");

