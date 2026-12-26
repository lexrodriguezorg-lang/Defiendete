"""Actualización del clon local de Lina. Solo usa la biblioteca estándar de Python."""
import hashlib
import http.client
import json
import os
import shutil
import subprocess
import sys
import webbrowser
from pathlib import Path

URL = "https://github.com/lexrodriguezorg-lang/Defiendete.git"
BRANCH = "producto/portada-ciudadana-03"
ROOT = Path(__file__).resolve().parents[1]


def git(root, *args):
    return subprocess.check_output(["git", *args], cwd=root, text=True).strip()


def validate(root):
    if (Path(git(root, "rev-parse", "--show-toplevel")).resolve() != root
            or git(root, "remote", "get-url", "origin") != URL
            or git(root, "branch", "--show-current") != BRANCH):
        raise RuntimeError("Carpeta, repositorio o rama incorrectos. Se conserva el clon.")
    if git(root, "status", "--porcelain", "--untracked-files=normal"):
        raise RuntimeError("Hay cambios locales. Se conservan y se detiene la actualización.")


def update(root):
    validate(root)
    old = git(root, "rev-parse", "HEAD")
    print("Comprobando GitHub...", flush=True)
    env = dict(os.environ, GIT_TERMINAL_PROMPT="0")
    try:
        result = subprocess.run(["git", "fetch", "--quiet", "--no-tags", "--no-recurse-submodules",
                                 "origin", "refs/heads/" + BRANCH], cwd=root, env=env, stderr=subprocess.PIPE, timeout=60)
    except subprocess.TimeoutExpired:
        result = None
    if result is None or result.returncode:
        print("No se pudo comprobar GitHub. Se usará la copia local", old[:9])
        return old
    new = git(root, "rev-parse", "FETCH_HEAD^{commit}")
    if old != new:
        if subprocess.run(["git","merge-base","--is-ancestor",old,new], cwd=root).returncode:
            raise RuntimeError("El historial local y el remoto difieren. No se reemplazó tu trabajo.")
        validate(root)
        git(root, "merge", "--ff-only", "--no-edit", new)
        print("Lina actualizada", old[:9], "->", new[:9])
    else:
        print("Lina al día", old[:9])
    return new


def current(stamp, expected):
    return stamp.is_file() and stamp.read_text(encoding="ascii").strip() == expected


def backend(root):
    env = root / ".venv-lina"
    python = env / ("Scripts/python.exe" if os.name=="nt" else "bin/python")
    lock = root / "backend/windows.lock"
    stamp = env / "lina.lock.sha256"
    key = hashlib.sha256(lock.read_bytes()).hexdigest()
    if not python.is_file():
        print("Preparando Python local...")
        stamp.unlink(missing_ok=True)
        subprocess.run([sys.executable, "-m", "venv", env], cwd=root, check=True)
    if not current(stamp, key):
        print("Instalando dependencias de Lina...")
        stamp.unlink(missing_ok=True)
        pip = [python,"-m","pip"]
        subprocess.run([*pip,"install","--only-binary=:all:","--require-hashes","-r",lock],
                       cwd=root,check=True)
        subprocess.run([*pip,"check"],cwd=root,check=True)
        stamp.write_text(key,encoding="ascii")
    return python


def frontend(root):
    front = root / "frontend"
    dist = front / "dist"
    build_key = git(root, "rev-parse", "HEAD:frontend")
    stamp = dist / ".lina-build"
    if (current(stamp,build_key) and (dist/"index.html").is_file()
            and any((dist/"assets").glob("*.js")) and any((dist/"assets").glob("*.css"))):
        return
    npm = shutil.which("npm.cmd" if os.name=="nt" else "npm")
    if not npm:
        raise RuntimeError("Se necesita Node.js con npm para preparar la interfaz.")
    marker = front / "node_modules/.lina-npm"
    packages = git(root, "rev-parse", "HEAD:frontend/package.json", "HEAD:frontend/package-lock.json")
    if not current(marker,packages) or not (front/"node_modules/vite/package.json").is_file():
        print("Instalando dependencias de la interfaz...")
        marker.unlink(missing_ok=True)
        subprocess.run([npm,"ci","--no-audit","--no-fund"],cwd=front,check=True)
        marker.write_text(packages,encoding="ascii")
    print("Compilando la interfaz...")
    stamp.unlink(missing_ok=True)
    subprocess.run([npm,"run","build"],cwd=front,check=True)
    if not (dist/"index.html").is_file():
        raise RuntimeError("No se generó la interfaz.")
    stamp.write_text(build_key,encoding="ascii")


def running():
    conn = http.client.HTTPConnection("127.0.0.1",8010,timeout=5)
    try:
        conn.request("GET","/health")
        res = conn.getresponse()
        info=json.loads(res.read(2048))
        if res.status == 200 and info.get("service")=="defiendete-lina-local" and info.get("version")=="03-portada":
            print("Lina ya está abierta. Para actualizarla, ciérrala con Ctrl+C y vuelve a iniciar.")
            webbrowser.open("http://127.0.0.1:8010/")
            return True
    except ConnectionRefusedError:
        return False
    except (http.client.HTTPException, ValueError, AttributeError, OSError):
        pass
    finally:
        conn.close()
    raise RuntimeError("El puerto 8010 está ocupado. No se ha detenido ningún programa.")


def main():
    test = ["--test"] if "--test" in sys.argv else []
    if "--preparar" not in sys.argv:
        if not test and running():
            return 0
        update(ROOT)
        # Cargar la preparación de la versión recién descargada.
        return subprocess.call([sys.executable,"-u",str(Path(__file__).resolve()),"--preparar",*test],cwd=ROOT)
    validate(ROOT)
    python = backend(ROOT)
    if not test:
        frontend(ROOT)
    return subprocess.call([python,"-u","backend/run_local.py",*test],cwd=ROOT)


if __name__=="__main__":
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        sys.exit(0)
    except (OSError,RuntimeError,subprocess.CalledProcessError) as exc:
        print("Lina no pudo arrancar.",exc)
        sys.exit(1)
