const express = require('express');
const router = express.Router();
const { getSettings, saveSettings } = require('../controllers/settingsController');
const { protect, admin } = require('../middleware/authMiddleware');

router.get('/', getSettings); // Public — so sidebar/title can fetch app_name
router.post('/', protect, admin, saveSettings);

module.exports = router;
