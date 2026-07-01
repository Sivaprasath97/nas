const LiveRate = require('../models/LiveRate');
const LiveRateLog = require('../models/LiveRateLog');

// @desc    Get latest live rate
// @route   GET /api/live-rates
// @access  Private
const getLiveRate = async (req, res) => {
  try {
    const rate = await LiveRate.findOne().sort({ createdAt: -1 }).populate('user_id', 'name');
    res.json(rate);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create or update live rate
// @route   POST /api/live-rates
// @access  Private/Admin
const saveLiveRate = async (req, res) => {
  const { gold_per_gram, gold_per_pound, silver_per_gram, silver_per_kg } = req.body;

  try {
    const rate = await LiveRate.create({
      user_id: req.user._id,
      gold_per_gram,
      gold_per_pound,
      silver_per_gram,
      silver_per_kg,
    });

    // Create log entry
    await LiveRateLog.create({
      user_id: req.user._id,
      gold_per_gram,
      gold_per_pound,
      silver_per_gram,
      silver_per_kg,
    });

    res.status(201).json(rate);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get live rate logs (History)
// @route   GET /api/live-rates/history
// @access  Private/Admin
const getLiveRateLogs = async (req, res) => {
  try {
    const logs = await LiveRateLog.find({})
      .populate('user_id', 'name')
      .sort({ createdAt: -1 });
    res.json(logs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { getLiveRate, saveLiveRate, getLiveRateLogs };
