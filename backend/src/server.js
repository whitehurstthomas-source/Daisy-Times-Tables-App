const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const open = require('open');
const { db, initDb } = require('./db');

const app = express();
const PORT = process.env.PORT || 4000;

initDb();

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

app.post('/api/sessions', (req, res) => {
  const { plannedQuestions } = req.body;

  if (![5, 10, 15, 20, 25].includes(plannedQuestions)) {
    return res.status(400).json({ error: 'plannedQuestions must be one of 5, 10, 15, 20, or 25.' });
  }

  const startedAt = new Date().toISOString();
  const stmt = db.prepare(
    `INSERT INTO sessions (planned_questions, started_at)
     VALUES (?, ?)`
  );
  const result = stmt.run(plannedQuestions, startedAt);

  res.status(201).json({
    sessionId: Number(result.lastInsertRowid),
    startedAt
  });
});

app.post('/api/sessions/:id/complete', (req, res) => {
  const sessionId = Number(req.params.id);
  const { completedQuestions, endedAt } = req.body;

  const session = db.prepare('SELECT * FROM sessions WHERE id = ?').get(sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found.' });
  }

  const finalEndedAt = endedAt || new Date().toISOString();
  const durationMs = new Date(finalEndedAt).getTime() - new Date(session.started_at).getTime();

  db.prepare(
    `UPDATE sessions
     SET completed_questions = ?, ended_at = ?, duration_ms = ?
     WHERE id = ?`
  ).run(completedQuestions, finalEndedAt, durationMs, sessionId);

  res.json({ sessionId, durationMs, endedAt: finalEndedAt });
});

app.post('/api/answers', (req, res) => {
  const {
    sessionId,
    factorA,
    factorB,
    submittedAnswer,
    responseTimeMs,
    answeredAt
  } = req.body;

  if (!sessionId || !factorA || !factorB || submittedAnswer === undefined || !responseTimeMs) {
    return res.status(400).json({ error: 'Missing required fields.' });
  }

  const correctAnswer = factorA * factorB;
  const isCorrect = Number(submittedAnswer) === correctAnswer ? 1 : 0;
  const canonicalA = Math.min(factorA, factorB);
  const canonicalB = Math.max(factorA, factorB);
  const questionText = `${factorA} x ${factorB}`;
  const timestamp = answeredAt || new Date().toISOString();

  const session = db.prepare('SELECT id FROM sessions WHERE id = ?').get(sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found.' });
  }

  const result = db.prepare(
    `INSERT INTO answers (
      session_id,
      factor_a,
      factor_b,
      canonical_a,
      canonical_b,
      question_text,
      correct_answer,
      submitted_answer,
      is_correct,
      response_time_ms,
      answered_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    sessionId,
    factorA,
    factorB,
    canonicalA,
    canonicalB,
    questionText,
    correctAnswer,
    Number(submittedAnswer),
    isCorrect,
    Number(responseTimeMs),
    timestamp
  );

  res.status(201).json({
    answerId: Number(result.lastInsertRowid),
    correctAnswer,
    isCorrect: Boolean(isCorrect)
  });
});

app.get('/api/stats', (req, res) => {
  const overall = db.prepare(`
    SELECT
      COUNT(*) as total_questions,
      AVG(response_time_ms) as overall_avg_response_ms,
      SUM(is_correct) as total_correct
    FROM answers
  `).get();

  const factStats = db.prepare(`
    SELECT
      canonical_a,
      canonical_b,
      COUNT(*) as attempts,
      SUM(is_correct) as correct,
      COUNT(*) - SUM(is_correct) as incorrect,
      AVG(response_time_ms) as avg_response_ms
    FROM answers
    GROUP BY canonical_a, canonical_b
    ORDER BY canonical_a, canonical_b
  `).all();

  const sessionStats = db.prepare(`
    SELECT
      COUNT(*) as total_sessions,
      COALESCE(SUM(duration_ms), 0) as total_practice_ms,
      AVG(duration_ms) as avg_session_ms
    FROM sessions
    WHERE ended_at IS NOT NULL
  `).get();

  const practicePerDay = db.prepare(`
    SELECT
      substr(started_at, 1, 10) as day,
      COUNT(*) as sessions,
      COALESCE(SUM(duration_ms), 0) as total_ms
    FROM sessions
    WHERE ended_at IS NOT NULL
    GROUP BY day
    ORDER BY day DESC
  `).all();

  res.json({
    overall: {
      totalQuestions: overall.total_questions || 0,
      overallAvgResponseMs: Math.round(overall.overall_avg_response_ms || 0),
      totalCorrect: overall.total_correct || 0,
      totalIncorrect: (overall.total_questions || 0) - (overall.total_correct || 0)
    },
    factStats: factStats.map((row) => ({
      fact: `${row.canonical_a} x ${row.canonical_b}`,
      attempts: row.attempts,
      correct: row.correct,
      incorrect: row.incorrect,
      avgResponseMs: Math.round(row.avg_response_ms || 0)
    })),
    sessionStats: {
      totalSessions: sessionStats.total_sessions || 0,
      totalPracticeMs: sessionStats.total_practice_ms || 0,
      avgSessionMs: Math.round(sessionStats.avg_session_ms || 0)
    },
    practicePerDay: practicePerDay.map((row) => ({
      day: row.day,
      sessions: row.sessions,
      totalMs: row.total_ms
    }))
  });
});

app.post('/api/reset', (req, res) => {
  db.prepare('DELETE FROM answers').run();
  db.prepare('DELETE FROM sessions').run();

  db.prepare('DELETE FROM sqlite_sequence WHERE name IN ("answers", "sessions")').run();

  res.json({ message: 'All history and stats reset successfully.' });
});

const frontendBuildPath = process.pkg
  ? path.join(__dirname, '..', 'public')
  : path.join(__dirname, '..', 'public');

if (fs.existsSync(frontendBuildPath)) {
  app.use(express.static(frontendBuildPath));

  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
      return res.sendFile(path.join(frontendBuildPath, 'index.html'));
    }

    return res.status(404).json({ error: 'Not found' });
  });
}

app.listen(PORT, async () => {
  const url = `http://localhost:${PORT}`;
  console.log(`Backend running on ${url}`);

  if (process.env.OPEN_BROWSER !== 'false' && fs.existsSync(frontendBuildPath)) {
    try {
      await open(url);
    } catch (error) {
      console.log('Could not auto-open browser. Please open:', url);
    }
  }
});
