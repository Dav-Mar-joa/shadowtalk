import { useEffect } from 'react';
import { createPortal } from 'react-dom';

// Affichage plein écran d'une image, dans l'app (pas d'onglet à ouvrir)
export default function ImageViewer({ src, onClose }) {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div className="image-viewer"
      onClick={e => { e.stopPropagation(); onClose(); }}>
      <img src={src} alt="" />
      <a href={src} download="shadowtalk-image"
        className="iv-download"
        onClick={e => e.stopPropagation()}>
        ⬇ Enregistrer
      </a>
      <style>{`
        .image-viewer {
          position: fixed; inset: 0; z-index: 1000;
          background: rgba(0,0,0,.92);
          display: flex; flex-direction: column; align-items: center; justify-content: center;
          padding: 16px; gap: 14px; cursor: zoom-out;
        }
        .image-viewer img {
          max-width: 100%; max-height: calc(100% - 70px);
          object-fit: contain; border-radius: 6px;
          -webkit-touch-callout: default;
        }
        .iv-download {
          padding: 10px 20px; border-radius: 10px; background: #7c5cfc; color: #fff;
          font-weight: 700; font-size: 14px; text-decoration: none; cursor: pointer;
        }
      `}</style>
    </div>,
    document.body
  );
}