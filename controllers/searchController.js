const db = require('../config/db');

exports.search = async (req, res) => {
  try {
    const { q, type, status, genre, year, season, page = 1, limit = 20 } = req.query;
    if (!q && !genre && !type && !status) {
      return res.status(400).json({ error: 'Provide at least one search parameter' });
    }

    const conditions = [];
    const params = [];

    if (q) {
      conditions.push('(MATCH(title) AGAINST(? IN BOOLEAN MODE) OR title LIKE ?)');
      params.push(q + '*', `%${q}%`);
    }
    if (type)   { conditions.push('type = ?');   params.push(type); }
    if (status) { conditions.push('status = ?'); params.push(status); }
    if (year)   { conditions.push('year = ?');   params.push(year); }
    if (season) { conditions.push('season = ?'); params.push(season); }
    if (genre)  { conditions.push('JSON_CONTAINS(genres, ?)'); params.push(JSON.stringify(genre)); }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (page - 1) * limit;

    const [rows] = await db.execute(
      `SELECT id, mal_id, title, cover_image, type, status, episodes, score, year, season, genres
       FROM anime ${where}
       ORDER BY score DESC
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), parseInt(offset)]
    );

    const [[{ total }]] = await db.execute(
      `SELECT COUNT(*) AS total FROM anime ${where}`,
      params
    );

    res.json({ data: rows, total, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.suggest = async (req, res) => {
  try {
    const { q } = req.query;
    if (!q) return res.json([]);
    const [rows] = await db.execute(
      'SELECT id, title, cover_image, type FROM anime WHERE title LIKE ? LIMIT 8',
      [`%${q}%`]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
