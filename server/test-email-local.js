const nodemailer = require('nodemailer');

async function testConnection() {
  console.log('--- Testing SMTP Hardcoded ---');
  
  const host = 'mail.nasjewellers.com';
  const port = 465;
  const secure = true;
  const user = 'no-reply@nasjewellers.com';
  const pass = 'M({Kk6Tvn*%]{Bk)';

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
