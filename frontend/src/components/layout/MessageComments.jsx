import { useState } from 'react';

// Palette d'émojis pour réagir à un commentaire
const EMOJIS = [
  '❤️','😂','😍','🥰','😘','👍','👎','🔥','🎉','👏','🙏','💯',
  '😮','😢','😭','😡','🤔','😅','🤣','😎','🥳','😴','🤩','👀',
  '💀','🤮','😱','🙄','😇','🤗','😏','🥺','✨','💪','🫶','🎵'
];

// Fil de commentaires d'un message : réponses indentées, réactions émojis, suppression
export default function MessageComments({ comments = [], userId, onReact, onReply, onDelete }) {
  const [pickerFor, setPickerFor] = useState(null);

  const roots = comments.filter(c => !c.parentId);
  const childrenOf = id => comments.filter(c => c.parentId && String(c.parentId) === String(id));

  function reactionsOf(c) {
    const r = c.reactions || {};
    return r instanceof Map ? Object.fromEntries(r) : r;
  }

  function renderNode(c, depth) {
    const reactions = reactionsOf(c);
    const mine  = String(c.author?._id || c.author) === String(userId);
    return (
      <div key={c._id} className="cm-node" style={{ marginLeft: depth ? 12 : 0 }}>
        <div className="cm-bubble">
          <b>{c.author?.username || '?'}</b> {c.content}
        </div>

        {Object.entries(reactions).some(([, u]) => u?.length > 0) && (
          <div className="cm-reactions">
            {Object.entries(reactions).map(([emoji, users]) =>
              users?.length > 0 && (
                <span key={emoji}
                  className={`cm-chip ${users.some(u => String(u) === String(userId)) ? 'mine' : ''}`}
                  onClick={() => onReact(c._id, emoji)}>
                  {emoji} {users.length}
                </span>
              )
            )}
          </div>
        )}

        <div className="cm-actions">
          <button type="button" onClick={() => setPickerFor(pickerFor === c._id ? null : c._id)}>😊 Réagir</button>
          <button type="button" onClick={() => onReply(c)}>↩ Répondre</button>
          {mine && <button type="button" className="del" onClick={() => onDelete(c._id)}>🗑️</button>}
        </div>

        {pickerFor === c._id && (
          <div className="cm-picker">
            {EMOJIS.map(e => (
              <button key={e} type="button"
                className={(reactions[e] || []).some(u => String(u) === String(userId)) ? 'active' : ''}
                onClick={() => { onReact(c._id, e); setPickerFor(null); }}>
                {e}
              </button>
            ))}
          </div>
        )}

        {childrenOf(c._id).map(ch => renderNode(ch, Math.min(depth + 1, 3)))}
      </div>
    );
  }

  if (roots.length === 0) return null;
  return <div className="msg-comments">{roots.map(r => renderNode(r, 0))}</div>;
}