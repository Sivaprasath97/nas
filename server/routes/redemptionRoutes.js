const express = require('express');
const router = express.Router();
const {
  requestRedemption,
  getMyRedemptions,
  getRedemptionsForAdmin,
  updateRedemptionStatus,
} = require('../controllers/redemptionController');
const { protect, admin } = require('../middleware/authMiddleware');

router.route('/')
  .post(protect, requestRedemption)
  .get(protect, admin, getRedemptionsForAdmin);

router.route('/my')
  .get(protect, getMyRedemptions);

router.route('/:id/status')
  .put(protect, admin, updateRedemptionStatus);

module.exports = router;
