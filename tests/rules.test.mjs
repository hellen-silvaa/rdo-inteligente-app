// Roda com: npm test (sobe os emuladores, executa e derruba).
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import {
  addDoc, arrayUnion, collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where,
} from 'firebase/firestore';

import { adminSet } from '../scripts/emulator-utils.mjs';
import { novoRdo } from '../services/rdo-model.ts';
import { client, criarRdo, denied, encerrar, run } from './apoio.mjs';

describe('regras de segurança do Firestore', () => {
  const obraId = `obra-${run}`;
  const dados = { ...novoRdo(), observacoes: 'Concretagem da laje.' };
  let eng; let fiscal; let intruso; let semVerificar;

  before(async () => {
    eng = await client('eng', 'Engenheiro');
    fiscal = await client('fiscal', 'Fiscal');
    intruso = await client('intruso', 'Engenheiro');
    semVerificar = await client('novo', null, { verified: false });
    await adminSet(`obras/${obraId}`, { nome_obra: 'Obra teste', equipe_autorizada: [eng.email, fiscal.email, semVerificar.email], ultimo_rdo_numero: 0 });
  });

  after(encerrar);

  it('membro lista as próprias obras', async () => {
    const result = await getDocs(query(collection(eng.db, 'obras'), where('equipe_autorizada', 'array-contains', eng.email)));
    assert.equal(result.size, 1);
  });

  it('quem não é da equipe não lê a obra', () => denied(getDoc(doc(intruso.db, 'obras', obraId))));
  it('e-mail não verificado não lê a obra', () => denied(getDoc(doc(semVerificar.db, 'obras', obraId))));

  it('não permite se cadastrar como Adm', () =>
    denied(setDoc(doc(semVerificar.db, 'usuarios', semVerificar.uid), { uid: semVerificar.uid, email: semVerificar.email, nome: 'X', cargo: 'Adm' })));
  it('não permite trocar o próprio cargo', () => denied(updateDoc(doc(eng.db, 'usuarios', eng.uid), { cargo: 'Adm' })));
  it('não lê o perfil de outra pessoa', () => denied(getDoc(doc(intruso.db, 'usuarios', eng.uid))));

  it('cria obra (Engenheiro) e nega para Fiscal', async () => {
    const nova = (user) => addDoc(collection(user.db, 'obras'), {
      nome_obra: 'Nova', tipo: 'Reforma', endereco: null, equipe_autorizada: [user.email], ultimo_rdo_numero: 0, criado_em: serverTimestamp(),
    });
    await nova(eng);
    await denied(nova(fiscal));
  });

  it('RDOs numerados em sequência, inclusive na consulta de registros antigos', async () => {
    await criarRdo(eng, obraId, dados);
    await criarRdo(fiscal, obraId, dados);
    const result = await getDocs(query(collection(eng.db, 'diarios_obras'), where('obra_id', '==', obraId)));
    assert.deepEqual(result.docs.map((item) => item.data().rdo_numero).sort(), [1, 2]);
    const porRef = await getDocs(query(collection(eng.db, 'diarios_obras'), where('obra_ref', '==', doc(eng.db, 'obras', obraId))));
    assert.equal(porRef.size, 2);
  });

  it('não permite falsificar autor, número, situação ou contador', async () => {
    await denied(criarRdo(eng, obraId, dados, { usuario_uid: fiscal.uid }));
    await denied(criarRdo(eng, obraId, dados, { rdo_numero: 99 }));
    await denied(criarRdo(eng, obraId, dados, { status: 'aprovado' }));
    await denied(updateDoc(doc(eng.db, 'obras', obraId), { ultimo_rdo_numero: 50 }));
  });

  it('intruso não lê nem cria RDO', async () => {
    await denied(getDocs(query(collection(intruso.db, 'diarios_obras'), where('obra_id', '==', obraId))));
    await denied(criarRdo(intruso, obraId, dados));
  });

  it('obra sem RDO pode ser excluída; com histórico só arquiva', async () => {
    const vazia = await addDoc(collection(eng.db, 'obras'), { nome_obra: 'Vazia', equipe_autorizada: [eng.email], ultimo_rdo_numero: 0, criado_em: serverTimestamp() });
    await deleteDoc(vazia);
    await denied(deleteDoc(doc(eng.db, 'obras', obraId)));
    await denied(updateDoc(doc(fiscal.db, 'obras', obraId), { arquivada: true }));
    await updateDoc(doc(eng.db, 'obras', obraId), { arquivada: true });
    await denied(criarRdo(eng, obraId, dados));
    await updateDoc(doc(eng.db, 'obras', obraId), { arquivada: false });
  });

  it('Engenheiro adiciona pessoa à equipe; Fiscal não', async () => {
    await updateDoc(doc(eng.db, 'obras', obraId), { equipe_autorizada: arrayUnion(intruso.email) });
    await denied(updateDoc(doc(fiscal.db, 'obras', obraId), { equipe_autorizada: arrayUnion('x@demo.test') }));
  });
});
