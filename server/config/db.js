const mongoose = require('mongoose');
const dotenv = require('dotenv');

const path = require('path');
dotenv.config({ path: path.join(__dirname, '..', '.env') });

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI);
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`❌ MongoDB Connection Error: ${error.message}`);
    console.error(`Connect string used: ${process.env.MONGODB_URI.replace(/\/\/.*@/, '//****:****@')}`); // log URI with masked credentials
    process.exit(1);
  }
};

module.exports = connectDB;
