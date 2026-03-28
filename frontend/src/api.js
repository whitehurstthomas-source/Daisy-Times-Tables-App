const API_BASE = import.meta.env.VITE_API_BASE || `${window.location.origin}/api`;

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(error.error || 'Request failed');
  }

  return response.json();
}

export const api = {
  createSession(plannedQuestions) {
    return request('/sessions', {
      method: 'POST',
      body: JSON.stringify({ plannedQuestions })
    });
  },
  completeSession(sessionId, completedQuestions, endedAt) {
    return request(`/sessions/${sessionId}/complete`, {
      method: 'POST',
      body: JSON.stringify({ completedQuestions, endedAt })
    });
  },
  saveAnswer(payload) {
    return request('/answers', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },
  getStats() {
    return request('/stats');
  },
  resetAll() {
    return request('/reset', { method: 'POST' });
  }
};
