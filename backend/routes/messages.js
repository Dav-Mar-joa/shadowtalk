const router  = require('express').Router();
const auth    = require('../middleware/auth');
const Message = require('../models/Message');
const Chat    = require('../models/Chat');
const User    = require('../models/User');
const { encrypt, decrypt } = require('../utils/crypto');

router.use((req, res, next) => { req.io = req.app.get('io'); next(); });

/**
 * Une seule réaction par utilisateur :
 * - Même emoji → toggle off
 * - Autre emoji → remplace l'ancien
 */
function applyReaction(reactionsMap, userId, newEmoji) {
  if (!reactionsMap) reactionsMap = new Map();

  let currentEmoji = null;
  for (const [emoji, users] of reactionsMap.entries()) {
    if (users.includes(userId)) { currentEmoji = emoji; break; }
  }

  // Retirer l'ancien
  if (currentEmoji) {
    const users = reactionsMap.get(currentEmoji).filter(u => u !== userId);
    if (users.length === 0) reactionsMap.delete(currentEmoji);
    else reactionsMap.set(currentEmoji, users);
  }

  // Toggle off si même emoji
  if (currentEmoji === newEmoji) return reactionsMap;

  // Ajouter le nouveau
  const users = reactionsMap.get(newEmoji) || [];
  users.push(userId);
  reactionsMap.set(newEmoji, users);

  return reactionsMap;
}

// Retourne l'id du commentaire et de toutes ses réponses (effet cascade)
function collectDescendants(comments, rootId) {
  const ids = new Set([String(rootId)]);
  let added = true;
  while (added) {
    added = false;
    for (const c of comments) {
      const pid = c.parentId ? String(c.parentId) : null;
      if (pid && ids.has(pid) && !ids.has(String(c._id))) {
        ids.add(String(c._id));
        added = true;
      }
    }
  }
  return ids;
}

// Récupérer messages d'un chat
router.get('/:chatId', auth, async (req, res) => {
  try {
    const chat = await Chat.findOne({ _id: req.params.chatId, members: req.userId });
    if (!chat) return res.status(403).json({ error: 'Accès refusé' });
    const page = parseInt(req.query.page) || 1;
    const msgs = await Message.find({ chat: req.params.chatId, deleted: false })
      .populate('sender', 'username avatar avatarImage')
      .populate('comments.author', 'username')
      .sort({ createdAt: -1 }).skip((page-1)*50).limit(50);
    msgs.forEach(m => (m.comments || []).forEach(c => { c.content = decrypt(c.content); }));
    res.json(msgs.reverse());
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// Supprimer un message
router.delete('/:messageId', auth, async (req, res) => {
  try {
    const msg = await Message.findById(req.params.messageId);
    if (!msg) return res.status(404).json({ error: 'Message introuvable' });
    if (msg.sender.toString() !== req.userId) return res.status(403).json({ error: 'Pas ton message' });
    msg.deleted = true;
    msg.encryptedContent = '';
    msg.mediaData = '';
    await msg.save();
    const chatId = msg.chat.toString();
    const last = await Message.findOne({ chat: chatId, deleted: false }).sort({ createdAt: -1 });
    await Chat.findByIdAndUpdate(chatId, { lastMessage: last?._id || null });
    req.io?.to('c:' + chatId).emit('message_deleted', { messageId: req.params.messageId, chatId });
    res.json({ ok: true });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// Marquer comme lu
router.post('/:chatId/read', auth, async (req, res) => {
  try {
    await Message.updateMany(
      { chat: req.params.chatId, readBy: { $ne: req.userId } },
      { $addToSet: { readBy: req.userId } }
    );
    req.io?.to('c:' + req.params.chatId).emit('messages_read', {
      chatId: req.params.chatId,
      userId: req.userId
    });
    res.json({ ok: true });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// ✅ Réaction sur un message — une seule réaction par utilisateur
router.post('/:messageId/react', auth, async (req, res) => {
  try {
    const { emoji } = req.body;
    if (!emoji) return res.status(400).json({ error: 'Emoji requis' });
    const msg = await Message.findById(req.params.messageId);
    if (!msg) return res.status(404).json({ error: 'Message introuvable' });

    msg.reactions = applyReaction(msg.reactions || new Map(), req.userId, emoji);
    msg.markModified('reactions');
    await msg.save();

    const chatId = msg.chat.toString();
    req.io?.to('c:' + chatId).emit('message_reaction', {
      messageId: req.params.messageId,
      chatId,
      reactions: Object.fromEntries(msg.reactions)
    });
    res.json({ ok: true });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// Commenter un message, ou répondre à un commentaire (parentId)
router.post('/:messageId/comment', auth, async (req, res) => {
  try {
    const { content: rawContent, parentId } = req.body || {};
    const content = (rawContent || '').trim().slice(0, 300);
    if (!content) return res.status(400).json({ error: 'Commentaire vide' });
    const msg = await Message.findById(req.params.messageId);
    if (!msg || msg.deleted) return res.status(404).json({ error: 'Message introuvable' });
    const chat = await Chat.findOne({ _id: msg.chat, members: req.userId });
    if (!chat) return res.status(403).json({ error: 'Accès refusé' });

    let parent = null;
    if (parentId) {
      parent = msg.comments.id(parentId);
      if (!parent) return res.status(400).json({ error: 'Commentaire parent introuvable' });
    }

    msg.comments.push({
      author: req.userId,
      content: encrypt(content),
      parentId: parent ? parent._id : null
    });
    await msg.save();
    const added  = msg.comments[msg.comments.length - 1];
    const author = await User.findById(req.userId).select('username');
    const comment = {
      _id: added._id, content, createdAt: added.createdAt,
      // parentId: parent ? parent._id : null, likes: [],
      parentId: parent ? parent._id : null, likes: [], reactions: {},
      author: { _id: req.userId, username: author?.username }
    };
    req.io?.to('c:' + msg.chat).emit('message_commented', { messageId: String(msg._id), comment });
    res.status(201).json({ ok: true });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// // ❤️ Aimer / retirer le like d'un commentaire
// router.post('/:messageId/comments/:commentId/like', auth, async (req, res) => {
//   try {
//     const msg = await Message.findById(req.params.messageId);
//     if (!msg || msg.deleted) return res.status(404).json({ error: 'Message introuvable' });
//     const chat = await Chat.findOne({ _id: msg.chat, members: req.userId });
//     if (!chat) return res.status(403).json({ error: 'Accès refusé' });
//     const c = msg.comments.id(req.params.commentId);
//     if (!c) return res.status(404).json({ error: 'Commentaire introuvable' });

//     const uid = req.userId;
//     if (c.likes.some(u => String(u) === uid)) {
//       c.likes = c.likes.filter(u => String(u) !== uid);
//     } else {
//       c.likes.push(uid);
//     }
//     await msg.save();
//     req.io?.to('c:' + msg.chat).emit('message_comment_liked', {
//       messageId: String(msg._id),
//       commentId: String(c._id),
//       likes: c.likes.map(String)
//     });
//     res.json({ ok: true });
//   } catch(e) { res.status(500).json({ error: e.message }); }
// });

// 😊 Réagir à un commentaire avec n'importe quel émoji (une seule réaction par personne)
router.post('/:messageId/comments/:commentId/react', auth, async (req, res) => {
  try {
    const { emoji } = req.body || {};
    if (!emoji) return res.status(400).json({ error: 'Emoji requis' });
    const msg = await Message.findById(req.params.messageId);
    if (!msg || msg.deleted) return res.status(404).json({ error: 'Message introuvable' });
    const chat = await Chat.findOne({ _id: msg.chat, members: req.userId });
    if (!chat) return res.status(403).json({ error: 'Accès refusé' });
    const c = msg.comments.id(req.params.commentId);
    if (!c) return res.status(404).json({ error: 'Commentaire introuvable' });

    c.reactions = applyReaction(c.reactions || new Map(), req.userId, emoji);
    c.markModified('reactions');
    await msg.save();

    req.io?.to('c:' + msg.chat).emit('message_comment_reacted', {
      messageId: String(msg._id),
      commentId: String(c._id),
      reactions: Object.fromEntries(c.reactions)
    });
    res.json({ ok: true });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// 🗑️ Supprimer son commentaire (et toutes ses réponses)
router.delete('/:messageId/comments/:commentId', auth, async (req, res) => {
  try {
    const msg = await Message.findById(req.params.messageId);
    if (!msg || msg.deleted) return res.status(404).json({ error: 'Message introuvable' });
    const c = msg.comments.id(req.params.commentId);
    if (!c) return res.status(404).json({ error: 'Commentaire introuvable' });
    if (String(c.author) !== req.userId) return res.status(403).json({ error: 'Pas ton commentaire' });

    const ids = collectDescendants(msg.comments, c._id);
    msg.comments = msg.comments.filter(x => !ids.has(String(x._id)));
    await msg.save();
    req.io?.to('c:' + msg.chat).emit('message_comments_removed', {
      messageId: String(msg._id),
      commentIds: [...ids]
    });
    res.json({ ok: true, removed: ids.size });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;