const Charges = require('../models/Charges');

// @desc    Get latest charges config
// @route   GET /api/charges
// @access  Private
const getCharges = async (req, res) => {
  try {
    const charges = await Charges.findOne().sort({ createdAt: -1 }).populate('user_id', 'name');
    res.json(charges);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Save charges config
// @route   POST /api/charges
// @access  Private/Admin
const saveCharges = async (req, res) => {
  const {
    gold_making_charge,
    gold_wastage_percent,
    gold_gst_percent,
    gold_additional_charges,
    gold_rate_lock,
    silver_making_charge,
    silver_wastage_percent,
    silver_gst_percent,
    silver_additional_charges,
    silver_rate_lock,
  } = req.body;

  try {
    const charges = await Charges.create({
      user_id: req.user._id,
      gold_making_charge,
      gold_wastage_percent,
      gold_gst_percent,
      gold_additional_charges,
      gold_rate_lock,
      silver_making_charge,
      silver_wastage_percent,
      silver_gst_percent,
      silver_additional_charges,
      silver_rate_lock,
    });
    res.status(201).json(charges);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { getCharges, saveCharges };
