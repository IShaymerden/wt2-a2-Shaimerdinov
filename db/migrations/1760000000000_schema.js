const fs = require("node:fs");
const path = require("node:path");
exports.up = (pgm) =>
  pgm.sql(fs.readFileSync(path.join(__dirname, "../schema.sql"), "utf8"));
exports.down = false;
