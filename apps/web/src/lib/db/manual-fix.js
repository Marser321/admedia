const Database = require('better-sqlite3');
const db = new Database('sqlite.db'); // Adjust path if needed

try {
  db.prepare('ALTER TABLE user ADD COLUMN ghl_scopes TEXT').run();
  console.log('✅ Added ghl_scopes to user table');
} catch (e) {
  console.log('⚠️ Could not add ghl_scopes (maybe exists?):', e.message);
}

try {
  db.prepare(`
    CREATE TABLE IF NOT EXISTS request_metric (
      id TEXT PRIMARY KEY,
      req_id TEXT NOT NULL,
      endpoint TEXT NOT NULL,
      method TEXT NOT NULL,
      status INTEGER NOT NULL,
      duration_ms INTEGER NOT NULL,
      user_id TEXT,
      location_id TEXT,
      error_message TEXT,
      created_at INTEGER
    )
  `).run();
  console.log('✅ Created request_metric table');
} catch (e) {
  console.log('❌ Error creating request_metric:', e.message);
}

db.close();
