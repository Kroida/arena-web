# Arquitetura e manutenção

## Visão geral

Arena Web é uma aplicação estática. O servidor fornece a interface, o runtime e o bundle do jogo; o navegador executa o DOSBox-X via WebAssembly. Não há processamento remoto do jogo ou banco de dados remoto de partidas.

## Estrutura do projeto

```text
arena_web/
├── assets/
│   ├── css/style.css
│   ├── img/
│   └── js/
│       ├── app.js
│       ├── keyboard-controls.js
│       ├── save-manager.js
│       ├── save-slots.js
│       └── startup-checks.js
├── arena-bundle/
│   ├── .jsdos/
│   └── ARENA/
├── private-game/arena.jsdos
├── vendor/js-dos-8.5.4/
├── docs/arena/
├── scripts/
├── tests/
├── index.html
├── coi-sw.js
└── .nojekyll
```

## Componentes

| Componente | Responsabilidade |
| --- | --- |
| `index.html` e `style.css` | Interface, layout responsivo, controles e avisos |
| `app.js` | Inicialização, integração com o player e coordenação da interface |
| `keyboard-controls.js` | Mapeamento de teclado, modos de jogo e digitação e liberação de teclas |
| `save-manager.js` | Armazenamento, transações IndexedDB, backups e Web Locks |
| `save-slots.js` | Leitura do índice de partidas e exclusão por slot |
| `startup-checks.js` | Verificação de disponibilidade do bundle com timeout |
| `coi-sw.js` | Cabeçalhos COOP/COEP e revalidação HTTP |
| `arena-bundle/` | Arquivos de origem para preparação do bundle |
| `private-game/arena.jsdos` | Pacote executável carregado pelo player |
| `vendor/` | Runtime local e manifesto de integridade |

## Inicialização

```mermaid
flowchart TD
    A[index.html] --> B[app.js]
    B --> C[Preparar isolamento]
    C --> D[Consultar armazenamento]
    D --> E[Carregar runtime]
    E --> F[Verificar bundle]
    F --> G[Inicializar DOSBox-X]
    G --> H[Evento ci-ready]
```

A aplicação utiliza URLs relativas, permitindo hospedagem em subdiretórios. A renderização e a captura do mouse são selecionadas antes de iniciar o player. O indicador de carregamento é indeterminado. O runtime é carregado localmente a partir de `vendor/js-dos-8.5.4/`.

## Persistência

O Arena grava os arquivos de partida no sistema de arquivos virtual. O botão de disquete do js-dos solicita a persistência das alterações. A aplicação recebe o delta por `fsChanges.push()` e o grava no IndexedDB. Na inicialização seguinte, `fsChanges.pull()` entrega as alterações armazenadas ao emulador.

| Propriedade | Valor |
| --- | --- |
| Banco IndexedDB | `cloudme-heyming-saves` |
| Object store | `changes` |
| Chave | `arena-dosbox-x-v1.changes` |
| Formato de backup | `cloudme-backup-v1` |
| Extensão de backup | `.cloudme-save` |
| Limite do delta | 128 MiB |

O backup contém os bytes do delta e metadados para validação de formato e integridade SHA-256. O identificador de bundle presente no formato é uma constante da aplicação, não um hash calculado a cada execução. A validação não garante compatibilidade semântica com outras versões do jogo.

Web Locks coordena operações concorrentes quando disponível. A exclusão de partidas exige suporte a essa API e deve ocorrer antes da inicialização do emulador. O índice `NAMES.DAT` identifica os dez slots; a exclusão individual remove entradas do slot selecionado e atualiza seu nome. A exclusão coletiva também remove arquivos de trabalho `.64`.

O salvamento automático está desativado. Os estados rápidos do emulador não substituem a persistência dos arquivos de partida.

## Configuração do emulador

A configuração efetiva fica em `.jsdos/dosbox.conf`, **dentro de `private-game/arena.jsdos`**. O mapeamento DOSBox fica em `.jsdos/mapper.txt` no mesmo pacote. A aplicação complementa o mapeamento por JavaScript e utiliza proporção 4:3 e renderização pixelada.

O diretório `arena-bundle/` mantém os arquivos de preparação. Editar sua configuração não altera o pacote em execução. Para atualizar o jogo ou a emulação, é necessário reconstruir o bundle com `ARENA/` e `.jsdos/` na raiz do ZIP, preservando os arquivos necessários e validando o resultado antes da substituição.

## Isolamento e cache

O Service Worker aplica `Cross-Origin-Opener-Policy: same-origin` e `Cross-Origin-Embedder-Policy: require-corp` a requisições elegíveis da mesma origem e do mesmo escopo. Os arquivos da aplicação são revalidados; o runtime versionado utiliza o cache HTTP normal. O Service Worker não exclui o IndexedDB.

## Manutenção e testes

| Comando ou arquivo | Finalidade |
| --- | --- |
| `py scripts/setup_runtime.py` | Instalar o runtime nas versões fixadas; requer npm |
| `py scripts/clean_arena.py` | Simular a limpeza do bundle; `--apply` aplica a operação |
| `py scripts/validate_distribution.py` | Validar os arquivos necessários à distribuição |
| `node --test tests/*.test.mjs` | Executar os testes JavaScript |
| `tests/test_saves.py` | Testes de integração com Playwright e player simulado |

Mantenha backups antes de substituir o bundle ou executar scripts de limpeza. Testes com player simulado não substituem a validação do jogo em um navegador real.

## Referências técnicas

- [js-dos — Player API](https://js-dos.com/player-api.html)
- [DOSBox-X](https://github.com/joncampbell123/dosbox-x)
- [IndexedDB — MDN](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API)
- [Service Worker — MDN](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API)
