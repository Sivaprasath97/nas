const crypto = require('crypto');
const Log = require('../models/Log');
const EnrollmentScheme = require('../models/EnrollmentScheme');
const LiveRate = require('../models/LiveRate');
const Scheme = require('../models/Scheme');
const Settings = require('../models/Settings');
const instamojo = require('../utils/instamojo');
const { createNotification } = require('./notificationController');
const { getNextInvoiceId } = require('../utils/invoice');

// Helper function to calculate grams
const calculateGrams = (amount, metalType, liveRate) => {
  if (!liveRate) return 0;
  let ratePerGram = 0;
  if (metalType.toLowerCase().includes('gold')) {
    ratePerGram = liveRate.gold_per_gram;
  } else if (metalType.toLowerCase().includes('silver')) {
    ratePerGram = liveRate.silver_per_gram;
  }
  return ratePerGram > 0 ? Number((amount / ratePerGram).toFixed(4)) : 0;
};

// @desc    Submit a monthly payment
// @route   POST /api/payments
// @access  Private
const submitPayment = async (req, res) => {
  // Trim fields because FormData strings might have extra spaces/quotes
  let { enrollment_scheme_id, amount, payment_method, transaction_id } = req.body;
  if (enrollment_scheme_id) enrollment_scheme_id = enrollment_scheme_id.replace(/['"]+/g, '').trim();
  const isOnline = payment_method === 'Online Payment';
  
  const image = req.file ? req.file.filename : null;

  try {
    const enrollment = await EnrollmentScheme.findById(enrollment_scheme_id).populate('scheme_id');
    if (!enrollment) {
      return res.status(404).json({ message: `Enrollment not found for ID: ${enrollment_scheme_id}` });
    }

    if (enrollment.status === 'completed') {
      return res.status(400).json({ message: 'Scheme already completed' });
    }

    const schemeType = enrollment.scheme_id.scheme_type;

    // Validate minimum payment amount from settings
    const settings = await Settings.findOne();
    const schemeSettings = settings?.scheme_min_amounts?.find((item) => String(item.scheme_id?._id || item.scheme_id) === String(enrollment.scheme_id._id));
    if (schemeSettings && Number(amount) < schemeSettings.min_amount) {
      return res.status(400).json({ message: `Minimum payment for this scheme is ₹${schemeSettings.min_amount}` });
    }

    // FD 11+1 Month: One time payment only
    if (schemeType === 'FD 11+1 Month') {
      return res.status(400).json({ message: 'FD schemes do not require monthly payments.' });
    }

    // Check number of payments (Only for non-Anytime schemes)
    const paymentCount = await Log.countDocuments({ enrollment_scheme_id });
    if (!schemeType.toLowerCase().includes('anytime') && paymentCount >= 11) {
      return res.status(400).json({ message: '11 installments already completed for this scheme.' });
    }

    // Scheme specific amount validation
    if (schemeType === '11+1 Month') {
      if (Number(amount) !== enrollment.initial_deposit_amount) {
        return res.status(400).json({ message: `For this scheme, payment must be exactly ₹${enrollment.initial_deposit_amount}.` });
      }
    } else if (schemeType === 'Anytime 11+1 Month') {
      if (Number(amount) <= 0) {
        return res.status(400).json({ message: 'Please enter a valid amount.' });
      }
    }

    // Fetch latest LiveRate and calculate Gram Value
    const latestLiveRate = await LiveRate.findOne().sort({ createdAt: -1 });
    const gram_value = calculateGrams(Number(amount), enrollment.scheme_id.metal_type, latestLiveRate);

    // Choose relevant rate
    let currentRate = 0;
    if (enrollment.scheme_id.metal_type.toLowerCase().includes('gold')) {
        currentRate = latestLiveRate ? latestLiveRate.gold_per_gram : 0;
    } else if (enrollment.scheme_id.metal_type.toLowerCase().includes('silver')) {
        currentRate = latestLiveRate ? latestLiveRate.silver_per_gram : 0;
    }

    // Generate Invoice ID
    const invoice_id = await getNextInvoiceId();

    const payment = await Log.create({
      enrollment_scheme_id,
      month: paymentCount + 1,
      amount: Number(amount),
      gram_value,
      status: 'pending',
      payment_method,
      transaction_id: isOnline || payment_method === 'Cash' ? null : transaction_id,
      image: isOnline || payment_method === 'Cash' ? null : image,
      live_rate: currentRate,
      invoice_id,
    });

    if (isOnline) {
      const paymentResponse = await instamojo.createPaymentRequest({
        amount: amount,
        purpose: `Payment: ${enrollment.scheme_id.scheme_name} - Month ${paymentCount + 1}`,
        buyer_name: req.user.name,
        email: req.user.email,
        phone: req.user.phone || '9999999999',
      });

      if (paymentResponse.success) {
        // Store request ID in the pending log
        payment.payment_request_id = paymentResponse.payment_request_id;
        await payment.save();

        // Also store in enrollment if this is the first payment (Month 1)
        if (payment.month === 1) {
          enrollment.payment_request_id = paymentResponse.payment_request_id;
          await enrollment.save();
        }

        return res.status(201).json({
          success: true,
          payment_url: paymentResponse.payment_url,
          payment_id: payment._id,
          payment_request_id: paymentResponse.payment_request_id,
          enrollment_id: enrollment._id
        });
      } else {
        // FALLBACK: Keep as pending for manual approval
        console.error("Instamojo Initiation Failed:", paymentResponse.error);
        return res.status(201).json({
          success: true,
          message: "Payment initiation failed, but your payment is saved as pending. Please contact admin.",
          is_fallback: true,
          payment_id: payment._id
        });
      }
    }

    // Trigger notification for admin
    await createNotification(
      req.user._id,
      'Payment',
      `${req.user.name} submitted a ₹${amount} payment for ${enrollment.scheme_id.scheme_name}`,
      payment._id,
      true
    );

    res.status(201).json(payment);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Handle Payment Callback (After Instamojo success)
// @route   GET /api/payments/callback
// @access  Public (Called by Instamojo redirect or frontend)
const handlePaymentCallback = async (req, res) => {
  const { payment_id, payment_status, payment_request_id, mac } = req.query;

  // Verify Instamojo MAC signature when salt is configured
  const salt = process.env.INSTAMOJO_SALT;
  if (salt && mac) {
    const ordered = { payment_id, payment_request_id, payment_status };
    const message = Object.keys(ordered).sort().map(k => ordered[k]).join('|');
    const expected = crypto.createHmac('sha1', salt).update(message).digest('hex');
    if (expected !== mac) {
      console.error('Instamojo MAC mismatch — possible spoofed callback');
      return res.redirect(`${process.env.CLIENT_URL || 'http://localhost:8080'}/user/payments?status=failed`);
    }
  }

  try {
    if (payment_status === 'Credit') {
      // 1. Find the Log entry
      const log = await Log.findOne({ payment_request_id: payment_request_id });
      if (log) {
        log.status = 'approved';
        log.transaction_id = payment_id;
        
        if (!log.invoice_id) {
          log.invoice_id = await getNextInvoiceId();
        }

        await log.save();

        // 2. Find associated Enrollment
        const enrollment = await EnrollmentScheme.findById(log.enrollment_scheme_id).populate('scheme_id');
        if (enrollment) {
          // Approve enrollment if it was pending
          if (enrollment.status === 'pending') {
            enrollment.status = 'active';
            enrollment.transaction_id = payment_id;
          }
          
          // Accumulate grams
          enrollment.gram_value = (enrollment.gram_value || 0) + (log.gram_value || 0);

          // Check for completion (Only for non-Anytime schemes)
          const approvedLogs = await Log.countDocuments({ 
            enrollment_scheme_id: enrollment._id, 
            status: 'approved' 
          });
          if (!enrollment.scheme_id.scheme_type.toLowerCase().includes('anytime') && approvedLogs >= 11) {
            enrollment.status = 'completed';
          }
          
          await enrollment.save();
        }
      }
      
      return res.redirect(`${process.env.CLIENT_URL || 'http://localhost:8080'}/user/payments?status=success`);
    } else {
      return res.redirect(`${process.env.CLIENT_URL || 'http://localhost:8080'}/user/payments?status=failed`);
    }
  } catch (error) {
    console.error("Callback verification failed:", error);
    res.status(500).send("Internal server error during payment verification");
  }
};

// @desc    Get payments for an enrollment
// @route   GET /api/payments/enrollment/:id
// @access  Private
const getPaymentsByEnrollment = async (req, res) => {
  try {
    const enrollment = await EnrollmentScheme.findById(req.params.id);
    if (!enrollment) {
      return res.status(404).json({ message: 'Enrollment not found' });
    }

    const isAdmin = req.user.role === 'admin';
    if (!isAdmin && String(enrollment.user_id) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Not authorized to view these payments' });
    }

    const payments = await Log.find({ enrollment_scheme_id: req.params.id }).sort({ month: 1 });
    res.json(payments);
  } catch (error) {
    res.status(500).json({ message: 'Failed to retrieve payments' });
  }
};


// @desc    Get all payments for the logged-in user
// @route   GET /api/payments/my
// @access  Private
const getMyPayments = async (req, res) => {
  try {
    // Find all enrollments for the current user
    const enrollments = await EnrollmentScheme.find({ user_id: req.user._id });
    const enrollmentIds = enrollments.map(e => e._id);

    // Find logs for those enrollments and populate scheme details
    const payments = await Log.find({ enrollment_scheme_id: { $in: enrollmentIds } })
      .populate({
        path: 'enrollment_scheme_id',
        populate: { path: 'scheme_id' }
      })
      .sort({ createdAt: -1 });

    res.json(payments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


// @desc    Get all payments (Admin)
// @route   GET /api/payments/all
// @access  Private/Admin
const getAllPaymentsForAdmin = async (req, res) => {
  try {
    const payments = await Log.find({})
      .populate({
        path: 'enrollment_scheme_id',
        populate: [
          { path: 'user_id', select: 'name email phone image' },
          { path: 'scheme_id' }
        ]
      })
      .sort({ createdAt: -1 });
    res.json(payments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all pending payments (Admin)
// @route   GET /api/payments/pending
// @access  Private/Admin
const getPendingPaymentsForAdmin = async (req, res) => {
  try {
    const payments = await Log.find({ status: 'pending' })
      .populate({
        path: 'enrollment_scheme_id',
        populate: [
          { path: 'user_id', select: 'name email phone image' },
          { path: 'scheme_id' }
        ]
      })
      .sort({ createdAt: -1 });
    res.json(payments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Approve or Reject a payment (Admin)
// @route   POST /api/payments/admin-approve
// @access  Private/Admin
const adminApproveRejectPayment = async (req, res) => {
  const { payment_id, status } = req.body; // status: 'approved' or 'rejected'

  try {
    const log = await Log.findById(payment_id);
    if (!log) {
      return res.status(404).json({ message: 'Payment log not found' });
    }

    if (log.status !== 'pending') {
      return res.status(400).json({ message: 'Only pending payments can be updated.' });
    }

    log.status = status;
    await log.save();

    const enrollment = await EnrollmentScheme.findById(log.enrollment_scheme_id).populate('scheme_id');

    if (enrollment) {
      // Trigger notification for user
      await createNotification(
        enrollment.user_id,
        'Payment',
        `Your payment of ₹${log.amount} for ${enrollment.scheme_id.scheme_name} has been ${status}.`,
        log._id,
        false
      );

      if (status === 'approved') {
        // Approve enrollment if it was pending
        if (enrollment.status === 'pending') {
          enrollment.status = 'active';
        }

        // Accumulate grams
        enrollment.gram_value = (enrollment.gram_value || 0) + (log.gram_value || 0);

        // Check for completion (Only for non-Anytime schemes)
        const scheme = enrollment.scheme_id;
        const approvedLogs = await Log.countDocuments({ 
          enrollment_scheme_id: enrollment._id, 
          status: 'approved' 
        });
        if (scheme && !scheme.scheme_type.toLowerCase().includes('anytime') && approvedLogs >= 11) {
          enrollment.status = 'completed';
        }
        await enrollment.save();
      }
    }

    res.json({ message: `Payment ${status} successfully`, log });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get unpaid users (Admin)
// @route   GET /api/payments/unpaid
// @access  Private/Admin
const getUnpaidUsers = async (req, res) => {
  try {
    const enrollments = await EnrollmentScheme.find({ status: 'active' })
      .populate('user_id', 'name email phone')
      .populate('scheme_id', 'scheme_name scheme_type metal_type');

    const unpaidUsers = [];
    const now = new Date();

    for (const enrollment of enrollments) {
      const logsCount = await Log.countDocuments({
        enrollment_scheme_id: enrollment._id,
        status: 'approved'
      });

      const createdAt = new Date(enrollment.createdAt);
      // Calculate months passed: (Year difference * 12) + Month difference + 1
      const monthsPassed = (now.getFullYear() - createdAt.getFullYear()) * 12 + (now.getMonth() - createdAt.getMonth()) + 1;

      if (logsCount < monthsPassed) {
        unpaidUsers.push({
          enrollment_id: enrollment._id,
          user: enrollment.user_id,
          scheme: enrollment.scheme_id,
          initial_amount: enrollment.initial_deposit_amount,
          current_month: monthsPassed,
          paid_months: logsCount,
          due_months: monthsPassed - logsCount,
          createdAt: enrollment.createdAt
        });
      }
    }

    res.json(unpaidUsers);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Admin Pays for a user's due
// @route   POST /api/payments/admin-pay
// @access  Private/Admin
const adminPayForUser = async (req, res) => {
  let { enrollment_scheme_id, amount, paymentDate } = req.body;
  if (!enrollment_scheme_id || !amount) {
    return res.status(400).json({ message: "Missing enrollment_scheme_id or amount" });
  }

  try {
    const enrollment = await EnrollmentScheme.findById(enrollment_scheme_id).populate('scheme_id');
    if (!enrollment) {
      return res.status(404).json({ message: "Enrollment not found" });
    }

    if (enrollment.status === 'completed') {
      return res.status(400).json({ message: "Scheme already completed" });
    }

    const schemeType = enrollment.scheme_id.scheme_type.toLowerCase();
    const isAnytime = schemeType.includes('anytime');
    const paymentCountBefore = await Log.countDocuments({ enrollment_scheme_id });

    // Latest live rate
    const latestLiveRate = await LiveRate.findOne().sort({ createdAt: -1 });
    
    // Choose relevant rate
    let currentRate = 0;
    if (enrollment.scheme_id.metal_type.toLowerCase().includes('gold')) {
        currentRate = latestLiveRate ? latestLiveRate.gold_per_gram : 0;
    } else if (enrollment.scheme_id.metal_type.toLowerCase().includes('silver')) {
        currentRate = latestLiveRate ? latestLiveRate.silver_per_gram : 0;
    }

    const customTimestamp = paymentDate ? new Date(paymentDate) : new Date();
    let totalGramsAdded = 0;
    let lastLog = null;

    if (!isAnytime && schemeType.includes('month')) {
      const installment = enrollment.initial_deposit_amount;
      const numMonths = Math.max(1, Math.round(Number(amount) / installment));
      
      for (let i = 0; i < numMonths; i++) {
        const monthNum = paymentCountBefore + i + 1;
        const gram_value = calculateGrams(installment, enrollment.scheme_id.metal_type, latestLiveRate);
        totalGramsAdded += gram_value;
        
        lastLog = await Log.create({
          enrollment_scheme_id,
          month: monthNum,
          amount: installment,
          gram_value,
          status: 'approved',
          payment_method: 'Cash',
          live_rate: currentRate,
          createdAt: customTimestamp,
          updatedAt: customTimestamp,
          invoice_id: await getNextInvoiceId()
        });
      }
    } else {
      // Anytime or other scheme logic (single payment)
      const gram_value = calculateGrams(Number(amount), enrollment.scheme_id.metal_type, latestLiveRate);
      totalGramsAdded = gram_value;

      lastLog = await Log.create({
        enrollment_scheme_id,
        month: paymentCountBefore + 1,
        amount: Number(amount),
        gram_value,
        status: 'approved',
        payment_method: 'Cash',
        live_rate: currentRate,
        createdAt: customTimestamp,
        updatedAt: customTimestamp,
        invoice_id: await getNextInvoiceId()
      });
    }

    // Update Enrollment
    if (enrollment.status === 'pending') {
      enrollment.status = 'active';
    }
    enrollment.gram_value = (enrollment.gram_value || 0) + totalGramsAdded;

    // Check for completion (Not for Anytime)
    if (!isAnytime) {
      const approvedLogsCount = await Log.countDocuments({ enrollment_scheme_id, status: 'approved' });
      if (approvedLogsCount >= 11) {
        enrollment.status = 'completed';
      }
    }

    await enrollment.save();

    res.json({ message: "Payment processed successfully", log: lastLog });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  submitPayment,
  getPaymentsByEnrollment,
  getMyPayments,
  getAllPaymentsForAdmin,
  getPendingPaymentsForAdmin,
  adminApproveRejectPayment,
  handlePaymentCallback,
  getUnpaidUsers,
  adminPayForUser,
};
