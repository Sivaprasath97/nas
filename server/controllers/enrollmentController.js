const EnrollmentScheme = require('../models/EnrollmentScheme');
const KYC = require('../models/KYC');
const Scheme = require('../models/Scheme');
const Settings = require('../models/Settings');
const Log = require('../models/Log');
const LiveRate = require('../models/LiveRate');

const instamojo = require('../utils/instamojo');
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

// @desc    Enroll in a scheme
// @route   POST /api/enrollments
// @access  Private
const enrollInScheme = async (req, res) => {
  const { scheme_id, payment_method, transaction_id, initial_deposit_amount } = req.body;
  const image = req.file ? req.file.filename : null;
  const chosenPaymentDate = req.body.actual_date ? new Date(req.body.actual_date) : req.body.chosen_payment_date ? new Date(req.body.chosen_payment_date) : null;
  const enrollmentTimestamp = chosenPaymentDate instanceof Date && !isNaN(chosenPaymentDate.getTime()) ? chosenPaymentDate : new Date();

  try {
    // 1. Fetch Scheme details to check type
    const scheme = await Scheme.findById(scheme_id);
    if (!scheme) {
      return res.status(404).json({ message: 'Scheme not found' });
    }

    // 2. Validate scheme minimum amount from settings
    const settings = await Settings.findOne();
    const schemeSettings = settings?.scheme_min_amounts?.find((item) => String(item.scheme_id?._id || item.scheme_id) === String(scheme._id));
    if (schemeSettings && Number(initial_deposit_amount) < schemeSettings.min_amount) {
      return res.status(400).json({ message: `Minimum amount for this scheme is ₹${schemeSettings.min_amount}` });
    }

    // 3. Check KYC status
    const kyc = await KYC.findOne({ user_id: req.user._id });
    if (!kyc || kyc.status !== 'approved') {
      return res.status(403).json({ message: 'KYC must be approved to enroll in a scheme.' });
    }

    // Fetch latest LiveRate
    const latestLiveRate = await LiveRate.findOne().sort({ createdAt: -1 });

    // Choose relevant rate
    let currentRate = 0;
    if (scheme.metal_type.toLowerCase().includes('gold')) {
        currentRate = latestLiveRate ? latestLiveRate.gold_per_gram : 0;
    } else if (scheme.metal_type.toLowerCase().includes('silver')) {
        currentRate = latestLiveRate ? latestLiveRate.silver_per_gram : 0;
    }

    // Calculate gram value
    const gram_value = calculateGrams(Number(initial_deposit_amount), scheme.metal_type, latestLiveRate);

    const isLegacyManual = payment_method !== 'Cash' && payment_method !== 'Online Payment';
    
    // Generate Invoice ID
    const invoice_id = await getNextInvoiceId();

    // 4. Create enrollment
    const enrollment = await EnrollmentScheme.create({
      user_id: req.user._id,
      scheme_id,
      payment_method,
      transaction_id: isLegacyManual ? transaction_id : null,
      image: isLegacyManual ? image : null,
      initial_deposit_amount: Number(initial_deposit_amount),
      gram_value,
      status: 'pending',
      live_rate: currentRate,
      invoice_id,
      actual_date: req.body.actual_date ? new Date(req.body.actual_date) : new Date(),
      createdAt: enrollmentTimestamp,
      updatedAt: enrollmentTimestamp,
    });

    // 5. Create first log entry for month 1 (initial deposit)
    await Log.create({
      enrollment_scheme_id: enrollment._id,
      month: 1,
      amount: Number(initial_deposit_amount),
      gram_value,
      payment_method,
      transaction_id: isLegacyManual ? transaction_id : null,
      image: isLegacyManual ? image : null,
      status: 'pending',
      live_rate: currentRate,
      invoice_id,
      createdAt: enrollmentTimestamp,
      updatedAt: enrollmentTimestamp,
    });

    // 6. Handle Instamojo Payment
    if (payment_method === 'Online Payment') {
      const paymentResponse = await instamojo.createPaymentRequest({
        amount: initial_deposit_amount,
        purpose: `Enrollment: ${scheme.scheme_name}`,
        buyer_name: req.user.name,
        email: req.user.email,
        phone: req.user.phone || '9999999999',
      });

      if (paymentResponse.success) {
        enrollment.payment_request_id = paymentResponse.payment_request_id;
        await enrollment.save();

        const log = await Log.findOne({ enrollment_scheme_id: enrollment._id, month: 1 });
        if (log) {
          log.payment_request_id = paymentResponse.payment_request_id;
          await log.save();
        }

        return res.status(201).json({ 
          success: true, 
          payment_url: paymentResponse.payment_url,
          payment_request_id: paymentResponse.payment_request_id,
          enrollment_id: enrollment._id
        });
      } else {
        // FALLBACK: If Instamojo fails, keep the enrollment as "pending" for manual approval
        console.error("Instamojo Initiation Failed:", paymentResponse.error);
        
        return res.status(201).json({
          success: true,
          message: "Payment initiation failed, but your enrollment is saved as pending. Please contact admin or try later.",
          is_fallback: true,
          enrollment_id: enrollment._id
        });
      }
    }

    res.status(201).json(enrollment);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get user enrollments
// @route   GET /api/enrollments/my
// @access  Private
const getMyEnrollments = async (req, res) => {
  try {
    const enrollments = await EnrollmentScheme.find({ user_id: req.user._id }).populate('scheme_id');
    
    // For each enrollment, calculate dynamic totals from Logs
    const processedEnrollments = await Promise.all(
      enrollments
        .filter(e => e.scheme_id) // Filter out orphaned enrollments
        .map(async (e) => {
          const logs = await Log.find({ 
            enrollment_scheme_id: e._id,
            status: 'approved'
          });
          
          const paidMonths = logs.length;
          const totalPaidAmount = logs.reduce((sum, log) => sum + log.amount, 0);
          const totalAccumulatedGrams = logs.reduce((sum, log) => sum + (log.gram_value || 0), 0);
          
          return {
            ...e._doc,
            paidMonths,
            totalPaidAmount,
            totalAccumulatedGrams: Number(totalAccumulatedGrams.toFixed(4))
          };
        })
    );

    res.json(processedEnrollments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get enrollment by ID
// @route   GET /api/enrollments/:id
// @access  Private
const getEnrollmentById = async (req, res) => {
  try {
    const enrollment = await EnrollmentScheme.findById(req.params.id).populate('scheme_id');
    if (enrollment) {
      const logs = await Log.find({ 
        enrollment_scheme_id: enrollment._id,
        status: 'approved'
      });
      
      const processedEnrollment = {
        ...enrollment._doc,
        paidMonths: logs.length,
        totalPaidAmount: logs.reduce((sum, l) => sum + l.amount, 0),
        totalAccumulatedGrams: Number(logs.reduce((sum, l) => sum + (l.gram_value || 0), 0).toFixed(4))
      };
      res.json(processedEnrollment);
    } else {
      res.status(404).json({ message: 'Enrollment not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all enrollments (Admin)
// @route   GET /api/enrollments/all
// @access  Private/Admin
const getAllEnrollmentsForAdmin = async (req, res) => {
  try {
    const enrollments = await EnrollmentScheme.find({})
      .populate('user_id', 'name email phone image')
      .populate('scheme_id')
      .sort({ createdAt: -1 });
    
    const processedEnrollments = await Promise.all(enrollments.map(async (e) => {
      const logs = await Log.find({ enrollment_scheme_id: e._id, status: 'approved' });
      return {
        ...e._doc,
        paidMonths: logs.length,
        totalPaidAmount: logs.reduce((sum, l) => sum + l.amount, 0),
        totalAccumulatedGrams: Number(logs.reduce((sum, l) => sum + (l.gram_value || 0), 0).toFixed(4))
      };
    }));

    res.json(processedEnrollments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get enrollments by User ID (Admin)
// @route   GET /api/enrollments/user/:id
// @access  Private/Admin
const getEnrollmentsByUserId = async (req, res) => {
  try {
    const enrollments = await EnrollmentScheme.find({ user_id: req.params.id })
      .populate('scheme_id')
      .sort({ createdAt: -1 });
    
    const processedEnrollments = await Promise.all(enrollments.map(async (e) => {
      const logs = await Log.find({ enrollment_scheme_id: e._id, status: 'approved' });
      return {
        ...e._doc,
        paidMonths: logs.length,
        totalPaidAmount: logs.reduce((sum, l) => sum + l.amount, 0),
        totalAccumulatedGrams: Number(logs.reduce((sum, l) => sum + (l.gram_value || 0), 0).toFixed(4))
      };
    }));

    res.json(processedEnrollments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Admin enrolls a user into a scheme
// @route   POST /api/enrollments/admin-enroll
// @access  Private/Admin
const adminEnrollUser = async (req, res) => {
  const { user_id, scheme_id, payment_method, initial_deposit_amount } = req.body;

  try {
    // 1. Fetch Scheme details
    const scheme = await Scheme.findById(scheme_id);
    if (!scheme) {
      return res.status(404).json({ message: 'Scheme not found' });
    }

    // 2. Check user's KYC status
    const kyc = await KYC.findOne({ user_id });
    if (!kyc || kyc.status !== 'approved') {
      return res.status(403).json({ message: 'User KYC must be approved before enrollment.' });
    }

    // 3. Fetch latest LiveRate
    const latestLiveRate = await LiveRate.findOne().sort({ createdAt: -1 });

    let currentRate = 0;
    if (scheme.metal_type.toLowerCase().includes('gold')) {
      currentRate = latestLiveRate ? latestLiveRate.gold_per_gram : 0;
    } else if (scheme.metal_type.toLowerCase().includes('silver')) {
      currentRate = latestLiveRate ? latestLiveRate.silver_per_gram : 0;
    }

    // 4. Calculate gram value
    const gram_value = calculateGrams(Number(initial_deposit_amount), scheme.metal_type, latestLiveRate);

    // 5. Generate Invoice ID
    const invoice_id = await getNextInvoiceId();

    // 6. Create enrollment on behalf of the user
    const enrollment = await EnrollmentScheme.create({
      user_id,
      scheme_id,
      payment_method: payment_method || 'Cash',
      transaction_id: null,
      image: null,
      initial_deposit_amount: Number(initial_deposit_amount),
      gram_value,
      status: 'pending',
      live_rate: currentRate,
      invoice_id,
      actual_date: new Date(),
    });

    // 7. Create first log entry for month 1
    await Log.create({
      enrollment_scheme_id: enrollment._id,
      month: 1,
      amount: Number(initial_deposit_amount),
      gram_value,
      payment_method: payment_method || 'Cash',
      transaction_id: null,
      image: null,
      status: 'pending',
      live_rate: currentRate,
      invoice_id,
    });

    res.status(201).json({ success: true, enrollment });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  enrollInScheme,
  getMyEnrollments,
  getEnrollmentById,
  getAllEnrollmentsForAdmin,
  getEnrollmentsByUserId,
  adminEnrollUser,
};
