const sqlite3 = require("sqlite3").verbose();

const db = new sqlite3.Database("./athletefit.db");

db.serialize(() => {
    db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      email TEXT,
      membership TEXT,
      qrCode TEXT
    )
  `);
});

db.run(`ALTER TABLE users ADD COLUMN expires TEXT`, () => {});

db.run(`
  CREATE TABLE IF NOT EXISTS visits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    userId INTEGER,
    date TEXT
  )
`);

module.exports = db;