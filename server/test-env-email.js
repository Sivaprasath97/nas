const nodemailer = require('nodemailer');
require('dotenv').config();

async function testConnection() {
  console.log('--- Testing SMTP from ENV ---');
  
  const host = 'mail.nasjewellers.com';
  const port = 465;
  const secure = true;
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS;

  console.log({ host, port, secure, user, pass });

  const transporter = nodemailer.createTransport({
    host: host,
    port: port,
    secure: secure,
    auth: {
      user: user,
      pass: pass,
    },
    tls: {
      rejectUnauthorized: false
    }
  });

  try {
    const success = await transporter.verify();
    if (success) {
      console.log('Verification Successful!');
    }
  } catch (error) {
    console.error('Verification Failed:', error.message);
  }
}

testConnection();
