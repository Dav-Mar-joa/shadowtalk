import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const MAX_SEC = 30;

// Enregistreur vidéo plein écran avec compte à rebours (30 → 0)
export default function VideoRecorder({ onDone, onCancel }) {
  const videoRef  = useRef(null);
  const recRef    = useRef(null);
  const chunks    = useRef([]);
  const doneRef   = useRef(onDone);
  doneRef.current = onDone;

  const [left,  setLeft]  = useState(MAX_SEC);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    let timer = null;
    let stream = null;

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: true
        });
        if (cancelled) { stream.getTracks().forEach(t => t.stop()); return; }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.muted = true;
          videoRef.current.play().catch(() => {});
        }

        // Format supporté selon l'appareil (iPhone : mp4, Android : webm)
        const mimeType = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']
          .find(t => MediaRecorder.isTypeSupported(t)) || '';
        const options = { videoBitsPerSecond: 400000 };
        if (mimeType) options.mimeType = mimeType;

        const mr = new MediaRecorder(stream, options);
        recRef.current = mr;
        chunks.current = [];
        mr.ondataavailable = e => { if (e.data.size) chunks.current.push(e.data); };
        mr.onstop = () => {
          stream.getTracks().forEach(t => t.stop());
          if (cancelled) return;
          const blob = new Blob(chunks.current, { type: mr.mimeType || 'video/webm' });
          doneRef.current(blob);
        };
        mr.start();

        // Le compte à rebours démarre au moment où l'enregistrement commence
        let sec = MAX_SEC;
        setLeft(sec);
        timer = setInterval(() => {
          sec -= 1;
          setLeft(sec);
          if (sec <= 0) {
            clearInterval(timer);
            if (mr.state !== 'inactive') mr.stop();
          }
        }, 1000);
      } catch (e) {
        setError('Caméra ou micro non autorisé');
      }
    })();

    return () => {
      cancelled = true;
      clearInterval(timer);
      if (recRef.current && recRef.current.state !== 'inactive') recRef.current.stop();
      if (stream) stream.getTracks().forEach(t => t.stop());
    };
  }, []);

  function stopNow() {
    if (recRef.current && recRef.current.state !== 'inactive') recRef.current.stop();
  }

  return createPortal(
    <div className="vrec-overlay">
      <video ref={videoRef} className="vrec-video" playsInline muted />
      <div className={`vrec-count ${left <= 5 ? 'warn' : ''}`}>{left}</div>
      <div className="vrec-hint">Vidéo de 30 s maximum</div>
      {error && <div className="vrec-error">{error}</div>}
      <div className="vrec-actions">
        <button type="button" className="vrec-btn" onClick={onCancel}>✕ Annuler</button>
        <button type="button" className="vrec-btn stop" onClick={stopNow} disabled={!!error}>■ Arrêter</button>
      </div>
      <style>{`
        .vrec-overlay {
          position: fixed; inset: 0; z-index: 2000; background: #000;
          display: flex; align-items: center; justify-content: center;
        }
        .vrec-video {
          position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover;
        }
        .vrec-count {
          position: absolute; top: 40px; left: 50%; transform: translateX(-50%);
          background: rgba(228,98,88,.95); color: #fff; font-size: 40px; font-weight: 800;
          min-width: 90px; text-align: center; padding: 8px 24px; border-radius: 30px;
          font-family: monospace; box-shadow: 0 0 16px rgba(0,0,0,.5);
        }
        .vrec-count.warn { background: #ff2e4d; }
        .vrec-hint {
          position: absolute; top: 118px; left: 50%; transform: translateX(-50%);
          color: #fff; font-size: 13px; background: rgba(0,0,0,.5); padding: 4px 12px; border-radius: 12px;
        }
        .vrec-error {
          position: relative; color: #fff; font-size: 15px; padding: 20px; text-align: center;
        }
        .vrec-actions {
          position: absolute; bottom: 44px; display: flex; gap: 14px;
        }
        .vrec-btn {
          padding: 13px 24px; border-radius: 14px; border: none;
          background: rgba(255,255,255,.18); color: #fff; font-weight: 700; font-size: 15px; cursor: pointer;
        }
        .vrec-btn.stop { background: #e46258; }
        .vrec-btn:disabled { opacity: .4; cursor: not-allowed; }
      `}</style>
    </div>,
    document.body
  );
}