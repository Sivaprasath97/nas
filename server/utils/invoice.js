const Counter = require('../models/Counter');

/**
 * Generates the next consecutive invoice ID in the format YYYY-N
 * @returns {Promise<string>}
 */
const getNextInvoiceId = async () => {
  const currentYear = new Date().getFullYear();
  
  // Atomically find and increment the counter for the current year
  const counter = await Counter.findOneAndUpdate(
    { name: 'invoice', year: currentYear },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );

  return `${currentYear}-${counter.seq}`;
};

module.exports = {
  getNextInvoiceId,
};
