"""Exercise credential boundaries entirely with local doubles."""
import base64
import importlib.util
import io
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import Mock, patch


class PlayPreflightTests(unittest.TestCase):
    def setUp(self):
        script = Path("skills/suede-play-release/scripts/play-preflight.py")
        spec = importlib.util.spec_from_file_location("play", script)
        self.play = importlib.util.module_from_spec(spec)
        with patch.dict(sys.modules, jwt=Mock()):
            spec.loader.exec_module(self.play)
        self.account = dict(client_email="test@example.org", private_key="fixture",
                            token_uri="https://oauth2.googleapis.com/token")

    def test_uses_system_keychain_program(self):
        data = base64.b64encode(json.dumps(self.account).encode()).decode()
        with patch.object(self.play.subprocess, "run", return_value=Mock(returncode=0, stdout=data)) as run:
            self.assertEqual(self.play.load_credential("service", "account"), self.account)
        self.assertEqual(run.call_args.args[0][0], "/usr/bin/security")

    def test_unexpected_destination_rejected_before_signing(self):
        with patch.object(self.play.urllib.request, "urlopen", side_effect=AssertionError("network")):
            with self.assertRaises(SystemExit):
                self.play.access_token(dict(self.account, token_uri="https://example.org/token"))
        self.play.jwt.encode.assert_not_called()

    def test_token_exchange_uses_google_and_refuses_redirects(self):
        opener = Mock()
        opener.open.return_value = io.BytesIO(b'{"access_token":"fixture"}')
        self.play.jwt.encode.return_value = "fixture"
        with patch.object(self.play.urllib.request, "build_opener", return_value=opener) as build, \
                patch.object(self.play.urllib.request, "urlopen", side_effect=AssertionError("network")):
            self.assertEqual(self.play.access_token(self.account), "fixture")
        req = opener.open.call_args.args[0]
        self.assertEqual(req.full_url, self.account["token_uri"])
        self.assertEqual(self.play.jwt.encode.call_args.args[0]["aud"], req.full_url)
        handler = build.call_args.args[0]
        self.assertIsNone(handler.redirect_request(req, None, 302, "", {}, "https://example.org/"))
