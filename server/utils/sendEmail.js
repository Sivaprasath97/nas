const nodemailer = require('nodemailer');

const sendEmail = async (options) => {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.log('--- EMAIL NOT SENT: Missing Credentials ---');
    console.log(`To: ${options.email}`);
    console.log(`Subject: ${options.subject}`);
    console.log(`Message: ${options.message}`);
    console.log('-----------------------------------------');
    return;
  }

  const transporter = nodemailer.createTransport({
    host: (process.env.EMAIL_HOST || '').trim(),
    port: parseInt((process.env.EMAIL_PORT || '465').trim()),
    secure: (process.env.EMAIL_SECURE || '').trim() === 'true',
    auth: {
      user: (process.env.EMAIL_USER || '').trim(),
      pass: (process.env.EMAIL_PASS || '').trim(),
    },
    // Some servers require explicitly setting the auth mechanism
    authMethod: 'LOGIN',
    tls: {
      rejectUnauthorized: false
    },
    connectionTimeout: 10000,  // 10s — fail fast if SMTP host unreachable
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  const mailOptions = {
    from: `"NAS Jewellers" <${process.env.EMAIL_USER}>`,
    to: options.email,
    subject: options.subject,
    text: options.message,
    html: options.html,
  };

  await transporter.sendMail(mailOptions);
};

module.exports = sendEmail;
