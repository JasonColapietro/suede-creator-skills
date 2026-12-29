"""Offline tests for the scripts bundled with the three healthcare SEO skills."""
import contextlib
import http.server
import importlib.util
import io
import json
import types
import sys
import tempfile
import threading
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parent.parent


def load(skill, name):
    spec = importlib.util.spec_from_file_location(f"healthcare_{name}", ROOT / "skills" / skill / "scripts" / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module  # the process pool pickles functions by module name
    spec.loader.exec_module(module)
    return module


reviews = load("suede-patient-reviews", "reviews")
library = load("suede-rea-healthcare", "library")
practices = load("suede-rea-practice", "practices")


class Site:
    """A local site that serves fixed pages and records the paths requested."""

    def __init__(self, pages):
        self.hits = hits = []

        class Handler(http.server.BaseHTTPRequestHandler):
            def do_GET(self):
                hits.append(self.path)
                status, body = pages.get(self.path, (404, ""))
                self.send_response(status)
                if status in (301, 302):
                    self.send_header("Location", body)
                    body = ""
                self.end_headers()
                self.wfile.write(body.encode())

            def log_message(self, *args):
                pass

        self.pages = pages
        self.server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self.server.server_port}"

    def __enter__(self):
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        return self

    def __exit__(self, *args):
        self.server.shutdown()
        self.server.server_close()


class PatientReviews(unittest.TestCase):
    def theme(self, stars, body):
        return reviews.theme({"stars": stars, "title": "", "body": body})

    def test_low_star_reviews_go_to_the_matching_concern(self):
        self.assertEqual(self.theme(1, "Charged twice and no refund"), "Billing and refunds")
        self.assertEqual(self.theme(2, "They said my insurance was in network"), "Insurance that matches")
        self.assertEqual(self.theme(1, "My prescription refill never reached the pharmacy"), "Prescriptions on time")
        self.assertEqual(self.theme(3, "Meh"), "Other")

    def test_high_star_reviews_are_not_counted_as_complaints(self):
        self.assertEqual(self.theme(5, "No surprise bill, refund was quick"), "Loved it")

    def test_reviewer_names_never_reach_the_output(self):
        entry = {"id": {"label": "1"}, "updated": {"label": "2026-12-01T00:00:00"}, "im:rating": {"label": "1"},
                 "title": {"label": "Bad"}, "content": {"label": "Charged twice"}, "author": {"name": {"label": "Jane Patient"}}}
        feed = io.BytesIO(json.dumps({"feed": {"entry": entry}}).encode())
        with tempfile.TemporaryDirectory() as d:
            out = Path(d) / "r.json"
            with mock.patch.object(reviews.urllib.request, "urlopen", return_value=feed), \
                    mock.patch.object(sys, "argv", ["reviews.py", "--pages", "1", "--out", str(out), "1=App"]), \
                    contextlib.redirect_stdout(io.StringIO()):
                reviews.main()
            text = out.read_text()
        self.assertIn("Charged twice", text)
        self.assertNotIn("Jane Patient", text)


class HealthcareLibrary(unittest.TestCase):
    def run_main(self, site, out):
        argv = ["library.py", site.url + "/sitemap.xml", "--match", "/articles/", "--out", str(out)]
        with mock.patch.object(sys, "argv", argv), contextlib.redirect_stdout(io.StringIO()) as printed:
            library.main()
        return json.loads(out.read_text()), printed.getvalue()

    def sitemap(self, *urls):
        return 200, "<urlset>" + "".join(f"<url><loc>{u}</loc></url>" for u in urls) + "</urlset>"

    def test_robots_rules_other_hosts_and_file_urls_are_respected(self):
        page = '<title>Knee pain</title><p>Medically reviewed by Dr A</p><h2>References</h2>{"datePublished": "2025-03-01"}'
        with tempfile.TemporaryDirectory() as d, Site({}) as site:
            secret = Path(d) / "articles" / "secret.html"
            secret.parent.mkdir()
            secret.write_text("<title>secret</title>")
            site.pages.update({
                "/robots.txt": (200, "User-agent: library-read\nDisallow: /articles/private\n"),
                "/sitemap.xml": self.sitemap(site.url + "/articles/a", site.url + "/articles/private",
                                             "http://other.invalid/articles/x", secret.as_uri()),
                "/articles/a": (200, page), "/articles/private": (200, page)})
            rows, printed = self.run_main(site, Path(d) / "out.json")
        self.assertEqual([r["url"] for r in rows], [site.url + "/articles/a"])
        self.assertNotIn("/articles/private", site.hits)
        self.assertTrue(rows[0]["clinical review line"] and rows[0]["references"])
        self.assertFalse(rows[0]["FAQ schema"])
        self.assertIn("2025  +1  total 1", printed)

    def test_get_refuses_file_urls(self):
        with self.assertRaises(ValueError):
            library.get(Path(__file__).as_uri())

    def test_missing_robots_allows_and_refused_robots_stops(self):
        with tempfile.TemporaryDirectory() as d, Site({}) as site:
            site.pages.update({"/sitemap.xml": self.sitemap(site.url + "/articles/a"), "/articles/a": (200, "<title>A</title>")})
            rows, _ = self.run_main(site, Path(d) / "out.json")
            self.assertEqual(len(rows), 1)
            site.pages["/robots.txt"] = (403, "")
            with self.assertRaises(SystemExit):
                self.run_main(site, Path(d) / "out.json")


class LocalPractices(unittest.TestCase):
    def test_listing_binds_data_separately(self):
        engine = mock.MagicMock()
        engine.connect.return_value.execute.return_value.fetchall.return_value = []
        args = types.SimpleNamespace(bbox="-80,25,-79,26", release="2026-12-16.0")
        with tempfile.TemporaryDirectory() as d, mock.patch.dict(sys.modules, duckdb=engine), \
                mock.patch.object(practices.urllib.request, "urlopen") as response:
            args.out = str(Path(d) / "result.json")
            response.return_value.read.return_value = b"<Key>part-01.parquet</Key>"
            practices.listing(args)
            query, values = engine.connect.return_value.execute.call_args.args
            self.assertEqual(query.count("?"), len(values))
            self.assertNotIn("part-01.parquet", query)
            self.assertEqual(values[0], [practices.BUCKET + "part-01.parquet"])
            self.assertEqual(values[1:5], [-80, -79, 25, 26])

    def test_nonpublic_addresses_are_rejected_before_connect(self):
        for host in ("127.0.0.1", "::1", "10.0.0.5", "169.254.0.1", "::ffff:127.0.0.1"):
            with self.subTest(host=host), self.assertRaises(ValueError):
                practices.public_address(host, 443)

    @mock.patch.object(practices, "public_address", return_value="127.0.0.1")
    def test_refused_robots_stops_fetch(self, address):
        with tempfile.TemporaryDirectory() as d, Site({"/robots.txt": (403, "")}) as site:
            self.assertEqual(practices.fetch(({"site": site.url, "type": "pt"}, f"{d}/0"))[1], "robots")
            self.assertEqual(site.hits, ["/robots.txt"])

    @mock.patch.object(practices, "public_address", return_value="127.0.0.1")
    def test_robots_disallow_skips_the_homepage(self, address):
        with tempfile.TemporaryDirectory() as d, Site({"/robots.txt": (200, "User-agent: *\nDisallow: /\n"), "/": (200, "home")}) as site:
            self.assertEqual(practices.fetch(({"site": site.url + "/", "type": "dental"}, f"{d}/0.html"))[1], "robots")
        self.assertEqual(site.hits, ["/robots.txt"])

    @mock.patch.object(practices, "public_address", return_value="127.0.0.1")
    def test_file_urls_are_not_read_directly_or_by_redirect(self, address):
        with tempfile.TemporaryDirectory() as d, Site({}) as site:
            secret = Path(d) / "secret"
            secret.write_text("secret")
            site.pages["/"] = (302, secret.as_uri())
            for url in (secret.as_uri(), site.url + "/"):
                out = Path(d) / "out"
                out.unlink(missing_ok=True)
                practices.download(url, str(out))
                self.assertNotIn("secret", out.read_text() if out.exists() else "")

    def test_signals_are_read_from_the_homepage(self):
        with tempfile.TemporaryDirectory() as d:
            page = Path(d) / "p.html"
            page.write_text('<a href="https://www.zocdoc.com/x">Go</a>{"@type": "Dentist"}' + " " * 5000)
            got = practices.read(("dental", "200", str(page)))
            self.assertTrue(got["ok"] and got["links a booking tool"] and got["asks to book"] and got["local schema"])
            self.assertFalse(got["tiktok"])
            page.write_text("This domain is for sale" + " " * 5000)
            self.assertFalse(practices.read(("dental", "200", str(page)))["ok"])


if __name__ == "__main__":
    unittest.main()
