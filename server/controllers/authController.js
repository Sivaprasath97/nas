const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const sendEmail = require('../utils/sendEmail');
const crypto = require('crypto');

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
const registerUser = async (req, res) => {
  const { name, email, phone, password } = req.body;
  const image = req.file ? req.file.filename : null;

  try {
    let user = await User.findOne({ email });

    if (user) {
      if (user.isVerified) {
        return res.status(400).json({ message: 'User already exists' });
      } else {
        // If unverified, update their details and verify immediately
        user.name = name;
        user.phone = phone;
        user.password = password;
        user.image = image;
        user.isVerified = true;
        user.otp = undefined;
        user.otpExpires = undefined;
        await user.save();
      }
    } else {
      user = await User.create({
        name,
        email,
        phone,
        password,
        image,
        isVerified: true,
      });
    }

    if (user) {
      return res.status(201).json({
        message: 'Registration successful.',
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        image: user.image,
        role: user.role,
        token: generateToken(user._id),
      });
    } else {
      res.status(400).json({ message: 'Invalid user data' });
    }
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ message: 'Registration failed. Please try again.' });
  }
};

// @desc    Verify Email OTP
// @route   POST /api/auth/verify-otp
// @access  Public
const verifyOTP = async (req, res) => {
  const { email, otp } = req.body;

  try {
    const user = await User.findOne({
      email,
      otp,
      otpExpires: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired OTP' });
    }

    user.isVerified = true;
    user.otp = undefined;
    user.otpExpires = undefined;
    await user.save();

    res.json({
      message: 'Email verified successfully. You can now login.',
      _id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      image: user.image,
      role: user.role,
      token: generateToken(user._id),
    });
  } catch (error) {
    console.error('VerifyOTP error:', error);
    res.status(500).json({ message: 'OTP verification failed. Please try again.' });
  }
};

// @desc    Auth user & get token
// @route   POST /api/auth/login
// @access  Public
const loginUser = async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await User.findOne({ email });

    if (user && (await user.matchPassword(password))) {
      // Auto-verify user to completely bypass OTP validation
      if (!user.isVerified) {
        user.isVerified = true;
        user.otp = undefined;
        user.otpExpires = undefined;
        await user.save();
      }

      res.json({
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        image: user.image,
        role: user.role,
        token: generateToken(user._id),
      });
    } else {
      res.status(401).json({ message: 'Invalid email or password' });
    }
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Login failed. Please try again.' });
  }
};

// @desc    Forgot Password - Send OTP
// @route   POST /api/auth/forgot-password
// @access  Public
const forgotPassword = async (req, res) => {
  const { email } = req.body;

  try {
    const user = await User.findOne({ email });

    // Always return the same message to prevent email enumeration
    if (!user) {
      return res.json({ message: 'If that email is registered, you will receive an OTP.' });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    user.otp = otp;
    user.otpExpires = Date.now() + 10 * 60 * 1000;
    await user.save();

    sendEmail({
      email: user.email,
      subject: 'Password Reset OTP',
      message: `Your password reset OTP is: ${otp}. It will expire in 10 minutes.`,
      html: `<h1>Password Reset</h1><p>Your password reset OTP is: <strong>${otp}</strong></p><p>It will expire in 10 minutes.</p>`,
    }).catch((err) => {
      console.error('Background Password Reset Email sending failed:', err.message);
    });

    res.json({ message: 'If that email is registered, you will receive an OTP.' });
  } catch (error) {
    console.error('ForgotPassword error:', error);
    res.status(500).json({ message: 'Failed to send OTP. Please try again.' });
  }
};

// @desc    Reset Password
// @route   POST /api/auth/reset-password
// @access  Public
const resetPassword = async (req, res) => {
  const { email, otp, password } = req.body;

  try {
    const user = await User.findOne({
      email,
      otp,
      otpExpires: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired OTP' });
    }

    user.password = password;
    user.otp = undefined;
    user.otpExpires = undefined;
    await user.save();

    res.json({ message: 'Password reset successful' });
  } catch (error) {
    console.error('ResetPassword error:', error);
    res.status(500).json({ message: 'Password reset failed. Please try again.' });
  }
};

// @desc    Resend OTP
// @route   POST /api/auth/resend-otp
// @access  Public
const resendOTP = async (req, res) => {
  const { email } = req.body;

  try {
    const user = await User.findOne({ email });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (user.isVerified) {
      return res.status(400).json({ message: 'Email is already verified' });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    user.otp = otp;
    user.otpExpires = Date.now() + 10 * 60 * 1000;
    await user.save();

    sendEmail({
      email: user.email,
      subject: 'Verification OTP (Resent)',
      message: `Your new verification OTP is: ${otp}. It will expire in 10 minutes.`,
      html: `<h1>Email Verification</h1><p>Your new verification OTP is: <strong>${otp}</strong></p><p>It will expire in 10 minutes.</p>`,
    }).catch((err) => {
      console.error('Background Resend OTP Email sending failed:', err.message);
    });

    res.json({ message: 'OTP resent to your email', otp: process.env.NODE_ENV === 'development' ? otp : undefined });
  } catch (error) {
    console.error('ResendOTP error:', error);
    res.status(500).json({ message: 'Failed to resend OTP. Please try again.' });
  }
};

module.exports = {
  registerUser,
  verifyOTP,
  loginUser,
  forgotPassword,
  resetPassword,
  resendOTP,
};
