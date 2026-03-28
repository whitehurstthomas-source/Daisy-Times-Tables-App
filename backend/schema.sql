CREATE TABLE sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  planned_questions INTEGER NOT NULL,
  completed_questions INTEGER DEFAULT 0,
  started_at TEXT NOT NULL,
  ended_at TEXT,
  duration_ms INTEGER
);

CREATE TABLE answers (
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
