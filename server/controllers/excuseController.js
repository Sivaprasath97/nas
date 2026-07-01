const Excuse = require('../models/Excuse');
const Settings = require('../models/Settings');
const EnrollmentScheme = require('../models/EnrollmentScheme');
const { createNotification } = require('./notificationController');

// @desc    Request an excuse for a specific month
// @route   POST /api/excuses/request
// @access  Private
const requestExcuse = async (req, res) => {
  const { enrollment_scheme_id, message, month, year } = req.body;

  try {
    const settings = await Settings.findOne();
    const limit = settings ? settings.excuse_limit : 3;

    // Check how many excuses already exist for this enrollment
    const excuseCount = await Excuse.countDocuments({ enrollment_scheme_id });

    if (excuseCount >= limit) {
      return res.status(400).json({ message: `Your excuse limit of ${limit} has been reached. Please contact admin.` });
    }

    // Check if an excuse already exists for this specific month/year
    const existingExcuse = await Excuse.findOne({ enrollment_scheme_id, month, year });
    if (existingExcuse) {
      return res.status(400).json({ message: "An excuse for this month has already been submitted." });
    }

    const excuse = await Excuse.create({
      user_id: req.user._id,
      enrollment_scheme_id,
      message,
      month,
      year,
      status: 'pending'
    });

    // Trigger notification
    const enrollment = await EnrollmentScheme.findById(enrollment_scheme_id).populate('scheme_id');
    const schemeName = enrollment?.scheme_id?.scheme_name || 'Scheme';
    
    await createNotification(
      req.user._id,
      'Excuse',
      `${req.user.name} requested an excuse for ${schemeName} (Month ${month})`,
      excuse._id,
      true
    );

    res.status(201).json(excuse);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all excuses for admin
// @route   GET /api/excuses/admin
// @access  Private/Admin
const getExcusesForAdmin = async (req, res) => {
  try {
    const excuses = await Excuse.find()
      .populate('user_id', 'name email phone')
      .populate({
        path: 'enrollment_scheme_id',
        populate: { path: 'scheme_id', select: 'scheme_name' }
      })
      .sort({ createdAt: -1 });
    res.json(excuses);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Approve or reject an excuse
// @route   PUT /api/excuses/:id/status
// @access  Private/Admin
const updateExcuseStatus = async (req, res) => {
  const { status } = req.body;

  if (!['approved', 'rejected'].includes(status)) {
    return res.status(400).json({ message: "Invalid status" });
  }

  try {
    const excuse = await Excuse.findById(req.params.id);

    if (!excuse) {
      return res.status(404).json({ message: "Excuse not found" });
    }

    excuse.status = status;
    await excuse.save();

    // Trigger notification for user
    const enrollment = await EnrollmentScheme.findById(excuse.enrollment_scheme_id).populate('scheme_id');
    const schemeName = enrollment?.scheme_id?.scheme_name || 'Scheme';

    await createNotification(
      excuse.user_id,
      'Excuse',
      `Your excuse request for ${schemeName} (Month ${excuse.month}) has been ${status}.`,
      excuse._id,
      false
    );

    res.json(excuse);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get user's excuses for specific enrollment
// @route   GET /api/excuses/my/:enrollmentId
// @access  Private
const getMyExcuses = async (req, res) => {
  try {
    const excuses = await Excuse.find({ 
      user_id: req.user._id, 
      enrollment_scheme_id: req.params.enrollmentId 
    });
    res.json(excuses);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  requestExcuse,
  getExcusesForAdmin,
  updateExcuseStatus,
  getMyExcuses
};
