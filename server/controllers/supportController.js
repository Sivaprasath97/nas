const Support = require('../models/Support');

// @desc    Get support info
// @route   GET /api/support
// @access  Public
const getSupport = async (req, res) => {
  try {
    let support = await Support.findOne().populate('user_id', 'name email');
    if (!support) {
      // Return default values if none exist yet
      return res.json({
        email: 'nas@gmail.com',
        phone: '7548814113',
        address: 'Coimbatore',
        content: 'Support content goes here...'
      });
    }
    res.json(support);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update support info
// @route   POST /api/support
// @access  Private/Admin
const updateSupport = async (req, res) => {
  const { email, phone, address, content } = req.body;

  try {
    let support = await Support.findOne();

    if (support) {
      support.email = email || support.email;
      support.phone = phone || support.phone;
      support.address = address || support.address;
      support.content = content || support.content;
      support.user_id = req.user._id;
      const updatedSupport = await support.save();
      res.json(updatedSupport);
    } else {
      const newSupport = await Support.create({
        user_id: req.user._id,
        email,
        phone,
        address,
        content
      });
      res.status(201).json(newSupport);
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getSupport,
  updateSupport
};
