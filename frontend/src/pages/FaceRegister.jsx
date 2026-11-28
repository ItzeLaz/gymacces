import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getClient } from '../api/clients.js';
import { registerFace } from '../api/faces.js';
import { grantBiometricConsent } from '../api/consents.js';
import { getPrivacyNotice } from '../api/privacyNotice.js';
import CameraView from '../components/CameraView.jsx';
import Message from '../components/Message.jsx';
import PrivacyLink from '../components/PrivacyLink.jsx';
import { formatShortDate } from '../utils/dates.js';
import { analyzeFrame, loadFaceEngine } from '../face/faceEngine.js';
import { FACE_MODEL_VERSION } from '../face/humanConfig.js';

const REQUIRED_SAMPLES = 3;

// El consentimiento de datos personales puede ser de cualquier versión; el biométrico, de la vigente
const PERSONAL_OK = ['vigente', 'por_actualizar'];

export default function FaceRegister() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [client, setClient] = useState(null);
  const [video, setVideo] = useState(null);
  const [engineReady, setEngineReady] = useState(false);
  const [aviso, setAviso] = useState(null);
  // Consentimiento biométrico vigente de la versión actual; sin él no se monta la cámara (FR-008)
  const [biometric, setBiometric] = useState(null);
  const [consentChecked, setConsentChecked] = useState(false);
  const [samples, setSamples] = useState([]);
  const [hint, setHint] = useState('');
  const [message, setMessage] = useState({ type: 'success', text: '' });
  const [working, setWorking] = useState(false);

  useEffect(() => {
    getClient(id)
      .then((datos) => {
        setClient(datos);
        const actual = datos.consentimientos?.datos_biometricos;
        setBiometric(actual?.estado === 'vigente' ? actual : null);
      })
      .catch((error) => setMessage({ type: 'error', text: error.message }));
    getPrivacyNotice()
      .then(setAviso)
      .catch((error) => setMessage({ type: 'error', text: error.message }));
    loadFaceEngine()
      .then(() => setEngineReady(true))
      .catch(() => setMessage({ type: 'error', text: 'No se pudieron cargar los modelos de reconocimiento facial.' }));
  }, [id]);

  const capture = async () => {
    setWorking(true);
    setHint('');
    try {
      const { status, descriptor, message: text } = await analyzeFrame(video);
      if (status !== 'ok') {
        setHint(text);
        return;
      }
      setSamples((current) => [...current, descriptor]);
      setHint('Captura válida. Mueve ligeramente la cabeza para la siguiente.');
    } catch {
      setHint('No se pudo analizar la imagen. Intenta de nuevo.');
    } finally {
      setWorking(false);
    }
  };

  const grantConsent = async () => {
    setWorking(true);
    setMessage({ type: 'success', text: '' });
    try {
      setBiometric(await grantBiometricConsent(id, aviso.version));
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
      if (error.code === 'PRIVACY_NOTICE_OUTDATED') getPrivacyNotice().then(setAviso).catch(() => {});
    } finally {
      setWorking(false);
    }
  };

  const save = async () => {
    setWorking(true);
    setMessage({ type: 'success', text: '' });
    try {
      await registerFace(id, { consentimiento: true, version_modelo: FACE_MODEL_VERSION, muestras: samples });
      navigate(`/clients/${id}`, { state: { message: 'Información facial registrada correctamente.' } });
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
      setSamples([]);
      if (error.code === 'CONSENT_REQUIRED') setBiometric(null);
    } finally {
      setWorking(false);
    }
  };

  const personalOk = PERSONAL_OK.includes(client?.consentimientos?.datos_personales?.estado);
  const ready = engineReady && video && biometric;
  const complete = samples.length >= REQUIRED_SAMPLES;

  return (
    <section className="card">
      <h1>Registro facial{client ? ` de ${client.nombre} ${client.apellido}` : ''}</h1>
      <Message type={message.type}>{message.text}</Message>
      {client?.rostro_registrado && (
        <p className="message message-warning" role="status">
          El cliente ya tiene información facial: al guardar se reemplazará la anterior.
        </p>
      )}

      {client && !personalOk && (
        <div className="consent-box">
          <p className="message message-warning" role="status">
            El cliente debe aceptar primero el aviso de privacidad.
          </p>
          <Link to={`/clients/${id}/edit`}>Editar el cliente</Link>
        </div>
      )}

      {client && personalOk && (
        <div className="consent-box">
          <label htmlFor="consentimiento">
            <input
              id="consentimiento"
              type="checkbox"
              checked={Boolean(biometric) || consentChecked}
              disabled={Boolean(biometric)}
              onChange={(event) => setConsentChecked(event.target.checked)}
            />
            <span>El cliente autoriza expresamente el tratamiento de sus datos biométricos</span>
          </label>
          <p className="field-hint">
            Solo se guarda una representación numérica cifrada del rostro, nunca fotografías. Se usa únicamente para el
            control de acceso.
          </p>
          {biometric ? (
            <p role="status">Consentimiento registrado el {formatShortDate(biometric.aceptado_en)}.</p>
          ) : (
            <button type="button" className="btn" onClick={grantConsent} disabled={!consentChecked || !aviso || working}>
              Registrar consentimiento y activar cámara
            </button>
          )}
          <PrivacyLink>Leer el aviso de privacidad</PrivacyLink>
        </div>
      )}

      {biometric && <CameraView onReady={setVideo} />}
      {biometric && !engineReady && !message.text && <p role="status">Preparando la cámara…</p>}

      <p role="status">
        Capturas válidas: {Math.min(samples.length, REQUIRED_SAMPLES)}/{REQUIRED_SAMPLES}
      </p>
      {hint && <p className="field-hint">{hint}</p>}

      <div className="actions">
        {complete ? (
          <button type="button" className="btn" onClick={save} disabled={working}>
            {working ? 'Guardando…' : 'Guardar información facial'}
          </button>
        ) : (
          <button type="button" className="btn" onClick={capture} disabled={!ready || working}>
            {working ? 'Analizando…' : 'Capturar'}
          </button>
        )}
        {samples.length > 0 && (
          <button type="button" className="btn btn-secondary" onClick={() => setSamples([])} disabled={working}>
            Reiniciar capturas
          </button>
        )}
        <Link to={`/clients/${id}`} className="btn btn-secondary">
          Volver
        </Link>
      </div>
    </section>
  );
}
