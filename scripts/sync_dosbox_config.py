"""Sincroniza a configuração do DOSBox com o bundle existente."""
import os
import tempfile
from copy import copy
from pathlib import Path
from zipfile import BadZipFile, ZipFile

ROOT = Path(__file__).resolve().parents[1]
CONFIG = ".jsdos/dosbox.conf"


def sync_config(source: Path, bundle: Path) -> bool:
    """Atualiza apenas a configuração; retorna False se já estiver sincronizada."""
    config = source.read_bytes()
    if not config.strip():
        raise ValueError("dosbox.conf de origem está vazio.")

    temporary = None
    try:
        with ZipFile(bundle) as original:
            names = original.namelist()
            if len(names) != len({name.casefold() for name in names}):
                raise ValueError("Bundle contém caminhos duplicados.")
            if CONFIG not in names:
                raise ValueError(f"Configuração ausente no bundle: {CONFIG}")
            if original.testzip() is not None:
                raise ValueError("Bundle original corrompido.")
            if original.read(CONFIG) == config:
                return False

            # Cria o arquivo temporário no mesmo diretório para substituição atômica.
            with tempfile.NamedTemporaryFile(
                dir=bundle.parent, suffix=".tmp", delete=False
            ) as file:
                temporary = Path(file.name)

            with ZipFile(temporary, "w") as updated:
                updated.comment = original.comment
                for entry in original.infolist():
                    content = config if entry.filename == CONFIG else original.read(entry)
                    updated.writestr(copy(entry), content)

            # Confere todos os conteúdos antes de substituir o bundle original.
            with ZipFile(temporary) as updated:
                if updated.namelist() != names or updated.testzip() is not None:
                    raise ValueError("Bundle atualizado inválido.")
                for name in names:
                    expected = config if name == CONFIG else original.read(name)
                    if updated.read(name) != expected:
                        raise ValueError(f"Conteúdo inesperado: {name}")

        # Fecha os arquivos ZIP antes da substituição, inclusive no Windows.
        os.replace(temporary, bundle)
        return True
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def main():
    source = ROOT / "arena-bundle" / CONFIG
    bundle = ROOT / "private-game" / "arena.jsdos"
    try:
        changed = sync_config(source, bundle)
    except (OSError, ValueError, BadZipFile, RuntimeError, NotImplementedError) as error:
        raise SystemExit(f"Falha na sincronização: {error}") from None
    if changed:
        print("OK: dosbox.conf sincronizado. Demais conteúdos preservados.")
    else:
        print("OK: dosbox.conf já está sincronizado.")


if __name__ == "__main__":
    main()
