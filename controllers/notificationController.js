const db = require('../config/db');

// ─── Get unread count ───────────────────────────────────────────────────────
exports.getUnreadCount = async (req, res) => {
  try {
    const [[{ count }]] = await db.execute(
      'SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0',
      [req.user.id]
    );
    res.json({ count });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ─── Get all notifications for a user ──────────────────────────────────────
exports.getAll = async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT n.*, a.title AS anime_title, a.cover_image
       FROM notifications n
       JOIN anime a ON a.id = n.anime_id
       WHERE n.user_id = ?
       ORDER BY n.created_at DESC
       LIMIT 30`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ─── Mark one notification as read ─────────────────────────────────────────
exports.markRead = async (req, res) => {
  try {
    await db.execute(
      'UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );
    res.json({ message: 'Marked as read' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ─── Mark ALL notifications as read ────────────────────────────────────────
exports.markAllRead = async (req, res) => {
  try {
    await db.execute(
      'UPDATE notifications SET is_read = 1 WHERE user_id = ?',
      [req.user.id]
    );
    res.json({ message: 'All marked as read' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ─── Delete a notification ──────────────────────────────────────────────────
exports.deleteOne = async (req, res) => {
  try {
    await db.execute(
      'DELETE FROM notifications WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );
    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ─── Admin: trigger notifications for a synced anime ───────────────────────
exports.generateForAnime = async (animeId, type = 'new_episode', episodeNum = null) => {
  try {
    // Find all users who have this anime in their watchlist (watching or plan_to_watch)
    const [users] = await db.execute(
      `SELECT DISTINCT w.user_id, a.title
       FROM watchlist w
       JOIN anime a ON a.id = w.anime_id
       WHERE w.anime_id = ?
         AND w.status IN ('watching', 'plan_to_watch')`,
      [animeId]
    );

    if (!users.length) return 0;

    const title = users[0].title;
    let message = '';
    if (type === 'new_episode' && episodeNum) {
      message = `Episode ${episodeNum} of "${title}" is now available!`;
    } else if (type === 'status_change') {
      message = `"${title}" has started airing!`;
    } else if (type === 'upcoming_reminder') {
      message = `"${title}" is starting soon — mark your calendar!`;
    } else {
      message = `"${title}" has been updated.`;
    }

    // Insert notifications in bulk
    for (const u of users) {
      await db.execute(
        `INSERT INTO notifications (user_id, anime_id, type, message)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE id=id`, // avoid exact duplicates (same minute)
        [u.user_id, animeId, type, message]
      );
    }

    return users.length;
  } catch (err) {
    console.error('Notification generation error:', err.message);
    return 0;
  }
};

// ─── Admin: manually send notification to all watchers of an anime ──────────
exports.sendManual = async (req, res) => {
  try {
    const { anime_id, message, type = 'new_episode' } = req.body;
    if (!anime_id || !message) return res.status(400).json({ error: 'anime_id and message required' });

    const [users] = await db.execute(
      `SELECT DISTINCT user_id FROM watchlist
       WHERE anime_id = ? AND status IN ('watching', 'plan_to_watch')`,
      [anime_id]
    );

    for (const u of users) {
      await db.execute(
        'INSERT INTO notifications (user_id, anime_id, type, message) VALUES (?, ?, ?, ?)',
        [u.user_id, anime_id, type, message]
      );
    }

    res.json({ message: `Sent to ${users.length} users` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
