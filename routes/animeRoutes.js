const express = require('express');
const router = express.Router();
const c = require('../controllers/animeController');
const { auth, adminOnly } = require('../middleware/auth');

// Public routes
router.get('/', c.getAll);
router.get('/trending', c.getTrending);
router.get('/upcoming', c.getUpcoming);
router.get('/featured', c.getFeatured);
router.get('/schedule', c.getSchedule);
router.get('/:id', c.getById);

// Admin-only sync + CRUD
router.post('/sync/airing',    adminOnly, c.syncAiring);
router.post('/sync/upcoming',  adminOnly, c.syncUpcoming);
router.post('/sync/:mal_id',   adminOnly, c.syncById);
router.post('/manual',         adminOnly, c.createManual);
router.post('/',               adminOnly, c.create);
router.put('/:id',             adminOnly, c.update);
router.delete('/:id',          adminOnly, c.remove);
router.patch('/:id/featured',  adminOnly, c.toggleFeatured);
router.patch('/:id/trending',  adminOnly, c.toggleTrending);

module.exports = router;
