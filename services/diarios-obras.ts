import {
    collection,
    doc,
    runTransaction,
    serverTimestamp,
    type DocumentReference
} from 'firebase/firestore';

import { db } from '@/services/firebase';

type CreateDiarioObraInput = {
  obraId: string;
  atividadesDia: string;
  efetivoEquipe?: string | null;
  userEmail: string;
  userUid?: string | null;
  climaResumo?: string | null;
  climaResumoBruto?: string | null;
  climaResumoHumanizado?: string | null;
  climaLocalizacao?: string | null;
};

type CreateDiarioObraResult = {
  diarioId: string;
  numeroRdo: number;
};

export async function createDiarioObra(input: CreateDiarioObraInput): Promise<CreateDiarioObraResult> {
  const obrasRef = collection(db, 'obras');
  const diariosRef = collection(db, 'diarios_obras');
  const obraDocRef = doc(obrasRef, input.obraId);
  const diarioDocRef = doc(diariosRef);

  const result = await runTransaction(db, async (transaction) => {
    const obraSnapshot = await transaction.get(obraDocRef);
    if (!obraSnapshot.exists()) {
      throw new Error('Obra não encontrada para gerar o diário.');
    }

    const ultimoRdoNumero = obraSnapshot.data().ultimo_rdo_numero;
    const proximoRdoNumero = typeof ultimoRdoNumero === 'number' ? ultimoRdoNumero + 1 : 1;

    transaction.update(obraDocRef, {
      ultimo_rdo_numero: proximoRdoNumero,
    });

    transaction.set(diarioDocRef, {
      data_registro: serverTimestamp(),
      atividades_dia: input.atividadesDia,
      efetivo_equipe: input.efetivoEquipe ?? null,
      obra_ref: obraDocRef as DocumentReference,
      obra_id: input.obraId,
      rdo_numero: proximoRdoNumero,
      usuario_email: input.userEmail,
      usuario_uid: input.userUid ?? null,
      clima_resumo_bruto: input.climaResumoBruto ?? null,
      clima_resumo_humanizado: input.climaResumoHumanizado ?? null,
      clima_resumo: input.climaResumoHumanizado ?? input.climaResumoBruto ?? input.climaResumo ?? null,
      clima_localizacao: input.climaLocalizacao ?? null,
    });

    return {
      diarioId: diarioDocRef.id,
      numeroRdo: proximoRdoNumero,
    };
  });

  return result;
}
