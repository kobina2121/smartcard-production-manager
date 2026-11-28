const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const installer = path.resolve(__dirname, "../vendor/postgresql-16-windows-x64.exe");
if (!fs.existsSync(installer)) {
  console.error("Offline Windows packaging needs the official EDB PostgreSQL 16 x64 installer at:");
  console.error(installer);
  console.error("See apps/desktop/vendor/README.md for the required payload.");
  process.exit(1);
}

const { size } = fs.statSync(installer);
if (size < 50 * 1024 * 1024) {
  console.error("The PostgreSQL installer payload is unexpectedly small; refusing to build an incomplete offline installer.");
  process.exit(1);
}

const expectedSha256 = "37cad2be2c9ff2b43ab230a0614e571bc0ce48455fa0b6c68c9706a5b34fe2b3";
const hash = crypto.createHash("sha256");
const stream = fs.createReadStream(installer);
stream.on("data", (chunk) => hash.update(chunk));
stream.on("error", (error) => { console.error(error.message); process.exit(1); });
stream.on("end", () => {
  if (hash.digest("hex") !== expectedSha256) {
    console.error("The PostgreSQL installer checksum does not match the pinned EDB payload; refusing to build.");
    process.exit(1);
  }
});
