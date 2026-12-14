import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app, embedding_model, settings


class EmbeddingPrivacyTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self.marker = "synthetic-private-passage"

    def test_invalid_batch_cannot_leak_text_in_logs_or_validation_response(self):
        with self.assertLogs("app.main", level="WARNING") as logs:
            response = self.client.post("/api/v1/embeddings", json={
                "model": settings.model_name, "texts": [self.marker, " "],
            })
        self.assertEqual(422, response.status_code)
        self.assertNotIn(self.marker, response.text)
        self.assertNotIn(self.marker, str(logs.output))

    def test_model_error_does_not_echo_input(self):
        with patch.object(embedding_model, "_get_model", side_effect=ValueError(self.marker)):
            with self.assertLogs("app.embedding_model", level="ERROR") as logs:
                response = self.client.post("/api/v1/embeddings", json={
                    "model": settings.model_name, "texts": [self.marker],
                })
        self.assertEqual(500, response.status_code)
        self.assertNotIn(self.marker, response.text)
        self.assertNotIn(self.marker, str(logs.output))
