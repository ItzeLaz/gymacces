import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { acceptPrivacyNotice, getPrivacyNotice } from '../api/privacyNotice.js';
import { useAuth } from '../context/AuthContext.jsx';
import Message from '../components/Message.jsx';
import NoticeText from '../components/NoticeText.jsx';
import { BrandMark } from '../components/Sidebar.jsx';
import { formatShortDate } from '../utils/dates.js';

// El personal acepta la versión vigente del aviso antes de usar el sistema (feature 006, US5)
export default function PrivacyAcceptance() {
  const { user, logout, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [aviso, setAviso] = useState(null);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const loadNotice = () =>
    getPrivacyNotice()
      .then(setAviso)
      .catch((err) => setError(err.message));

  useEffect(() => {
    loadNotice();
  }, []);

  if (!user?.aviso_pendiente) return <Navigate to="/" replace />;

  const accept = async () => {
    setSending(true);
    setError('');
    try {
      await acceptPrivacyNotice(aviso.version);
      await refreshUser();
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
      // Se publicó otra versión mientras se leía: se muestra la nueva
      if (err.code === 'PRIVACY_NOTICE_OUTDATED') loadNotice();
      setSending(false);
    }
  };

  return (
    <main className="privacy-page">
      <div className="privacy-brand">
        <BrandMark />
      </div>
      <article className="card privacy-card">
        <h1>Aviso de privacidad</h1>
        <p>Para continuar, lee y acepta el aviso de privacidad vigente.</p>
        <Message type="error">{error}</Message>
        {aviso && (
          <>
            <p className="privacy-meta">
              Versión {aviso.version} · Vigente desde {formatShortDate(aviso.vigente_desde)}
            </p>
            <NoticeText texto={aviso.texto} />
          </>
        )}
        <div className="actions">
          <button type="button" className="btn" onClick={accept} disabled={!aviso || sending}>
            {sending ? 'Registrando…' : 'Acepto el aviso de privacidad'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={logout} disabled={sending}>
            Cerrar sesión
          </button>
        </div>
      </article>
    </main>
  );
}
