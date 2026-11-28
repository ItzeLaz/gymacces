// Descarga de archivos generados en el navegador: nada se guarda en el servidor (RN-S4-03)

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

// reporte-<ingresos|accesos>_<desde>_<hasta>.<pdf|csv> (data-model 4)
export function reportFilename(tipo, desde, hasta, ext) {
  return `reporte-${tipo}_${desde}_${hasta}.${ext}`;
}
