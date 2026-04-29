import { collection, getDocs, query, where } from 'firebase/firestore';

import { db } from '@/services/firebase';

export type Obra = {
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
      nome_obra: data.nome_obra ?? 'Obra sem nome',
      equipe_autorizada: data.equipe_autorizada ?? [],
      ultimo_rdo_numero: data.ultimo_rdo_numero ?? 0,
    };
  });
}
