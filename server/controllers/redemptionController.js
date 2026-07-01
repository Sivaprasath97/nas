const RedemptionRequest = require('../models/RedemptionRequest');
const EnrollmentScheme = require('../models/EnrollmentScheme');
const Log = require('../models/Log');
const { createNotification } = require('./notificationController');

// @desc    Request redemption for completed scheme
// @route   POST /api/redemptions
// @access  Private
const requestRedemption = async (req, res) => {
  const { enrollment_scheme_id } = req.body;

  try {
    const enrollment = await EnrollmentScheme.findById(enrollment_scheme_id).populate('scheme_id');
    if (!enrollment) {
      return res.status(404).json({ message: 'Enrollment not found' });
    }

    const schemeType = enrollment.scheme_id.scheme_type;

    // Check if 11 months have passed since enrollment for all schemes
    const enrollmentDate = new Date(enrollment.createdAt);
    const today = new Date();
    const differenceInMonths = (today.getFullYear() - enrollmentDate.getFullYear()) * 12 + (today.getMonth() - enrollmentDate.getMonth());
    
    if (differenceInMonths < 11) {
      return res.status(400).json({ message: 'Schemes can only be redeemed after 11 months from enrollment.' });
    }

    // Check if redemption already requested
    const existingRequest = await RedemptionRequest.findOne({ enrollment_scheme_id });
    if (existingRequest) {
      return res.status(400).json({ message: 'Redemption request already submitted.' });
    }

    // Calculate total amount from 11 payments
    const payments = await Log.find({ enrollment_scheme_id });
    const total_amount = payments.reduce((acc, curr) => acc + (curr.amount || 0), 0);

    const redemption = await RedemptionRequest.create({
      user_id: req.user._id,
      enrollment_scheme_id,
      initial_amount: enrollment.initial_deposit_amount,
      total_amount,
    });

    // Trigger notification
    await createNotification(
      req.user._id,
      'Redemption',
      `${req.user.name} requested redemption for ${enrollment.scheme_id.scheme_name}`,
      redemption._id,
      true
    );

    res.status(201).json(redemption);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get user redemption requests
// @route   GET /api/redemptions/my
// @access  Private
const getMyRedemptions = async (req, res) => {
  try {
    const redemptions = await RedemptionRequest.find({ user_id: req.user._id }).populate({
      path: 'enrollment_scheme_id',
      populate: { path: 'scheme_id' }
    });

    const processedRedemptions = await Promise.all(redemptions.map(async (r) => {
      const enrollment = r.enrollment_scheme_id;
      if (!enrollment) return r;

      const logs = await Log.find({ 
        enrollment_scheme_id: enrollment._id,
        status: 'approved'
      });

      const totalPaidAmount = logs.reduce((sum, log) => sum + log.amount, 0);
      const totalAccumulatedGrams = logs.reduce((sum, log) => sum + (log.gram_value || 0), 0);

      // Mutate the populated enrollment manually for the response
      const enrollmentDoc = enrollment._doc || enrollment;
      r.enrollment_scheme_id = {
        ...enrollmentDoc,
        totalPaidAmount,
        totalAccumulatedGrams: Number(totalAccumulatedGrams.toFixed(4))
      };

      return r;
    }));

    res.json(processedRedemptions);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all redemption requests (Admin)
// @route   GET /api/redemptions
// @access  Private/Admin
const getRedemptionsForAdmin = async (req, res) => {
  try {
    const redemptions = await RedemptionRequest.find({})
      .populate('user_id', 'name email phone')
      .populate({
        path: 'enrollment_scheme_id',
        populate: { path: 'scheme_id' }
      })
      .sort({ createdAt: -1 });

    const processedRedemptions = await Promise.all(redemptions.map(async (r) => {
      const enrollment = r.enrollment_scheme_id;
      if (!enrollment) return r;

      const logs = await Log.find({ 
        enrollment_scheme_id: enrollment._id,
        status: 'approved'
      });

      const totalPaidAmount = logs.reduce((sum, log) => sum + log.amount, 0);
      const totalAccumulatedGrams = logs.reduce((sum, log) => sum + (log.gram_value || 0), 0);

      const enrollmentDoc = enrollment._doc || enrollment;
      r.enrollment_scheme_id = {
        ...enrollmentDoc,
        totalPaidAmount,
        totalAccumulatedGrams: Number(totalAccumulatedGrams.toFixed(4))
      };

      return r;
    }));

    res.json(processedRedemptions);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update redemption status (Admin)
// @route   PUT /api/redemptions/:id/status
// @access  Private/Admin
const updateRedemptionStatus = async (req, res) => {
  try {
    const redemption = await RedemptionRequest.findById(req.params.id);

    if (redemption) {
      redemption.status = req.body.status || redemption.status;
      const updatedRedemption = await redemption.save();

      // Trigger notification for user
      await createNotification(
        redemption.user_id,
        'Redemption',
        `Your redemption request has been ${redemption.status}.`,
        redemption._id,
        false
      );

      res.json(updatedRedemption);
    } else {
      res.status(404).json({ message: 'Redemption request not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  requestRedemption,
  getMyRedemptions,
  getRedemptionsForAdmin,
  updateRedemptionStatus,
};
