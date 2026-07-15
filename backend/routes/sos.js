const express = require('express');
const { readDB, writeDB } = require('../db');
const { authMiddleware } = require('../middleware/auth');
const { sendSOSEmail } = require('../utils/mailer');

const router = express.Router();
router.use(authMiddleware);

// Trigger a new SOS alert
router.post('/', async (req, res) => {
  const { latitude, longitude, message } = req.body;
  if (latitude === undefined || longitude === undefined) {
    return res.status(400).json({ error: 'latitude and longitude are required' });
  }

  const db = readDB();
  const user = db.users.find(u => u.id === req.userId);
  const myContacts = db.contacts.filter(c => c.userId === req.userId);
  const alertMessage = message || 'Emergency! I need help.';

  const alert = {
    id: Date.now().toString(),
    userId: req.userId,
    latitude,
    longitude,
    message: alertMessage,
    status: 'active',
    createdAt: new Date().toISOString()
  };

  db.alerts.push(alert);
  writeDB(db);

  // Email every contact that has an email saved (free, real-time delivery).
  // Falls back to a console log for contacts without an email, or if
  // EMAIL_USER / EMAIL_PASS aren't configured in .env yet.
  const emailResults = await Promise.all(
    myContacts.map(c =>
      c.email
        ? sendSOSEmail({
            to: c.email,
            contactName: c.name,
            senderName: user ? user.name : 'A Guardian user',
            latitude,
            longitude,
            message: alertMessage
          })
        : Promise.resolve({ sent: false, reason: 'No email on file' })
    )
  );

  myContacts.forEach((c, i) => {
    const result = emailResults[i];
    if (result.sent) {
      console.log(`✅ Email alert sent to ${c.name} (${c.email})`);
    } else {
      console.log(`🚨 SOS ALERT -> ${c.name} (${c.phone}) | ${result.reason} | location: ${latitude}, ${longitude}`);
    }
  });

  const emailedCount = emailResults.filter(r => r.sent).length;
  res.status(201).json({ alert, notifiedContacts: myContacts.length, emailedContacts: emailedCount });
});

// Mark an alert as resolved
router.patch('/:id/resolve', (req, res) => {
  const db = readDB();
  const alert = db.alerts.find(a => a.id === req.params.id && a.userId === req.userId);
  if (!alert) return res.status(404).json({ error: 'Alert not found' });

  alert.status = 'resolved';
  alert.resolvedAt = new Date().toISOString();
  writeDB(db);
  res.json(alert);
});

// Alert history, most recent first
router.get('/', (req, res) => {
  const db = readDB();
  const alerts = db.alerts
    .filter(a => a.userId === req.userId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(alerts);
});

module.exports = router;
