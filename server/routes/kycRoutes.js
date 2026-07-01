const express = require('express');
const router = express.Router();
const { 
  submitKYC, 
  getMyKYC, 
  getKYCs, 
  updateKYCStatus 
} = require('../controllers/kycController');
const { protect, admin } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

router.get('/me', protect, getMyKYC);
router.post('/', protect, upload.single('upload_proof'), submitKYC);

// Admin routes
router.get('/', protect, admin, getKYCs);
router.put('/:id/status', protect, admin, updateKYCStatus);

module.exports = router;
