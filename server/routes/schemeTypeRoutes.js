const express = require('express');
const router = express.Router();
const {
  getSchemeTypes,
  createSchemeType,
  updateSchemeType,
  deleteSchemeType,
} = require('../controllers/schemeTypeController');
const { protect, admin } = require('../middleware/authMiddleware');

router
  .route('/')
  .get(protect, getSchemeTypes)
  .post(protect, admin, createSchemeType);
router
  .route('/:id')
  .put(protect, admin, updateSchemeType)
  .delete(protect, admin, deleteSchemeType);

module.exports = router;
