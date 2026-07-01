const express = require('express');
const router = express.Router();
const {
  getNotifications,
  clearAllNotifications,
} = require('../controllers/notificationController');
const { protect, admin } = require('../middleware/authMiddleware');

router.route('/')
  .get(protect, getNotifications);

router.route('/clear')
  .delete(protect, clearAllNotifications);

module.exports = router;
