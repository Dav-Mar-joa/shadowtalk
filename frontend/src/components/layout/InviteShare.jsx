import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';

// Lien partagé : la page d'installation de l'app
const INVITE_URL = 'https://shadowtalk-front.onrender.com/install';
const isMobile = () => /android|iphone|ipad|ipod/i.test(navigator.userAgent);

export default function InviteShare() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const enc = encodeURIComponent;

  // Message envoyé avec chaque type d'invitation, avec le pseudo de l'expéditeur
  const text = `${user?.username} t'invite à rejoindre ShadowTalk, une messagerie anonyme 👻`;

  function copyLink() {
    const msg = `${text}\n\n${INVITE_URL}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(msg)
        .then(() => alert('Message copié !'))
        .catch(() => prompt('Copie ce message :', msg));
    } else {
      prompt('Copie ce message :', msg);
    }
  }

  // Feuille de partage du téléphone : toutes les apps installées apparaissent
  function partagerTout() {
    if (navigator.share) {
      navigator.share({ title: 'ShadowTalk', text, url: INVITE_URL }).catch(() => {});
    } else {
      copyLink();
    }
  }

  // Messenger : ouvre directement l'application, uniquement sur téléphone
  function openMessenger() {
    if (!isMobile()) {
      alert("Messenger s'utilise depuis ton téléphone. Utilise « Copier » pour envoyer le message.");
      return;
    }
    let appOpened = false;
    const onHide = () => { if (document.hidden) appOpened = true; };
    document.addEventListener('visibilitychange', onHide);
    window.location.href = `fb-messenger://share/?link=${enc(INVITE_URL)}`;
    setTimeout(() => {
      document.removeEventListener('visibilitychange', onHide);
      if (!appOpened) alert("Messenger ne semble pas installé sur cet appareil. Utilise « Copier » à la place.");
    }, 1500);
  }

  // 6 boutons : action (fonction) ou lien (href)
  const items = [
    { label: 'Partager',  icon: '📤', action: partagerTout },
    { label: 'WhatsApp',  icon: '💬', href: `https://wa.me/?text=${enc(text + ' ' + INVITE_URL)}` },
    { label: 'Messenger', icon: '🗨️', action: openMessenger },
    { label: 'SMS',       icon: '📱', href: `sms:?body=${enc(text + ' ' + INVITE_URL)}` },
    { label: 'Email',     icon: '✉️', href: `mailto:?subject=${enc('ShadowTalk')}&body=${enc(text + '\n\n' + INVITE_URL)}` },
    { label: 'Copier',    icon: '🔗', action: copyLink },
  ];

  return (
    <div className="invite-box">
      <button type="button" className="invite-row" onClick={() => setOpen(o => !o)}>
        <span className="invite-ico">📤</span>
        <span className="invite-text">
          <strong>Inviter</strong>
          <small>Partage ShadowTalk à tes amis</small>
        </span>
        <span className="invite-chev">{open ? '▴' : '▾'}</span>
      </button>

      {open && (
        <div className="invite-grid">
          {items.map(it => it.href ? (
            <a key={it.label} className="invite-btn" href={it.href}
               target={it.href.startsWith('http') ? '_blank' : undefined} rel="noopener">
              <span className="invite-btn-ico">{it.icon}</span>
              <span>{it.label}</span>
            </a>
          ) : (
            <button key={it.label} type="button" className="invite-btn" onClick={it.action}>
              <span className="invite-btn-ico">{it.icon}</span>
              <span>{it.label}</span>
            </button>
          ))}
        </div>
      )}

      <style>{`
        .invite-box { padding: 12px 16px 0; }
        .invite-row {
          width: 100%; display: flex; align-items: center; gap: 12px;
          padding: 12px 14px; background: var(--bg-surface, #12141f);
          border: 1px solid var(--border, rgba(255,255,255,.08)); border-radius: 12px;
          color: var(--text-1, #eaecf5); cursor: pointer; font-family: inherit; text-align: left;
        }
        .invite-row:hover { border-color: var(--accent, #7c5cfc); }
        .invite-ico { font-size: 20px; width: 38px; height: 38px; display: flex; align-items: center; justify-content: center;
          border-radius: 50%; background: var(--accent-lo, rgba(124,92,252,.18)); flex-shrink: 0; }
        .invite-text { flex: 1; display: flex; flex-direction: column; }
        .invite-text strong { font-size: 14px; }
        .invite-text small { font-size: 11px; color: var(--text-3, #6d7189); }
        .invite-chev { color: var(--accent, #7c5cfc); font-size: 14px; }
        .invite-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 10px; }
        .invite-btn {
          display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px;
          padding: 14px 8px; background: var(--bg-surface, #12141f);
          border: 1px solid var(--border, rgba(255,255,255,.08)); border-radius: 12px;
          color: var(--text-1, #eaecf5); text-decoration: none; font-size: 12px; font-weight: 600;
          font-family: inherit; cursor: pointer; min-height: 72px;
        }
        .invite-btn:hover { border-color: var(--accent, #7c5cfc); }
        .invite-btn-ico { font-size: 22px; }
      `}</style>
    </div>
  );
}