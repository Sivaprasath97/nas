const Scheme = require('../models/Scheme');

// @desc    Get all schemes
// @route   GET /api/schemes
// @access  Private
const getSchemes = async (req, res) => {
  try {
    const schemes = await Scheme.find({}).populate('user_id', 'name email');
    res.json(schemes);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create a scheme
// @route   POST /api/schemes
// @access  Private/Admin
const createScheme = async (req, res) => {
  const { scheme_name, scheme_type, metal_type } = req.body;

  try {
    const scheme = await Scheme.create({
      user_id: req.user._id,
      scheme_name,
      scheme_type,
      metal_type,
    });
    res.status(201).json(scheme);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update a scheme
// @route   PUT /api/schemes/:id
// @access  Private/Admin
const updateScheme = async (req, res) => {
  try {
    const scheme = await Scheme.findById(req.params.id);

    if (scheme) {
      scheme.scheme_name = req.body.scheme_name || scheme.scheme_name;
      scheme.scheme_type = req.body.scheme_type || scheme.scheme_type;
      scheme.metal_type = req.body.metal_type || scheme.metal_type;

      const updatedScheme = await scheme.save();
      res.json(updatedScheme);
    } else {
      res.status(404).json({ message: 'Scheme not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete a scheme
// @route   DELETE /api/schemes/:id
// @access  Private/Admin
const deleteScheme = async (req, res) => {
  try {
    const scheme = await Scheme.findById(req.params.id);

    if (scheme) {
      await scheme.deleteOne();
      res.json({ message: 'Scheme removed' });
    } else {
      res.status(404).json({ message: 'Scheme not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get scheme by ID
// @route   GET /api/schemes/:id
// @access  Private
const getSchemeById = async (req, res) => {
  try {
    const scheme = await Scheme.findById(req.params.id);
    if (scheme) {
      res.json(scheme);
    } else {
      res.status(404).json({ message: 'Scheme not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getSchemes,
  getSchemeById,
  createScheme,
  updateScheme,
  deleteScheme,
};
