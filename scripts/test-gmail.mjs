process.env.NODE_ENV = 'development';
process.env.MAIL_MODE = 'gmail-smtp';

const { mailConfigured, sendMail } = await import('../lib/mail.js');
if (!mailConfigured()) {
  console.error('Set GMAIL_SENDER and GMAIL_APP_PASSWORD in .env.local.');
  process.exitCode = 1;
} else {
  const result = await sendMail({
    subject: 'Bella Vista Gmail test',
    text: 'This test message was sent from the Bella Vista development environment.'
  });
  if (result.ok) {
    console.log('Gmail accepted the test message. Check the sender inbox.');
  } else {
    console.error('Gmail delivery failed. Check the sender address, app password, and SMTP connectivity.');
    process.exitCode = 1;
  }
}
