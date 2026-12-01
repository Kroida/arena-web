# Cloudme — Arena Web

Aplicação web destinada ao acesso público para executar **The Elder Scrolls: Arena** no navegador, com controles personalizados e salvamentos locais. Sem login, sincronização ou armazenamento na nuvem.

**Estado do projeto:** Fase 3 — persistência local implementada, aguardando teste de gameplay e recuperação entre sessões. Primeira versão jogável confirmada pelo usuário na Fase 2; publicação ainda pendente.

## Tecnologias

| Tecnologia | Responsabilidade |
| --- | --- |
| HTML, CSS e JavaScript | Interface e integração |
| js-dos v8 + DOSBox-X | Emulação DOS via WebAssembly |
| Service Worker | Isolamento entre origens (COOP/COEP) |
| IndexedDB | Armazenamento local das alterações do sistema de arquivos |
| Git e GitHub | Versionamento |
| GitHub Pages | Hospedagem estática planejada |

Sem backend próprio, banco de dados servidor, npm ou compilação local do emulador. A experiência com Em-DOSBox foi descontinuada.

## Executar localmente

Requisitos: Python 3, navegador com suporte a WebAssembly e Service Worker, acesso à CDN do js-dos e uma cópia pessoal compatível do bundle em `private-game/arena.jsdos`.

Na raiz do projeto, pelo PowerShell:

```powershell
py -m http.server 5500
```

Abra <http://localhost:5500/>. Aguarde a preparação do isolamento (pode ocorrer uma recarga automática), escolha a renderização e a captura do mouse e clique em **Iniciar TES: Arena**.

A configuração inicial é DOSBox-X, Canvas 2D, proporção 4:3 e captura do mouse desmarcada. Para alterar as opções após iniciar, recarregue a página. O botão **Tela cheia** fica disponível quando o emulador estiver pronto.

Para encerrar o servidor, pressione `Ctrl+C` no terminal.

## Estrutura

```text
arena_web/
├── assets/
│   ├── css/style.css
│   └── js/
│       ├── app.js
│       └── save-manager.js
├── docs/
│   ├── FASE-2.md
│   └── FASE-3.md
├── tests/
├── arena-bundle/           # preparação local do jogo; ignorada
├── private-game/
│   └── arena.jsdos         # cópia pessoal; ignorada
├── coi-sw.js
├── index.html
├── .gitignore
├── .nojekyll
└── README.md
```

## Controles

| Tecla | Ação configurada |
| --- | --- |
| W / S | Avançar / recuar |
| A / D | Deslocamento lateral |
| Q / E | Girar à esquerda / direita |
| F / G | Sacar/guardar arma / usar item |
| R / T | Descansar / status |
| C / 2 | Lançar / repetir magia |
| Z / X | Furtar / soltar item |
| V / Espaço | Pulo vertical / longo |
| J / M / O | Diário / mapa local / mapa mundial |
| Tab | Ficha do personagem |
| Backspace | Envia Esc ao jogo |
| Ctrl esquerdo (segurar) | Digitação normal; Backspace apaga caracteres |

Os atalhos F1, F2, F3, F4 e F8 permanecem mapeados aos códigos originais. F6 e F7 não são interceptados pelo remapeamento personalizado e ficam sob responsabilidade do player. O Esc físico pode liberar a captura do mouse ou sair da tela cheia por regras de segurança do navegador.

## Salvamentos

1. Salve a partida dentro do Arena (Save Game).
2. Em modo janela, clique no ícone de disquete da barra lateral do js-dos. Aguarde a confirmação de gravação local.
3. Feche e reabra a página usando o mesmo endereço e perfil do navegador. Inicie o jogo e escolha **Load Game**.
4. Use **Exportar backup** para baixar o último delta gravado. Use **Importar backup** antes de iniciar o emulador para restaurar um arquivo `.cloudme-save` da mesma versão do jogo.

F6/F7 são atalhos de estado rápido do DOSBox-X, não substitutos garantidos do disquete para persistência entre sessões. O botão redundante “Salvar no navegador” não foi reintroduzido. O salvamento automático periódico está desativado até ser validado com o jogo real. **Proteger armazenamento** solicita retenção persistente ao navegador; não impede exclusão manual. Não limpe dados do site sem backup. Evite abrir várias sessões no mesmo perfil.

A primeira execução ainda utiliza o bundle pessoal original, que contém saves de teste. A preparação de um bundle inicial limpo e autorizado será feita na Fase 4. Consulte [Fase 3](docs/FASE-3.md) para detalhes e testes.

## Publicação e privacidade

O projeto é estático e foi pensado para GitHub Pages. O bundle pessoal e a pasta de preparação não devem ser publicados. A distribuição pública autorizada, a remoção de saves pessoais do bundle inicial e a revisão do histórico Git serão tratadas na Fase 4. O `.gitignore` protege novos arquivos não rastreados, mas não elimina conteúdo de commits anteriores: revise o histórico antes de publicar ou enviar alterações a um repositório remoto.

## Roadmap

1. Arquitetura e configuração do ambiente.
2. Emulação e integração do jogo — versão jogável.
3. Persistência e salvamentos locais.
4. Preparação para distribuição pública.
5. Interface, testes e publicação.

## Documentação

- [Fase 2 — Emulação e integração](docs/FASE-2.md)
- [Fase 3 — Persistência local](docs/FASE-3.md)
- [js-dos — Player API](https://js-dos.com/player-api.html)
- [js-dos — Save/Load](https://js-dos.com/save-load-game-progress.html)
- [Heyming DOS Player — referência arquitetural](https://joeheyming.github.io/dos/)
- [COI Service Worker — referência conceitual](https://github.com/gzuidhof/coi-serviceworker)
