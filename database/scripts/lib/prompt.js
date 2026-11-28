import readline from 'node:readline';

// Pregunta visible en la terminal
export function ask(question, { input = process.stdin, output = process.stdout } = {}) {
  const rl = readline.createInterface({ input, output });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

// Pide un valor sin mostrarlo. Exige una terminal real (TTY): Git Bash en Windows no permite
// ocultar lo que se escribe, y en ese caso se niega en lugar de mostrar la contraseña.
export function askHidden(question, { input = process.stdin, output = process.stdout } = {}) {
  if (!input.isTTY || typeof input.setRawMode !== 'function') {
    return Promise.reject(
      new Error('Esta terminal no permite ocultar la contraseña. Ejecuta el comando en PowerShell o CMD.'),
    );
  }

  output.write(question);
  return new Promise((resolve, reject) => {
    let value = '';
    const finish = (error) => {
      input.removeListener('data', onData);
      try {
        input.setRawMode(false);
      } finally {
        input.pause();
        output.write('\n');
        if (error) reject(error);
        else resolve(value);
      }
    };
    const onData = (chunk) => {
      for (const char of chunk.toString('utf8')) {
        if (char === '\u0003') return finish(new Error('Operación cancelada.'));
        if (char === '\r' || char === '\n') return finish();
        if (char === '\u007f' || char === '\b') value = value.slice(0, -1);
        else value += char;
      }
    };
    input.setRawMode(true);
    input.resume();
    input.on('data', onData);
  });
}
