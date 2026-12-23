const rateLimit = require('express-rate-limit');

// Limite les tentatives sur les routes sensibles (connexion, inscription, récupération)
// 20 requêtes par IP toutes les 15 minutes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Trop de tentatives. Réessaie dans quelques minutes.' }
});

module.exports = { authLimiter };

// Vérification du pseudo pendant la frappe : limite plus souple
const checkLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 80,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Trop de requêtes. Réessaie dans quelques minutes.' }
});

module.exports.checkLimiter = checkLimiter;
