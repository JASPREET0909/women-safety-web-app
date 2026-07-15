const express = require('express');
const { readDB, writeDB } = require('../db');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

router.get('/', (req, res) => {
  const db = readDB();
  const contacts = db.contacts.filter(c => c.userId === req.userId);
  res.json(contacts);
});

router.post('/', (req, res) => {
  const { name, phone, relation, email } = req.body;
  if (!name || !phone) return res.status(400).json({ error: 'Name and phone are required' });

  const db = readDB();
  const newContact = {
    id: Date.now().toString(),
    userId: req.userId,
    name,
    phone,
    relation: relation || 'Other',
    email: email || ''
  };
  db.contacts.push(newContact);
  writeDB(db);
  res.status(201).json(newContact);
});

router.delete('/:id', (req, res) => {
  const db = readDB();
  const before = db.contacts.length;
  db.contacts = db.contacts.filter(c => !(c.id === req.params.id && c.userId === req.userId));
  if (db.contacts.length === before) return res.status(404).json({ error: 'Contact not found' });
  writeDB(db);
  res.json({ success: true });
});

module.exports = router;
