const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

function getBaseDirectory() {
  // When bundled as an .exe with pkg, process.pkg is defined and process.execPath
  // points to the executable location.
  if (process.pkg) {
    return path.dirname(process.execPath);
  }

  // In normal development mode, keep database inside backend/data.
  return path.join(__dirname, '..');
}

const baseDirectory = getBaseDirectory();
const dbDirectory = path.join(baseDirectory, 'data');
const dbPath = path.join(dbDirectory, 'times_tables.db');

fs.mkdirSync(dbDirectory, { recursive: true });

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');

function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      planned_questions INTEGER NOT NULL,
      completed_questions INTEGER DEFAULT 0,
      started_at TEXT NOT NULL,
      ended_at TEXT,
      duration_ms INTEGER
    );

    CREATE TABLE IF NOT EXISTS answers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL,
      factor_a INTEGER NOT NULL,
      factor_b INTEGER NOT NULL,
      canonical_a INTEGER NOT NULL,
      canonical_b INTEGER NOT NULL,
      question_text TEXT NOT NULL,
      correct_answer INTEGER NOT NULL,
      submitted_answer INTEGER NOT NULL,
      is_correct INTEGER NOT NULL,
      response_time_ms INTEGER NOT NULL,
      answered_at TEXT NOT NULL,
      FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_answers_canonical_fact ON answers(canonical_a, canonical_b);
    CREATE INDEX IF NOT EXISTS idx_answers_session_id ON answers(session_id);
    CREATE INDEX IF NOT EXISTS idx_answers_answered_at ON answers(answered_at);
  `);
}

module.exports = { db, initDb, dbPath };
