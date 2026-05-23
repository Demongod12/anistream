require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const crypto = require('crypto');

// ─── Guard: auto-generate JWT secret if missing or still placeholder ───────
if (!process.env.JWT_SECRET || process.env.JWT_SECRET === 'your_jwt_secret_here_change_this') {
  process.env.JWT_SECRET = crypto.randomBytes(48).toString('hex');
  console.warn('⚠️  JWT_SECRET not set in .env — using a temporary random secret.');
  console.warn('   Sessions will not survive server restarts. Set JWT_SECRET in .env!');
}

const app = express();

// ─── Middleware ────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/admin', express.static(path.join(__dirname, 'admin')));

// ─── API Routes ────────────────────────────────────────────────────────────
app.use('/api/anime',  require('./routes/animeRoutes'));
app.use('/api',        require('./routes/userRoutes'));
app.use('/api/admin',  require('./routes/adminRoutes'));

// ─── Catch-all: serve frontend ─────────────────────────────────────────────
app.get('/admin/*', (req, res) =>
  res.sendFile(path.join(__dirname, 'admin', 'dashboard.html'))
);
app.get('*', (req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'index.html'))
);

// ─── Start ─────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 AniStream running on http://localhost:${PORT}`));
