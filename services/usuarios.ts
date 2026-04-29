import {
    collection,
    doc,
    getDoc,
    getDocs,
    query,
    serverTimestamp,
    setDoc,
    where,
} from 'firebase/firestore';

import { db } from '@/services/firebase';

export type UsuarioPerfil = {
  uid: string;
  email: string;
  nome: string;
  cargo: string;
  crea: string | null;
};

type UpsertUsuarioPerfilInput = {
  uid: string;
  email: string;
  nome: string;
  cargo: string;
  crea?: string | null;
};

function normalizeText(value: string) {
  return value.trim();
}

export async function upsertUsuarioPerfil(input: UpsertUsuarioPerfilInput) {
  const usuarioDocRef = doc(db, 'usuarios', input.uid);

  await setDoc(
    usuarioDocRef,
    {
      uid: input.uid,
      email: normalizeText(input.email).toLowerCase(),
      nome: normalizeText(input.nome),
      cargo: normalizeText(input.cargo),
      crea: input.crea ? normalizeText(input.crea) : null,
      atualizado_em: serverTimestamp(),
      criado_em: serverTimestamp(),
    },
    { merge: true },
  );
}

export async function getUsuarioPerfilByUid(uid: string): Promise<UsuarioPerfil | null> {
  const snapshot = await getDoc(doc(db, 'usuarios', uid));
  if (!snapshot.exists()) {
    return null;
  }

  const data = snapshot.data() as Partial<UsuarioPerfil>;
  return {
    uid: snapshot.id,
    email: data.email ?? '',
    nome: data.nome ?? '',
    cargo: data.cargo ?? '',
    crea: data.crea ?? null,
  };
}

export async function getUsuarioPerfilByEmail(email: string): Promise<UsuarioPerfil | null> {
  const emailNormalized = normalizeText(email).toLowerCase();
  if (!emailNormalized) {
    return null;
  }

  const usuariosRef = collection(db, 'usuarios');
  const usuariosQuery = query(usuariosRef, where('email', '==', emailNormalized));
  const snapshot = await getDocs(usuariosQuery);

  const docSnapshot = snapshot.docs[0];
  if (!docSnapshot) {
    return null;
  }

  const data = docSnapshot.data() as Partial<UsuarioPerfil>;
  return {
    uid: data.uid ?? docSnapshot.id,
    email: data.email ?? emailNormalized,
    nome: data.nome ?? '',
    cargo: data.cargo ?? '',
    crea: data.crea ?? null,
  };
}
