const Settings = require('../models/Settings');

// @desc    Get latest settings
// @route   GET /api/settings
// @access  Public (so app can use app_name everywhere)
const getSettings = async (req, res) => {
  try {
    const settings = await Settings.findOne().sort({ createdAt: -1 }).populate('user_id', 'name');
    res.json(settings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Save settings
// @route   POST /api/settings
// @access  Private/Admin
const saveSettings = async (req, res) => {
  const { app_name, email, phone, address, due_date, excuse_limit, scheme_min_amounts, working_time_from, working_time_to, day } = req.body;

  try {
    // Upsert: update existing or create new
    let settings = await Settings.findOne();

    if (settings) {
      settings.user_id = req.user._id;
      settings.app_name = app_name;
      settings.email = email;
      settings.phone = phone;
      settings.address = address;
      settings.due_date = due_date;
      settings.excuse_limit = excuse_limit;
      settings.scheme_min_amounts = scheme_min_amounts;
      settings.working_time_from = working_time_from;
      settings.working_time_to = working_time_to;
      settings.day = day;
      await settings.save();
      res.json(settings);
    } else {
      settings = await Settings.create({
        user_id: req.user._id,
        app_name,
        email,
        phone,
        address,
        due_date,
        excuse_limit,
        scheme_min_amounts,
        working_time_from,
        working_time_to,
        day,
      });
      res.status(201).json(settings);
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { getSettings, saveSettings };
