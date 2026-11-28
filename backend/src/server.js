import { app } from './app.js';
import { env } from './config/env.js';
import { warmFaceCache } from './services/faces.service.js';

app.listen(env.port, () => {
  console.log(`API del gimnasio escuchando en http://localhost:${env.port}/api`);
  // Precarga los rostros para que el primer intento en la estación no tarde más (research R-02)
  if (!env.isTest) {
    warmFaceCache().catch(() => console.error('No se pudo precargar la información facial.'));
  }
});
