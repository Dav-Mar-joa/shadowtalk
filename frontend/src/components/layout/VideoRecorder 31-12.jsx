import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const MAX_SEC = 30;

// Enregistreur vidéo : aperçu → enregistrement (30 s) → relecture → envoyer / refaire
export default function VideoRecorder({ onDone, onCancel }) {
  const liveRef    = useRef(null);
  const streamRef  = useRef(null);
  const recRef     = useRef(null);
  const chunks     = useRef([]);
  const mimeRef    = useRef('video/webm');
  const timerRef   = useRef(null);
  const urlRef     = useRef('');
  const doneRef    = useRef(onDone);
  doneRef.current  = onDone;

  const [phase,   setPhase]   = useState('loading'); // loading | ready | recording | review
  const [left,    setLeft]    = useState(MAX_SEC);
  const [blob,    setBlob]    = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [error,   setError]   = useState('');

  // 1. Ouvre la caméra (aperçu seulement, rien n'est enregistré)
  useEffect(() => {
    let cancelled = false;
    navigator.mediaDevices.getUserMedia({
      // video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } },
      // video: { facingMode: 'environment', width: { ideal: 360 }, height: { ideal: 640 }, frameRate: { ideal: 15, max: 20 } },
        video: { facingMode: 'environment', width: { ideal: 480 }, height: { ideal: 854 }, frameRate: { ideal: 15, max: 15 } },
      audio: true
    }).then(stream => {
      if (cancelled) { stream.getTracks().forEach(t => t.stop()); return; }
      streamRef.current = stream;
      setPhase('ready');
    }).catch(() => {
      if (!cancelled) setError('Caméra ou micro non autorisé');
    });
    return () => {
      cancelled = true;
      clearInterval(timerRef.current);
      if (recRef.current && recRef.current.state !== 'inactive') recRef.current.stop();
      streamRef.current?.getTracks().forEach(t => t.stop());
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, []);

  // Branche l'aperçu caméra sur l'élément vidéo
  useEffect(() => {
    if ((phase === 'ready' || phase === 'recording') && liveRef.current && streamRef.current) {
      if (liveRef.current.srcObject !== streamRef.current) {
        liveRef.current.srcObject = streamRef.current;
        liveRef.current.play().catch(() => {});
      }
    }
  }, [phase]);

  // 2. Lance l'enregistrement : le compte à rebours part ici
  function startRec() {
    const stream = streamRef.current;
    if (!stream) return;
    setError('');
    const mime = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']
      .find(t => MediaRecorder.isTypeSupported(t)) || '';
    const options = { videoBitsPerSecond: 250000 };
    if (mime) options.mimeType = mime;

    const mr = new MediaRecorder(stream, options);
    recRef.current = mr;
    // mimeRef.current = mr.mimeType || mime || 'video/webm';
        // Garder seulement le type de base (sans codecs) : la virgule des codecs casse l'adresse de la vidéo
    mimeRef.current = (mr.mimeType || mime || 'video/webm').split(';')[0];
    chunks.current = [];
    // timeslice : des morceaux arrivent pendant l'enregistrement (évite les fichiers vides)
    mr.ondataavailable = e => { if (e.data && e.data.size) chunks.current.push(e.data); };
    mr.onstop = () => {
      clearInterval(timerRef.current);
      const b = new Blob(chunks.current, { type: mimeRef.current });
      if (b.size === 0) {
        setError("L'enregistrement est vide, réessaie.");
        setPhase('ready');
        return;
      }
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      const url = URL.createObjectURL(b);
      urlRef.current = url;
      setBlob(b);
      setPreviewUrl(url);
      setPhase('review');
    };

    mr.start(1000);
    setLeft(MAX_SEC);
    setPhase('recording');

    let sec = MAX_SEC;
    timerRef.current = setInterval(() => {
      sec -= 1;
      setLeft(sec);
      if (sec <= 0) {
        clearInterval(timerRef.current);
        if (mr.state !== 'inactive') mr.stop();
      }
    }, 1000);
  }

  function stopRec() {
    if (recRef.current && recRef.current.state !== 'inactive') recRef.current.stop();
  }

  // 3. Refaire : on revient à l'aperçu, la caméra reste ouverte
  function retake() {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = '';
    setPreviewUrl(''); setBlob(null); setError('');
    setPhase('ready');
  }

  // 4. Envoyer
  function send() {
    if (blob) doneRef.current(blob);
  }

  return createPortal(
    <div className="vrec-overlay">

      {phase === 'loading' && !error && (
        <div className="vrec-msg">Ouverture de la caméra…</div>
      )}

      {(phase === 'ready' || phase === 'recording') && (
        <video ref={liveRef} className="vrec-video" playsInline muted />
      )}

      {phase === 'review' && previewUrl && (
        <video src={previewUrl} className="vrec-video vrec-review" controls playsInline autoPlay />
      )}

      {phase === 'recording' && (
        <>
          <div className={`vrec-count ${left <= 5 ? 'warn' : ''}`}>{left}</div>
          <div className="vrec-hint">Enregistrement en cours</div>
        </>
      )}

      {phase === 'ready' && (
        <div className="vrec-hint">Vidéo de 30 s maximum</div>
      )}

      {error && <div className="vrec-msg vrec-error">{error}</div>}

      <div className="vrec-actions">
        {phase === 'ready' && (
          <>
            <button type="button" className="vrec-btn" onClick={onCancel}>✕ Annuler</button>
            <button type="button" className="vrec-btn rec" onClick={startRec} disabled={!!error}>⏺ Enregistrer</button>
          </>
        )}
        {phase === 'recording' && (
          <button type="button" className="vrec-btn stop" onClick={stopRec}>■ Arrêter</button>
        )}
        {phase === 'review' && (
          <>
            <button type="button" className="vrec-btn" onClick={onCancel}>✕ Annuler</button>
            <button type="button" className="vrec-btn" onClick={retake}>🔁 Refaire</button>
            <button type="button" className="vrec-btn send" onClick={send}>✓ Envoyer</button>
          </>
        )}
      </div>

      <style>{`
        .vrec-overlay {
          position: fixed; inset: 0; z-index: 2000; background: #000;
          display: flex; align-items: center; justify-content: center;
        }
        .vrec-video {
          position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover;
        }
        .vrec-review { object-fit: contain; background: #000; }
        .vrec-count {
          position: absolute; top: 40px; left: 50%; transform: translateX(-50%);
          background: rgba(228,98,88,.95); color: #fff; font-size: 40px; font-weight: 800;
          min-width: 90px; text-align: center; padding: 8px 24px; border-radius: 30px;
          font-family: monospace; box-shadow: 0 0 16px rgba(0,0,0,.5);
        }
        .vrec-count.warn { background: #ff2e4d; }
        .vrec-hint {
          position: absolute; top: 118px; left: 50%; transform: translateX(-50%);
          color: #fff; font-size: 13px; background: rgba(0,0,0,.5); padding: 4px 12px;
          border-radius: 12px; white-space: nowrap;
        }
        .vrec-msg { color: #fff; font-size: 15px; padding: 20px; text-align: center; }
        .vrec-error { position: absolute; top: 50%; transform: translateY(-50%); background: rgba(0,0,0,.6); border-radius: 12px; }
        .vrec-actions {
          position: absolute; bottom: 44px; display: flex; gap: 12px; flex-wrap: wrap; justify-content: center;
          padding: 0 16px;
        }
        .vrec-btn {
          padding: 13px 20px; border-radius: 14px; border: none;
          background: rgba(255,255,255,.18); color: #fff; font-weight: 700; font-size: 15px; cursor: pointer;
        }
        .vrec-btn.rec  { background: #e46258; }
        .vrec-btn.stop { background: #e46258; }
        .vrec-btn.send { background: #7c5cfc; }
        .vrec-btn:disabled { opacity: .4; cursor: not-allowed; }
      `}</style>
    </div>,
    document.body
  );
}