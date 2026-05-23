const express = require('express');
const router = express.Router();
const c = require('../controllers/userController');
const { auth, adminOnly } = require('../middleware/auth');
const sc = require('../controllers/searchController');
const nc = require('../controllers/notificationController');

// Auth
router.post('/register', c.register);
router.post('/login', c.login);

// Search
router.get('/search', sc.search);
router.get('/search/suggest', sc.suggest);

// Profile (protected)
router.get('/profile', auth, c.getProfile);
router.put('/profile', auth, c.updateProfile);

// Watchlist (protected)
router.get('/watchlist', auth, c.getWatchlist);
router.post('/watchlist', auth, c.addToWatchlist);
router.put('/watchlist/:anime_id', auth, c.updateWatchlist);
router.delete('/watchlist/:anime_id', auth, c.removeFromWatchlist);

// Reviews (protected)
router.post('/reviews', auth, c.addReview);
router.delete('/reviews/:id', auth, c.deleteReview);

// Notifications (protected)
router.get('/notifications', auth, nc.getAll);
router.get('/notifications/unread-count', auth, nc.getUnreadCount);
router.patch('/notifications/:id/read', auth, nc.markRead);
router.patch('/notifications/read-all', auth, nc.markAllRead);
router.delete('/notifications/:id', auth, nc.deleteOne);

// Admin
router.get('/admin/users', adminOnly, c.getAllUsers);
router.delete('/admin/users/:id', adminOnly, c.deleteUser);
router.post('/admin/notifications/send', adminOnly, nc.sendManual);

module.exports = router;
