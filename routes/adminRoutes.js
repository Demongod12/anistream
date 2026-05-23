const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { adminOnly } = require('../middleware/auth');

// Dashboard stats
router.get('/stats', adminOnly, async (req, res) => {
  try {
    const [[{ totalAnime }]] = await db.execute('SELECT COUNT(*) AS totalAnime FROM anime');
    const [[{ totalUsers }]] = await db.execute('SELECT COUNT(*) AS totalUsers FROM users');
    const [[{ totalReviews }]] = await db.execute('SELECT COUNT(*) AS totalReviews FROM reviews');
    const [[{ totalWatchlist }]] = await db.execute('SELECT COUNT(*) AS totalWatchlist FROM watchlist');
    res.json({ totalAnime, totalUsers, totalReviews, totalWatchlist });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// All reviews (admin view)
router.get('/reviews', adminOnly, async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT r.*, u.username, a.title AS anime_title
       FROM reviews r
       JOIN users u ON u.id = r.user_id
       JOIN anime a ON a.id = r.anime_id
       ORDER BY r.created_at DESC`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/reviews/:id', adminOnly, async (req, res) => {
  try {
    await db.execute('DELETE FROM reviews WHERE id = ?', [req.params.id]);
    res.json({ message: 'Review deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
