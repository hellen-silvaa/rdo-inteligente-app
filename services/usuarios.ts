import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';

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

// O cargo só é gravado na criação; as regras do Firestore impedem alterá-lo depois.
export async function upsertUsuarioPerfil(input: UpsertUsuarioPerfilInput) {
  const usuarioDocRef = doc(db, 'usuarios', input.uid);
  const dados = {
    nome: normalizeText(input.nome),
    crea: input.crea?.trim() || null,
    atualizado_em: serverTimestamp(),
  };

  if ((await getDoc(usuarioDocRef)).exists()) {
    await updateDoc(usuarioDocRef, dados);
    return;
  }

  await setDoc(usuarioDocRef, {
    ...dados,
    uid: input.uid,
    email: normalizeText(input.email).toLowerCase(),
    cargo: input.cargo,
    criado_em: serverTimestamp(),
  });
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
