const express = require('express');
const router = express.Router();
const { 
  registerUser, 
  loginUser, 
  verifyOTP, 
  forgotPassword, 
  resetPassword,
  resendOTP,
} = require('../controllers/authController');
const upload = require('../middleware/uploadMiddleware');

router.post('/register', upload.single('image'), registerUser);
router.post('/verify-otp', verifyOTP);
router.post('/login', loginUser);
router.post('/resend-otp', resendOTP);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);

module.exports = router;
