import path from 'path';

const ASSETS_DIR = path.join(__dirname, '../../src/assets');

/**
 * Papel timbrado do PDF de relatórios (MEL-11), por deploy: caminho absoluto ou relativo a
 * `backend/src/assets/`. Sem valor padrão de propósito — um fork que esquecesse de trocá-lo
 * emitiria documentos no papel de outra instituição.
 */
export function caminhoDoTimbrado(): string | null {
  const valor = process.env.LETTERHEAD_PATH?.trim();
  return valor ? path.resolve(ASSETS_DIR, valor) : null;
}

export interface LayoutPdf {
  margins: { top: number; bottom: number; left: number; right: number };
  /** Distância do topo da página até a linha "Gerado por…". */
  rodapeY: number;
  /** Até onde o conteúdo pode descer. */
  limiteInferior: number;
}

const ALTURA_A4 = 841.89;

export const LAYOUT_PADRAO: LayoutPdf = {
  margins: { top: 50, bottom: 50, left: 50, right: 50 },
  rodapeY: ALTURA_A4 - 40,
  limiteInferior: ALTURA_A4 - 80,
};

/**
 * Medidas do timbrado do ISETES em A4: o cabeçalho termina em ~121 pt e a curva do rodapé
 * começa em ~681 pt na lateral esquerda. Outro timbrado pode pedir outros valores.
 */
export const LAYOUT_TIMBRADO: LayoutPdf = {
  margins: { top: 130, bottom: ALTURA_A4 - 660, left: 50, right: 50 },
  rodapeY: 668,
  limiteInferior: 660,
};
