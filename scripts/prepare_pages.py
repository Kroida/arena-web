"""Prepara uma distribuição estática apenas com os arquivos validados."""
import argparse
import shutil
from pathlib import Path

from validate_distribution import BUNDLE, ROOT, STATIC, main as validate, runtime_files


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('destination', type=Path, help='Diretório de saída novo')
    args = parser.parse_args()
    destination = args.destination.resolve()
    if destination.exists():
        parser.error('O diretório de saída deve ser novo.')
    validate()
    files = STATIC + runtime_files() + [BUNDLE]
    # Copia somente a lista explícita de arquivos; não publica nem altera o Git.
    destination.mkdir(parents=True, exist_ok=False)
    for relative in files:
        target = destination / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT / relative, target)
    print(f'OK: {len(files)} arquivos preparados em {destination}.')


if __name__ == '__main__':
    main()
