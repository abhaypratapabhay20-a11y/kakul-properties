// Usage: node scripts/make-admin.js someone@example.com
// Promotes an existing (already signed-up) user to the 'admin' role.
const store = require('../lib/store');

const email = process.argv[2];
if (!email) {
  console.error('Usage: node scripts/make-admin.js <email>');
  process.exit(1);
}

const user = store.findUserByEmail(email);
if (!user) {
  console.error(`No user found with email "${email}". Sign up through /api/auth/signup first, then run this.`);
  process.exit(1);
}

// Direct file update via store's internal read/write isn't exposed, so
// we go through updateProperty-style logic manually here for simplicity:
const fs = require('fs');
const path = require('path');
const dbPath = path.join(__dirname, '..', 'data', 'db.json');
const db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
const idx = db.users.findIndex(u => u.email.toLowerCase() === email.toLowerCase());
db.users[idx].role = 'admin';
fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));

console.log(`${email} is now an admin.`);
