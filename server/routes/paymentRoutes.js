const express = require('express');
const router = express.Router();
const {
  submitPayment,
  getPaymentsByEnrollment,
  getMyPayments,
  getAllPaymentsForAdmin,
  getPendingPaymentsForAdmin,
  adminApproveRejectPayment,
  handlePaymentCallback,
  getUnpaidUsers,
  adminPayForUser,
} = require('../controllers/paymentController');
const { protect, admin } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

router.get('/callback', handlePaymentCallback);

router.route('/')
  .post(protect, upload.single('payment_proof'), submitPayment);

router.route('/all')
  .get(protect, admin, getAllPaymentsForAdmin);

router.route('/pending')
  .get(protect, admin, getPendingPaymentsForAdmin);

router.route('/unpaid')
  .get(protect, admin, getUnpaidUsers);

router.route('/admin-approve')
  .post(protect, admin, adminApproveRejectPayment);

router.route('/admin-pay')
  .post(protect, admin, adminPayForUser);

router.route('/my')
  .get(protect, getMyPayments);

router.route('/enrollment/:id')
  .get(protect, getPaymentsByEnrollment);

module.exports = router;
