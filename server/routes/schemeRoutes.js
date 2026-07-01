const express = require('express');
const router = express.Router();
const {
  getSchemes,
  getSchemeById,
  createScheme,
  updateScheme,
  deleteScheme,
} = require('../controllers/schemeController');
const { protect, admin } = require('../middleware/authMiddleware');

router.route('/').get(protect, getSchemes).post(protect, admin, createScheme);
router
  .route('/:id')
  .get(protect, getSchemeById)
  .put(protect, admin, updateScheme)
  .delete(protect, admin, deleteScheme);

module.exports = router;
