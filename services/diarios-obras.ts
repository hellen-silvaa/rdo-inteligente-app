import { collection, doc, runTransaction, serverTimestamp } from 'firebase/firestore';

import { db } from '@/services/firebase';
import { type ClimaAutomatico, comNovaTentativa, documentoNovo } from '@/services/rdo-docs';
import type { RdoDados } from '@/services/rdo-model';

type CreateInput = {
  obraId: string;
  dados: RdoDados;
  userEmail: string;
  userUid: string;
  clima: ClimaAutomatico;
};

/** Cria o RDO e avança o contador da obra na mesma transação. */
export async function createDiarioObra(input: CreateInput) {
  const obraRef = doc(db, 'obras', input.obraId);
  const diarioRef = doc(collection(db, 'diarios_obras'));

  return comNovaTentativa(() => runTransaction(db, async (transaction) => {
    const obra = await transaction.get(obraRef);
    if (!obra.exists()) {
      throw new Error('Obra não encontrada.');
    }

    const numero = (obra.data().ultimo_rdo_numero ?? 0) + 1;
    transaction.update(obraRef, { ultimo_rdo_numero: numero });
    transaction.set(
      diarioRef,
      documentoNovo(input.dados, {
        obraId: input.obraId,
        obraRef,
        numero,
        email: input.userEmail,
        uid: input.userUid,
        agora: serverTimestamp(),
        clima: input.clima,
      }),
    );

    return { diarioId: diarioRef.id, numeroRdo: numero };
  }));
}
