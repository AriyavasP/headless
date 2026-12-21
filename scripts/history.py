import argparse
import sqlite3
import re
import os
import sys
import datetime
from pathlib import Path

ENTRY_RE = re.compile(r"^(?:(?:\d{4}-\d{2}-\d{2})|undated)-(\d{3,})\.md$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
DATE_IN_HEADING_RE = re.compile(r"\d{4}-\d{2}-\d{2}")

ARCHIVE_TAG_KEYWORDS = {
    "omise": ("omise",),
    "login": ("login", "oauth"),
    "checkout": ("checkout",),
    "cart": ("cart", "ตะกร้า"),
    "e2e": ("e2e",),
    "wishlist": ("wishlist",),
}


def repo_root():
    return Path(__file__).resolve().parent.parent


def history_dir():
    env = os.environ.get("HISTORY_DIR")
    if env:
        return Path(env)
    return repo_root() / "docs" / "history"


def db_path():
    return history_dir() / ".index.sqlite"


def validate_date(value):
    if not DATE_RE.match(value):
        raise ValueError(value)
    datetime.datetime.strptime(value, "%Y-%m-%d")
    return value


def check_date_arg(value, name):
    if value is None:
        return True
    try:
        validate_date(value)
        return True
    except ValueError:
        print(f"invalid {name}: {value}", file=sys.stderr)
        return False


def parse_entry_text(text):
    lines = text.splitlines()
    header = {}
    body = text
    if lines and lines[0].strip() == "---":
        i = 1
        while i < len(lines) and lines[i].strip() != "---":
            line = lines[i]
            if ":" in line:
                key, value = line.split(":", 1)
                header[key.strip()] = value.strip()
            i += 1
        if i < len(lines):
            body = "\n".join(lines[i + 1:])
        else:
            body = ""
    tags = [x.strip() for x in header.get("tags", "").split(",") if x.strip()]
    files = [x.strip() for x in header.get("files", "").split(",") if x.strip()]
    return {
        "date": header.get("date", ""),
        "title": header.get("title", ""),
        "tags": tags,
        "files": files,
        "commit": header.get("commit", ""),
        "body": body,
    }


def entry_files():
    hd = history_dir()
    if not hd.exists():
        return []
    files = [p for p in hd.iterdir() if p.is_file() and ENTRY_RE.match(p.name)]
    files.sort(key=lambda p: p.name)
    return files


def load_entry(path):
    meta = parse_entry_text(path.read_text(encoding="utf-8"))
    meta["id"] = path.stem
    return meta


def build_header(date, title, tags, files, commit):
    lines = ["---", f"date: {date}", f"title: {title}"]
    if tags:
        lines.append("tags: " + ", ".join(tags))
    if files:
        lines.append("files: " + ", ".join(files))
    if commit:
        lines.append("commit: " + commit)
    lines.append("---")
    return "\n".join(lines) + "\n"


def write_entry(date, title, tags, files, commit, body):
    hd = history_dir()
    hd.mkdir(parents=True, exist_ok=True)
    prefix = date if date else "undated"
    marker = prefix + "-"
    max_seq = 0
    for p in entry_files():
        if p.name.startswith(marker):
            seq_part = p.stem[len(prefix) + 1:]
            if seq_part.isdigit():
                max_seq = max(max_seq, int(seq_part))
    seq = max_seq + 1
    body = body or ""
    content = build_header(date, title, tags, files, commit) + body
    if body and not body.endswith("\n"):
        content += "\n"
    while True:
        path = hd / f"{prefix}-{seq:03d}.md"
        try:
            with path.open("x", encoding="utf-8") as f:
                f.write(content)
            return path.stem
        except FileExistsError:
            seq += 1


SCHEMA = """
CREATE TABLE entries(
    id TEXT PRIMARY KEY,
    date TEXT,
    title TEXT,
    tags TEXT,
    files TEXT,
    commit_hash TEXT,
    path TEXT,
    mtime REAL
);
CREATE VIRTUAL TABLE entries_fts USING fts5(
    title,
    tags,
    files,
    body,
    tokenize='trigram'
);
"""


def rebuild_index():
    hd = history_dir()
    hd.mkdir(parents=True, exist_ok=True)
    db = db_path()
    if db.exists():
        db.unlink()
    conn = sqlite3.connect(db)
    try:
        conn.executescript(SCHEMA)
        files = entry_files()
        for p in files:
            meta = load_entry(p)
            tags = ",".join(meta["tags"])
            fnames = ",".join(meta["files"])
            cur = conn.execute(
                "INSERT INTO entries(id, date, title, tags, files, commit_hash, path, mtime) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    p.stem,
                    meta["date"],
                    meta["title"],
                    tags,
                    fnames,
                    meta["commit"],
                    str(p),
                    p.stat().st_mtime,
                ),
            )
            rowid = cur.lastrowid
            conn.execute(
                "INSERT INTO entries_fts(rowid, title, tags, files, body) VALUES (?, ?, ?, ?, ?)",
                (rowid, meta["title"], tags, fnames, meta["body"]),
            )
        conn.commit()
    finally:
        conn.close()
    return len(files)


def ensure_index():
    db = db_path()
    if not db.exists():
        rebuild_index()
        return
    files = entry_files()
    db_mtime = db.stat().st_mtime
    for p in files:
        if p.stat().st_mtime > db_mtime:
            rebuild_index()
            return
    try:
        conn = sqlite3.connect(db)
        try:
            ids = {row[0] for row in conn.execute("SELECT id FROM entries")}
        finally:
            conn.close()
    except sqlite3.Error:
        rebuild_index()
        return
    if ids != {p.stem for p in files}:
        rebuild_index()


def escape_like(value):
    return value.replace("!", "!!").replace("%", "!%").replace("_", "!_")


def like_pattern(value):
    return "%" + escape_like(value) + "%"


def make_snippet(body, query):
    body = body or ""
    if not query:
        text = body[:120]
        if len(body) > 120:
            text += "..."
        return re.sub(r"\s+", " ", text).strip()
    idx = body.lower().find(query.lower())
    if idx < 0:
        text = body[:120]
        if len(body) > 120:
            text += "..."
        return re.sub(r"\s+", " ", text).strip()
    start = max(0, idx - 60)
    end = min(len(body), idx + len(query) + 60)
    text = body[start:idx] + "[" + body[idx:idx + len(query)] + "]" + body[idx + len(query):end]
    if start > 0:
        text = "..." + text
    if end < len(body):
        text += "..."
    return re.sub(r"\s+", " ", text).strip()


def search_entries(query, limit=10, tag=None, since=None):
    ensure_index()
    conn = sqlite3.connect(db_path())
    try:
        where = []
        params = []
        joins = "FROM entries_fts JOIN entries e ON e.rowid = entries_fts.rowid"
        if len(query) >= 3:
            phrase = '"' + query.replace('"', '""') + '"'
            where.append("entries_fts MATCH ?")
            params.append(phrase)
            if tag:
                where.append("instr(',' || e.tags || ',', ',' || ? || ',') > 0")
                params.append(tag)
            if since:
                where.append("e.date >= ?")
                params.append(since)
            sql = (
                "SELECT e.id, e.date, e.title, "
                "snippet(entries_fts, 3, '[', ']', '...', 20) AS snip "
                + joins
                + " WHERE "
                + " AND ".join(where)
                + " ORDER BY rank LIMIT ?"
            )
            params.append(limit)
            rows = conn.execute(sql, params).fetchall()
            return [
                {"id": r[0], "date": r[1], "title": r[2], "snippet": r[3] or ""}
                for r in rows
            ]
        like = like_pattern(query)
        where.append("(entries_fts.title LIKE ? ESCAPE '!' OR entries_fts.body LIKE ? ESCAPE '!')")
        params.extend([like, like])
        if tag:
            where.append("instr(',' || e.tags || ',', ',' || ? || ',') > 0")
            params.append(tag)
        if since:
            where.append("e.date >= ?")
            params.append(since)
        sql = (
            "SELECT e.id, e.date, e.title, entries_fts.body "
            + joins
            + " WHERE "
            + " AND ".join(where)
            + " ORDER BY e.date DESC, e.id DESC LIMIT ?"
        )
        params.append(limit)
        rows = conn.execute(sql, params).fetchall()
        return [
            {
                "id": r[0],
                "date": r[1],
                "title": r[2],
                "snippet": make_snippet(r[3], query),
            }
            for r in rows
        ]
    finally:
        conn.close()


def list_entries(tag=None, since=None, until=None, limit=50):
    ensure_index()
    conn = sqlite3.connect(db_path())
    try:
        where = []
        params = []
        if tag:
            where.append("instr(',' || tags || ',', ',' || ? || ',') > 0")
            params.append(tag)
        if since:
            where.append("date >= ?")
            params.append(since)
        if until:
            where.append("date <= ?")
            params.append(until)
        sql = "SELECT id, date, title, tags FROM entries"
        if where:
            sql += " WHERE " + " AND ".join(where)
        sql += " ORDER BY date DESC, id DESC LIMIT ?"
        params.append(limit)
        return conn.execute(sql, params).fetchall()
    finally:
        conn.close()


def parse_archive(text):
    lines = text.splitlines()
    raw = []
    current = None
    in_fence = False
    for line in lines:
        if line.lstrip().startswith("```"):
            in_fence = not in_fence
            if current is not None:
                current["lines"].append(line)
            continue
        if not in_fence and line.startswith("## "):
            current = {"heading": line[3:].strip(), "lines": []}
            raw.append(current)
        elif current is not None:
            current["lines"].append(line)
    out = []
    last_date = ""
    for cur in raw:
        m = DATE_IN_HEADING_RE.search(cur["heading"])
        if m:
            date = m.group(0)
            last_date = date
        else:
            date = last_date
        body_lines = cur["lines"]
        while body_lines and body_lines[0].strip() == "":
            body_lines.pop(0)
        while body_lines and body_lines[-1].strip() == "":
            body_lines.pop()
        out.append({
            "title": cur["heading"],
            "date": date,
            "body": "\n".join(body_lines),
        })
    return out


def archive_tags(title):
    low = title.lower()
    tags = ["archive"]
    for tag, words in ARCHIVE_TAG_KEYWORDS.items():
        if any(word.lower() in low for word in words):
            tags.append(tag)
    return tags


def cmd_add(args):
    title = args.title.strip()
    if not title:
        print("title is required", file=sys.stderr)
        return 2
    date = args.date or datetime.date.today().isoformat()
    if not check_date_arg(date, "date"):
        return 2
    if args.body is not None:
        body = args.body
    elif args.body_file:
        try:
            body = Path(args.body_file).read_text(encoding="utf-8")
        except OSError as exc:
            print(f"cannot read body file: {exc}", file=sys.stderr)
            return 1
    elif not sys.stdin.isatty():
        body = sys.stdin.read()
    else:
        body = ""
    tags = [t.strip() for t in args.tag if t.strip()]
    files = [f.strip() for f in args.file if f.strip()]
    commit = (args.commit or "").strip()
    entry_id = write_entry(date, title, tags, files, commit, body)
    if not args.no_index:
        ensure_index()
    print(entry_id)
    return 0


def cmd_search(args):
    if not check_date_arg(args.since, "since"):
        return 2
    results = search_entries(args.query, args.limit, args.tag, args.since)
    if not results:
        print("no results")
        return 0
    for row in results:
        date = row["date"] or "undated"
        print(f"{row['id']}  {date}  {row['title']}")
        snippet = re.sub(r"\s+", " ", (row["snippet"] or "")).strip()
        print("    " + snippet)
    return 0


def cmd_show(args):
    raw = args.id
    if "/" in raw or "\\" in raw or ".." in raw:
        print(f"invalid id: {raw}", file=sys.stderr)
        return 1
    entry_id = raw[:-3] if raw.endswith(".md") else raw
    ensure_index()
    path = history_dir() / (entry_id + ".md")
    if not path.exists():
        print(f"unknown id: {entry_id}", file=sys.stderr)
        return 1
    text = path.read_text(encoding="utf-8")
    if args.head is None:
        sys.stdout.write(text)
        return 0
    lines = text.splitlines()
    out = []
    body_start = 0
    if lines and lines[0].strip() == "---":
        out.append(lines[0])
        i = 1
        while i < len(lines) and lines[i].strip() != "---":
            out.append(lines[i])
            i += 1
        if i < len(lines):
            out.append(lines[i])
            body_start = i + 1
        else:
            body_start = len(lines)
    out.extend(lines[body_start:body_start + args.head])
    if out:
        sys.stdout.write("\n".join(out) + "\n")
    return 0


def cmd_list(args):
    if not check_date_arg(args.since, "since"):
        return 2
    if not check_date_arg(args.until, "until"):
        return 2
    rows = list_entries(args.tag, args.since, args.until, args.limit)
    for entry_id, date, title, tags in rows:
        tag_list = [x for x in (tags or "").split(",") if x]
        tag_display = "[" + ", ".join(tag_list) + "]"
        print(f"{entry_id}  {date or 'undated'}  {title}  {tag_display}")
    return 0


def cmd_reindex(args):
    count = rebuild_index()
    print(count)
    return 0


def cmd_import(args):
    try:
        text = Path(args.archive).read_text(encoding="utf-8")
    except OSError as exc:
        print(f"cannot read archive: {exc}", file=sys.stderr)
        return 1
    entries = parse_archive(text)
    existing = set()
    for p in entry_files():
        meta = load_entry(p)
        existing.add((meta["title"], meta["date"]))
    imported = 0
    skipped = 0
    for entry in entries:
        key = (entry["title"], entry["date"])
        if key in existing:
            skipped += 1
            if args.dry_run:
                print(f"skip {entry['date'] or 'undated'}  {entry['title']}")
            continue
        tags = archive_tags(entry["title"])
        if args.dry_run:
            print(f"add {entry['date'] or 'undated'}  {entry['title']}")
            existing.add(key)
            continue
        write_entry(entry["date"], entry["title"], tags, [], "", entry["body"])
        existing.add(key)
        imported += 1
    if args.dry_run:
        return 0
    ensure_index()
    print(f"imported {imported}, skipped {skipped}")
    return 0


def build_parser():
    parser = argparse.ArgumentParser(prog="history.py")
    sub = parser.add_subparsers(dest="command", required=True)

    p = sub.add_parser("add")
    p.add_argument("--title", required=True)
    p.add_argument("--date")
    p.add_argument("--tag", action="append", default=[])
    p.add_argument("--file", action="append", default=[])
    p.add_argument("--commit")
    group = p.add_mutually_exclusive_group()
    group.add_argument("--body")
    group.add_argument("--body-file")
    p.add_argument("--no-index", action="store_true")
    p.set_defaults(func=cmd_add)

    p = sub.add_parser("search")
    p.add_argument("query")
    p.add_argument("--limit", type=int, default=10)
    p.add_argument("--tag")
    p.add_argument("--since")
    p.set_defaults(func=cmd_search)

    p = sub.add_parser("show")
    p.add_argument("id")
    p.add_argument("--head", type=int)
    p.set_defaults(func=cmd_show)

    p = sub.add_parser("list")
    p.add_argument("--tag")
    p.add_argument("--since")
    p.add_argument("--until")
    p.add_argument("--limit", type=int, default=50)
    p.set_defaults(func=cmd_list)

    p = sub.add_parser("reindex")
    p.set_defaults(func=cmd_reindex)

    p = sub.add_parser("import")
    p.add_argument("archive")
    p.add_argument("--dry-run", action="store_true")
    p.set_defaults(func=cmd_import)

    return parser


def main(argv=None):
    parser = build_parser()
    args = parser.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
