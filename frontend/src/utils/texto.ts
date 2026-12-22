/** Texto em minúsculas e sem acentos, para comparar buscas: "Medicação" casa com "medicac". */
export const semAcento = (texto: string) =>
  texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
