"""Valida os arquivos de distribuição no próprio projeto, sem copiar ou publicar."""
import hashlib
import json
import re
import zipfile
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parents[1]
RUNTIME = Path('vendor/js-dos-8.5.4')
BUNDLE = Path('private-game/arena.jsdos')
STATIC = [Path(p) for p in ('.nojekyll', 'index.html', 'coi-sw.js',
          'assets/js/app.js', 'assets/js/save-manager.js', 'assets/js/save-slots.js', 'assets/js/startup-checks.js', 'assets/css/style.css', 'assets/img/arena.ico', 'assets/img/arena-cover.png', 'assets/js/keyboard-controls.js',
          'docs/arena/Manual.pdf', 'docs/arena/Player Guide.pdf',
          'docs/arena/Quick Reference Card.pdf', 'docs/arena/Arena Codex Scientia.pdf')]


def validate_bundle(path):
    # Confere os formatos pessoais identificados na etapa 02.
    with zipfile.ZipFile(path) as archive:
        names = archive.namelist()
        if len(names) != len(set(n.casefold() for n in names)):
            raise ValueError('Bundle com caminhos duplicados.')
        for name in names:
            p = PurePosixPath(name)
            if (p.is_absolute() or '..' in p.parts or '\\' in name or
                    re.search(r'\.(0[0-9]|64|cloudme-save)$', p.name, re.I) or
                    p.name.casefold() in {'steam_autocloud.vdf', '1original title screen.png',
                    '2fixed title screen.png', 'arena cd intro.png'}):
                raise ValueError(f'Entrada não permitida: {name}')
        if archive.testzip() is not None:
            raise ValueError('Bundle corrompido.')
        names_data = archive.read('ARENA/NAMES.DAT')
        template = archive.read('ARENA/NAMES.CLR')
        if names_data != template or len(template) != 480 or any(
                not template[i:i+48].startswith(b'EMPTY') for i in range(0, 480, 48)):
            raise ValueError('NAMES.DAT não contém o modelo vazio esperado.')


def runtime_files():
    # Confere os arquivos declarados no manifesto do runtime fixado.
    manifest = RUNTIME / 'arena-runtime.json'
    data = json.loads((ROOT / manifest).read_text(encoding='utf-8-sig'))
    if (data['packages']['js-dos']['version'], data['packages']['emulators']['version']) != ('8.5.4', '8.5.3'):
        raise ValueError('Versões inesperadas do runtime.')
    files = [manifest]
    for name, digest in data['sha256'].items():
        rel = PurePosixPath(name)
        if rel.is_absolute() or '..' in rel.parts or '\\' in name or any(':' in p for p in rel.parts):
            raise ValueError('Caminho inválido no manifesto.')
        path = RUNTIME / Path(*rel.parts)
        if hashlib.sha256((ROOT / path).read_bytes()).hexdigest() != digest:
            raise ValueError(f'Hash incorreto: {path}')
        files.append(path)
    required = {'js-dos.js', 'js-dos.css', 'emulators/wdosbox-x.js', 'emulators/wdosbox-x.wasm'}
    if not required.issubset(data['sha256']):
        raise ValueError('Runtime incompleto.')
    return files


def main():
    validate_bundle(ROOT / BUNDLE)
    files = STATIC + runtime_files() + [BUNDLE]
    for rel in files:
        source = ROOT / rel
        if not source.is_file() or source.resolve() != source.absolute():
            raise ValueError(f'Arquivo ausente ou link simbólico: {rel}')
        if source.stat().st_size >= 100 * 1024**2:
            raise ValueError(f'Arquivo acima do limite Git: {rel}')
    print(f'OK: {len(files)} arquivos de distribuição validados.')
    print('Nenhum arquivo copiado, nenhum commit ou upload realizado.')
    print('A revisão do histórico Git e das permissões de distribuição ainda é necessária.')


if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError, KeyError, zipfile.BadZipFile) as error:
        raise SystemExit(f'Falha na validação: {error}') from None
