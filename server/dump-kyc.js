const mongoose = require('mongoose');
const dotenv = require('dotenv');
const KYC = require('./models/KYC');

dotenv.config();

const dumpKYC = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/nas');
        const kycs = await KYC.find({}).limit(5);
        console.log('Sample KYC records:');
        kycs.forEach(k => {
            console.log(`ID: ${k._id}, Proof: "${k.upload_proof}"`);
        });
        process.exit(0);
    } catch (error) {
        console.error(error);
        process.exit(1);
    }
};

dumpKYC();
