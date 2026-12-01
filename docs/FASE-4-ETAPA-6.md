# Fase 4 — Etapa 6: carregamento e validação de distribuição

## Contexto

CLD-029: validar o carregamento em um perfil novo, falhas de rede e ausência do pacote. O projeto permanece em um único diretório e repositório (`arena_web`). A decisão substitui a proposta de criar `arena_web_public` na etapa anterior. Não execute `prepare_public.py`.

## Comportamento

- `startup-checks.js` verifica o bundle por HEAD, com limite de 15 segundos, sem baixar o jogo uma segunda vez. Trata 404, outros erros HTTP, falhas de rede, HTML indevido e comprimento zero quando informado. HEAD não verifica todo o conteúdo do ZIP.
- `app.js` permite repetir o início quando a verificação falha antes da criação do player. Se uma instância tiver sido criada parcialmente, recarregue antes de tentar novamente. A demora superior a 45 segundos é um aviso, não uma interrupção do emulador. Falhas internas do js-dos continuam sob responsabilidade da interface do player.
- O runtime continua local: js-dos 8.5.4 e emulators 8.5.3. A mensagem de erro não exige que o jogador instale ferramentas de desenvolvimento.
- A aplicação não apaga saves. Mantém IndexedDB, chaves, formato e prefixo `arena_web-`, disquete e controles.

## Validação no próprio projeto

```powershell
py scripts/validate_distribution.py
node --test tests/*.test.mjs
```

O primeiro comando confere o bundle ZIP, slots vazios, ausência dos padrões pessoais conhecidos, hashes do runtime, arquivos estáticos e tamanho individual. Não copia arquivos, não cria repositórios e não modifica o Git. Os hashes verificam correspondência com o manifesto local, não autenticidade externa.

Execute o servidor na raiz do projeto (`py -m http.server 5500`) ou na pasta superior (`py -m http.server 5501`, acesse `/arena_web/`). Use uma janela ou perfil de teste novo, sem apagar os dados do perfil habitual. Verifique início do jogo, save pelo disquete, recarga, exportação/importação. Para simular bundle ausente, feche a sessão de teste, renomeie temporariamente `private-game/arena.jsdos` para `arena.jsdos.off`, abra a aplicação e clique em iniciar; restaure o nome original e tente novamente. Para testar falha de rede, use DevTools > Network > Offline antes de iniciar, depois volte a Online. Não simule falhas durante gravações de saves.

## Resultado da entrega

18 testes Node aprovados (7 backup, 5 Service Worker, 6 carregamento); 46 arquivos validados, incluindo 37 hashes; sete recursos verificados por HEAD em subdiretório (HTTP 200). Chromium bloqueou a navegação local com ERR_BLOCKED_BY_ADMINISTRATOR; execução do jogo e falhas no navegador aguardam confirmação do usuário.

## Limites antes da publicação

O histórico do Git ainda contém dados pessoais identificados na etapa 5. Não torne público o repositório até tratar esse histórico no próprio repositório e confirmar permissões do jogo, mods e runtime. O bundle atual está ignorado e não rastreado pelo Git; a sua inclusão deverá ser feita deliberadamente após resolver as permissões. O script não certifica privacidade completa nem autorização legal. Não houve publicação nem alterações no histórico.
