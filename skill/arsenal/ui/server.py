#!/usr/bin/env python3
"""Local viewer for the Arsenal 6-agent pipeline. Serves on 127.0.0.1 only.

GET /                 the viewer page (index.html, style.css, app.js, office3d.js, icons/)
GET /api/runs         every assignment folder that has a status.json (with start time, file count, score)
GET /playground.html  the separate playground page (with playground.js)
GET /play/<id>/<file> a file from that run's playground/ folder, read-only and sandboxed
GET /api/me           {"name": ...}: the saved name from ~/.arsenal/config.json, or "" when there is none
GET /api/run?id=N     status + the text of each agent's log and output, and the file list
POST /api/start       {"mode": "ask"|"learn"|"browser", "text": "..."}: starts Claude Code, hidden in the background by default
                      (start_mode "terminal" in ~/.arsenal/config.json opens a Terminal window instead),
                      with /arsenal --ask <text> (the agent decides what it is), /arsenal --learn <topic>
                      or /arsenal --browser [<name>]. Only the viewer page itself
                      may call it: it needs the page's secret token, a JSON body and a 127.0.0.1 Host and Origin,
                      so another website cannot start a run. ARSENAL_START_DRYRUN=1 answers without opening anything.

Runs are looked for under the save folder: the ARSENAL_ROOT environment variable if set,
else "save_folder" in ~/.arsenal/config.json, else ~/Documents/Arsenal. Any
status.json up to 4 folders deep counts as a run. PORT sets the port (default 8860).
"""
import json, os, re, secrets, shutil, stat, subprocess, sys, time
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs, unquote

PORT = int(os.environ.get("PORT", "8860"))
HERE = os.path.dirname(os.path.abspath(__file__))
MAX_TEXT = 200_000
MAX_DEPTH = 4
TOKEN = secrets.token_urlsafe(24)       # handed only to the viewer page; a start request without it is refused
MAX_ASK = 400


def save_folder():
    root = os.environ.get("ARSENAL_ROOT")
    if not root:
        try:
            with open(os.path.expanduser("~/.arsenal/config.json")) as f:
                root = json.load(f).get("save_folder")
        except (OSError, ValueError, AttributeError):
            root = None
    return os.path.abspath(os.path.expanduser(root or "~/Documents/Arsenal"))


def status_files(root):
    """Every status.json under root, at most MAX_DEPTH folders down. Hidden folders are skipped."""
    found = []
    base = root.rstrip(os.sep).count(os.sep)
    for cur, dirs, names in os.walk(root):
        depth = cur.rstrip(os.sep).count(os.sep) - base
        dirs[:] = [] if depth >= MAX_DEPTH else [d for d in dirs if not d.startswith(".")]
        if "status.json" in names:
            found.append(os.path.join(cur, "status.json"))
            dirs[:] = []          # a run folder: no need to look inside it
    return found


def saved_name():
    try:
        with open(os.path.expanduser("~/.arsenal/config.json")) as f:
            name = json.load(f).get("name")
    except (OSError, ValueError, AttributeError):
        name = ""
    return name.strip() if isinstance(name, str) else ""


def score_of(folder):
    """(score, verdict) from the Score and Verdict lines of evaluation.md, or (None, None)."""
    try:
        with open(os.path.join(folder, "evaluation.md"), errors="replace") as f:
            text = f.read(20000)
    except OSError:
        return None, None
    s = re.search(r"^Score:\s*(\d{1,3})\s*/\s*100", text, re.M)
    v = re.search(r"^Verdict:\s*(PASS|REVISE)\b", text, re.M)
    return (int(s.group(1)) if s else None), (v.group(1) if v else None)


PLAY_TYPES = {".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
              ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
              ".gif": "image/gif", ".webp": "image/webp", ".txt": "text/plain; charset=utf-8"}
# A playground is written by an agent, so it never runs with this viewer's origin: no access to /api, no network.
PLAY_CSP = "sandbox allow-scripts allow-popups; default-src 'unsafe-inline' data: blob:"


def playground_info(folder, status, full=True):
    """What is known about a run's playground. Runs made before the Tutor existed simply have none."""
    p = status.get("playground") if isinstance(status.get("playground"), dict) else {}
    has = os.path.isfile(os.path.join(folder, "playground", "index.html"))
    meta = {}
    try:
        with open(os.path.join(folder, "playground", "playground.json")) as f:
            meta = json.load(f)
    except (OSError, ValueError):
        pass
    if not isinstance(meta, dict):
        meta = {}
    state = p.get("state") or ("done" if has else "none")
    if state == "waiting" and not has:
        state = "none"
    title = meta.get("title") or p.get("title") or ""
    out = {"state": state, "title": title if isinstance(title, str) else "", "hasFile": has}
    if full:
        texts = lambda xs: [str(x)[:80] for x in xs if isinstance(x, (str, int, float))][:8] if isinstance(xs, list) else []
        acts = meta.get("activities") if isinstance(meta.get("activities"), list) else []
        out.update(concepts=texts(meta.get("concepts")),
                   activities=[{"title": str(a.get("title", ""))[:80], "kind": str(a.get("kind", ""))[:40]} for a in acts if isinstance(a, dict)][:12],
                   minutes=meta.get("minutes") if isinstance(meta.get("minutes"), (int, float)) else None,
                   summary=str(p.get("summary") or ""), started=p.get("started"), finished=p.get("finished"))
    return out


def play_file(idx, rel):
    """(bytes, content type) for a file inside run idx's playground folder, or None. Nothing outside that folder is ever served."""
    rs = runs()
    if not 0 <= idx < len(rs):
        return None
    base = os.path.realpath(os.path.join(rs[idx]["folder"], "playground"))
    target = os.path.realpath(os.path.join(base, rel))
    ctype = PLAY_TYPES.get(os.path.splitext(target)[1].lower())
    if not target.startswith(base + os.sep) or not os.path.isfile(target) or not ctype or os.path.getsize(target) > 5_000_000:
        return None
    with open(target, "rb") as f:
        return f.read(), ctype


def runs():
    paths = status_files(save_folder())
    out = []
    for p in paths:
        try:
            with open(p) as f:
                s = json.load(f)
            states = [a["state"] for a in s.get("agents", [])]
        except (OSError, ValueError, KeyError, TypeError, AttributeError):
            continue
        folder = os.path.dirname(p)
        score, verdict = score_of(folder)
        out.append({"folder": folder, "title": s.get("title"),
                    "aiPolicy": s.get("aiPolicy"), "updated": s.get("updated", ""),
                    "created": s.get("created", ""), "files": len(file_tree(folder)),
                    "score": score, "verdict": verdict, "states": states,
                    "playground": playground_info(folder, s, full=False)})
    out.sort(key=lambda r: r["updated"], reverse=True)
    for i, r in enumerate(out):
        r["id"] = i
    return out


def read_text(folder, rel):
    p = os.path.realpath(os.path.join(folder, rel))
    if not p.startswith(os.path.realpath(folder) + os.sep) or not os.path.isfile(p):
        return None
    with open(p, errors="replace") as f:
        return f.read(MAX_TEXT)


def file_tree(folder):
    files = []
    for root, dirs, names in os.walk(folder):
        dirs[:] = [d for d in dirs if not d.startswith(".")]
        for n in names:
            if n.startswith(".") or n.endswith(".tmp"):
                continue
            full = os.path.join(root, n)
            st = os.stat(full)
            files.append({"path": os.path.relpath(full, folder), "size": st.st_size,
                          "mtime": st.st_mtime})
    files.sort(key=lambda f: f["path"])
    return files


def run_detail(idx):
    rs = runs()
    if not 0 <= idx < len(rs):
        return None
    folder = rs[idx]["folder"]
    with open(os.path.join(folder, "status.json")) as f:
        s = json.load(f)
    for a in s["agents"]:
        a["logText"] = read_text(folder, a["log"])
        a["outputText"] = read_text(folder, a["output"])
    s["files"] = file_tree(folder)
    s["learningText"] = read_text(folder, "learning-check.md")   # the Evaluator's questions on what the user learned
    s["playground"] = playground_info(folder, s)
    return s


def find_claude():
    for p in (shutil.which("claude"), os.path.expanduser("~/.local/bin/claude"), "/opt/homebrew/bin/claude", "/usr/local/bin/claude",
              os.path.expanduser("~/.claude/local/claude")):
        if p and os.path.isfile(p) and os.access(p, os.X_OK):
            return p
    return None


def clean_ask(text):
    """One line of plain text: no control characters, no leading slash or dash that could read as a command or flag."""
    text = re.sub(r"[\x00-\x1f\x7f]+", " ", str(text or "")).strip()
    text = re.sub(r"\s+", " ", text)[:MAX_ASK]
    return text.lstrip("/-").strip()


def start_run(mode, text):
    """Start Claude Code on the /arsenal command, hidden by default (see start_mode). Returns (ok, message, command)."""
    if mode not in ("ask", "learn", "browser"):
        return False, "Unknown way to start.", None
    text = clean_ask(text)
    if mode == "learn" and len(text) < 2:
        return False, "Type what you want to learn first.", None
    if mode == "ask":       # the agent decides: a topic to learn, or an assignment in the browser
        prompt = f"/arsenal --ask {text}" if text else "/arsenal"
    else:
        prompt = f"/arsenal --learn {text}" if mode == "learn" else ("/arsenal --browser" + (f" {text}" if text else ""))
    if os.environ.get("ARSENAL_START_DRYRUN") == "1":
        return True, "dry run " + start_mode(), prompt
    claude = find_claude()
    if not claude:
        return False, "Claude Code is not installed, so Arsenal cannot start a run.", prompt
    if start_mode() == "background":
        root = save_folder()
        os.makedirs(root, exist_ok=True)
        return start_background(claude, root, prompt)
    if sys.platform != "darwin":
        return False, "Opening a terminal works on macOS only. Paste the command into Claude Code.", prompt
    # the typed text goes into a file and is read back as one quoted argument, so it is never run as shell code
    d = os.path.expanduser("~/.arsenal/launch")
    os.makedirs(d, exist_ok=True)
    stamp = time.strftime("%Y%m%d-%H%M%S")
    pfile, script = os.path.join(d, f"{stamp}.prompt"), os.path.join(d, f"{stamp}.command")
    with open(pfile, "w") as f:
        f.write(prompt)
    root = save_folder()
    os.makedirs(root, exist_ok=True)
    q = lambda p: "'" + p.replace("'", "'\\''") + "'"
    with open(script, "w") as f:
        f.write("#!/bin/bash\n"
                f"cd {q(root)} || exit 1\n"
                f"PROMPT=\"$(cat {q(pfile)})\"\n"
                f"rm -f {q(pfile)} \"$0\"\n"
                f"exec {q(claude)} \"$PROMPT\"\n")
    os.chmod(script, stat.S_IRWXU)
    try:
        subprocess.Popen(["open", "-a", "Terminal", script], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except OSError as e:
        return False, f"Could not open Terminal ({e.strerror}). Paste the command into Claude Code.", prompt
    return True, "Started in a new Terminal window.", prompt


def start_mode():
    """'background' (default: no window, the viewer shows the progress) or 'terminal' (a visible Claude Code window)."""
    m = os.environ.get("ARSENAL_START_MODE")
    if not m:
        try:
            with open(os.path.expanduser("~/.arsenal/config.json")) as f:
                m = json.load(f).get("start_mode")
        except (OSError, ValueError, AttributeError):
            m = None
    return "terminal" if m == "terminal" else "background"


# What a hidden run may do without asking. Nobody is at a prompt to approve anything else, so anything
# outside this list (deleting, sudo, pushing, clicking in the browser, other apps) is refused, not granted.
BACKGROUND_TOOLS = [
    "Read", "Glob", "Grep", "Write", "Edit", "WebSearch", "WebFetch", "Agent", "Task", "TodoWrite",
    "Bash(python3 *)", "Bash(python *)", "Bash(node *)", "Bash(npm *)", "Bash(npx *)", "Bash(arsenal *)",
    "Bash(ls *)", "Bash(mkdir *)", "Bash(cp *)", "Bash(mv *)", "Bash(cat *)", "Bash(head *)", "Bash(tail *)",
    "Bash(wc *)", "Bash(diff *)", "Bash(date *)", "Bash(test *)", "Bash(git init *)", "Bash(git status *)", "Bash(git diff *)",
    # the portal tab may only be read, never clicked or typed into
    "mcp__claude-in-chrome__list_connected_browsers", "mcp__claude-in-chrome__select_browser",
    "mcp__claude-in-chrome__tabs_context_mcp", "mcp__claude-in-chrome__tabs_create_mcp", "mcp__claude-in-chrome__navigate",
    "mcp__claude-in-chrome__get_page_text", "mcp__claude-in-chrome__read_page", "mcp__claude-in-chrome__find",
]


def start_background(claude, root, prompt):
    """Run Claude Code with no window. It works unattended (no questions); its output goes to ~/.arsenal/runs/."""
    d = os.path.expanduser("~/.arsenal/runs")
    os.makedirs(d, exist_ok=True)
    stamp = time.strftime("%Y%m%d-%H%M%S")
    cmd = [claude, "-p", prompt + " --unattended", "--permission-mode", "acceptEdits", "--allowedTools", *BACKGROUND_TOOLS]
    try:
        log = open(os.path.join(d, stamp + ".log"), "ab")
        proc = subprocess.Popen(cmd, cwd=root, stdin=subprocess.DEVNULL, stdout=log, stderr=log, start_new_session=True)
    except OSError as e:
        return False, "Could not start Claude Code (" + str(e.strerror) + "). Paste the command into Claude Code.", prompt
    with open(os.path.join(d, stamp + ".json"), "w") as f:
        json.dump({"pid": proc.pid, "prompt": prompt, "started": stamp, "log": stamp + ".log"}, f)
    return True, "background", prompt


class Handler(BaseHTTPRequestHandler):
    def send(self, code, body, ctype, extra=None):
        data = body.encode() if isinstance(body, str) else body
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        u = urlparse(self.path)
        if u.path in ("/", "/index.html"):
            with open(os.path.join(HERE, "index.html"), "rb") as f:
                page = f.read().replace(b"</head>", f'<meta name="arsenal-token" content="{TOKEN}">\n</head>'.encode(), 1)
            return self.send(200, page, "text/html; charset=utf-8")
        if u.path.startswith("/icons/") and u.path.endswith((".svg", ".png", ".webp")):
            name = os.path.basename(u.path)
            p = os.path.join(HERE, "icons", name)
            if os.path.isfile(p):
                kinds = {".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml"}
                with open(p, "rb") as f:
                    return self.send(200, f.read(), kinds[os.path.splitext(name)[1]])
        if u.path.startswith("/play/"):
            parts = u.path[len("/play/"):].split("/", 1)
            got = play_file(int(parts[0]), unquote(parts[1])) if len(parts) == 2 and parts[0].isdigit() and parts[1] else None
            if got is None:
                return self.send(404, "not found", "text/plain")
            return self.send(200, got[0], got[1], {"Content-Security-Policy": PLAY_CSP, "X-Content-Type-Options": "nosniff"})
        assets = {"/office3d.js": "text/javascript", "/app.js": "text/javascript", "/style.css": "text/css",
                  "/playground.js": "text/javascript", "/playground.html": "text/html"}
        if u.path in assets:
            with open(os.path.join(HERE, u.path.lstrip("/")), "rb") as f:
                return self.send(200, f.read(), assets[u.path] + "; charset=utf-8")
        if u.path == "/api/me":
            return self.send(200, json.dumps({"name": saved_name()}), "application/json")
        if u.path == "/api/runs":
            return self.send(200, json.dumps(runs()), "application/json")
        if u.path == "/api/run":
            try:
                idx = int(parse_qs(u.query).get("id", ["0"])[0])
            except ValueError:
                idx = -1
            d = run_detail(idx)
            if d is None:
                return self.send(404, '{"error":"no such run"}', "application/json")
            return self.send(200, json.dumps(d), "application/json")
        self.send(404, "not found", "text/plain")

    def do_POST(self):
        u = urlparse(self.path)
        if u.path != "/api/start":
            return self.send(404, "not found", "text/plain")
        local = {f"127.0.0.1:{PORT}", f"localhost:{PORT}"}
        origin = self.headers.get("Origin")
        if (self.headers.get("Host") not in local
                or (origin is not None and origin not in {"http://" + h for h in local})
                or not (self.headers.get("Content-Type") or "").startswith("application/json")
                or not secrets.compare_digest(self.headers.get("X-Arsenal-Token") or "", TOKEN)):
            return self.send(403, '{"ok":false,"message":"Only the viewer page can start a run."}', "application/json")
        try:
            n = int(self.headers.get("Content-Length") or 0)
            body = json.loads(self.rfile.read(min(n, 4096)) or b"{}") if n <= 4096 else None
        except (ValueError, OSError):
            body = None
        if not isinstance(body, dict):
            return self.send(400, '{"ok":false,"message":"Bad request."}', "application/json")
        ok, msg, cmd = start_run(body.get("mode"), body.get("text"))
        return self.send(200 if ok else 422, json.dumps({"ok": ok, "message": msg, "command": cmd}), "application/json")

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    print(f"Arsenal viewer on http://127.0.0.1:{PORT}", flush=True)
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
