"""Prepara o runtime local a partir de pacotes npm com versões exatas."""
import hashlib
import json
from pathlib import Path, PurePosixPath
import shutil
import subprocess
import tarfile
import tempfile

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / "vendor" / "js-dos-8.5.4"
PACKAGES = {"js-dos": "8.5.4", "emulators": "8.5.3"}


def unpack(npm, name, version, temporary, destination):
    # npm verifica a integridade do pacote; nenhum script de instalação é executado.
    result = subprocess.run(
        [npm, "pack", f"{name}@{version}", "--ignore-scripts", "--json"],
        cwd=temporary, check=True, capture_output=True, text=True,
    )
    metadata = json.loads(result.stdout)[0]
    archive = temporary / metadata["filename"]
    with tarfile.open(archive, "r:gz") as tar:
        for member in tar.getmembers():
            path = PurePosixPath(member.name)
            if not member.isfile() or path.parts[:1] != ("package",) or ".." in path.parts:
                continue
            if any("\\" in part or ":" in part for part in path.parts):
                raise ValueError(f"Caminho inválido: {path}")
            if path.parts[1:2] == ("dist",) and len(path.parts) > 2:
                output = destination.joinpath(*path.parts[2:])
            elif len(path.parts) == 2 and path.name.lower().startswith(("license", "licence", "copying", "notice")):
                output = destination.parent / "notices" / f"{name}-{path.name}" if name == "emulators" else destination / "notices" / f"{name}-{path.name}"
            else:
                continue
            output.parent.mkdir(parents=True, exist_ok=True)
            with tar.extractfile(member) as source, output.open("wb") as target:
                shutil.copyfileobj(source, target)
    return {"version": version, "integrity": metadata.get("integrity"), "source": f"https://www.npmjs.com/package/{name}/v/{version}"}


def main():
    npm = shutil.which("npm.cmd") or shutil.which("npm")
    if not npm:
        raise SystemExit("Instale o Node.js com npm antes de executar este script.")
    if TARGET.exists():
        raise SystemExit(f"{TARGET} já existe. Não foi sobrescrito. Para reinstalar, renomeie a pasta primeiro.")
    TARGET.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=TARGET.parent) as directory:
        temporary = Path(directory)
        stage = temporary / "runtime"
        stage.mkdir()
        metadata = {}
        for name, version in PACKAGES.items():
            print(f"Baixando {name}@{version}...", flush=True)
            destination = stage if name == "js-dos" else stage / "emulators"
            if name == "emulators" and destination.exists():
                shutil.rmtree(destination)
            metadata[name] = unpack(npm, name, version, temporary, destination)
        required = ["js-dos.js", "js-dos.css", "emulators/emulators.js", "emulators/wdosbox-x.js", "emulators/wdosbox-x.wasm", "emulators/wlibzip.js", "emulators/wlibzip.wasm"]
        for name in required:
            path = stage / name
            if not path.is_file() or not path.stat().st_size:
                raise SystemExit(f"Arquivo obrigatório ausente ou vazio: {name}. Runtime não instalado.")
        # Registra as versões e hashes para futuras verificações.
        files = {p.relative_to(stage).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(stage.rglob("*")) if p.is_file()}
        (stage / "arena-runtime.json").write_text(json.dumps({"packages": metadata, "sha256": files}, indent=2) + "\n", encoding="utf-8")
        stage.rename(TARGET)
    print(f"Runtime preparado: {TARGET}")


if __name__ == "__main__":
    main()
