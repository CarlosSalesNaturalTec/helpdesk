## ADDED Requirements

### Requirement: Papel timbrado configurável no PDF
O sistema SHALL usar como fundo de todas as páginas do PDF a imagem de papel timbrado configurada no deploy. O conteúdo do relatório NÃO DEVE sobrepor o cabeçalho nem o rodapé do timbrado, e os metadados de geração e a numeração SHALL ficar acima do rodapé institucional.

Com o timbrado configurado, a logo do sistema NÃO DEVE ser impressa. Sem timbrado configurado, o PDF SHALL manter o layout com a logo do sistema. O código NÃO DEVE assumir o timbrado de um cliente como padrão.

#### Scenario: PDF do ISETES
- **WHEN** um Gestor gera o PDF numa instalação com o timbrado do Instituto configurado
- **THEN** todas as páginas trazem o timbrado, sem a logo do sistema, e nenhum texto ou gráfico cobre o cabeçalho ou o rodapé institucional

#### Scenario: Instalação sem timbrado
- **WHEN** o PDF é gerado numa instalação sem timbrado configurado
- **THEN** o documento sai com a logo do sistema no cabeçalho

#### Scenario: Arquivo do timbrado indisponível
- **WHEN** o arquivo configurado não existe ou não é uma imagem válida
- **THEN** o PDF é gerado sem timbrado e a falha é registrada no log do servidor

### Requirement: Gráfico contido na página
O gráfico do PDF SHALL ser dimensionado para caber na área útil restante da página, sem distorção, qualquer que seja a largura da tela em que foi gerado.

#### Scenario: PDF gerado no celular
- **WHEN** o relatório é gerado numa tela estreita, em que o gráfico é mais alto do que largo
- **THEN** o gráfico aparece inteiro, reduzido proporcionalmente
