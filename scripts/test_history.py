import os
import sys
import subprocess
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import history

SCRIPT = Path(__file__).resolve().parent / "history.py"


class HistoryCliTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.hist = os.path.join(self.tmp.name, "history")
        self.old_hist = os.environ.get("HISTORY_DIR")
        os.environ["HISTORY_DIR"] = self.hist

    def tearDown(self):
        if self.old_hist is None:
            os.environ.pop("HISTORY_DIR", None)
        else:
            os.environ["HISTORY_DIR"] = self.old_hist
        self.tmp.cleanup()

    def cli(self, *args, input_text=""):
        env = os.environ.copy()
        env["HISTORY_DIR"] = self.hist
        env["PYTHONIOENCODING"] = "utf-8"
        return subprocess.run(
            [sys.executable, str(SCRIPT)] + list(args),
            input=input_text,
            encoding="utf-8",
            capture_output=True,
            env=env,
        )

    def add(self, title, date=None, body="", tags=(), files=(), commit=None):
        args = ["add", "--title", title, "--body", body]
        if date is not None:
            args.extend(["--date", date])
        for tag in tags:
            args.extend(["--tag", tag])
        for filename in files:
            args.extend(["--file", filename])
        if commit is not None:
            args.extend(["--commit", commit])
        result = self.cli(*args)
        self.assertEqual(result.returncode, 0, result.stderr)
        return result.stdout.strip()

    def test_add_creates_file_and_second_sequence(self):
        first = self.add(
            "Some title",
            "2026-12-18",
            "hello",
            tags=["cache"],
            files=["a.py"],
            commit="abc",
        )
        self.assertEqual(first, "2026-12-18-001")
        path = Path(self.hist) / (first + ".md")
        expected = (
            "---\n"
            "date: 2026-12-18\n"
            "title: Some title\n"
            "tags: cache\n"
            "files: a.py\n"
            "commit: abc\n"
            "---\n"
            "hello\n"
        )
        self.assertEqual(path.read_text(encoding="utf-8"), expected)
        second = self.add("Second", "2026-12-18", "b")
        self.assertEqual(second, "2026-12-18-002")
        self.assertTrue((Path(self.hist) / "2026-12-18-002.md").exists())

    def test_round_trip_body_with_separator(self):
        entry_id = self.add("Sep", "2026-12-18", "line1\n---\nline2")
        text = (Path(self.hist) / (entry_id + ".md")).read_text(encoding="utf-8")
        meta = history.parse_entry_text(text)
        self.assertEqual(meta["body"], "line1\n---\nline2")
        self.assertEqual(meta["title"], "Sep")

    def test_search_thai_title_tag_since(self):
        id1 = self.add("Cache entry", "2026-12-18", "แคชที่อยู่ลูกค้าด้วย Redis", tags=["cache"])
        id2 = self.add("Other cache", "2026-12-19", "แคชที่อยู่ลูกค้าด้วย Redis", tags=["other"])
        id3 = self.add("ระบบชำระเงิน", "2026-12-20", "no thai query here")

        result = self.cli("search", "ที่อยู่ลูกค้า")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn(id1, result.stdout)
        self.assertIn(id2, result.stdout)
        self.assertNotIn(id3, result.stdout)

        result = self.cli("search", "ระบบชำระ")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn(id3, result.stdout)

        result = self.cli("search", "ที่อยู่ลูกค้า", "--tag", "cache")
        self.assertIn(id1, result.stdout)
        self.assertNotIn(id2, result.stdout)

        result = self.cli("search", "ที่อยู่ลูกค้า", "--since", "2026-12-19")
        self.assertIn(id2, result.stdout)
        self.assertNotIn(id1, result.stdout)

    def test_search_two_char_thai_uses_like(self):
        entry_id = self.add("Two char", "2026-12-18", "แคชที่อยู่ลูกค้าด้วย Redis")
        result = self.cli("search", "แค")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn(entry_id, result.stdout)

    def test_search_quotes_and_fts_operators_do_not_crash(self):
        for query in ['a" OR "b', "NEAR("]:
            result = self.cli("search", query)
            self.assertEqual(result.returncode, 0, result.stderr)

    def test_show_errors(self):
        result = self.cli("show", "missing")
        self.assertNotEqual(result.returncode, 0)
        result = self.cli("show", "../x")
        self.assertNotEqual(result.returncode, 0)

    def test_list_newest_first(self):
        id1 = self.add("Old", "2026-01-01", "a")
        id2 = self.add("Mid", "2026-02-01", "b")
        id3 = self.add("New", "2026-03-01", "c")
        result = self.cli("list")
        self.assertEqual(result.returncode, 0, result.stderr)
        lines = [line for line in result.stdout.splitlines() if line.strip()]
        ids = [line.split("  ", 1)[0] for line in lines]
        self.assertEqual(ids[:3], [id3, id2, id1])

    def test_mtime_reindex_and_delete(self):
        entry_id = self.add("Reindex", "2026-12-18", "old text")
        result = self.cli("search", "old text")
        self.assertIn(entry_id, result.stdout)

        path = Path(self.hist) / (entry_id + ".md")
        text = path.read_text(encoding="utf-8").replace("old text", "new text")
        path.write_text(text, encoding="utf-8")
        future = path.stat().st_mtime + 2
        os.utime(path, (future, future))

        result = self.cli("search", "old text")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertNotIn(entry_id, result.stdout)

        result = self.cli("search", "new text")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn(entry_id, result.stdout)

        path.unlink()
        result = self.cli("search", "new text")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertNotIn(entry_id, result.stdout)

    def test_import_archive(self):
        archive = Path(self.tmp.name) / "archive.md"
        archive.write_text(
            "# Intro\n"
            "ignored\n\n"
            "## First entry 2026-12-18\n"
            "Body one.\n"
            "### sub heading\n"
            "Sub body.\n"
            "```python\n"
            "## not a heading\n"
            "```\n"
            "## Second entry\n"
            "Body two.\n"
            "## Third entry 2026-12-19 login\n"
            "Body three.\n",
            encoding="utf-8",
        )

        result = self.cli("import", str(archive), "--dry-run")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertFalse(Path(self.hist).exists())

        result = self.cli("import", str(archive))
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("imported 3, skipped 0", result.stdout)

        hist = Path(self.hist)
        first = hist / "2026-12-18-001.md"
        second = hist / "2026-12-18-002.md"
        third = hist / "2026-12-19-001.md"
        self.assertTrue(first.exists())
        self.assertTrue(second.exists())
        self.assertTrue(third.exists())

        first_text = first.read_text(encoding="utf-8")
        self.assertIn("### sub heading", first_text)
        self.assertIn("## not a heading", first_text)
        self.assertNotIn("ignored", first_text)

        second_meta = history.parse_entry_text(second.read_text(encoding="utf-8"))
        self.assertEqual(second_meta["date"], "2026-12-18")

        third_meta = history.parse_entry_text(third.read_text(encoding="utf-8"))
        self.assertEqual(third_meta["date"], "2026-12-19")
        self.assertIn("archive", third_meta["tags"])
        self.assertIn("login", third_meta["tags"])

        result = self.cli("import", str(archive))
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("imported 0, skipped 3", result.stdout)


if __name__ == "__main__":
    unittest.main()
