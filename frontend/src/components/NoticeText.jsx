// Pinta el texto del aviso: bloques separados por líneas en blanco; los que empiezan con "## " son
// encabezados. Solo usa texto de React, nunca HTML interpretado (FR-001)
export default function NoticeText({ texto }) {
  const bloques = (texto ?? '')
    .split(/\n\s*\n/)
    .map((bloque) => bloque.trim())
    .filter(Boolean);
  return (
    <div className="notice-text">
      {bloques.map((bloque, index) =>
        bloque.startsWith('## ') ? <h2 key={index}>{bloque.slice(3)}</h2> : <p key={index}>{bloque}</p>,
      )}
    </div>
  );
}
