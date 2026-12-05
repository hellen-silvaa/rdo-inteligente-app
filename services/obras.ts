import { addDoc, arrayUnion, collection, deleteDoc, doc, getDocs, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';

import { db } from '@/services/firebase';

export type Obra = {
  arquivada: boolean;
  tipo: string | null;
  endereco: string | null;
  id: string;
  nome_obra: string;
  equipe_autorizada: string[];
  ultimo_rdo_numero: number;
};

export async function getObrasByUserEmail(email: string): Promise<Obra[]> {
  const obrasRef = collection(db, 'obras');
  const obrasQuery = query(obrasRef, where('equipe_autorizada', 'array-contains', email));
  const snapshot = await getDocs(obrasQuery);

  return snapshot.docs.map((doc) => {
    const data = doc.data() as Partial<Obra>;
    return {
      id: doc.id,
      arquivada: data.arquivada === true,
      tipo: data.tipo ?? null,
      endereco: data.endereco ?? null,
      nome_obra: data.nome_obra ?? 'Obra sem nome',
      equipe_autorizada: data.equipe_autorizada ?? [],
      ultimo_rdo_numero: data.ultimo_rdo_numero ?? 0,
    };
  });
}

export async function createObra(nome: string, userEmail: string, tipo: string, endereco: string) {
  await addDoc(collection(db, 'obras'), {
    nome_obra: nome.trim(),
    tipo,
    endereco: endereco.trim().slice(0, 300) || null,
    equipe_autorizada: [userEmail.toLowerCase()],
    ultimo_rdo_numero: 0,
    criado_em: serverTimestamp(),
  });
}

export async function addMembroObra(obraId: string, email: string) {
  await updateDoc(doc(db, 'obras', obraId), { equipe_autorizada: arrayUnion(email.trim().toLowerCase()) });
}

export async function arquivarObra(obraId: string, arquivada: boolean) {
  await updateDoc(doc(db, 'obras', obraId), { arquivada });
}

/** As regras só permitem quando a obra nunca teve RDO. */
export async function excluirObra(obraId: string) {
  await deleteDoc(doc(db, 'obras', obraId));
}
