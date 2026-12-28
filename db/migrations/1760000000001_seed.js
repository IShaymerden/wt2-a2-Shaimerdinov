const fs = require("node:fs");
const path = require("node:path");
exports.up = (pgm) =>
  pgm.sql(fs.readFileSync(path.join(__dirname, "../seed.sql"), "utf8"));
exports.down = false;
