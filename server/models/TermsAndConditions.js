const mongoose = require('mongoose');

const termsAndConditionsSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

const TermsAndConditions = mongoose.model('TermsAndConditions', termsAndConditionsSchema);
module.exports = TermsAndConditions;
