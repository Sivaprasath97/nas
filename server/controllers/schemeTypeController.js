const SchemeType = require('../models/SchemeType');

// @desc    Get all scheme types
// @route   GET /api/scheme-types
// @access  Private
const getSchemeTypes = async (req, res) => {
  try {
    const schemeTypes = await SchemeType.find({});
    res.json(schemeTypes);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create a scheme type
// @route   POST /api/scheme-types
// @access  Private/Admin
const createSchemeType = async (req, res) => {
  const { name } = req.body;

  try {
    const schemeTypeExists = await SchemeType.findOne({ name });

    if (schemeTypeExists) {
      return res.status(400).json({ message: 'Scheme type already exists' });
    }

    const schemeType = await SchemeType.create({
      user_id: req.user._id,
      name,
    });
    res.status(201).json(schemeType);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update a scheme type
// @route   PUT /api/scheme-types/:id
// @access  Private/Admin
const updateSchemeType = async (req, res) => {
  try {
    const schemeType = await SchemeType.findById(req.params.id);

    if (schemeType) {
      schemeType.name = req.body.name || schemeType.name;

      const updatedSchemeType = await schemeType.save();
      res.json(updatedSchemeType);
    } else {
      res.status(404).json({ message: 'Scheme type not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete a scheme type
// @route   DELETE /api/scheme-types/:id
// @access  Private/Admin
const deleteSchemeType = async (req, res) => {
  try {
    const schemeType = await SchemeType.findById(req.params.id);

    if (schemeType) {
      await schemeType.deleteOne();
      res.json({ message: 'Scheme type removed' });
    } else {
      res.status(404).json({ message: 'Scheme type not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getSchemeTypes,
  createSchemeType,
  updateSchemeType,
  deleteSchemeType,
};
