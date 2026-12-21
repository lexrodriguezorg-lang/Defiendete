import sys
import types
import unittest
from unittest.mock import Mock, patch

from config import Settings
from llm import create_client, model_for


class LLMProviderTests(unittest.TestCase):
    def config(self, **overrides):
        return Settings(_env_file=None, **overrides)

    def local(self, **overrides):
        return self.config(**({"llm_provider": "ollama", "ollama_model": "test-model", "app_env": "test"} | overrides))

    def test_local_never_uses_paid_key(self):
        factory = Mock()
        with patch.dict(sys.modules, {"anthropic": types.SimpleNamespace(Anthropic=factory)}):
            self.assertIs(create_client(self.local(anthropic_api_key="do-not-use")), factory.return_value)
            factory.assert_called_once_with(api_key="ollama", base_url="http://127.0.0.1:11434", timeout=180.0, max_retries=0)

    def test_anthropic_preserves_models(self):
        s = self.config(llm_provider="anthropic", anthropic_api_key="fake", model_haiku="haiku-test", model_agents="agents-test", model_auditor="auditor-test")
        self.assertEqual(model_for("triage", s), "haiku-test")
        self.assertEqual(model_for("vision", s), "haiku-test")
        self.assertEqual(model_for("specialist", s), "agents-test")
        self.assertEqual(model_for("auditor", s), "auditor-test")
        factory = Mock()
        with patch.dict(sys.modules, {"anthropic": types.SimpleNamespace(Anthropic=factory)}):
            create_client(s)
            factory.assert_called_once_with(api_key="fake")

    def test_no_cloud_key_no_silent_fallback(self):
        with patch.dict(sys.modules, {"anthropic": types.SimpleNamespace(Anthropic=Mock())}):
            with self.assertRaisesRegex(ValueError, "ANTHROPIC_API_KEY"):
                create_client(self.config(llm_provider="anthropic", anthropic_api_key=""))

    def test_all_text_roles_use_configured_local_model(self):
        for role in ("triage", "specialist", "auditor"):
            self.assertEqual(model_for(role, self.local()), "test-model")

    def test_vision_requires_explicit_local_model(self):
        with self.assertRaisesRegex(ValueError, "OLLAMA_VISION_MODEL"):
            model_for("vision", self.local(ollama_vision_model=""))
        self.assertEqual(model_for("vision", self.local(ollama_vision_model="vision-test")), "vision-test")

    def test_reject_remote_endpoint(self):
        for url in ("https://example.com", "http://127.0.0.1@evil.example", "http://localhost:11434/v1"):
            with self.subTest(url=url), self.assertRaises(ValueError):
                model_for("triage", self.local(ollama_base_url=url))

    def test_production_local_mode_rejected(self):
        with self.assertRaisesRegex(ValueError, "desarrollo"):
            model_for("triage", self.local(app_env="production"))

    def test_reject_cloud_model_tags(self):
        for model in ("example:cloud", "example-cloud"):
            with self.assertRaisesRegex(ValueError, "modelos locales"):
                model_for("triage", self.local(ollama_model=model))

    def test_model_is_required(self):
        with self.assertRaisesRegex(ValueError, "OLLAMA_MODEL"):
            model_for("triage", self.local(ollama_model=""))

if __name__ == "__main__":
    unittest.main()
