import { adminSet, createVerifiedUser } from './emulator-utils.mjs';

const users = [
  { email: 'engenheiro@demo.test', nome: 'Engenheira Demo', cargo: 'Engenheiro' },
  { email: 'gerente@demo.test', nome: 'Gerente Demo', cargo: 'Gerente' },
  { email: 'adm@demo.test', nome: 'Admin Demo', cargo: 'Adm' },
];

export async function seed() {
  let criados = 0;
  for (const user of users) {
    try {
      const uid = await createVerifiedUser(user.email);
      await adminSet(`usuarios/${uid}`, { uid, ...user, crea: null });
      criados += 1;
    } catch (error) {
      if (!String(error.message).includes('EMAIL_EXISTS')) throw error;
    }
  }
  // Só cria a obra na primeira carga, para não zerar o contador de RDOs.
  if (criados === users.length) {
    await adminSet('obras/obra-demo', {
      nome_obra: 'Residencial Aurora - Bloco B',
      tipo: 'Residencial',
      equipe_autorizada: users.map((user) => user.email),
      ultimo_rdo_numero: 0,
    });
  }
  console.log('Dados de demonstração prontos (contas em scripts/seed.mjs).');
}
