const mongoose      = require('mongoose');
const encryptPlugin = require('../utils/encryptPlugin');

const s = new mongoose.Schema({
  chat:             { type: mongoose.Schema.Types.ObjectId, ref: 'Chat', required: true },
  sender:           { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  encryptedContent: { type: String, default: '' },
  // Type : text | image | audio | video | file
  type:             { type: String, enum: ['text','image','audio','video','file'], default: 'text' },
  // Pour images/audio/vidéo : base64 chiffré ou URL
  mediaData:        { type: String, default: '' },
  fileName:         { type: String, default: '' },
  tempId:           String,
  // Statut "vu" : liste des userId qui ont lu
  readBy:           [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  // Réactions emoji : { emoji: [userId, ...] }
  reactions:        { type: Map, of: [String], default: {} },
  // Message supprimé (soft delete)
  deleted:          { type: Boolean, default: false },
  // Mode éphémère
  ephemeral:        { type: Boolean, default: false },
  readAt:           { type: Date, default: null },
  // Date de suppression : lu + 30 s, ou créé + 2 h si jamais lu
  expiresAt:        { type: Date, default: null, index: true },
  // Commentaires (fil : réponses via parentId, likes par utilisateur)
  comments: [{
    author:    { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    content:   { type: String, default: '' },
    parentId:  { type: mongoose.Schema.Types.ObjectId, default: null },
    likes:     [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    reactions: { type: Map, of: [String], default: {} },
    createdAt: { type: Date, default: Date.now }
  }]
}, { timestamps: true });

s.plugin(encryptPlugin, { fields: ['encryptedContent', 'mediaData', 'fileName'] });

module.exports = mongoose.model('Message', s);