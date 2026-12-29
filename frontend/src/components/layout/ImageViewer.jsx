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
      <style>{`
        .image-viewer {
          position: fixed; inset: 0; z-index: 1000;
          background: rgba(0,0,0,.92);
          display: flex; align-items: center; justify-content: center;
          padding: 16px; cursor: zoom-out;
        }
        .image-viewer img {
          max-width: 100%; max-height: 100%;
          object-fit: contain; border-radius: 6px;
        }
      `}</style>
    </div>,
    document.body
  );
}