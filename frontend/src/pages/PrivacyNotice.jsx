import { useEffect, useState } from 'react';
import { getPrivacyNotice } from '../api/privacyNotice.js';
import Message from '../components/Message.jsx';
import NoticeText from '../components/NoticeText.jsx';
import { BrandMark } from '../components/Sidebar.jsx';
import { formatShortDate } from '../utils/dates.js';

// Página pública del aviso de privacidad vigente (US1)
export default function PrivacyNotice() {
  const [aviso, setAviso] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getPrivacyNotice()
      .then(setAviso)
      .catch((err) => setError(err.message));
  }, []);

  return (
    <main className="privacy-page">
      <div className="privacy-brand">
        <BrandMark />
      </div>
      <article className="card privacy-card">
        <h1>Aviso de privacidad</h1>
        <Message type="error">{error}</Message>
        {!aviso && !error && <p className="state-loading">Cargando el aviso…</p>}
        {aviso && (
          <>
            <p className="privacy-meta">
              Versión {aviso.version} · Vigente desde {formatShortDate(aviso.vigente_desde)}
            </p>
            <NoticeText texto={aviso.texto} />
          </>
        )}
      </article>
    </main>
  );
}
