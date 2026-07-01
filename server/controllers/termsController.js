const TermsAndConditions = require('../models/TermsAndConditions');

// @desc    Get terms and conditions
// @route   GET /api/terms
// @access  Public
const getTerms = async (req, res) => {
  try {
    const terms = await TermsAndConditions.findOne().sort({ createdAt: -1 });
    res.json(terms || { content: "" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update terms and conditions
// @route   POST /api/terms
// @access  Private/Admin
const updateTerms = async (req, res) => {
  const { content } = req.body;

  try {
    let terms = await TermsAndConditions.findOne();

    if (terms) {
      terms.content = content;
      terms.user_id = req.user._id;
      await terms.save();
    } else {
      terms = await TermsAndConditions.create({
        user_id: req.user._id,
        content,
      });
    }

    res.json(terms);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getTerms,
  updateTerms,
};
