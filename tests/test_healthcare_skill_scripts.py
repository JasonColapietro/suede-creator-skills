"""Offline tests for the scripts bundled with the three healthcare SEO skills."""
import contextlib
import http.server
import importlib.util
import io
import json
import asyncio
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

    def test_nested_sitemaps_and_redirects_stay_on_the_reviewed_origin(self):
        with Site({}) as site, Site({}) as other:
            other.pages["/external.xml"] = self.sitemap(site.url + "/articles/foreign")
            site.pages["/sitemap.xml"] = (200, "<sitemapindex><loc>" + other.url +
                "/external.xml</loc><loc>" + site.url + "/public.xml</loc></sitemapindex>")
            site.pages["/public.xml"] = self.sitemap(site.url + "/articles/local")
            self.assertEqual(library.urls(site.url + "/sitemap.xml", set()), [site.url + "/articles/local"])
            site.pages["/moved"] = (302, site.url + "/public.xml")
            self.assertIn("<urlset>", library.get(site.url + "/moved"))
            site.pages["/leaves"] = (302, other.url + "/external.xml")
            with self.assertRaises(ValueError):
                library.get(site.url + "/leaves")
            self.assertEqual(other.hits, [])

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
    @unittest.skipUnless(importlib.util.find_spec("duckdb"), "listing requires duckdb")
    def test_listing_reads_parquet_with_bound_values(self):
        import duckdb
        with tempfile.TemporaryDirectory() as d, duckdb.connect() as con:
            file = str(Path(d) / "artist's sample.parquet")
            con.sql("""
                SELECT {'xmin': x, 'ymin': y} AS bbox, name AS taxonomy, ['https://example.org'] AS websites
                FROM (VALUES (-80, 26, 'dental'), (-81, 26, 'dental'), (-80, 25, 'hotel')) t(x,y,name)
            """).write_parquet(file)
            self.assertEqual(practices.practice_rows(con, [file], -80, 25, -79, 26),
                             [("dental", ["https://example.org"])])

    def test_nonpublic_addresses_are_rejected_before_connect(self):
        for host in ("127.0.0.1", "::1", "10.0.0.5", "169.254.0.1", "::ffff:127.0.0.1"):
            with self.subTest(host=host), self.assertRaises(ValueError):
                practices.require_public(host)

    def test_resolver_checks_every_answer(self):
        async def run():
            with mock.patch.object(practices.aiohttp.ThreadedResolver, "resolve",
                                   return_value=[{"host": "8.8.8.8"}, {"host": "127.0.0.1"}]):
                await practices.PublicResolver().resolve("example.org")
        with self.assertRaises(ValueError):
            asyncio.run(run())

    def local_fetch(self, site, path):
        # Allow only our loopback test server. Keep redirect checks in place.
        check = practices.require_public
        with mock.patch.object(practices, "require_public",
                               side_effect=lambda host: None if host == "127.0.0.1" else check(host)):
            return asyncio.run(practices.fetch_sites([{"site": site.url + "/", "type": "pt"}], path, 1))[0][1]

    def test_refused_robots_stops_fetch(self):
        with tempfile.TemporaryDirectory() as d, Site({"/robots.txt": (403, "")}) as site:
            self.assertEqual(self.local_fetch(site, d), "robots")
            self.assertEqual(site.hits, ["/robots.txt"])

    def test_robots_disallow_skips_the_homepage(self):
        with tempfile.TemporaryDirectory() as d, Site({"/robots.txt": (200, "User-agent: *\nDisallow: /\n"), "/": (200, "home")}) as site:
            self.assertEqual(self.local_fetch(site, d), "robots")
        self.assertEqual(site.hits, ["/robots.txt"])

    def test_download_with_no_robots(self):
        with tempfile.TemporaryDirectory() as d, Site({"/": (200, "homepage")}) as site:
            self.assertEqual(self.local_fetch(site, d), "200")
            self.assertEqual(Path(d, "0.html").read_text(), "homepage")

    def test_file_urls_are_not_read_directly_or_by_redirect(self):
        with tempfile.TemporaryDirectory() as d, Site({}) as site:
            secret = Path(d) / "secret"
            secret.write_text("secret")
            site.pages["/"] = (302, secret.as_uri())
            self.assertEqual(self.local_fetch(site, d), "unavailable")
            with self.assertRaises(ValueError):
                practices.check_target(practices.URL(secret.as_uri()))
            self.assertFalse(Path(d, "0.html").exists())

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
