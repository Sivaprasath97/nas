const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('./models/User');
const KYC = require('./models/KYC');

dotenv.config();

const cleanPaths = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/nas');
        console.log('Connected to MongoDB');

        // Clean KYC paths
        const allKycs = await KYC.find({});
        let kycCount = 0;
        for (const kyc of allKycs) {
            if (kyc.upload_proof && kyc.upload_proof.startsWith('uploads/')) {
                kyc.upload_proof = kyc.upload_proof.replace('uploads/', '');
                await kyc.save();
                kycCount++;
            }
        }
        console.log(`Cleaned ${kycCount} KYC records`);

        // Clean User paths
        const allUsers = await User.find({});
        let userCount = 0;
        for (const user of allUsers) {
            if (user.image && user.image.startsWith('uploads/')) {
                user.image = user.image.replace('uploads/', '');
                await user.save();
                userCount++;
            }
        }
        console.log(`Cleaned ${userCount} User records`);

        console.log('Database cleanup completed successfully');
        process.exit(0);
    } catch (error) {
        console.error('Cleanup failed:', error);
        process.exit(1);
    }
};

cleanPaths();
