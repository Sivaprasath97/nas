const mongoose = require('mongoose');

const schemeTypeSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    name: {
      type: String,
      required: true,
      unique: true,
    },
  },
  {
    timestamps: true,
  }
);

const SchemeType = mongoose.model('SchemeType', schemeTypeSchema);
module.exports = SchemeType;
