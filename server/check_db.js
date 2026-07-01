require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const mongoose = require('mongoose');

mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/nas').then(async () => {
    try {
        const db = mongoose.connection.db;
        const users = await db.collection('users').find({}).toArray();
        console.log("Found users:", users.map(u => ({ email: u.email, role: u.role })));
    } catch (e) {
        console.error(e);
    } finally {
        process.exit(0);
    }
});
