# Fase 3 — Persistência e salvamentos locais

## Contexto

A versão pública planejada do Cloudme não utiliza autenticação, Google Drive, sincronização na nuvem ou backend. Esta fase implementa o armazenamento local e backups, sobre o ZIP `Cloudme(2).zip`. Mantém DOSBox-X, runtime/CDN, Service Worker, renderização, remapeamento e fullscreen da Fase 2.

## Arquitetura

```text
Arena — Save Game
  → arquivos modificados no sistema virtual
  → disquete do player / js-dos persist(true)
  → fsChanges.push(key, bytes)
  → IndexedDB (transação concluída)
  → fsChanges.pull(key) no próximo início
  → Load Game no Arena
```

O save do jogo e o estado rápido F6/F7 são mecanismos distintos. O código oficial do player chama `ci.persist(true)` no disquete, e encaminha os bytes a `fsChanges.push`. F6/F7 enviam eventos de quick save/load ao DOSBox-X. Não pressupomos que um estado rápido seja persistido entre sessões. `autoSave: false` mantém o fluxo manual explícito; não há gravação assíncrona garantida no fechamento da aba. A opção pode ser reavaliada após testar gameplay e concorrência com gravações internas do jogo.

## Módulos e compatibilidade

- `assets/js/save-manager.js`: IndexedDB, transações, serialização de backup, verificação de integridade e bloqueio de sessões concorrentes quando Web Locks está disponível.
- `assets/js/app.js`: callbacks de armazenamento, estado da interface, importação/exportação e solicitação de retenção.
- `index.html` / `assets/css/style.css`: controles mínimos de backup e feedback. Nenhum botão duplicado de gravação; sem redesign.

Banco `cloudme-heyming-saves`, versão 1; store `changes`; chave `arena-dosbox-x-v1.changes`. Preservados da Fase 2. O namespace OPFS do player continua `cloudme-heyming-test`, para seus demais recursos locais. O armazenamento customizado dos deltas é IndexedDB. As operações de gravação e substituição usam uma única transação; o sucesso só é informado após `oncomplete`. Erros são propagados ao player. Caso o acesso ao banco falhe na inicialização, o jogo não inicia silenciosamente sem persistência. Recarregue após resolver a falha. Em navegadores sem Web Locks, use apenas uma aba; a proteção não é garantida.

## Arquivos do jogo

Inventário do bundle enviado: `ARENA/SAVEGAME.*`, `SAVEENGN.*`, `AUTOMAP.*`, `LOG.*`, `STATES.*`, `NAMES.DAT` e `NAMES.CLR` são candidatos relacionados ao progresso. A lista não é uma prova de quais arquivos são alterados em cada partida. Compare deltas antes/depois do Save Game no jogo real. O delta do js-dos preserva alterações do sistema virtual sem depender de uma lista fixa de nomes.

O `private-game/arena.jsdos` original tem SHA-256 `20a351d200d2e5176a676328fba1f80d1052a3b73e6bd903ee57d8875f16dea4`. O bundle já inclui saves pessoais/de teste; não foi limpo nesta fase. Um perfil novo não possui delta local, mas ainda vê os saves de origem. A Fase 4 deve preparar uma base pública limpa e autorizada, revisar a compatibilidade dos saves e atualizar a identificação do bundle/chave caso necessário. O identificador do backup é fixado a esta base, não é calculado novamente a cada carregamento.

## Backup e recuperação

O formato `.cloudme-save` contém um cabeçalho JSON UTF-8 terminado por newline e os bytes originais do delta ZIP do js-dos. O cabeçalho contém versão do formato, identificação da base, chave, tamanho e SHA-256. A exportação não inclui uma cópia completa do bundle; pode conter qualquer arquivo modificado pelo emulador, inclusive configurações e estados rápidos, se estiverem no delta. O tamanho máximo do delta é 128 MiB; a validação estrutural do ZIP limita o total expandido declarado a 256 MiB. Formatos ZIP especiais, como ZIP64 ou arquivos criptografados, não são suportados.

A importação verifica o cabeçalho, compatibilidade, tamanho, hash e estrutura básica do ZIP (diretório central, nomes, limites e cabeçalhos locais). Não é uma autenticação criptográfica da origem, nem uma validação do conteúdo interno do jogo, nem uma análise completa de arquivos hostis. Importe somente backups próprios/confiáveis. A compatibilidade com o delta real do runtime em execução deve ser testada. A importação só está habilitada antes de iniciar o emulador e exige confirmação se existir um save anterior. Arquivo inválido ou cancelamento não substitui o save atual. Exporte o anterior antes de confirmar uma substituição.

## Roteiro manual de validação

1. Execute `py -m http.server 5500` na raiz. Use `http://localhost:5500/` (mesma origem de seus saves anteriores).
2. Inicie Arena, crie um save com nome facilmente reconhecível, retorne ao modo janela e clique no disquete. Confira a mensagem `Save local gravado`.
3. Feche a aba e o navegador. Abra novamente o mesmo endereço no mesmo perfil, inicie e use Load Game. Verifique nome, localização e progresso.
4. Exporte um backup. Em um perfil diferente, confirme que o delta não existe; importe antes de iniciar e valide Load Game. Confirme que cancelar uma substituição mantém os dados anteriores.
5. Confira F6/F7 durante a sessão, renderização, mouse e fullscreen para verificar regressões. Teste no Chrome e Firefox.
6. Teste arquivo inválido, tentativa de segunda aba e solicitação de retenção. Nunca limpe dados do navegador que contém seu único save.

Para inspeção dos bytes reais durante a fase, após persistir e com o jogo fechado, abra o console e execute `const m = await import('./assets/js/save-manager.js'); const d = await m.readSave(); console.log(d?.byteLength);`. Exporte o backup e compare deltas em dois saves; o payload ZIP começa após a primeira newline. Use somente backups de teste para investigação.

## Testes automatizados

Testes unitários (Node 22, apenas para desenvolvimento, não necessário para jogar):

```powershell
node --test tests/save-manager.test.mjs
```

Resultado nesta entrega: 7/7 aprovados (roundtrip, cabeçalho inválido, corrupção, versão incompatível, caminhos inseguros/ZIP truncado, delta vazio, commit e falha simulada de quota). O IndexedDB é simulado nesse teste; não equivale a um teste de navegador.

Testes de integração com Chromium e IndexedDB real, player mockado e sem CDN:

```powershell
py -m pip install playwright
py -m playwright install chromium
py tests/test_saves.py
```

Seis cenários incluídos: reabertura e isolamento de contextos, backup/importação/cancelamento, falha de escrita, bloqueio entre abas, leitura do legado e ZIP inseguro. A execução neste ambiente foi impedida por `ERR_BLOCKED_BY_ADMINISTRATOR` no acesso local do Chromium. Portanto, não há aprovação desses seis testes. O jogo real e a CDN também não foram validados. Execute localmente antes de concluir a fase.

## Product Backlog — Fase 3

| ID | Entrega | Situação nesta versão |
| --- | --- | --- |
| CLD-014 | Investigar persistência nativa e fsChanges | API investigada; validação real pendente |
| CLD-015 | Identificar arquivos de salvamento | Inventário estático; comparação dinâmica pendente |
| CLD-016 | Persistir alterações localmente | Implementado; validar jogo real |
| CLD-017 | Restaurar progresso ao iniciar | Implementado; validar jogo real |
| CLD-018 | Validar isolamento e persistência entre sessões | Teste incluído; execução pendente |
| CLD-019 | Exportar backup local | Implementado e testado com fixture |
| CLD-020 | Importar backup com validação | Implementado e testado parcialmente |
| CLD-021 | Tratar limites e falhas de armazenamento | Implementado; quota real e retenção pendentes |
| CLD-022 | Avaliar salvamento automático confiável | Decisão: manter manual até validar |
| CLD-023 | Testar recuperação e documentar persistência | Documentado; testes reais pendentes |

## Limitações e próximos passos

Os saves são associados à origem (protocolo, host e porta) e ao perfil de navegador. Não migram automaticamente entre localhost e GitHub Pages, navegadores ou computadores. A limpeza dos dados pode apagá-los; retenção persistente pode ser recusada e não impede remoção manual. Não foi realizado commit, push, publicação nem alteração dos arquivos pessoais. O histórico Git original continua presente no ZIP privado; não publique sem revisão na Fase 4. A fase somente deve ser marcada concluída após recuperação real confirmada pelo usuário.

## Fontes

- [js-dos — Save/Load](https://js-dos.com/save-load-game-progress.html)
- [js-dos — Player API](https://js-dos.com/player-api.html)
- [js-dos — implementação de apiSave](https://github.com/caiiiycuk/js-dos/blob/8.xx/src/player-api.ts)
- [js-dos — botões de salvamento](https://github.com/caiiiycuk/js-dos/blob/8.xx/src/sidebar/save-buttons.tsx)
- [MDN — StorageManager.persist()](https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist)
