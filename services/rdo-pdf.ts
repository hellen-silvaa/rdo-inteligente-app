import { Platform } from 'react-native';

import { Asset } from 'expo-asset';
import * as FileSystem from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import type { DiarioObra } from '@/services/diario-rdos';

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function escapeHtmlAttribute(value: string) {
  return value.replaceAll('"', '&quot;');
}

function arrayBufferToBase64(buffer: ArrayBuffer) {
  let binary = '';
  const bytes = new Uint8Array(buffer);

  for (let index = 0; index < bytes.length; index += 1) {
    binary += String.fromCharCode(bytes[index]);
  }

  return btoa(binary);
}

async function resolveCompanyLogoSrc() {
  try {
    const asset = Asset.fromModule(require('../assets/images/emersonlogo.png'));
    await asset.downloadAsync();
    const sourceUri = asset.localUri ?? asset.uri;

    if (!sourceUri) {
      return null;
    }

    if (sourceUri.startsWith('file://')) {
      const base64 = await FileSystem.readAsStringAsync(sourceUri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      return `data:image/png;base64,${base64}`;
    }

    if (sourceUri.startsWith('data:')) {
      return sourceUri;
    }

    const response = await fetch(sourceUri);
    if (response.ok) {
      const buffer = await response.arrayBuffer();
      return `data:image/png;base64,${arrayBufferToBase64(buffer)}`;
    }

    return sourceUri;
  } catch {
    return null;
  }
}

export async function exportDiarioToPdf(obraNome: string, diario: DiarioObra) {
  const reportContent = diario.atividadesDia?.trim() || 'Sem conteúdo no RDO.';
  const efetivoEquipe = diario.efetivoEquipe?.trim() || 'Não informado.';
  const reportDate = diario.dataRegistroIso
    ? new Date(diario.dataRegistroIso).toLocaleString('pt-BR')
    : new Date().toLocaleString('pt-BR');
  const climateText = diario.climaResumoHumanizado ?? diario.climaResumoBruto ?? diario.climaResumo ?? 'Clima automático não informado.';
  const climateLocation = diario.climaLocalizacao ?? 'Localização não informada.';
  const logoSrc = await resolveCompanyLogoSrc();

  const html = `
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>RDO ${diario.rdoNumero} - ${escapeHtml(obraNome)}</title>
        <style>
          @page { size: A4; margin: 12mm; }
          html, body { margin: 0; padding: 0; }
          body { font-family: Arial, sans-serif; padding: 24px; padding-top: 132px; color: #111827; }
          .page { display: flex; flex-direction: column; min-height: 100vh; }
          .logoContainer { position: fixed; top: 18px; right: 24px; width: 116px; text-align: center; }
          .logoImage { width: 116px; height: 90px; object-fit: contain; display: block; margin: 0 auto; }
          .header { margin-bottom: 14px; padding-bottom: 12px; border-bottom: 1px solid #d1d5db; }
          .title { font-size: 20px; font-weight: 700; margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.4px; }
          .subtitle { font-size: 12px; color: #4b5563; margin-bottom: 8px; }
          .technicalBox { border: 1px solid #d1d5db; border-radius: 10px; padding: 12px 14px; margin-bottom: 16px; background: #f9fafb; }
          .technicalGrid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 18px; }
          .field { font-size: 12px; color: #111827; }
          .fieldLabel { font-weight: 700; color: #374151; }
          .section { margin-bottom: 16px; }
          .sectionTitle { font-size: 14px; font-weight: 700; margin-bottom: 8px; color: #111827; text-transform: uppercase; }
          .sectionBody { white-space: pre-wrap; line-height: 1.55; font-size: 12px; color: #111827; }
          .content { white-space: pre-wrap; line-height: 1.5; font-size: 12px; color: #111827; }
          .mainContent { flex: 1; display: flex; flex-direction: column; }
          .signatureSection { margin-top: auto; page-break-inside: avoid; break-inside: avoid; padding-top: 28px; }
          .signatureTitle { font-size: 13px; font-weight: 700; margin-bottom: 14px; text-transform: uppercase; }
          .signatureGrid { display: flex; gap: 18px; }
          .signatureBlock { margin-top: 18px; flex: 1; }
          .signatureLine { border-bottom: 1px solid #374151; height: 24px; margin-bottom: 6px; }
          .signatureLabel { font-size: 12px; color: #374151; }
          .autoNote { margin-top: 8px; font-size: 10px; color: #6b7280; font-style: italic; }
        </style>
      </head>
      <body>
        ${logoSrc ? `<div class="logoContainer"><img class="logoImage" src="${escapeHtmlAttribute(logoSrc)}" alt="Logo da empresa" /></div>` : ''}

        <div class="page">
          <div class="header">
            <div class="title">Relatório Diário de Obra (RDO)</div>
            <div class="subtitle">PROJETO RDO INTELIGENTE</div>
          </div>

          <div class="mainContent">
            <div class="technicalBox">
              <div class="technicalGrid">
                <div class="field"><span class="fieldLabel">Obra:</span> ${escapeHtml(obraNome)}</div>
                <div class="field"><span class="fieldLabel">RDO nº:</span> ${diario.rdoNumero}</div>
                <div class="field"><span class="fieldLabel">Data/hora de emissão:</span> ${escapeHtml(reportDate)}</div>
                <div class="field"><span class="fieldLabel">Base climática:</span> ${escapeHtml(climateLocation)}</div>
              </div>
              <div class="autoNote">Campos preenchidos automaticamente pelo sistema.</div>
            </div>

            <div class="section">
              <div class="sectionTitle">1. Atividades Realizadas</div>
              <div class="sectionBody">${escapeHtml(reportContent)}</div>
            </div>

            <div class="section">
              <div class="sectionTitle">2. Clima</div>
              <div class="sectionBody">${escapeHtml(climateText)}</div>
            </div>

            <div class="section">
              <div class="sectionTitle">3. Efetivo/Equipe</div>
              <div class="sectionBody">${escapeHtml(efetivoEquipe)}</div>
            </div>

            <div class="section">
              <div class="sectionTitle">4. Observações Técnicas</div>
              <div class="sectionBody">Registro emitido automaticamente com base no relato técnico do dia e nos dados climáticos vinculados ao local da obra.</div>
            </div>

            <div class="signatureSection">
              <div class="signatureTitle">Assinaturas</div>
              <div class="signatureGrid">
                <div class="signatureBlock">
                  <div class="signatureLine"></div>
                  <div class="signatureLabel">Engenheiro responsável</div>
                </div>

                <div class="signatureBlock">
                  <div class="signatureLine"></div>
                  <div class="signatureLabel">Gerente do contrato</div>
                </div>

                <div class="signatureBlock">
                  <div class="signatureLine"></div>
                  <div class="signatureLabel">Fiscalização do contrato</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </body>
    </html>
  `;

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