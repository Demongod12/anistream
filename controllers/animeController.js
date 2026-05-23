const db = require('../config/db');
const { generateForAnime } = require('./notificationController');

// ─── Helpers ───────────────────────────────────────────────────────────────

const JIKAN = process.env.JIKAN_API_BASE || 'https://api.jikan.moe/v4';

async function fetchFromJikan(path) {
  const res = await fetch(`${JIKAN}${path}`);
  if (!res.ok) throw new Error(`Jikan API error: ${res.status}`);
  return res.json();
}

function mapJikanAnime(a) {
  return {
    mal_id: a.mal_id,
    title: a.title || a.title_english || 'Unknown',
    title_japanese: a.title_japanese || null,
    synopsis: a.synopsis || null,
    cover_image: a.images?.jpg?.large_image_url || a.images?.jpg?.image_url || null,
    banner_image: a.images?.jpg?.large_image_url || null,
    trailer_url: a.trailer?.url || null,
    type: ['TV','Movie','OVA','ONA','Special','Music'].includes(a.type) ? a.type : 'TV',
    status: a.status === 'Currently Airing' ? 'Airing'
          : a.status === 'Not yet aired' ? 'Upcoming' : 'Finished',
    episodes: a.episodes || null,
    duration: a.duration || null,
    rating: a.rating || null,
    score: a.score || null,
    scored_by: a.scored_by || null,
    rank: a.rank || null,
    popularity: a.popularity || null,
    genres: JSON.stringify((a.genres || []).map(g => g.name)),
    studios: JSON.stringify((a.studios || []).map(s => s.name)),
    aired_from: a.aired?.from ? a.aired.from.substring(0, 10) : null,
    aired_to: a.aired?.to ? a.aired.to.substring(0, 10) : null,
    season: a.season || null,
    year: a.year || null,
    source: a.source || null,
  };
}

// ─── Sync from Jikan API into DB ───────────────────────────────────────────

async function upsertAnime(animeData) {
  const keys = Object.keys(animeData);
  const values = Object.values(animeData);
  const placeholders = keys.map(() => '?').join(', ');
  const updates = keys.map(k => `${k} = VALUES(${k})`).join(', ');

  const sql = `
    INSERT INTO anime (${keys.join(', ')})
    VALUES (${placeholders})
    ON DUPLICATE KEY UPDATE ${updates}, updated_at = NOW()
  `;
  const [result] = await db.execute(sql, values);
  return result;
}

// Sync top airing from Jikan into DB
exports.syncAiring = async (req, res) => {
  try {
    const data = await fetchFromJikan('/anime?status=airing&limit=25&order_by=score&sort=desc');
    let notifCount = 0;
    for (let i = 0; i < data.data.length; i++) {
      const a = data.data[i];
      const mapped = { ...mapJikanAnime(a), is_trending: 1, is_featured: i < 5 ? 1 : 0 };

      // Check if this anime existed before as Upcoming (status change → notify)
      const [[existing]] = await db.execute(
        'SELECT id, status FROM anime WHERE mal_id = ?', [a.mal_id]
      );

      await upsertAnime(mapped);

      if (existing && existing.status === 'Upcoming') {
        // Was upcoming, now airing — notify watchers
        notifCount += await generateForAnime(existing.id, 'status_change');
      }
    }
    res.json({ message: `Synced ${data.data.length} airing anime`, notifications_sent: notifCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Sync upcoming season from Jikan into DB
exports.syncUpcoming = async (req, res) => {
  try {
    const data = await fetchFromJikan('/seasons/upcoming?limit=25');
    for (const a of data.data) {
      await upsertAnime(mapJikanAnime(a));
    }
    res.json({ message: `Synced ${data.data.length} upcoming anime` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Sync a single anime by MAL ID
exports.syncById = async (req, res) => {
  try {
    const { mal_id } = req.params;
    const data = await fetchFromJikan(`/anime/${mal_id}`);
    await upsertAnime(mapJikanAnime(data.data));
    res.json({ message: 'Synced', anime: data.data.title });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ─── Read from DB (served to frontend) ────────────────────────────────────

exports.getAll = async (req, res) => {
  try {
    const { page = 1, limit = 24, status, type, genre, season, year } = req.query;
    const offset = (page - 1) * limit;
    const conditions = [];
    const params = [];

    if (status) { conditions.push('status = ?'); params.push(status); }
    if (type)   { conditions.push('type = ?');   params.push(type); }
    if (season) { conditions.push('season = ?'); params.push(season); }
    if (year)   { conditions.push('year = ?');   params.push(year); }
    if (genre)  { conditions.push('JSON_CONTAINS(genres, ?)'); params.push(JSON.stringify(genre)); }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await db.execute(
      `SELECT * FROM anime ${where} ORDER BY score DESC, popularity ASC LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), parseInt(offset)]
    );
    const [[{ total }]] = await db.execute(`SELECT COUNT(*) AS total FROM anime ${where}`, params);

    res.json({ data: rows, total, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getById = async (req, res) => {
  try {
    const [[anime]] = await db.execute('SELECT * FROM anime WHERE id = ?', [req.params.id]);
    if (!anime) return res.status(404).json({ error: 'Not found' });

    const [episodes] = await db.execute(
      'SELECT * FROM episodes WHERE anime_id = ? ORDER BY episode_number',
      [req.params.id]
    );
    const [reviews] = await db.execute(
      `SELECT r.*, u.username, u.avatar FROM reviews r
       JOIN users u ON u.id = r.user_id
       WHERE r.anime_id = ? ORDER BY r.created_at DESC`,
      [req.params.id]
    );

    res.json({ ...anime, episodes, reviews });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getTrending = async (req, res) => {
  try {
    let [rows] = await db.execute(
      'SELECT * FROM anime WHERE is_trending = 1 ORDER BY score DESC LIMIT 10'
    );
    if (!rows.length) {
      [rows] = await db.execute(
        'SELECT * FROM anime ORDER BY score DESC LIMIT 10'
      );
    }
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getUpcoming = async (req, res) => {
  try {
    const [rows] = await db.execute(
      "SELECT * FROM anime WHERE status = 'Upcoming' ORDER BY aired_from ASC LIMIT 12"
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getFeatured = async (req, res) => {
  try {
    let [rows] = await db.execute(
      'SELECT * FROM anime WHERE is_featured = 1 ORDER BY score DESC LIMIT 5'
    );
    // Fallback: if nothing is manually featured, return top scored anime
    if (!rows.length) {
      [rows] = await db.execute(
        'SELECT * FROM anime ORDER BY score DESC LIMIT 5'
      );
    }
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getSchedule = async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT s.*, a.title, a.cover_image, a.mal_id
       FROM schedule s JOIN anime a ON a.id = s.anime_id
       ORDER BY FIELD(s.day_of_week,'Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'), s.air_time`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Admin CRUD
exports.create = async (req, res) => {
  try {
    const data = mapJikanAnime(req.body);
    await upsertAnime(data);
    res.json({ message: 'Anime added' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Admin: manually add anime (no Jikan, fields come straight from the form)
exports.createManual = async (req, res) => {
  try {
    const allowed = [
      'title','title_japanese','synopsis','type','status','episodes','score',
      'scored_by','rank','popularity','year','season','source','duration','rating',
      'cover_image','banner_image','trailer_url','genres','studios',
      'aired_from','aired_to','is_trending','is_featured'
    ];
    const data = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) data[key] = req.body[key];
    }
    if (!data.title) return res.status(400).json({ error: 'Title is required' });
    // Ensure genres/studios are stored as JSON strings
    if (data.genres && typeof data.genres !== 'string') data.genres = JSON.stringify(data.genres);
    if (data.studios && typeof data.studios !== 'string') data.studios = JSON.stringify(data.studios);
    if (!data.genres) data.genres = '[]';
    if (!data.studios) data.studios = '[]';

    const keys = Object.keys(data);
    const values = Object.values(data);
    const placeholders = keys.map(() => '?').join(', ');
    const [result] = await db.execute(
      `INSERT INTO anime (${keys.join(', ')}) VALUES (${placeholders})`,
      values
    );
    res.status(201).json({ message: 'Anime added manually', id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.update = async (req, res) => {
  try {
    const fields = Object.keys(req.body).map(k => `${k} = ?`).join(', ');
    const values = [...Object.values(req.body), req.params.id];
    await db.execute(`UPDATE anime SET ${fields}, updated_at = NOW() WHERE id = ?`, values);
    res.json({ message: 'Updated' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.remove = async (req, res) => {
  try {
    await db.execute('DELETE FROM anime WHERE id = ?', [req.params.id]);
    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.toggleFeatured = async (req, res) => {
  try {
    await db.execute('UPDATE anime SET is_featured = NOT is_featured WHERE id = ?', [req.params.id]);
    res.json({ message: 'Toggled featured' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.toggleTrending = async (req, res) => {
  try {
    await db.execute('UPDATE anime SET is_trending = NOT is_trending WHERE id = ?', [req.params.id]);
    res.json({ message: 'Toggled trending' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
