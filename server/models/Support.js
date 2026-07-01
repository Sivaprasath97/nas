const mongoose = require('mongoose');

const supportSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    email: {
      type: String,
      required: true,
      default: 'nas@gmail.com'
    },
    phone: {
      type: String,
      required: true,
      default: '7548814113'
    },
    address: {
      type: String,
      required: true,
      default: 'Coimbatore'
    },
    content: {
      type: String,
      required: true,
      default: 'Support content goes here...'
    },
  },
  {
    timestamps: true,
  }
);

const Support = mongoose.model('Support', supportSchema);
module.exports = Support;
