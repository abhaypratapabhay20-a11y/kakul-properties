// ============================================================================
// KAKUL PROPERTIES — BACKEND API SERVER
// Plain Node.js (http module only, zero npm dependencies) so it runs the
// moment you have Node installed. Swap in Express later if you want nicer
// routing syntax — the logic in routes/ and lib/ ports over almost as-is.
//
// Run:      node server.js
// Default port: 4000 (override with PORT env var)
// ============================================================================
require('dotenv').config();
const http = require('http');
const url = require('url');

const store = require('./lib/store');
const { hashPassword, verifyPassword, parseCookies } = require('./lib/auth');
const { sendLeadNotification } = require('./lib/mailer');

const PORT = process.env.PORT || 4000;
// In production, set this to your actual frontend origin (e.g. https://kakulproperties.in)
// Comma-separate multiple origins if needed, e.g. "http://localhost:5500,https://kakulproperties.in"
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGIN || 'http://localhost:5500,http://127.0.0.1:5500')
  .split(',')
  .map(o => o.trim());

// Browsers reject 'Access-Control-Allow-Origin: *' whenever the request
// carries credentials (cookies) — which every fetch call in script.js does
// via `credentials: 'include'`. So instead of a wildcard, we echo back the
// exact origin that made the request, if it's on our allow-list.
function resolveOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return ALLOWED_ORIGINS[0];
  if (ALLOWED_ORIGINS.includes('*') || ALLOWED_ORIGINS.includes(origin)) return origin;
  return ALLOWED_ORIGINS[0]; // fallback; browser will still block if it doesn't match
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------
function sendJSON(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': res._corsOrigin || ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Credentials': 'true'
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (raw.length > 1e6) req.destroy(); // 1MB safety cap
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); }
      catch (e) { reject(new Error('Invalid JSON body')); }
    });
    req.on('error', reject);
  });
}

function getCurrentUser(req) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies.session;
  if (!token) return null;
  const session = store.findSession(token);
  if (!session) return null;
  const user = store.findUserById(session.userId);
  if (!user) return null;
  return user;
}

function setSessionCookie(res, token) {
  // httpOnly: JS on the page can't read it (XSS-safer).
  // sameSite=Lax: sent on normal navigation, blocked on most cross-site POSTs.
  // secure: add this in production once you're on HTTPS —
  //   `Set-Cookie: session=${token}; HttpOnly; Path=/; SameSite=Lax; Secure; Max-Age=604800`
  res.setHeader('Set-Cookie', `session=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=604800`);
}

function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', 'session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0');
}

const isValidEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v || '');

// ---------------------------------------------------------------------------
// Route handlers
// ---------------------------------------------------------------------------
const routes = {

  async 'POST /api/auth/signup'(req, res) {
    const { name, email, password } = await readBody(req);
    if (!name || !isValidEmail(email) || !password || password.length < 6) {
      return sendJSON(res, 400, { error: 'Name, a valid email, and a password of at least 6 characters are required.' });
    }
    if (store.findUserByEmail(email)) {
      return sendJSON(res, 409, { error: 'An account with this email already exists.' });
    }
    const user = store.createUser({ name, email, passwordHash: hashPassword(password), role: 'buyer' });
    const token = store.createSession(user.id);
    setSessionCookie(res, token);
    sendJSON(res, 201, { id: user.id, name: user.name, email: user.email, role: user.role });
  },

  async 'POST /api/auth/login'(req, res) {
    const { email, password } = await readBody(req);
    const user = store.findUserByEmail(email || '');
    if (!user || !verifyPassword(password || '', user.passwordHash)) {
      return sendJSON(res, 401, { error: 'Incorrect email or password.' });
    }
    const token = store.createSession(user.id);
    setSessionCookie(res, token);
    sendJSON(res, 200, { id: user.id, name: user.name, email: user.email, role: user.role });
  },

  async 'POST /api/auth/logout'(req, res) {
    const cookies = parseCookies(req.headers.cookie);
    if (cookies.session) store.deleteSession(cookies.session);
    clearSessionCookie(res);
    sendJSON(res, 200, { ok: true });
  },

  async 'GET /api/auth/me'(req, res) {
    const user = getCurrentUser(req);
    if (!user) return sendJSON(res, 401, { error: 'Not logged in.' });
    sendJSON(res, 200, { id: user.id, name: user.name, email: user.email, role: user.role });
  },

  async 'GET /api/properties'(req, res, parsedUrl) {
    const list = store.getProperties(parsedUrl.query);
    sendJSON(res, 200, list);
  },

  async 'GET /api/properties/:id'(req, res, parsedUrl, params) {
    const property = store.getPropertyById(params.id);
    if (!property) return sendJSON(res, 404, { error: 'Property not found.' });
    sendJSON(res, 200, property);
  },

  async 'POST /api/properties'(req, res) {
    const user = getCurrentUser(req);
    if (!user || user.role !== 'admin') return sendJSON(res, 403, { error: 'Admin access required.' });
    const data = await readBody(req);
    if (!data.type || !data.price || !data.location) {
      return sendJSON(res, 400, { error: 'type, price, and location are required.' });
    }
    const property = store.createProperty(data);
    sendJSON(res, 201, property);
  },

  async 'PUT /api/properties/:id'(req, res, parsedUrl, params) {
    const user = getCurrentUser(req);
    if (!user || user.role !== 'admin') return sendJSON(res, 403, { error: 'Admin access required.' });
    const data = await readBody(req);
    const updated = store.updateProperty(params.id, data);
    if (!updated) return sendJSON(res, 404, { error: 'Property not found.' });
    sendJSON(res, 200, updated);
  },

  async 'DELETE /api/properties/:id'(req, res, parsedUrl, params) {
    const user = getCurrentUser(req);
    if (!user || user.role !== 'admin') return sendJSON(res, 403, { error: 'Admin access required.' });
    const ok = store.deleteProperty(params.id);
    if (!ok) return sendJSON(res, 404, { error: 'Property not found.' });
    sendJSON(res, 200, { ok: true });
  },

  async 'POST /api/leads'(req, res) {
    const data = await readBody(req);
    if (!data.email || !isValidEmail(data.email)) {
      return sendJSON(res, 400, { error: 'A valid email is required.' });
    }
    // 'source' distinguishes contact-form / newsletter / book-visit submissions
    const lead = store.createLead({
      name: data.name || '',
      email: data.email,
      phone: data.phone || '',
      subject: data.subject || '',
      message: data.message || '',
      source: data.source || 'contact'
    });
    // Respond to the visitor immediately — don't make them wait on the
    // email round-trip. The notification happens in the background.
    sendJSON(res, 201, { ok: true, id: lead.id });
    sendLeadNotification(lead).catch(err => console.error('Lead notification error:', err));
  },

  async 'GET /api/leads'(req, res) {
    const user = getCurrentUser(req);
    if (!user || user.role !== 'admin') return sendJSON(res, 403, { error: 'Admin access required.' });
    sendJSON(res, 200, store.getLeads());
  },

  async 'GET /api/favorites'(req, res) {
    const user = getCurrentUser(req);
    if (!user) return sendJSON(res, 401, { error: 'Please log in first.' });
    sendJSON(res, 200, store.getFavoritesByUser(user.id));
  },

  async 'POST /api/favorites/:id'(req, res, parsedUrl, params) {
    const user = getCurrentUser(req);
    if (!user) return sendJSON(res, 401, { error: 'Please log in first.' });
    if (!store.getPropertyById(params.id)) return sendJSON(res, 404, { error: 'Property not found.' });
    store.addFavorite(user.id, params.id);
    sendJSON(res, 200, { ok: true });
  },

  async 'DELETE /api/favorites/:id'(req, res, parsedUrl, params) {
    const user = getCurrentUser(req);
    if (!user) return sendJSON(res, 401, { error: 'Please log in first.' });
    store.removeFavorite(user.id, params.id);
    sendJSON(res, 200, { ok: true });
  }
};

// ---------------------------------------------------------------------------
// Tiny router: matches "METHOD /path" against route keys, supporting a
// single ":id" segment. Good enough for this API's shape; swap for Express
// if the route list grows much further.
// ---------------------------------------------------------------------------
function matchRoute(method, pathname) {
  for (const key in routes) {
    const [routeMethod, routePath] = key.split(' ');
    if (routeMethod !== method) continue;

    const routeParts = routePath.split('/').filter(Boolean);
    const pathParts = pathname.split('/').filter(Boolean);
    if (routeParts.length !== pathParts.length) continue;

    const params = {};
    let matched = true;
    for (let i = 0; i < routeParts.length; i++) {
      if (routeParts[i].startsWith(':')) {
        params[routeParts[i].slice(1)] = decodeURIComponent(pathParts[i]);
      } else if (routeParts[i] !== pathParts[i]) {
        matched = false;
        break;
      }
    }
    if (matched) return { handler: routes[key], params };
  }
  return null;
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  res._corsOrigin = resolveOrigin(req);

  // CORS preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': res._corsOrigin,
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    return res.end();
  }

  const match = matchRoute(req.method, parsedUrl.pathname);
  if (!match) return sendJSON(res, 404, { error: 'Not found.' });

  try {
    await match.handler(req, res, parsedUrl, match.params);
  } catch (err) {
    console.error(err);
    sendJSON(res, 500, { error: 'Server error.' });
  }
});

server.listen(PORT, () => {
  console.log(`Kakul Properties API running at http://localhost:${PORT}`);
});
