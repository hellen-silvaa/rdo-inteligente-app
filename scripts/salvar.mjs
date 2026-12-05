// Dados do emulador ficam FORA do projeto: o servidor do app vigia a pasta do projeto e caía
// quando a pasta temporária da exportação aparecia e sumia (e no Windows a exportação falhava).
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

import { PROJECT_ID } from './emulator-utils.mjs';

export const PASTA = join(homedir(), '.rdo-inteligente-local');
export const DADOS = join(PASTA, 'dados');
export const FIREBASE = resolve('node_modules/firebase-tools/lib/bin/firebase.js');

export function prepararPasta() {
  mkdirSync(PASTA, { recursive: true });
  // Traz os dados salvos pela versão anterior, que ficavam dentro do projeto.
  if (!existsSync(DADOS) && existsSync('.emulator-data')) cpSync('.emulator-data', DADOS, { recursive: true });
}

export function salvarDados() {
  prepararPasta();
  return new Promise((done) => {
    spawn(process.execPath, [FIREBASE, 'emulators:export', DADOS, '--config', resolve('firebase.json'), '--project', PROJECT_ID, '--force'], { cwd: PASTA, stdio: 'ignore' })
      .on('exit', (codigo) => done(codigo === 0));
  });
}
