// Fil de commentaires d'un message : réponses indentées, likes, suppression
export default function MessageComments({ comments = [], userId, onLike, onReply, onDelete }) {
  const roots = comments.filter(c => !c.parentId);
  const childrenOf = id => comments.filter(c => c.parentId && String(c.parentId) === String(id));

  function renderNode(c, depth) {
    const likes = c.likes || [];
    const liked = likes.some(u => String(u) === String(userId));
    const mine  = String(c.author?._id || c.author) === String(userId);
    return (
      <div key={c._id} className="cm-node" style={{ marginLeft: depth ? 12 : 0 }}>
        <div className="cm-bubble">
          <b>{c.author?.username || '?'}</b> {c.content}
        </div>
        <div className="cm-actions">
          <button type="button" className={liked ? 'on' : ''} onClick={() => onLike(c._id)}>
            ❤️{likes.length > 0 ? ` ${likes.length}` : ''}
          </button>
          <button type="button" onClick={() => onReply(c)}>↩ Répondre</button>
          {mine && <button type="button" className="del" onClick={() => onDelete(c._id)}>🗑️</button>}
        </div>
        {childrenOf(c._id).map(ch => renderNode(ch, Math.min(depth + 1, 3)))}
      </div>
    );
  }

  if (roots.length === 0) return null;
  return <div className="msg-comments">{roots.map(r => renderNode(r, 0))}</div>;
}