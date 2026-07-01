const KYC = require('../models/KYC');
const { createNotification } = require('./notificationController');

// @desc    Submit KYC verification
// @route   POST /api/kyc
// @access  Private
const submitKYC = async (req, res) => {
  const { id_type, value } = req.body;
  const upload_proof = req.file ? req.file.filename : '';

  if (!upload_proof && !req.body.existing_proof) {
    return res.status(400).json({ message: 'Please upload a proof document' });
  }

  try {
    // Check if user already has a KYC record
    let kyc = await KYC.findOne({ user_id: req.user._id });

    if (kyc) {
      // Update existing
      kyc.id_type = id_type;
      kyc.value = value;
      if (upload_proof) kyc.upload_proof = upload_proof;
      kyc.status = 'pending'; // Reset to pending on update
      await kyc.save();

      // Trigger notification for admin
      await createNotification(
        req.user._id,
        'KYC',
        `${req.user.name} updated KYC documents`,
        kyc._id,
        true
      );

      res.json(kyc);
    } else {
      // Create new
      kyc = await KYC.create({
        user_id: req.user._id,
        id_type,
        value,
        upload_proof,
      });

      // Trigger notification for admin
      await createNotification(
        req.user._id,
        'KYC',
        `${req.user.name} submitted new KYC documents`,
        kyc._id,
        true
      );

      res.status(201).json(kyc);
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get current user KYC
// @route   GET /api/kyc/me
// @access  Private
const getMyKYC = async (req, res) => {
  try {
    const kyc = await KYC.findOne({ user_id: req.user._id });
    res.json(kyc);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get all KYCs (Admin)
// @route   GET /api/kyc
// @access  Private/Admin
const getKYCs = async (req, res) => {
  try {
    const kycs = await KYC.find({}).populate('user_id', 'name email phone');
    res.json(kycs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update KYC status (Admin)
// @route   PUT /api/kyc/:id/status
// @access  Private/Admin
const updateKYCStatus = async (req, res) => {
  try {
    const kyc = await KYC.findById(req.params.id);

    if (kyc) {
      kyc.status = req.body.status || kyc.status;
      const updatedKYC = await kyc.save();

      // Trigger notification for user
      await createNotification(
        kyc.user_id,
        'KYC',
        `Your KYC verification has been ${kyc.status}.`,
        kyc._id,
        false
      );

      res.json(updatedKYC);
    } else {
      res.status(404).json({ message: 'KYC not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  submitKYC,
  getMyKYC,
  getKYCs,
  updateKYCStatus,
};
