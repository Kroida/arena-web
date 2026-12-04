# Arena Web

**The Elder Scrolls: Arena no navegador.**

Arena Web é uma aplicação web independente que executa o RPG clássico por meio de emulação local no navegador. Oferece controles adaptados ao teclado moderno, acesso aos manuais do jogo e gerenciamento de salvamentos sem necessidade de autenticação ou backend próprio.

## Funcionalidades

- Emulação DOSBox-X via WebAssembly, com renderização Canvas 2D ou WebGL.
- Captura do mouse, tela cheia e controles personalizados.
- Alternância entre os modos de jogo e digitação pela tecla F9.
- Consulta dos controles e manuais pela interface.
- Persistência local dos salvamentos, importação e exportação de backups.
- Exclusão individual ou coletiva de salvamentos mediante confirmação.
- Indicadores de carregamento, armazenamento e diagnóstico.

## Tecnologias

| Tecnologia | Finalidade |
| --- | --- |
| HTML5, CSS3 e JavaScript | Interface e integração do emulador |
| js-dos 8.5.4 / emulators 8.5.3 | Runtime de emulação |
| DOSBox-X e WebAssembly | Execução do jogo |
| IndexedDB e Web Locks | Persistência e coordenação do armazenamento |
| Service Worker | Isolamento entre origens |
| Python e Node.js | Scripts de manutenção e testes |

## Executar localmente

É necessário um navegador compatível com WebAssembly, IndexedDB e Service Worker, além de um servidor HTTP local. O bundle do jogo e o runtime devem estar disponíveis na estrutura descrita em [Arquitetura](docs/ARQUITETURA.md).

Com Python 3 instalado, execute na raiz do projeto:

```powershell
py -m http.server 5500
```

Acesse [http://localhost:5500/](http://localhost:5500/), aguarde a inicialização e clique em **Iniciar TES: Arena**. O servidor pode ser encerrado com `Ctrl+C`.

Se o runtime estiver ausente, execute `py scripts/setup_runtime.py` com Node.js/npm instalado e acesso ao registro npm. Node.js não é necessário para jogar.

## Salvamentos

Salve pelo menu do Arena e clique no ícone de disquete do emulador para gravar o progresso no navegador. Aguarde a confirmação antes de fechar a página. Utilize a mesma origem e o mesmo perfil do navegador para recuperar suas partidas. Exporte backups regularmente.

Consulte o [Guia do usuário](docs/GUIA-USUARIO.md) para instruções de jogo, controles e gerenciamento de partidas.

## Testes

Na raiz do projeto, execute:

```powershell
node --test tests/*.test.mjs
py scripts/validate_distribution.py
```

O primeiro comando executa os testes JavaScript; o segundo verifica a integridade dos arquivos necessários à distribuição. Consulte [Publicação](docs/PUBLICACAO.md) para o procedimento de validação e hospedagem.

## Documentação

- [Guia do usuário](docs/GUIA-USUARIO.md)
- [Arquitetura e manutenção](docs/ARQUITETURA.md)
- [Validação e publicação](docs/PUBLICACAO.md)
- [Manual](docs/arena/Manual.pdf)
- [Player Guide](docs/arena/Player%20Guide.pdf)
- [Quick Reference Card](docs/arena/Quick%20Reference%20Card.pdf)
- [Arena Codex Scientia](docs/arena/Arena%20Codex%20Scientia.pdf)

## Créditos

- [The Elder Scrolls: Arena](https://elderscrolls.bethesda.net/en-US/arena) — Bethesda Softworks.
- [js-dos](https://github.com/caiiiycuk/js-dos) e [emulators](https://www.npmjs.com/package/emulators/v/8.5.3) — caiiiycuk e colaboradores.
- [DOSBox-X](https://github.com/joncampbell123/dosbox-x) — equipe de desenvolvimento do DOSBox-X.
- [TES Arena ReFonted](https://www.nexusmods.com/tesarena/mods/5) — ArtInPinkerton: fontes.
- [Sound Patch](https://www.nexusmods.com/tesarena/mods/15) — Corsafire1: efeitos sonoros.

Arena Web é um projeto independente, sem vínculo oficial com a Bethesda ou a ZeniMax. The Elder Scrolls: Arena e seus materiais pertencem aos respectivos titulares de direitos.

[Licença do runtime emulators (GPL-2.0)](vendor/js-dos-8.5.4/notices/emulators-LICENSE).
