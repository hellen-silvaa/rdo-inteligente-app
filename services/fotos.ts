import { addDoc, collection, getDocs, serverTimestamp } from 'firebase/firestore';
import { SaveFormat, manipulateAsync } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { db } from '@/services/firebase';

export type Foto = { imagem: string; legenda: string };
export const MAX_FOTOS = 8;
const MAX_CARACTERES = 700_000; // cabe com folga no limite de 1 MB por documento

/** Escolhe ou tira uma foto e a reduz: fica gratuito, sem precisar do Firebase Storage. */
export async function obterFoto(origem: 'camera' | 'galeria'): Promise<string | null> {
  if (origem === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
    throw new Error('Permissão de câmera negada.');
  }

  const abrir = origem === 'camera' ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync;
  const result = await abrir({ mediaTypes: ['images'], quality: 0.8 });
  if (result.canceled) return null;

  const reduzida = await manipulateAsync(result.assets[0].uri, [{ resize: { width: 1000 } }], { compress: 0.55, format: SaveFormat.JPEG, base64: true });
  const imagem = `data:image/jpeg;base64,${reduzida.base64}`;
  if (imagem.length > MAX_CARACTERES) throw new Error('Foto grande demais. Tente outra.');
  return imagem;
}

export async function salvarFotos(diarioId: string, uid: string, fotos: Foto[]) {
  for (const foto of fotos) {
    await addDoc(collection(db, 'diarios_obras', diarioId, 'fotos'), {
      imagem: foto.imagem,
      legenda: foto.legenda.slice(0, 200),
      criado_por: uid,
      criado_em: serverTimestamp(),
    });
  }
}

export async function listarFotos(diarioId: string): Promise<Foto[]> {
  const snapshot = await getDocs(collection(db, 'diarios_obras', diarioId, 'fotos'));
  return snapshot.docs.map((item) => ({ imagem: item.data().imagem as string, legenda: (item.data().legenda as string) ?? '' }));
}
