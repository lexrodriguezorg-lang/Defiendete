"""Pruebas del panel con expedientes ficticios y sin invocar al modelo."""

import os
import secrets
import tempfile
import unittest
import uuid
from unittest.mock import patch

from cryptography.fernet import Fernet
from fastapi import HTTPException
from fastapi.testclient import TestClient


RAD = "12345000123420250006700"
FORMATTED = "12345-000-1234 2025-00067-00"


class CaseGroups(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        env = patch.dict(os.environ, DEF_DATA_DIR=temp.name,
                         DEF_DATA_KEY=Fernet.generate_key().decode(),
                         SECRET_KEY=secrets.token_hex(40))
        env.start()
        self.addCleanup(env.stop)
        from main import app
        self.client = TestClient(app, base_url="http://127.0.0.1:8010")
        self.addCleanup(self.client.close)
        self.owner = {"email": "case-one@example.org", "role": "ciudadano"}

    def save(self, entries, revision=0, user=None):
        from api.routes.workspace import Workspace, save_workspace
        payload = Workspace(processes=entries, revision=revision)
        return save_workspace(payload, user=user or self.owner)

    def test_exact_owner_scoped_reference_only(self):
        from api.routes.workspace import read_workspace
        items = [
            dict(id="chat", kind="chat", title="Conversación", reference=RAD),
            dict(id="original", title="A", reference=RAD),
            dict(id="related", title="B", reference=FORMATTED),
            dict(id="other", title="A", reference=RAD[:-1] + "1", kind="linked", case_id="original"),
            dict(id="empty", title="A"),
        ]
        for ref in (RAD[:-1], RAD + "1", "Rad. " + RAD, "otra referencia", ""):
            for _ in range(2):
                items.append(dict(id=str(len(items)), title="A", reference=ref))
        result = self.save(items)["processes"]
        self.assertEqual([x["kind"] for x in result[:3]], ["chat", "case", "linked"])
        self.assertEqual([x["case_id"] for x in result[:3]], [None, "original", "original"])
        self.assertTrue(all(x["kind"] == "case" and x["case_id"] == x["id"] for x in result[3:]))
        other = dict(self.owner, email="different@example.org")
        saved = self.save([dict(id="solo", title="C", reference=RAD)], user=other)
        self.assertEqual(saved["processes"][0]["case_id"], "solo")
        with self.assertRaises(HTTPException) as error:
            read_workspace(owner=other["email"], user=self.owner)
        self.assertEqual(error.exception.status_code, 404)

    def test_simple_task_completion_and_filing_requirements(self):
        from api.routes.workspace import read_workspace
        item = dict(id="p", title="Caso", actions=[dict(id="a", title="Reunir extractos")])
        saved = self.save([item])
        self.assertEqual(saved["processes"][0]["actions"][0]["status"], "preparar")
        item["actions"][0]["status"] = "completada"
        self.save([item], 1)
        task = read_workspace(user=self.owner)["processes"][0]["actions"][0]
        self.assertEqual((task["status"], task["receipt"], task["submitted_at"]), ("completada", "", ""))
        for status in ("radicado", "respuesta"):
            item["actions"][0]["status"] = status
            with self.assertRaises(HTTPException) as error:
                self.save([item], 2)
            self.assertEqual(error.exception.status_code, 422)
        item["actions"][0]["status"] = "preparar"
        reopened = self.save([item], 2)
        self.assertEqual(reopened["processes"][0]["actions"][0]["status"], "preparar")

    def test_non_destructive_roundtrip_and_reassignment(self):
        from db.workspace import database, unseal
        items = [
            dict(id="first", title="Nombre elegido", reference=RAD, summary="Corrección manual"),
            dict(id="second", title="Consulta", reference=RAD,
                 events=[dict(day="2026-04-17", text="Evento", source="Control")],
                 actions=[dict(id="task", title="Acción vinculada")], sources=["Fuente propia"]),
        ]
        first, second = self.save(items)["processes"]
        first["summary"] = "Texto editado"
        result = self.save([second, first], 1)["processes"]
        self.assertEqual([row["case_id"] for row in result], ["first", "first"])
        self.assertEqual(self.save([result[0]], 2)["processes"], result)
        with database() as db:
            stored = unseal(db.execute("SELECT payload FROM workspaces WHERE owner=?",
                                      (self.owner["email"],)).fetchone()[0])["processes"]
        self.assertEqual(stored[1]["kind"], "case")
        self.assertNotIn("case_id", stored[1])
        self.assertNotIn("has_chat", stored[1])
        result[1]["reference"] = RAD[:-1] + "1"
        separate = self.save(result, 3)["processes"]
        self.assertEqual([row["case_id"] for row in separate], ["first", "second"])
        self.assertEqual(separate[0]["summary"], "Texto editado")
        self.assertEqual(separate[1]["events"], items[1]["events"])

    def test_transferred_threads_keep_their_history(self):
        from api.routes.chat import save
        creds = dict(email=self.owner["email"], nombre="Prueba", password=secrets.token_hex(15),
                     thread="guest-thread")
        ids = []
        for i, mode in enumerate(("register", "login")):
            visit = self.client.post("/api/auth/visita").json()
            h = {"Authorization": "Bearer " + visit["access_token"]}
            item = dict(id=creds["thread"], title="Entrada", kind="chat")
            for rev in (0, 1):
                self.client.put("/api/workspace", headers=h,
                                json=dict(revision=rev, processes=[item])).raise_for_status()
            draft = dict(title=f"Caso {i}", reference=RAD, summary=f"Texto {i}")
            save(visit["user"]["email"], item["id"], 0, str(uuid.uuid4()),
                 dict(text="Entrada", answer=f"Respuesta {i}", route=True, draft=draft))
            result = self.client.post("/api/auth/continuar", headers=h, json=dict(creds, mode=mode))
            result.raise_for_status()
            ids.append(result.json()["thread"])
            auth = {"Authorization": "Bearer " + result.json()["access_token"]}
        cards = self.client.get("/api/workspace", headers=auth).json()["processes"]
        self.assertEqual([x["kind"] for x in cards], ["case", "linked"])
        self.assertEqual([x["id"] for x in cards], ids)
        self.assertTrue(all(x["has_chat"] and x["case_id"] == ids[0] for x in cards))
        for i, thread in enumerate(ids):
            body = self.client.get("/api/chat/lina", headers=auth, params=dict(thread=thread)).json()
            self.assertEqual([t["answer"] for t in body["turns"]], [f"Respuesta {i}"])
        save(creds["email"], ids[1], 1, str(uuid.uuid4()),
             dict(text="Actualización", route=True, draft=dict(draft, summary="Cambio")))
        cards = self.client.get("/api/workspace", headers=auth).json()["processes"]
        self.assertEqual([x["summary"] for x in cards], ["Texto 0", "Cambio"])
        self.assertEqual(cards[1]["case_id"], ids[0])
