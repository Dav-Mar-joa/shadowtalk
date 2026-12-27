import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './AuthPages.css';

// Page publique : installe l'app sur le téléphone ou le PC, puis crée le profil
export default function InstallPage() {
  const navigate = useNavigate();
  const [deferred,  setDeferred]  = useState(null);   // événement d'installation du navigateur
  const [installed, setInstalled] = useState(false);

  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

  useEffect(() => {
    const onPrompt    = e => { e.preventDefault(); setDeferred(e); };
    const onInstalled = () => setInstalled(true);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  async function install() {
    if (!deferred) return;
    deferred.prompt();
    const { outcome } = await deferred.userChoice;
    if (outcome === 'accepted') setInstalled(true);
    setDeferred(null);
  }

  let title = 'Installe ShadowTalk';
  let body  = null;

  if (isStandalone || installed) {
    title = 'ShadowTalk est installée ✓';
    body  = <p className="install-text">Ouvre-la depuis ton écran d'accueil pour créer ton profil.</p>;
  } else if (deferred) {
    body = <p className="install-text">Un clic suffit pour l'ajouter à ton appareil.</p>;
  } else if (isIOS) {
    body = (
      <ol className="install-steps">
        <li>Ouvre cette page dans <strong>Safari</strong>.</li>
        <li>Touche le bouton <strong>Partager</strong> (carré avec une flèche).</li>
        <li>Choisis <strong>« Sur l'écran d'accueil »</strong>.</li>
      </ol>
    );
  } else {
    body = (
      <ol className="install-steps">
        <li><strong>Téléphone Android</strong> : ouvre le menu <strong>⋮</strong> de Chrome, puis <strong>« Installer l'application »</strong>.</li>
        <li><strong>PC</strong> : clique sur l'icône d'installation <strong>⊕</strong> dans la barre d'adresse.</li>
      </ol>
    );
  }

  return (
    <div className="auth-page">
      <div className="auth-bg"><div className="auth-grid"/></div>
      <div className="auth-card fade-up">
        <div className="auth-header">
          <span className="auth-logo">◈</span>
          <h1>{title}</h1>
          <p>Ton identité fantôme, dans ta poche</p>
        </div>

        <div className="install-body">
          {body}
        </div>

        <div className="auth-actions install-actions">
          {deferred && !isStandalone && !installed && (
            <button className="btn btn-primary" onClick={install}>📲 Installer l'application</button>
          )}
          <button className={deferred ? 'btn btn-ghost' : 'btn btn-primary'} onClick={() => navigate('/register')}>
            Créer mon profil →
          </button>
        </div>

        <div className="auth-footer">
          Déjà un profil ? <a href="/login">Connexion</a>
        </div>
      </div>

      <style>{`
        .install-text { text-align: center; color: var(--text-2); font-size: 14px; }
        .install-steps { padding-left: 20px; color: var(--text-2); font-size: 14px; display: flex; flex-direction: column; gap: 10px; }
        .install-body { margin-bottom: 22px; }
        .install-actions { flex-direction: column; }
        .install-actions .btn { width: 100%; }
      `}</style>
    </div>
  );
}