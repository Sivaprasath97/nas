require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/nas').then(async () => {
    try {
        const db = mongoose.connection.db;
        const admin = await db.collection('users').findOne({ email: 'admin@gmail.com' });
        if (admin) {
            const isMatch = await bcrypt.compare('123456', admin.password);
            console.log("Admin found. Password match:", isMatch);
        } else {
            console.log("Admin user not found.");
        }
    } catch (e) {
        console.error(e);
    } finally {
        process.exit(0);
    }
});
