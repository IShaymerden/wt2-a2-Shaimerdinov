const fs = require("node:fs/promises");
const path = require("node:path");
const file =
  process.env.TRANSACTIONS_FILE ||
  path.join(__dirname, "../data/transactions.json");
async function read() {
  return JSON.parse(await fs.readFile(file, "utf8"));
}
// Serialize read-modify-write operations in this server process.
let pending = Promise.resolve();
function change(edit) {
  const task = pending.then(async () => {
    const rows = await read();
    const result = edit(rows);
    await fs.writeFile(file + ".tmp", JSON.stringify(rows, null, 2) + "\n");
    await fs.rename(file + ".tmp", file);
    return result;
  });
  pending = task.catch(() => {});
  return task;
}
module.exports = { read, change };
