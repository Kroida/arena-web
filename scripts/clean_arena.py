"""Prepara uma base de testes do Arena sem progresso pessoal."""
import argparse
import re
import tempfile
from pathlib import Path
from zipfile import ZipFile

# Slots de 00 a 09 e estado de trabalho 64. Os templates 65 são preservados.
SAVE_SUFFIX = re.compile(r"\.(?:0[0-9]|64)$", re.IGNORECASE)
EXTRAS = {"STEAM_AUTOCLOUD.VDF", "1ORIGINAL TITLE SCREEN.PNG",
          "2FIXED TITLE SCREEN.PNG", "ARENA CD INTRO.PNG"}


def should_remove(name):
    path = Path(name)
    return path.parent.as_posix().upper() == "ARENA" and (
        bool(SAVE_SUFFIX.search(path.name)) or path.name.upper() in EXTRAS
    )


def validate_template(data):
    if len(data) != 480 or any(data[i:i+48] != b"EMPTY" + bytes(43)
                               for i in range(0, 480, 48)):
        raise ValueError("NAMES.CLR não corresponde aos dez slots vazios esperados.")


def clean(root, apply):
    bundle = root / "private-game" / "arena.jsdos"
    source = root / "arena-bundle"
    with ZipFile(bundle) as original:
        names = original.namelist()
        if len(names) != len(set(names)):
            raise ValueError("Bundle contém entradas duplicadas.")
        for required in (".jsdos/dosbox.conf", ".jsdos/mapper.txt", "ARENA/ACD.EXE", "ARENA/GLOBAL.BSA", "ARENA/NAMES.DAT", "ARENA/NAMES.CLR"):
            if required not in names:
                raise ValueError(f"Arquivo esperado ausente: {required}")
        empty = original.read("ARENA/NAMES.CLR")
        validate_template(empty)
        removed = [name for name in names if should_remove(name)]
        reset = original.read("ARENA/NAMES.DAT") != empty
        print(f"Bundle: {len(removed)} remoções; NAMES.DAT {'será limpo' if reset else 'já está vazio'}.")
        for name in removed:
            print(f"  - {name}")
        # A fonte também precisa ficar limpa para não reintroduzir saves ao recompilar.
        source_removals = []
        if source.exists():
            arena = source / "ARENA"
            if not arena.is_dir():
                raise ValueError("Pasta arena-bundle/ARENA ausente.")
            if (arena / "NAMES.CLR").read_bytes() != empty:
                raise ValueError("Template da fonte difere do bundle.")
            if not (arena / "NAMES.DAT").is_file():
                raise ValueError("NAMES.DAT ausente na fonte.")
            source_removals = [p for p in arena.iterdir() if p.is_file() and should_remove(p.relative_to(source).as_posix())]
            print(f"Fonte: {len(source_removals)} remoções.")
        if not apply:
            print("Simulação: nenhum arquivo alterado. Use --apply para aplicar.")
            return
        # Recria o ZIP no mesmo diretório e verifica a integridade antes de substituir.
        with tempfile.NamedTemporaryFile(dir=bundle.parent, suffix=".tmp", delete=False) as tmp:
            temporary = Path(tmp.name)
        try:
            with ZipFile(temporary, "w") as output:
                output.comment = original.comment
                for info in original.infolist():
                    if info.filename in removed:
                        continue
                    data = empty if info.filename == "ARENA/NAMES.DAT" else original.read(info.filename)
                    output.writestr(info, data)
            with ZipFile(temporary) as check:
                if check.testzip() is not None or any(should_remove(n) for n in check.namelist()):
                    raise ValueError("Falha na validação do ZIP limpo.")
                if check.read("ARENA/NAMES.DAT") != empty:
                    raise ValueError("Falha ao zerar os slots.")
        except BaseException:
            temporary.unlink(missing_ok=True)
            raise
    # Fecha o ZIP antes da troca para compatibilidade com Windows.
    try:
        temporary.replace(bundle)
    finally:
        temporary.unlink(missing_ok=True)
    if source.exists():
        for path in source_removals:
            path.unlink()
        (source / "ARENA" / "NAMES.DAT").write_bytes(empty)
    print("Limpeza concluída. Valide o jogo em um perfil de navegador novo.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="Aplica a limpeza após fazer backup externo.")
    args = parser.parse_args()
    clean(Path(__file__).resolve().parents[1], args.apply)
