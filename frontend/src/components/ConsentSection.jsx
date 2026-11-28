import { useState } from 'react';
import { revokeBiometricConsent } from '../api/consents.js';
import ConfirmDialog from './ConfirmDialog.jsx';
import Message from './Message.jsx';
import ReasonDialog from './ReasonDialog.jsx';
import { formatDateTime } from '../utils/dates.js';

// Consentimientos del cliente en su ficha (feature 006, US4 y US6). Nunca muestra datos biométricos.

const TYPES = [
  ['datos_personales', 'Datos personales'],
  ['datos_biometricos', 'Datos biométricos'],
];

const STATE_LABELS = {
  vigente: 'Vigente',
  por_actualizar: 'Por actualizar',
  revocado: 'Revocado',
  sin_consentimiento: 'Sin consentimiento',
};

const STATE_BADGES = {
  vigente: 'activo',
  por_actualizar: 'por_vencer',
  revocado: 'cancelado',
  sin_consentimiento: 'inactivo',
};

const versionLabel = (version) => (version === 'previa' ? 'Previa al aviso' : `Versión ${version}`);

function ConsentState({ consentimiento }) {
  const { estado, version, aceptado_en: aceptadoEn, revocado_en: revocadoEn } = consentimiento;
  return (
    <>
      <span className={`badge badge-${STATE_BADGES[estado] ?? 'inactivo'}`}>{STATE_LABELS[estado] ?? estado}</span>
      {version && (
        <>
          {' · '}
          <span>{versionLabel(version)}</span>
        </>
      )}
      {aceptadoEn && <> · Aceptado el {formatDateTime(aceptadoEn)}</>}
      {revocadoEn && <> · Revocado el {formatDateTime(revocadoEn)}</>}
    </>
  );
}

export default function ConsentSection({ clientId, consentimientos, isAdmin, onChange }) {
  const [step, setStep] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ type: 'success', text: '' });

  const biometrico = consentimientos?.datos_biometricos;
  const canRevoke = isAdmin && ['vigente', 'por_actualizar'].includes(biometrico?.estado);

  const revoke = async (motivo) => {
    setBusy(true);
    setMessage({ type: 'success', text: '' });
    try {
      await revokeBiometricConsent(clientId, motivo);
      setMessage({ type: 'success', text: 'Consentimiento revocado e información facial eliminada.' });
      onChange?.();
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
    } finally {
      setBusy(false);
      setStep(null);
    }
  };

  return (
    <section aria-labelledby="consents-title">
      <div className="page-title">
        <h2 id="consents-title">Consentimientos</h2>
        {canRevoke && (
          <div className="actions">
            <button type="button" className="btn btn-danger" onClick={() => setStep('confirm')}>
              Revocar consentimiento biométrico
            </button>
          </div>
        )}
      </div>
      <Message type={message.type}>{message.text}</Message>
      {consentimientos && (
        <dl className="details-list">
          {TYPES.map(([tipo, label]) => (
            <div key={tipo} style={{ display: 'contents' }}>
              <dt>{label}</dt>
              <dd>
                <ConsentState consentimiento={consentimientos[tipo]} />
              </dd>
            </div>
          ))}
        </dl>
      )}

      <ConfirmDialog
        open={step === 'confirm'}
        title="Revocar consentimiento biométrico"
        message="La información facial del cliente se eliminará de forma permanente. Sus pagos, membresías y accesos se conservan."
        onConfirm={() => setStep('reason')}
        onCancel={() => setStep(null)}
      />
      <ReasonDialog
        open={step === 'reason'}
        title="Motivo de la revocación"
        message="Escribe el motivo por el que se revoca el consentimiento biométrico."
        confirmLabel="Revocar"
        minLength={3}
        onConfirm={revoke}
        onCancel={() => setStep(null)}
        busy={busy}
      />
    </section>
  );
}
