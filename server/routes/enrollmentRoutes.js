const express = require('express');
const router = express.Router();
const {
  enrollInScheme,
  getMyEnrollments,
  getEnrollmentById,
  getAllEnrollmentsForAdmin,
  getEnrollmentsByUserId,
  adminEnrollUser,
} = require('../controllers/enrollmentController');
const { protect, admin } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

router.route('/')
  .post(protect, upload.single('enrollment_proof'), enrollInScheme);

router.route('/my')
  .get(protect, getMyEnrollments);

router.route('/all')
  .get(protect, admin, getAllEnrollmentsForAdmin);

router.route('/admin-enroll')
  .post(protect, admin, adminEnrollUser);

router.route('/user/:id')
  .get(protect, admin, getEnrollmentsByUserId);

router.route('/:id')
  .get(protect, getEnrollmentById);

module.exports = router;
