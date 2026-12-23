const router = require('express').Router();
const auth   = require('../middleware/auth');
const Report = require('../models/Report');

const REASONS = ['spam', 'harcelement', 'haine', 'violence', 'autre'];
const TYPES   = ['post', 'comment', 'user'];

// Signaler un contenu ou un utilisateur
router.post('/', auth, async (req, res) => {
  try {
    const { targetType, targetId, reason, details } = req.body;
    if (!TYPES.includes(targetType) || !targetId || !REASONS.includes(reason))
      return res.status(400).json({ error: 'Signalement invalide' });
    await Report.create({
      reporter: req.userId, targetType, targetId: String(targetId),
      reason, details: (details || '').slice(0, 500)
    });
    res.status(201).json({ ok: true });
  } catch(e) {
    if (e.code === 11000) return res.status(409).json({ error: 'Déjà signalé' });
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;