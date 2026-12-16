#!/usr/bin/env python3
"""usage: ollama-edit.py "instruction" file1 [file2 ...]  -> DeepSeek rewrites the given files in place (full file replies)."""
import json, os, re, sys, urllib.request
instr = sys.argv[1]
files, ctx = [], []
for a in sys.argv[2:]:
    (ctx if a.startswith("@") else files).append(a.lstrip("@"))
for f in files:
    os.makedirs(os.path.dirname(f) or ".", exist_ok=True)
    if not os.path.exists(f): open(f, "w").write("")
ctxblob = "\n\n".join(f"=== READ-ONLY CONTEXT FILE: {f} ===\n{open(f).read()}" for f in ctx)
blobs = "\n\n".join(f"=== FILE: {f} ===\n{open(f).read()}" for f in files)
prompt = f"""You edit code files. Apply this change exactly and minimally, do not touch anything unrelated, keep existing style (no em dashes in comments).

CHANGE:
{instr}

Reply with ONLY the complete new content of every file you changed, each in this exact format and nothing else:
=== FILE: <path> ===
<full file content>
=== END ===

FILES YOU MAY EDIT OR CREATE (empty = new file):
{blobs}

{ctxblob}"""
req = urllib.request.Request("http://localhost:11434/api/chat", data=json.dumps({"model": os.environ.get("DS_MODEL", "deepseek-v4.1-flash:1214-cloud"), "stream": False, "messages": [{"role": "user", "content": prompt}]}).encode(), headers={"Content-Type": "application/json"})
out = json.load(urllib.request.urlopen(req, timeout=280))["message"]["content"]
n = 0
for m in re.finditer(r"=== FILE: (.+?) ===\n(.*?)\n=== END ===", out, re.S):
    path, body = m.group(1).strip(), m.group(2)
    body = re.sub(r"^```[a-z]*\n|\n```$", "", body.strip("\n")) + "\n"
    if path in files:
        open(path, "w").write(body); n += 1; print("wrote", path)
if n == 0: print(out[:1500])
