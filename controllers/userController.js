const db = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// ── Rule-Based Content Moderation ─────────────────────────────────────────
const BLOCKED_WORDS = [
  'fuck','shit','bitch','asshole','bastard','cunt','dick','pussy',
  'faggot','retard','nigger','whore','slut','twat','wanker',
  'kill yourself','kys','go die','piece of shit'
];

function moderateReview(text) {
  if (!text || text.trim() === '') return null; // empty text is fine

  const lower = text.toLowerCase();
  // Normalise: strip punctuation, collapse repeated chars (fuuuuck → fuuck)
  const normalised = lower.replace(/[^a-z0-9\s]/g, '').replace(/(.){2,}/g, '$1$1');

  // Rule 1: blocked words — checks full substring AND prefix matches
  // Prefix matching means 'fuc' will block 'fuck', 'fucker', 'fucking' etc.
  const normTokens = normalised.split(/\s+/);
  for (const word of BLOCKED_WORDS) {
    const normWord = word.replace(/[^a-z0-9\s]/g, '');
    if (normalised.includes(normWord) || lower.includes(word)) {
      return `Review contains inappropriate language. Please keep it respectful.`;
    }
    for (const token of normTokens) {
      if (token.startsWith(normWord) || (normWord.startsWith(token) && token.length >= 3)) {
        return `Review contains inappropriate language. Please keep it respectful.`;
      }
    }
  }

  // Rule 2: spam — same word 5+ times in a row
  const words = text.trim().toLowerCase().split(/\s+/);
  if (words.length >= 5) {
    let streak = 1;
    for (let i = 1; i < words.length; i++) {
      if (words[i] === words[i - 1]) { streak++; if (streak >= 5) return 'Review looks like spam.'; }
      else streak = 1;
    }
  }

  // Rule 3: shouting — over 60% caps in text longer than 10 chars
  const letters = text.replace(/[^a-zA-Z]/g, '');
  if (letters.length > 10) {
    const upperRatio = letters.replace(/[^A-Z]/g, '').length / letters.length;
    if (upperRatio > 0.6) return 'Please avoid writing in ALL CAPS.';
  }

  return null; // passed all checks
}
// ──────────────────────────────────────────────────────────────────────────


const sign = (user) => jwt.sign(
  { id: user.id, username: user.username, role: user.role },
  process.env.JWT_SECRET,
  { expiresIn: '7d' }
);

// ─── Auth ──────────────────────────────────────────────────────────────────

exports.register = async (req, res) => {
  try {
    const { username, email, password } = req.body;
    if (!username || !email || !password)
      return res.status(400).json({ error: 'All fields required' });

    const hash = await bcrypt.hash(password, 10);
    const [result] = await db.execute(
      'INSERT INTO users (username, email, password) VALUES (?, ?, ?)',
      [username, email, hash]
    );
    const [[user]] = await db.execute('SELECT * FROM users WHERE id = ?', [result.insertId]);
    res.status(201).json({ token: sign(user), user: { id: user.id, username: user.username, role: user.role } });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY')
      return res.status(409).json({ error: 'Username or email already taken' });
    res.status(500).json({ error: err.message });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const [[user]] = await db.execute('SELECT * FROM users WHERE email = ?', [email]);
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ error: 'Invalid credentials' });

    res.json({ token: sign(user), user: { id: user.id, username: user.username, role: user.role, avatar: user.avatar } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getProfile = async (req, res) => {
  try {
    const [[user]] = await db.execute(
      'SELECT id, username, email, avatar, role, created_at FROM users WHERE id = ?',
      [req.user.id]
    );
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const { username, avatar } = req.body;
    await db.execute('UPDATE users SET username = ?, avatar = ? WHERE id = ?',
      [username, avatar, req.user.id]);
    res.json({ message: 'Profile updated' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ─── Watchlist ─────────────────────────────────────────────────────────────

exports.getWatchlist = async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT w.*, a.title, a.cover_image, a.episodes, a.score, a.type, a.status as anime_status
       FROM watchlist w JOIN anime a ON a.id = w.anime_id
       WHERE w.user_id = ? ORDER BY w.updated_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.addToWatchlist = async (req, res) => {
  try {
    const { anime_id, status = 'plan_to_watch' } = req.body;
    await db.execute(
      `INSERT INTO watchlist (user_id, anime_id, status)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE status = VALUES(status), updated_at = NOW()`,
      [req.user.id, anime_id, status]
    );
    res.json({ message: 'Watchlist updated' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.updateWatchlist = async (req, res) => {
  try {
    const { status, progress } = req.body;
    await db.execute(
      'UPDATE watchlist SET status = ?, progress = ?, updated_at = NOW() WHERE user_id = ? AND anime_id = ?',
      [status, progress, req.user.id, req.params.anime_id]
    );
    res.json({ message: 'Updated' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.removeFromWatchlist = async (req, res) => {
  try {
    await db.execute('DELETE FROM watchlist WHERE user_id = ? AND anime_id = ?',
      [req.user.id, req.params.anime_id]);
    res.json({ message: 'Removed' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ─── Reviews ───────────────────────────────────────────────────────────────

exports.addReview = async (req, res) => {
  try {
    const { anime_id, rating, review_text } = req.body;
    if (!rating || rating < 1 || rating > 10)
      return res.status(400).json({ error: 'Rating must be 1-10' });

    // Run rule-based moderation on the review text
    const moderationError = moderateReview(review_text);
    if (moderationError) {
      return res.status(400).json({ error: moderationError });
    }

    await db.execute(
      `INSERT INTO reviews (user_id, anime_id, rating, review_text)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE rating = VALUES(rating), review_text = VALUES(review_text), updated_at = NOW()`,
      [req.user.id, anime_id, rating, review_text]
    );
    res.json({ message: 'Review submitted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.deleteReview = async (req, res) => {
  try {
    await db.execute('DELETE FROM reviews WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]);
    res.json({ message: 'Review deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ─── Admin: All users ──────────────────────────────────────────────────────

exports.getAllUsers = async (req, res) => {
  try {
    const [rows] = await db.execute(
      'SELECT id, username, email, role, avatar, created_at FROM users ORDER BY created_at DESC'
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.deleteUser = async (req, res) => {
  try {
    await db.execute('DELETE FROM users WHERE id = ?', [req.params.id]);
    res.json({ message: 'User deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
