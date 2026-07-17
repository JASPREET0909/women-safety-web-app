const API_BASE = 'https://women-safety-web-app.onrender.com/api';

function getToken() {
  return localStorage.getItem('wsa_token');
}

function setSession(token, user) {
  localStorage.setItem('wsa_token', token);
  localStorage.setItem('wsa_user', JSON.stringify(user));
}

function getUser() {
  const raw = localStorage.getItem('wsa_user');
  return raw ? JSON.parse(raw) : null;
}

function clearSession() {
  localStorage.removeItem('wsa_token');
  localStorage.removeItem('wsa_user');
}

async function api(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth) {
    const token = getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Something went wrong. Please try again.');
  }
  return data;
}

function requireAuth() {
  if (!getToken()) window.location.href = 'index.html';
}
