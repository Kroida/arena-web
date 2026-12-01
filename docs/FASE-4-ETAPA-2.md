# Fase 4 — Etapa 2: pacote inicial limpo

## Contexto

CLD-025. O Cloudme hospedará o jogo para execução direta no navegador; os saves permanecem locais. A limpeza prepara um bundle de teste sem o progresso pessoal conhecido. Não representa autorização de redistribuição.

## Execução

1. Exporte os saves pelo Cloudme e guarde o projeto original e os backups fora do repositório público.
2. Copie `scripts/clean_arena.py` para a raiz do projeto, mantendo a pasta `scripts/`.
3. Execute `py scripts/clean_arena.py` para simular.
4. Execute `py scripts/clean_arena.py --apply` para limpar o bundle e a fonte, caso a fonte esteja presente. Não execute com o jogo em uso.

## Critérios e decisões

- Remove arquivos diretamente em ARENA com extensões .00 a .09 e .64 (incluindo mapas, logs e outros dados associados), três PNGs demonstrativos e steam_autocloud.vdf (identificador de conta).
- Substitui NAMES.DAT pelos 480 bytes de NAMES.CLR, verificados como dez registros EMPTY de 48 bytes. Preserva NAMES.CLR e os templates .65, presentes no manifesto Steam.
- Preserva o conteúdo de todos os demais arquivos, incluindo configurações de emulação, mapper e ativos do jogo. Não modifica JavaScript, IndexedDB, chaves de save ou Service Worker.
- Não altera o histórico Git nem remove os dados armazenados no navegador. A revisão do histórico está prevista na etapa 05.
- Indícios do mod TES Arena Title Screen Fix: três imagens correspondem à página do Nexus Mods e TITLE.IMG tem tamanho diferente do manifesto Steam. Outros arquivos/mods e permissões não foram integralmente identificados. Preservados para teste, não certificados para publicação.
- O pacote anterior contém dados pessoais; não publicar, inclusive em backups ou histórico Git. A autorização de hospedagem continua pendente.

## Validação executada

Na cópia do ZIP Cloudme-Fase-03: simulação sem alteração; 443 entradas antes, 385 depois; 58 remoções do bundle e 58 da fonte; apenas NAMES.DAT mudou entre as entradas preservadas. CRC/ZIP e igualdade byte a byte dos arquivos preservados verificados. Segunda execução sem remoções e sem mudança de nomes. Bundle de 28.884.929 para 27.684.304 bytes.

## Validação manual pendente

Use um perfil novo do navegador, ou uma origem nova (por exemplo, porta 5501), para não carregar deltas ou caches anteriores. Execute `py -m http.server 5501` na raiz. Acesse http://localhost:5501, inicie o Arena, confirme os dez slots vazios, crie uma partida, salve, clique no disquete e recarregue. Confirme o Load Game. Não apague o armazenamento do perfil usado na fase 3. Backups/deltas produzidos contra a base anterior podem depender de arquivos removidos; compatibilidade com a base limpa não validada. Mantenha a versão anterior para recuperação.

## Fontes

- Bethesda: https://help.bethesda.net/app/answers/detail/a_id/16832/~/what-files-are-the-saved-games-in-arena%3F
- SteamDB: https://steamdb.info/depot/1812291/
- Nexus Mods: https://www.nexusmods.com/tesarena/mods/17?tab=images
