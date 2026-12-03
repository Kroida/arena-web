# Arquitetura e manutenção — Arena Web

## Contexto e requisitos

Aplicação estática, emulação no cliente, sem autenticação e sem backend próprio. O jogo é entregue em um bundle; o player executa DOSBox-X via WebAssembly. O ambiente de execução requer navegador compatível, origem HTTP local ou HTTPS e recursos de armazenamento local. O site foi planejado para GitHub Pages, em um único repositório.

## Estrutura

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
├── arena-bundle/               # origem de preparação, ignorada pelo Git
│   ├── .jsdos/
│   └── ARENA/
├── private-game/arena.jsdos    # bundle executável, atualmente ignorado
├── vendor/js-dos-8.5.4/        # runtime versionado
├── docs/arena/                 # manuais originais
├── scripts/
├── tests/
├── index.html
├── coi-sw.js
├── .gitignore
└── .nojekyll
```

## Responsabilidades

| Componente | Responsabilidade |
| --- | --- |
| `index.html` / `style.css` | Interface, controles, manuais, modal, avisos |
| `app.js` | Inicialização, integração com player, eventos, status e interface de saves |
| `keyboard-controls.js` | Mapeamento de teclas e alternância F9; liberação de teclas em troca de modo e foco |
| `save-manager.js` | Transações IndexedDB, validação e formato dos backups, Web Locks |
| `save-slots.js` | Leitura do índice NAMES.DAT e remoção de arquivos por slot |
| `startup-checks.js` | Verificação HTTP do bundle com timeout |
| `coi-sw.js` | Cabeçalhos COOP/COEP para requisições locais no escopo; revalidação da aplicação |
| `vendor/` | js-dos 8.5.4 e emulators 8.5.3, manifesto de integridade |

## Fluxos

### Inicialização

`index.html` → `app.js` → isolamento por Service Worker → leitura do armazenamento → carregamento do runtime local → verificação do bundle → `Dos()` → evento `ci-ready`.

O player usa backend `dosboxX`, worker, proporção 4:3 e imagem pixelada. Renderização e captura são escolhidas antes da inicialização. A aplicação usa URLs relativas para suportar subdiretórios. A barra de carregamento é indeterminada.

### Persistência

`Save Game` → arquivos virtuais → disquete do player → `fsChanges.push()` → IndexedDB. Na sessão seguinte, `fsChanges.pull()` recupera o delta e o jogador usa Load Game. `autoSave` está desativado.

| Propriedade | Valor |
| --- | --- |
| Banco | `cloudme-heyming-saves` |
| Object store | `changes` |
| Chave | `arena-dosbox-x-v1.changes` |
| Formato do backup | `cloudme-backup-v1` |
| Extensão | `.cloudme-save` |
| Limite do delta | 128 MiB |

O backup inclui metadados de formato, identificação do bundle e verificação SHA-256. A validação estrutural do ZIP não garante compatibilidade semântica entre versões de jogo. O identificador do formato foi mantido após a reinstalação; não deve ser interpretado como hash atualizado do bundle. Web Locks auxilia na coordenação de sessões quando suportado. A exclusão exige suporte a Web Locks, confirmação e emulador ainda não iniciado.

### Exclusão

Os dez slots são identificados pelo `NAMES.DAT`. A exclusão individual modifica o índice e remove entradas do slot selecionado. A exclusão coletiva inclui arquivos de trabalho `.64`. O delta é reconstruído e gravado em transação; uma mudança concorrente no snapshot exige nova confirmação.

## Configurações de emulação

Auditoria do `arena_web(6).zip` em 03/12/2026:

| Parâmetro | Bundle efetivamente carregado | Pasta de origem |
| --- | --- | --- |
| `machine` | `svga_s3` | `svga_s3` |
| `memsize` | 32 | 32 |
| `core` | `dynamic` | `dynamic` |
| `cputype` | `auto` | `auto` |
| `cycles` | `max` | `fixed 20000` |
| `cycleup` / `cycledown` | 1000 | 1000 |
| `frameskip` | 0 | 0 |
| `aspect` | true | true |
| `scaler` | `hq3x` | `normal2x` |
| Mixer | 44100 Hz, blocksize 1024, prebuffer 25 | Igual |
| Música | Sound Blaster FM (`sbfm.adv`) | Igual |

As duas configurações diferem somente nos parâmetros `cycles` e `scaler` quando comparadas por linhas. A configuração externa não é aplicada automaticamente: o `app.js` carrega `private-game/arena.jsdos`. É necessário reconstruir o ZIP preservando `.jsdos/dosbox.conf`, `.jsdos/mapper.txt` e `ARENA/`, e validar antes de substituir o bundle. Não foi realizada essa operação na Etapa 08.

## Jogo e mods

O bundle contém 375 arquivos em `ARENA/`, todos idênticos à pasta de origem no ZIP auditado. A base foi reinstalada a partir de uma cópia limpa enviada pelo mantenedor; ReFonted e Sound Patch foram adicionados posteriormente. Os arquivos `.DAT` de fontes e `.VOC` de áudio são as modificações conhecidas. A identidade byte a byte com os servidores da Steam não foi verificada de forma independente.

## Manutenção

- `py scripts/setup_runtime.py`: prepara os pacotes locais fixados; exige npm.
- `py scripts/clean_arena.py`: limpeza do pacote inicial; simule antes de aplicar. Não execute sobre partidas do usuário sem backup.
- `py scripts/validate_distribution.py`: valida arquivos no projeto, sem publicar.
- `node --test tests/*.test.mjs`: testes de módulos JS.
- `tests/test_saves.py`: integração com Playwright e player simulado.

O Service Worker não apaga IndexedDB, revalida a aplicação e o bundle e permite cache HTTP normal do runtime versionado. Evite atualizar durante uma sessão de jogo. Toda alteração funcional deve ser revisada pelo mantenedor; alterações de interface devem ter preview.
