# Hotfix — Alternância de digitação

- F9 alterna entre modo jogo e modo digitação, sem precisar segurar Ctrl.
- O botão na barra de controles indica e alterna o modo atual.
- O mapeamento personalizado permanece como padrão ao recarregar a página.
- Ctrl esquerdo continua disponível como alternativa temporária.
- Backspace apaga texto no modo digitação; no modo jogo envia Esc ao emulador.
- F9 é reservado à interface. F6 e F7 continuam encaminhados ao js-dos.
- A mudança de modo libera teclas remapeadas que estavam pressionadas.

O navegador não recebe informações sobre campos de texto internos do Arena; a alternância é manual. Os testes automatizados simulam eventos e a interface do emulador, não a execução do jogo real.

## Aplicação

Extraia o pacote na raiz do projeto depois de aplicar o hotfix visual da Etapa 01. Recarregue a página sem excluir os dados do site. Nenhuma mudança no bundle, runtime ou saves.

## Testes

`node --test tests/*.test.mjs`
