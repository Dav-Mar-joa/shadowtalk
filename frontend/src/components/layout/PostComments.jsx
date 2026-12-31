import { useState } from 'react';
import { timeAgo } from '../../utils/api';

// Palette d'émojis pour réagir à un commentaire
const EMOJIS = [
  '❤️','😂','😍','🥰','😘','👍','👎','🔥','🎉','👏','🙏','💯',
  '😮','😢','😭','😡','🤔','😅','🤣','😎','🥳','😴','🤩','👀',
  '💀','🤮','😱','🙄','😇','🤗','😏','🥺','✨','💪','🫶','🎵'
];

// Fil de commentaires d'une publication : réponses imbriquées (3 niveaux), repliables
export default function PostComments({ comments = [], userId, onReact, onDelete, onReply }) {
  const [replyTo, setReplyTo]         = useState(null); // { id, username }
  const [replyText, setReplyText]     = useState('');
  const [openThreads, setOpenThreads] = useState({});
  const [pickerFor, setPickerFor]     = useState(null);

  const roots = comments.filter(c => !c.parentId);
  const childrenOf = id => comments.filter(c => c.parentId && String(c.parentId) === String(id));

  function reactionsOf(c) {
    const r = c.reactions || {};
    return r instanceof Map ? Object.fromEntries(r) : r;
  }

  function startReply(c) {
    // Répondre à une réponse ajoute automatiquement @pseudo, comme sur les grands réseaux
    const prefix = c.parentId && c.author?.username ? `@${c.author.username} ` : '';
    setReplyTo({ id: c._id, username: c.author?.username || '' });
    setReplyText(prefix);
    setOpenThreads(o => ({ ...o, [c._id]: true }));
  }

  async function sendReply(e) {
    e.preventDefault();
    const text = replyText.trim();
    if (!text || !replyTo) return;
    try {
      await onReply(replyTo.id, text);
      setReplyTo(null);
      setReplyText('');
    } catch (err) { console.error(err); }
  }

  function renderNode(c, depth) {
    const kids = childrenOf(c._id);
    const isOpen = !!openThreads[c._id];
    const reactions = reactionsOf(c);
    const mine = !c.deleted && String(c.author?._id || c.author) === String(userId);

    return (
      <div key={c._id} className="pc-node" style={{ marginLeft: Math.min(depth, 2) * 14 }}>
        {c.deleted ? (
          <div className="pc-deleted">Ce commentaire a été supprimé</div>
        ) : (
          <>
            <div className="pc-bubble">
              <span className="pc-author">@{c.author?.username || '?'}</span>
              <span className="pc-text">{c.content}</span>
            </div>

            {Object.entries(reactions).some(([, u]) => u?.length > 0) && (
              <div className="pc-reactions">
                {Object.entries(reactions).map(([emoji, users]) =>
                  users?.length > 0 && (
                    <span key={emoji}
                      className={`pc-chip ${users.some(u => String(u) === String(userId)) ? 'mine' : ''}`}
                      onClick={() => onReact(c._id, emoji)}>
                      {emoji} {users.length}
                    </span>
                  )
                )}
              </div>
            )}

            <div className="pc-actions">
              <span className="pc-time">{timeAgo(c.createdAt)}</span>
              <button type="button" onClick={() => setPickerFor(pickerFor === c._id ? null : c._id)}>😊 Réagir</button>
              <button type="button" onClick={() => startReply(c)}>↩ Répondre</button>
              {mine && <button type="button" className="del" onClick={() => onDelete(c._id)}>🗑️</button>}
            </div>

            {pickerFor === c._id && (
              <div className="pc-picker">
                {EMOJIS.map(e => (
                  <button key={e} type="button"
                    className={(reactions[e] || []).some(u => String(u) === String(userId)) ? 'active' : ''}
                    onClick={() => { onReact(c._id, e); setPickerFor(null); }}>
                    {e}
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        {replyTo && replyTo.id === c._id && (
          <form className="pc-reply-form" onSubmit={sendReply}>
            <input autoFocus value={replyText} maxLength={500}
              onChange={e => setReplyText(e.target.value)}
              placeholder="Ta réponse..."/>
            <button type="submit" disabled={!replyText.trim()}>Envoyer</button>
            <button type="button" onClick={() => { setReplyTo(null); setReplyText(''); }}>✕</button>
          </form>
        )}

        {kids.length > 0 && (
          <div className="pc-replies">
            {!isOpen ? (
              <button type="button" className="pc-more"
                onClick={() => setOpenThreads(o => ({ ...o, [c._id]: true }))}>
                — Voir les {kids.length} réponse{kids.length > 1 ? 's' : ''}
              </button>
            ) : (
              <>
                {kids.map(k => renderNode(k, depth + 1))}
                <button type="button" className="pc-more"
                  onClick={() => setOpenThreads(o => ({ ...o, [c._id]: false }))}>
                  — Masquer les réponses
                </button>
              </>
            )}
          </div>
        )}
      </div>
    );
  }

  if (roots.length === 0) return null;
  return <div className="pc-thread">{roots.map(r => renderNode(r, 0))}</div>;
}