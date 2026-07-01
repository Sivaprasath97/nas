const express = require('express');
const router = express.Router();
const { getTerms, updateTerms } = require('../controllers/termsController');
const { protect, admin } = require('../middleware/authMiddleware');

router.route('/')
  .get(getTerms)
  .post(protect, admin, updateTerms);

module.exports = router;
