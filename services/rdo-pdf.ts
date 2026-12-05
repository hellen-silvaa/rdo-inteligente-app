import { Platform } from 'react-native';

import * as FileSystem from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import type { DiarioObra } from '@/services/diario-rdos';
import { listarFotos } from '@/services/fotos';
import { montarHtml } from '@/services/rdo-html';

export async function exportDiarioToPdf(obraNome: string, diario: DiarioObra) {
  const html = montarHtml({
    obraNome,
    numero: diario.rdoNumero,
    texto: diario.atividadesDia,
    dados: diario.dados,
    efetivoEquipe: diario.efetivoEquipe,
    status: diario.status,
    aprovadoNome: diario.aprovadoNome,
    emitidoEm: new Date(diario.dataRegistroIso ?? Date.now()).toLocaleString('pt-BR'),
    clima: diario.climaResumo,
    local: diario.climaLocalizacao,
    fotos: await listarFotos(diario.id).catch(() => []),
    logo: null,
  });

  if (Platform.OS === 'web') {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(iframe);

    const blob = new Blob([html], { type: 'text/html' });
    const blobUrl = URL.createObjectURL(blob);

    const cleanup = () => {
      URL.revokeObjectURL(blobUrl);
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    };

    const printWhenReady = async () => {
      const doc = iframe.contentWindow?.document;
      if (!doc) {
        cleanup();
        return;
      }

      const images = Array.from(doc.images);
      await Promise.all(
        images.map(
          (image) =>
            new Promise<void>((resolve) => {
              if (image.complete) {
                resolve();
                return;
              }

              image.onload = () => resolve();
              image.onerror = () => resolve();
            }),
        ),
      );

      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(cleanup, 1500);
      }, 120);
    };

    iframe.onload = () => {
      void printWhenReady();
    };

    iframe.src = blobUrl;

    return;
  }

  const result = await Print.printToFileAsync({ html });
  const available = await Sharing.isAvailableAsync();

  if (available) {
    await Sharing.shareAsync(result.uri, {
      mimeType: 'application/pdf',
      dialogTitle: `RDO #${diario.rdoNumero}`,
      UTI: 'com.adobe.pdf',
    });
  }
}
export async function exportarCsv(nomeArquivo: string, csv: string) {
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = nomeArquivo;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }

  const uri = `${FileSystem.cacheDirectory}${nomeArquivo}`;
  await FileSystem.writeAsStringAsync(uri, csv);
  await Sharing.shareAsync(uri, { mimeType: 'text/csv', dialogTitle: nomeArquivo });
}
