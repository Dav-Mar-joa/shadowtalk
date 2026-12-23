const router  = require('express').Router();
const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');
const User    = require('../models/User');
const Post    = require('../models/Post');
const Contact = require('../models/Contact');
const Message = require('../models/Message');
const Chat    = require('../models/Chat');
const PushSubscription = require('../models/PushSubscription');
const auth    = require('../middleware/auth');
const { authLimiter, checkLimiter } = require('../middleware/rateLimit');

const SECRET      = process.env.JWT_SECRET;
const USERNAME_RE = /^[a-zA-Z0-9_]{3,24}$/;

const sendToken = (user) => jwt.sign({ userId: user._id }, SECRET, { expiresIn: '30d' });
const publicUser = (user) => ({ _id: user._id, username: user.username, avatar: user.avatar, avatarImage: user.avatarImage || '' });

// Vérifie en direct si un pseudo est libre
router.get('/check-username/:username', checkLimiter, async (req, res) => {
  try {
    const username = (req.params.username || '').trim();
    if (!USERNAME_RE.test(username))
      return res.json({ available: false, reason: 'invalid' });
    const taken = await User.findOne({ usernameHash: User.hashUsername(username) }).select('_id');
    res.json({ available: !taken, reason: taken ? 'taken' : 'ok' });
  } catch(e) { res.status(500).json({ error: 'Erreur serveur' }); }
});

router.post('/register', authLimiter, async (req, res) => {
  try {
    const { username, password, secretQuestion, secretAnswer, avatar } = req.body;
    if (!username || !password || !secretQuestion || !secretAnswer)
      return res.status(400).json({ error: 'Tous les champs sont requis' });
    if (!USERNAME_RE.test(username))
      return res.status(400).json({ error: 'Username invalide (3-24 caractères : lettres, chiffres, _)' });
    if (password.length < 6)
      return res.status(400).json({ error: 'Mot de passe trop court (6 min)' });

    const usernameHash = User.hashUsername(username);
    if (await User.findOne({ usernameHash }))
      return res.status(409).json({ error: 'Username déjà pris' });

    const passwordHash     = await bcrypt.hash(password, 12);
    const secretAnswerHash = await bcrypt.hash(secretAnswer.toLowerCase().trim(), 12);

    const user = await User.create({
      usernameHash,
      username: username.toLowerCase(),
      passwordHash,
      secretQuestion,
      secretAnswerHash,
      avatar: avatar || 'face_1'
    });

    res.status(201).json({ token: sendToken(user), user: publicUser(user) });
  } catch(e) { res.status(500).json({ error: 'Erreur serveur' }); }
});

router.post('/login', authLimiter, async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: 'Champs requis' });
    const user = await User.findOne({ usernameHash: User.hashUsername(username) });
    // Même message que pour un mauvais mot de passe : pas de confirmation de l'existence du compte
    if (!user || !await bcrypt.compare(password, user.passwordHash))
      return res.status(401).json({ error: 'Username ou mot de passe incorrect' });
    res.json({ token: sendToken(user), user: publicUser(user) });
  } catch(e) { res.status(500).json({ error: 'Erreur serveur' }); }
});

router.get('/recover/:username', authLimiter, async (req, res) => {
  try {
    const user = await User.findOne({ usernameHash: User.hashUsername(req.params.username || '') });
    if (!user) return res.status(404).json({ error: 'Username introuvable' });
    res.json({ secretQuestion: user.secretQuestion });
  } catch(e) { res.status(500).json({ error: 'Erreur serveur' }); }
});

router.post('/recover', authLimiter, async (req, res) => {
  try {
    const { username, secretAnswer, newPassword } = req.body;
    if (!username || !secretAnswer || !newPassword)
      return res.status(400).json({ error: 'Champs requis' });
    if (newPassword.length < 6) return res.status(400).json({ error: 'Mot de passe trop court' });
    const user = await User.findOne({ usernameHash: User.hashUsername(username) });
    // Réponse générique : ne révèle pas si le compte existe
    if (!user || !await bcrypt.compare(secretAnswer.toLowerCase().trim(), user.secretAnswerHash))
      return res.status(401).json({ error: 'Informations de récupération incorrectes' });
    user.passwordHash = await bcrypt.hash(newPassword, 12);
    await user.save();
    res.json({ token: sendToken(user), user: publicUser(user) });
  } catch(e) { res.status(500).json({ error: 'Erreur serveur' }); }
});

// Suppression définitive du compte (exige le mot de passe)
router.delete('/me', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: 'Compte introuvable' });
    if (!req.body?.password || !await bcrypt.compare(req.body.password, user.passwordHash))
      return res.status(401).json({ error: 'Mot de passe incorrect' });

    const uid = user._id;
    await Promise.all([
      Post.deleteMany({ author: uid }),
      Post.updateMany({ 'comments.author': uid }, { $pull: { comments: { author: uid } } }),
      Contact.deleteMany({ $or: [{ owner: uid }, { contact: uid }] }),
      Message.deleteMany({ sender: uid }),
      PushSubscription.deleteMany({ user: uid }),
      Chat.updateMany({ members: uid }, { $pull: { members: uid } }),
    ]);
    await user.deleteOne();
    res.json({ ok: true });
  } catch(e) { res.status(500).json({ error: 'Erreur serveur' }); }
});

module.exports = router;
