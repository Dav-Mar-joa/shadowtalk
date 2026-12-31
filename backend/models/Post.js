const mongoose      = require('mongoose');
const encryptPlugin = require('../utils/encryptPlugin');
const { decrypt }   = require('../utils/crypto');

const commentSchema = new mongoose.Schema({
  author:    { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  content:   { type: String, default: '', maxlength: 500 },
  reactions: { type: Map, of: [String], default: {} },
  // Réponses : id du commentaire parent (null = commentaire de premier niveau)
  parentId:  { type: mongoose.Schema.Types.ObjectId, default: null },
  // Commentaire supprimé mais conservé car il a encore des réponses
  deleted:   { type: Boolean, default: false }
}, { timestamps: true });

// Chiffre le contenu des commentaires à l'écriture (subdocument)
commentSchema.plugin(encryptPlugin, { fields: ['content'] });

const s = new mongoose.Schema({
  author:     { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  content:    { type: String, default: '', maxlength: 1000 },
  url:        { type: String, default: '' },
  urlType:    { type: String, enum: ['youtube','web','event','other'], default: 'other' },
  urlPreview: { title: String, description: String, thumbnail: String },
  likes:      [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  reactions:  { type: Map, of: [String], default: {} },
  comments:   [commentSchema]
}, { timestamps: true });

s.plugin(encryptPlugin, { fields: ['content', 'url'] });

// BUG CORRIGÉ : encryptPlugin ne déchiffre que les champs de premier niveau.
// Les commentaires (subdocuments) restaient en "enc:..." à l'affichage.
function decryptComments(doc) {
  if (!doc || !doc.comments) return;
  doc.comments.forEach(c => {
    if (c.content != null) c.content = decrypt(c.content);
  });
}
s.post('find',       docs => docs?.forEach(decryptComments));
s.post('findOne',    doc  => decryptComments(doc));
s.post('findOneAndUpdate', doc => decryptComments(doc));

module.exports = mongoose.model('Post', s);