// ============================================================================
// STORE.JS — the ONLY file that touches storage.
// Right now it reads/writes a JSON file. When you're ready to move to a real
// database (Postgres, MongoDB, etc.), you rewrite the functions in this file
// only — nothing in routes/ or server.js needs to change, since they just
// call store.getProperties(), store.createLead(), etc.
// ============================================================================

const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'data', 'db.json');

function readDB() {
  const raw = fs.readFileSync(DB_PATH, 'utf8');
  return JSON.parse(raw);
}

function writeDB(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

function genId(prefix) {
  return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
}

// ---------------------------------------------------------------- USERS ----
function findUserByEmail(email) {
  const db = readDB();
  return db.users.find(u => u.email.toLowerCase() === email.toLowerCase()) || null;
}

function findUserById(id) {
  const db = readDB();
  return db.users.find(u => u.id === id) || null;
}

function createUser({ name, email, passwordHash, role }) {
  const db = readDB();
  const user = { id: genId('u'), name, email, passwordHash, role: role || 'buyer', createdAt: new Date().toISOString() };
  db.users.push(user);
  writeDB(db);
  return user;
}

// ------------------------------------------------------------- SESSIONS ----
function createSession(userId) {
  const db = readDB();
  const token = genId('sess') + '_' + genId('rand');
  const expiresAt = Date.now() + 1000 * 60 * 60 * 24 * 7; // 7 days
  db.sessions.push({ token, userId, expiresAt });
  writeDB(db);
  return token;
}

function findSession(token) {
  const db = readDB();
  const session = db.sessions.find(s => s.token === token);
  if (!session) return null;
  if (session.expiresAt < Date.now()) return null;
  return session;
}

function deleteSession(token) {
  const db = readDB();
  db.sessions = db.sessions.filter(s => s.token !== token);
  writeDB(db);
}

// ------------------------------------------------------------ PROPERTIES ---
function getProperties(filters = {}) {
  const db = readDB();
  let list = db.properties;
  if (filters.type) list = list.filter(p => p.type.toLowerCase() === filters.type.toLowerCase());
  if (filters.location) list = list.filter(p => p.location.toLowerCase().includes(filters.location.toLowerCase()));
  if (filters.minPrice) list = list.filter(p => p.price >= Number(filters.minPrice));
  if (filters.maxPrice) list = list.filter(p => p.price <= Number(filters.maxPrice));
  return list;
}

function getPropertyById(id) {
  const db = readDB();
  return db.properties.find(p => p.id === id) || null;
}

function createProperty(data) {
  const db = readDB();
  const property = { id: genId('p'), status: 'available', createdAt: new Date().toISOString(), ...data };
  db.properties.push(property);
  writeDB(db);
  return property;
}

function updateProperty(id, data) {
  const db = readDB();
  const idx = db.properties.findIndex(p => p.id === id);
  if (idx === -1) return null;
  db.properties[idx] = { ...db.properties[idx], ...data, id };
  writeDB(db);
  return db.properties[idx];
}

function deleteProperty(id) {
  const db = readDB();
  const before = db.properties.length;
  db.properties = db.properties.filter(p => p.id !== id);
  writeDB(db);
  return db.properties.length < before;
}

// ----------------------------------------------------------------- LEADS ---
function createLead(data) {
  const db = readDB();
  const lead = { id: genId('lead'), createdAt: new Date().toISOString(), ...data };
  db.leads.push(lead);
  writeDB(db);
  return lead;
}

function getLeads() {
  const db = readDB();
  return db.leads.slice().reverse(); // newest first
}

// ------------------------------------------------------------- FAVORITES ---
function getFavoritesByUser(userId) {
  const db = readDB();
  const propertyIds = db.favorites.filter(f => f.userId === userId).map(f => f.propertyId);
  return db.properties.filter(p => propertyIds.includes(p.id));
}

function addFavorite(userId, propertyId) {
  const db = readDB();
  const exists = db.favorites.some(f => f.userId === userId && f.propertyId === propertyId);
  if (!exists) {
    db.favorites.push({ userId, propertyId });
    writeDB(db);
  }
  return true;
}

function removeFavorite(userId, propertyId) {
  const db = readDB();
  db.favorites = db.favorites.filter(f => !(f.userId === userId && f.propertyId === propertyId));
  writeDB(db);
  return true;
}

module.exports = {
  findUserByEmail, findUserById, createUser,
  createSession, findSession, deleteSession,
  getProperties, getPropertyById, createProperty, updateProperty, deleteProperty,
  createLead, getLeads,
  getFavoritesByUser, addFavorite, removeFavorite
};
