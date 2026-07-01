const mongoose = require('mongoose');

const schemeSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    scheme_name: {
      type: String,
      required: true,
    },
    scheme_type: {
      type: String, // Stores the scheme type name
      required: true,
    },
    metal_type: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

const Scheme = mongoose.model('Scheme', schemeSchema);
module.exports = Scheme;
