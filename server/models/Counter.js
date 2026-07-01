const mongoose = require('mongoose');

const counterSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  year: {
    type: Number,
    required: true,
  },
  seq: {
    type: Number,
    default: 0,
  },
});

// Compound index to ensure uniqueness per year and counter name
counterSchema.index({ name: 1, year: 1 }, { unique: true });

const Counter = mongoose.model('Counter', counterSchema);
module.exports = Counter;
