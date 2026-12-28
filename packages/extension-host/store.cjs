const { DatabaseSync } = require('node:sqlite')

// What was installed, what the user allowed and the values of the settings.
function openStore(filename) {
  const db = new DatabaseSync(filename)
  db.exec(`
    CREATE TABLE IF NOT EXISTS installed(id TEXT PRIMARY KEY,manifest TEXT,source TEXT);
    CREATE TABLE IF NOT EXISTS enabled(id TEXT PRIMARY KEY,digest TEXT);
    CREATE TABLE IF NOT EXISTS switches(id TEXT PRIMARY KEY,active INTEGER);
    CREATE TABLE IF NOT EXISTS settings(id TEXT,key TEXT,value TEXT,PRIMARY KEY(id,key));
  `)
  return db
}
module.exports = {openStore}
