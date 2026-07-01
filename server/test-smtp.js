const nodemailer = require('nodemailer');

const host = '_dc-mx.36885b75945f.nasjewellers.com';

const configs = [
  {
    name: "supporttest @ 465 (secure)",
    user: 'supporttest@nasjewellers.com',
    pass: '59PJ=GtloiNP(xWX',
    port: 465,
    secure: true
  },
  {
    name: "supporttest @ 587 (non-secure)",
    user: 'supporttest@nasjewellers.com',
    pass: '59PJ=GtloiNP(xWX',
    port: 587,
    secure: false
  },
  {
    name: "no-reply @ 465 (secure)",
    user: 'no-reply@nasjewellers.com',
    pass: 'M({Kk6Tvn*%]{Bk)',
    port: 465,
    secure: true
  },
  {
    name: "no-reply @ 587 (non-secure)",
    user: 'no-reply@nasjewellers.com',
    pass: 'M({Kk6Tvn*%]{Bk)',
    port: 587,
    secure: false
  }
];

async function testAll() {
  for (const config of configs) {
    console.log(`\n--- Testing Config: ${config.name} ---`);
    const transporter = nodemailer.createTransport({
      host: host,
      port: config.port,
      secure: config.secure,
      auth: {
        user: config.user,
        pass: config.pass,
      },
      tls: {
        rejectUnauthorized: false
      },
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 5000,
    });

    try {
      const success = await transporter.verify();
      if (success) {
        console.log(`>>> SUCCESS for ${config.name}!`);
      }
    } catch (error) {
      console.error(`>>> FAILED for ${config.name}:`, error.message);
    }
  }
}

testAll();
