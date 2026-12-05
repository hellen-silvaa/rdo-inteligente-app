// Apoio dos testes: usuários no emulador e escrita igual à do app.
import assert from 'node:assert/strict';

import { deleteApp, initializeApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { collection, connectFirestoreEmulator, doc, getFirestore, runTransaction, serverTimestamp, terminate } from 'firebase/firestore';

import { API_KEY, DEMO_PASSWORD, PROJECT_ID, adminSet, createVerifiedUser } from '../scripts/emulator-utils.mjs';
import { documentoNovo } from '../services/rdo-docs.ts';

export const run = Date.now();
const apps = [];

export async function client(name, cargo, { verified = true } = {}) {
  const email = `${name}-${run}@demo.test`;
  const app = initializeApp({ apiKey: API_KEY, projectId: PROJECT_ID }, `${name}-${run}`);
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  apps.push({ app, db });

  let uid;
  if (verified) {
    uid = await createVerifiedUser(email);
    await signInWithEmailAndPassword(auth, email, DEMO_PASSWORD);
  } else {
    uid = (await createUserWithEmailAndPassword(auth, email, DEMO_PASSWORD)).user.uid;
  }
  if (cargo) await adminSet(`usuarios/${uid}`, { uid, email, nome: name, cargo });
  return { db, uid, email };
}

export async function encerrar() {
  for (const { app, db } of apps.splice(0)) {
    await terminate(db);
    await deleteApp(app);
  }
}

export const denied = (promise) => assert.rejects(promise, (error) => error.code === 'permission-denied');

/** Mesma transação de services/diarios-obras.ts. */
export function criarRdo(user, obraId, dados, extra = {}) {
  const obraRef = doc(user.db, 'obras', obraId);
  const rdoRef = doc(collection(user.db, 'diarios_obras'));
  return runTransaction(user.db, async (tx) => {
    const numero = (await tx.get(obraRef)).data().ultimo_rdo_numero + 1;
    tx.update(obraRef, { ultimo_rdo_numero: numero });
    tx.set(rdoRef, {
      ...documentoNovo(dados, { obraId, obraRef, numero, email: user.email, uid: user.uid, agora: serverTimestamp(), clima: null }),
      ...extra,
    });
    return { id: rdoRef.id, numero };
  });
}
