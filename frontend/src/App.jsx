import { useEffect, useMemo, useState } from 'react';
import { api } from './api';
import './styles.css';

const QUESTION_COUNTS = [5, 10, 15, 20, 25];

function randomFactor() {
  return Math.floor(Math.random() * 12) + 1;
}

function createQuestion() {
  const factorA = randomFactor();
  const factorB = randomFactor();
  return { factorA, factorB, correctAnswer: factorA * factorB };
}

function formatMs(ms) {
  const seconds = (ms / 1000).toFixed(2);
  return `${seconds}s`;
}

function App() {
  const [tab, setTab] = useState('practice');
  const [plannedQuestions, setPlannedQuestions] = useState(10);
  const [sessionId, setSessionId] = useState(null);
  const [sessionStartedAt, setSessionStartedAt] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [inputValue, setInputValue] = useState('');
  const [questionStartMs, setQuestionStartMs] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [sessionResults, setSessionResults] = useState([]);
  const [summary, setSummary] = useState(null);
  const [stats, setStats] = useState(null);
  const [loadingStats, setLoadingStats] = useState(false);

  const currentQuestion = questions[questionIndex];

  const inQuiz = sessionId !== null && summary === null;

  const sessionAccuracy = useMemo(() => {
    if (!sessionResults.length) return 0;
    const correct = sessionResults.filter((r) => r.isCorrect).length;
    return Math.round((correct / sessionResults.length) * 100);
  }, [sessionResults]);

  async function loadStats() {
    setLoadingStats(true);
    try {
      const data = await api.getStats();
      setStats(data);
    } catch (error) {
      alert(error.message);
    } finally {
      setLoadingStats(false);
    }
  }

  useEffect(() => {
    if (tab === 'stats') {
      loadStats();
    }
  }, [tab]);

  useEffect(() => {
    if (!inQuiz) return;

    function handleKeyDown(event) {
      if (/^[0-9]$/.test(event.key)) {
        setInputValue((prev) => `${prev}${event.key}`.slice(0, 3));
      } else if (event.key === 'Backspace') {
        setInputValue((prev) => prev.slice(0, -1));
      } else if (event.key === 'Enter') {
        submitAnswer();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  async function startSession() {
    try {
      const generated = Array.from({ length: plannedQuestions }, () => createQuestion());
      const session = await api.createSession(plannedQuestions);
      setSessionId(session.sessionId);
      setSessionStartedAt(new Date(session.startedAt));
      setQuestions(generated);
      setQuestionIndex(0);
      setInputValue('');
      setSessionResults([]);
      setSummary(null);
      setFeedback('');
      setQuestionStartMs(performance.now());
    } catch (error) {
      alert(error.message);
    }
  }

  function handleNumpad(value) {
    if (value === 'clear') {
      setInputValue('');
      return;
    }

    if (value === 'back') {
      setInputValue((prev) => prev.slice(0, -1));
      return;
    }

    if (value === 'enter') {
      submitAnswer();
      return;
    }

    setInputValue((prev) => `${prev}${value}`.slice(0, 3));
  }

  async function submitAnswer() {
    if (!currentQuestion || inputValue === '') return;

    const responseTimeMs = Math.round(performance.now() - questionStartMs);
    const submittedAnswer = Number(inputValue);
    const isCorrect = submittedAnswer === currentQuestion.correctAnswer;

    try {
      await api.saveAnswer({
        sessionId,
        factorA: currentQuestion.factorA,
        factorB: currentQuestion.factorB,
        submittedAnswer,
        responseTimeMs,
        answeredAt: new Date().toISOString()
      });
    } catch (error) {
      alert(error.message);
      return;
    }

    const newResult = {
      ...currentQuestion,
      submittedAnswer,
      isCorrect,
      responseTimeMs
    };

    const updatedResults = [...sessionResults, newResult];
    setSessionResults(updatedResults);
    setFeedback(isCorrect ? '✅ Great job!' : `❌ Correct answer: ${currentQuestion.correctAnswer}`);

    setTimeout(async () => {
      const nextIndex = questionIndex + 1;

      if (nextIndex >= questions.length) {
        const endedAt = new Date();
        const durationMs = endedAt.getTime() - sessionStartedAt.getTime();
        await api.completeSession(sessionId, updatedResults.length, endedAt.toISOString());

        const avgMs = Math.round(
          updatedResults.reduce((sum, item) => sum + item.responseTimeMs, 0) / updatedResults.length
        );

        const correct = updatedResults.filter((r) => r.isCorrect).length;

        setSummary({
          totalQuestions: updatedResults.length,
          correct,
          accuracy: Math.round((correct / updatedResults.length) * 100),
          avgMs,
          durationMs
        });

        setSessionId(null);
        setFeedback('');
        return;
      }

      setQuestionIndex(nextIndex);
      setInputValue('');
      setFeedback('');
      setQuestionStartMs(performance.now());
    }, 900);
  }

  async function resetAllData() {
    const ok = window.confirm('Are you sure? This will delete ALL session history and stats.');
    if (!ok) return;

    try {
      await api.resetAll();
      alert('All history has been reset.');
      setStats(null);
      if (tab === 'stats') {
        loadStats();
      }
    } catch (error) {
      alert(error.message);
    }
  }

  return (
    <div className="app">
      <header className="header">
        <h1>🌼 Daisy's Times Tables</h1>
        <p>Practice multiplication in a fun way!</p>
      </header>

      <nav className="tabs">
        <button className={tab === 'practice' ? 'active' : ''} onClick={() => setTab('practice')}>Practice</button>
        <button className={tab === 'stats' ? 'active' : ''} onClick={() => setTab('stats')}>Stats</button>
      </nav>

      {tab === 'practice' && (
        <main className="card">
          {!inQuiz && !summary && (
            <section>
              <h2>Choose number of questions</h2>
              <div className="question-counts">
                {QUESTION_COUNTS.map((count) => (
                  <button
                    key={count}
                    className={plannedQuestions === count ? 'count active' : 'count'}
                    onClick={() => setPlannedQuestions(count)}
                  >
                    {count}
                  </button>
                ))}
              </div>
              <button className="big-button" onClick={startSession}>Start Practice</button>
            </section>
          )}

          {inQuiz && currentQuestion && (
            <section>
              <h2>Question {questionIndex + 1} of {questions.length}</h2>
              <p className="question">{currentQuestion.factorA} × {currentQuestion.factorB}</p>
              <div className="answer-box">{inputValue || '...'}</div>

              {feedback && <p className="feedback">{feedback}</p>}

              <div className="numpad">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                  <button key={n} onClick={() => handleNumpad(String(n))}>{n}</button>
                ))}
                <button onClick={() => handleNumpad('clear')}>Clear</button>
                <button onClick={() => handleNumpad('0')}>0</button>
                <button onClick={() => handleNumpad('back')}>⌫</button>
              </div>

              <button className="big-button" onClick={() => handleNumpad('enter')}>Enter</button>
              <p className="hint">Tip: Keyboard numbers and Enter also work.</p>
            </section>
          )}

          {!inQuiz && summary && (
            <section>
              <h2>🎉 Session Complete!</h2>
              <p>Questions: {summary.totalQuestions}</p>
              <p>Correct: {summary.correct}</p>
              <p>Accuracy: {summary.accuracy}%</p>
              <p>Average answer time: {formatMs(summary.avgMs)}</p>
              <p>Total session time: {formatMs(summary.durationMs)}</p>
              <p>{summary.accuracy >= 80 ? 'Amazing effort!' : 'Keep practicing—you can do it!'}</p>
              <button className="big-button" onClick={() => setSummary(null)}>New Session</button>
            </section>
          )}
        </main>
      )}

      {tab === 'stats' && (
        <main className="card">
          <div className="stats-header">
            <h2>Practice History</h2>
            <button className="danger" onClick={resetAllData}>Reset All Data</button>
          </div>

          {loadingStats && <p>Loading stats...</p>}
          {!loadingStats && stats && (
            <>
              <section className="stats-grid">
                <div>
                  <h3>Overall</h3>
                  <p>Total questions: {stats.overall.totalQuestions}</p>
                  <p>Total correct: {stats.overall.totalCorrect}</p>
                  <p>Total incorrect: {stats.overall.totalIncorrect}</p>
                  <p>Overall average response: {formatMs(stats.overall.overallAvgResponseMs)}</p>
                </div>
                <div>
                  <h3>Sessions</h3>
                  <p>Total sessions: {stats.sessionStats.totalSessions}</p>
                  <p>Total practice time: {formatMs(stats.sessionStats.totalPracticeMs)}</p>
                  <p>Average session duration: {formatMs(stats.sessionStats.avgSessionMs)}</p>
                </div>
              </section>

              <section>
                <h3>Average by Fact (8 × 9 = 9 × 8)</h3>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Fact</th>
                        <th>Attempts</th>
                        <th>Correct</th>
                        <th>Incorrect</th>
                        <th>Avg Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.factStats.length === 0 && (
                        <tr>
                          <td colSpan="5">No data yet. Start practicing!</td>
                        </tr>
                      )}
                      {stats.factStats.map((row) => (
                        <tr key={row.fact}>
                          <td>{row.fact}</td>
                          <td>{row.attempts}</td>
                          <td>{row.correct}</td>
                          <td>{row.incorrect}</td>
                          <td>{formatMs(row.avgResponseMs)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section>
                <h3>Practice Time Per Day</h3>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Sessions</th>
                        <th>Total Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.practicePerDay.length === 0 && (
                        <tr>
                          <td colSpan="3">No completed sessions yet.</td>
                        </tr>
                      )}
                      {stats.practicePerDay.map((row) => (
                        <tr key={row.day}>
                          <td>{row.day}</td>
                          <td>{row.sessions}</td>
                          <td>{formatMs(row.totalMs)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </main>
      )}

      <footer className="footer">Current session accuracy: {sessionAccuracy}%</footer>
    </div>
  );
}

export default App;
