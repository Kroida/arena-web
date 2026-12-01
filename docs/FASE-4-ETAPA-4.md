# Fase 04 — Etapa 04 | Runtime e Service Worker

## Contexto

CLD-027: fixar o runtime validado, revisar isolamento e cache sem eliminar saves. Base: `arena_web(3).zip` e alteração posterior do prefixo de backup para `arena_web-`.

## Decisões

- js-dos 8.5.4 e emulators 8.5.3, versões observadas no navegador durante a Fase 3 e confirmadas na release oficial.
- Arquivos estáticos locais em `vendor/js-dos-8.5.4/`, instalados pelo script `scripts/setup_runtime.py`. O navegador não depende de `/latest` nem de fallback para uma versão desconhecida.
- O script baixa os pacotes npm exatos com `npm pack --ignore-scripts`, copia os arquivos de distribuição, preserva avisos/licenças encontrados e gera um manifesto de versões e hashes SHA-256. Não instala dependências do projeto nem executa scripts npm. Não sobrescreve uma pasta existente.
- Service Worker mantém COOP `same-origin` e COEP `require-corp`. Registro com `updateViaCache: none`; atualização do worker não força recarga de sessões existentes. Fechar todas as abas controladas permite ativar uma atualização pendente. Isso não é uma garantia de deploy atômico da aplicação.
- Revalidação HTTP dos recursos locais não versionados; runtime versionado usa cache HTTP normal. Não utiliza Cache Storage, não apaga caches nem dados do site. Não oferece suporte offline.
- `save-manager.js`, banco IndexedDB, chave de save, bundle, extensão `.cloudme-save`, controles e salvamento manual permanecem inalterados.

## Aplicação

1. Exporte um backup e feche as abas do jogo.
2. Extraia o ZIP de alterações na raiz do projeto, sobrescrevendo somente os arquivos correspondentes.
3. Com Python e Node.js/npm disponíveis, execute `py scripts/setup_runtime.py`. Requer internet para baixar os pacotes. Em caso de falha, leia a mensagem; não publique sem o runtime completo.
4. Inicie `py -m http.server 5500` (ou mantenha a URL/porta original dos saves). Acesse o endereço habitual. Se houver atualização pendente do worker, feche todas as abas da aplicação e reabra, sem limpar dados do site.
5. A linha de diagnóstico deve indicar runtime local, versão 8.5.4 / 8.5.3 e isolamento ativo. No DevTools, `crossOriginIsolated` deve retornar `true`. Verifique Network para confirmar que os assets do runtime vêm da mesma origem e não há solicitações de `/latest`.

Para simular o GitHub Pages, sirva a pasta pai e acesse o subdiretório com barra final. O IndexedDB é separado por origem (esquema, host e porta), não por pasta; mantenha a mesma origem para verificar saves anteriores. Uma atualização normal não exige limpar armazenamento.

## Testes

- `node --test tests/service-worker.test.mjs tests/save-manager.test.mjs`: 12 aprovados (5 do worker simulado e 7 do backup/armazenamento simulado).
- `py -m unittest discover -s tests -p test_saves.py`: integração com Playwright e player simulado; servidor de teste fornece os assets mockados na nova rota local e verifica isolamento. Requer `pip install playwright` e `py -m playwright install chromium`. Não executado nesta entrega.
- Sintaxe de JS e Python verificada.
- O ambiente de preparação não conseguiu resolver os hosts externos. Os pacotes reais não estão no ZIP; a instalação via npm e o funcionamento do DOSBox-X com esses binários devem ser validados no navegador. A disponibilidade e a composição do tarball não foram testadas aqui.

### Validação manual

- Abra a versão anterior na mesma origem, salve no Arena, clique no disquete e exporte um backup.
- Aplique a atualização e feche/reabra as abas da aplicação, mantendo o perfil e a origem.
- Confirme o isolamento e a versão, carregue a partida anterior, salve uma nova partida pelo disquete e recarregue. Verifique também exportação e importação.
- Verifique a atualização normal de um arquivo da aplicação após fechar/reabrir o jogo, sem apagar IndexedDB. Em caso de falha, preserve o backup e investigue antes de encerrar CLD-027.

## Limites e publicação

Não modificar arquivos dentro da pasta de uma versão do runtime já publicada; uma atualização futura deve receber outra pasta e passar por regressão. O runtime local deve acompanhar a distribuição estática. A conformidade das licenças GPL e dos componentes de terceiros (incluindo disponibilização do código-fonte correspondente quando exigido) permanece uma verificação de publicação; não foi resolvida por este script. A redistribuição do Arena e dos mods continua sem autorização confirmada. Histórico Git e revisão de privacidade ficam na Etapa 05.

## Referências

- https://github.com/caiiiycuk/js-dos/releases/tag/v8.5.4
- https://github.com/caiiiycuk/js-dos/blob/v8.5.4/package.json
- https://js-dos.com/player-api.html
- https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerRegistration/updateViaCache
- https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers
