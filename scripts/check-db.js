const Database = require("better-sqlite3");
const db = new Database("apps/web/sqlite.db");
try {
  db.prepare(`
    INSERT INTO webhook_event (id, type, location_id, payload, status, received_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run('test-id', 'ContactCreate', 'loc-1', '{}', 'pending', Date.now());
  console.log("Insert successful");
} catch (e) {
  console.error("Insert failed:", e.message);
}
db.close();
