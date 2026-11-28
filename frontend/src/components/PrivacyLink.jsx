import { Link } from 'react-router-dom';

// Enlace al aviso de privacidad; se abre en otra pestaña para no perder lo que se está capturando
export default function PrivacyLink({ children = 'Aviso de privacidad' }) {
  return (
    <Link to="/privacy" target="_blank" rel="noopener noreferrer">
      {children}
    </Link>
  );
}
