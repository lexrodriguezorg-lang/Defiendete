"""Pruebas de actualización con repositorios Git temporales, sin iniciar Ollama."""
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import lina_git


class Update(unittest.TestCase):
    def setUp(self):
        base = tempfile.TemporaryDirectory()
        self.addCleanup(base.cleanup)
        self.origin = Path(base.name).resolve() / "origen"
        self.local = self.origin.with_name("Lina Git")
        self.origin.mkdir()
        lina_git.git(self.origin, "init", "-q", "-b", lina_git.BRANCH)
        self.commit(self.origin, "inicial")
        url = self.origin.as_uri()
        subprocess.run(["git","clone","-q","--depth","1","--single-branch","-b",
                        lina_git.BRANCH,url,str(self.local)],check=True)
        remote = patch.object(lina_git, "URL", url)
        remote.start()
        self.addCleanup(remote.stop)

    @staticmethod
    def commit(root, text):
        (root / "version").write_text(text)
        lina_git.git(root, "add", "version")
        lina_git.git(root,"-c","user.name=Piloto","-c","user.email=test@example.org",
                     "commit","-qm",text)

    def test_update_and_repeat(self):
        self.commit(self.origin,"siguiente")
        wanted = lina_git.git(self.origin,"rev-parse","HEAD")
        for _ in range(2):
            self.assertEqual(lina_git.update(self.local),wanted)
        self.assertEqual((self.local/"version").read_text(),"siguiente")

    def test_disconnected(self):
        self.origin.rename(self.origin.with_name("desconectado"))
        self.assertEqual(lina_git.update(self.local),lina_git.git(self.local,"rev-parse","HEAD"))

    def test_uncommitted(self):
        (self.local/"version").write_text("local")
        with self.assertRaises(RuntimeError):
            lina_git.update(self.local)
        self.assertEqual((self.local/"version").read_text(),"local")

    def test_divergence(self):
        self.commit(self.local,"privado")
        self.commit(self.origin,"remoto")
        with self.assertRaises(RuntimeError):
            lina_git.update(self.local)
        self.assertEqual((self.local/"version").read_text(),"privado")

    def test_unexpected_branch_or_remote(self):
        with patch.object(lina_git,"URL","https://example.org/"):
            with self.assertRaises(RuntimeError):
                lina_git.update(self.local)
        lina_git.git(self.local,"switch","-qc","otra")
        with self.assertRaises(RuntimeError):
            lina_git.update(self.local)


if __name__ == "__main__":
    unittest.main()
