# Esboços da logomarca SOLUTOS (MEL-13)

- `esbocos-logomarca-solutos.pdf`: documento para enviar à T.I. do Instituto, que escolhe o esboço.
- `svg/`: os três esboços, por versão (horizontal, vertical, símbolo) e fundo (claro, escuro, uma cor). O nome já está
  em curvas; não depende de fonte instalada.
- `fonte/`: scripts que geram os arquivos, para a rodada de ajustes. Copie-os para uma pasta temporária e rode:

```bash
npm i opentype.js@1 @fontsource/outfit playwright
node gera.cjs ./svg
node folha.cjs ./svg esbocos-logomarca-solutos.pdf
```

A letra é a Outfit (licença OFL), a mesma da interface. As cores foram estimadas a partir da imagem do timbrado:
azul-petróleo `#0E3F5F` e verde `#1FA565`.

**Escolhido: esboço 3** (22/12/2026). As cópias em uso estão em `frontend/src/assets/brand/`; o ícone da aba
(`frontend/public/favicon.svg`) tem o contorno mais grosso, para continuar legível em 16 px. Em fundo escuro ou em
uma cor, use as versões `esboco-3-*-escuro` e `esboco-3-*-mono` de `svg/`.
