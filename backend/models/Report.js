const mongoose = require('mongoose');

// Signalement d'un post, d'un commentaire ou d'un utilisateur
const s = new mongoose.Schema({
  reporter:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  targetType: { type: String, enum: ['post', 'comment', 'user'], required: true },
  targetId:   { type: String, required: true },
  reason:     { type: String, enum: ['spam', 'harcelement', 'haine', 'violence', 'autre'], required: true },
  details:    { type: String, default: '', maxlength: 500 },
  status:     { type: String, enum: ['open', 'reviewed', 'closed'], default: 'open' }
}, { timestamps: true });

s.index({ reporter: 1, targetType: 1, targetId: 1 }, { unique: true });
module.exports = mongoose.model('Report', s);