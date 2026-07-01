const axios = require('axios');

async function triggerRegister() {
    console.log('--- Triggering Registration ---');
    try {
        const res = await axios.post('http://127.0.0.1:5060/api/auth/register', {
            name: 'Test Agent',
            email: 'sivaprasath.dev@gmail.com',
            phone: '9999999999',
            password: 'password123'
        });
        console.log('Response Status:', res.status);
        console.log('Response Body:', res.data);
    } catch (error) {
        console.error('API Call Failed:', error.message);
        if (error.response) {
            console.log('Error Body:', error.response.data);
        }
    }
}

triggerRegister();
