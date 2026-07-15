const nodemailer = require('nodemailer');

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;

  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    return null; // Email not configured — caller should fall back to console logging
  }

  transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  });

  return transporter;
}

async function sendSOSEmail({ to, contactName, senderName, latitude, longitude, message }) {
  const t = getTransporter();
  if (!t || !to) return { sent: false, reason: 'Email not configured or contact has no email' };

  const mapsLink = `https://www.google.com/maps?q=${latitude},${longitude}`;

  try {
    await t.sendMail({
      from: `"Guardian Alert" <${process.env.EMAIL_USER}>`,
      to,
      subject: `🚨 EMERGENCY: ${senderName} needs help`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 480px;">
          <h2 style="color: #FF4757;">🚨 Emergency Alert</h2>
          <p><strong>${senderName}</strong> has triggered an SOS alert and needs help.</p>
          <p><strong>Message:</strong> ${message}</p>
          <p><strong>Live location:</strong> <a href="${mapsLink}">${mapsLink}</a></p>
          <p style="color: #888; font-size: 0.85rem;">Sent automatically by the Guardian safety app.</p>
        </div>
      `
    });
    return { sent: true };
  } catch (err) {
    console.error(`Failed to email ${contactName} (${to}):`, err.message);
    return { sent: false, reason: err.message };
  }
}

module.exports = { sendSOSEmail, getTransporter };
