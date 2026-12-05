// "npm run local": sobe Firebase (emulador), IA local e o app web, tudo no seu computador e sem custo.
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';

import { API_KEY, PROJECT_ID } from './emulator-utils.mjs';
import { DADOS, FIREBASE, PASTA, prepararPasta, salvarDados } from './salvar.mjs';
import { seed } from './seed.mjs';

const env = {
  ...process.env,
  EXPO_PUBLIC_FIREBASE_API_KEY: API_KEY,
  EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: `${PROJECT_ID}.firebaseapp.com`,
  EXPO_PUBLIC_FIREBASE_PROJECT_ID: PROJECT_ID,
  EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: `${PROJECT_ID}.appspot.com`,
  EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: '000000000000',
  EXPO_PUBLIC_FIREBASE_APP_ID: '1:000000000000:web:demo',
  EXPO_PUBLIC_EMULATOR_HOST: '127.0.0.1',
  FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
};

const children = [];
const run = (command) => {
  const child = spawn(command, { shell: true, stdio: 'inherit', env });
  children.push(child);
  return child;
};

async function waitFor(url) {
  for (let i = 0; i < 120; i += 1) {
    if (await fetch(url).then(() => true, () => false)) return;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`Sem resposta de ${url}`);
}

process.on('SIGINT', () => setTimeout(() => process.exit(0), 3000));
process.on('exit', () => children.forEach((child) => child.kill()));

prepararPasta();
children.push(
  spawn(
    process.execPath,
    [FIREBASE, 'emulators:start', '--config', resolve('firebase.json'), '--project', PROJECT_ID, `--import=${DADOS}`, `--export-on-exit=${DADOS}`],
    { cwd: PASTA, stdio: 'inherit', env },
  ),
);
// Se o emulador parar (ou a porta já estiver em uso), encerra tudo em vez de ficar rodando escondido.
children[0].on('exit', () => process.exit(1));
await waitFor('http://127.0.0.1:9099');
await waitFor('http://127.0.0.1:8080');
await seed();
run('node server/ai-server.mjs');
run('npx expo start --web --port 8081 --clear');

// Salva a cada minuto, para não perder nada se a janela for fechada de repente.
let salvando = false;
setInterval(async () => {
  if (salvando) return;
  salvando = true;
  const ok = await salvarDados().catch(() => false);
  if (!ok) console.warn('Atenção: não consegui salvar os dados locais.');
  salvando = false;
}, 60_000);
