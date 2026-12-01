#!/usr/bin/env python3
"""Build a static, public-safe copy of the Arsenal viewer for the public start page.

  python3 build_static.py <demo-runs-folder> <out-dir>

The live viewer reads your assignment folders through server.py. This copy reads made-up demo runs
instead: it points server.py's own functions at <demo-runs-folder>, so the JSON has exactly the shape
the viewer expects, and writes it to <out-dir>/data/. Nothing outside that folder is read.
Timestamps are shifted to "now" when the page loads, so the demo reads as a recent run.
"""
import json, os, re, shutil, sys

HERE = os.path.dirname(os.path.abspath(__file__))


def build(src, out):
    os.environ["ARSENAL_ROOT"] = src          # server.py reads runs only from here
    sys.path.insert(0, HERE)
    import server                              # noqa: E402  (after ARSENAL_ROOT is set)

    if os.path.isdir(out):
        shutil.rmtree(out)
    os.makedirs(os.path.join(out, "data"))
    shutil.copytree(os.path.join(HERE, "icons"), os.path.join(out, "icons"))
    for name in ("office3d.js", "style.css"):
        shutil.copy(os.path.join(HERE, name), os.path.join(out, name))

    listing = server.runs()
    if not listing:
        sys.exit(f"build_static: no demo runs (status.json) under {src}")
    for r in listing:
        i, folder = r["id"], r["folder"]
        run = server.run_detail(i)
        name = os.path.basename(folder)
        public = "~/Documents/Arsenal/" + name             # never publish this machine's real path
        run["folder"] = public
        run["demoNow"] = run.get("updated")
        with open(os.path.join(out, "data", f"run-{i}.json"), "w") as f:
            json.dump(run, f, indent=1)
        r["folder"] = public
        r["demoNow"] = r.get("updated")
        pg = os.path.join(folder, "playground")
        if os.path.isfile(os.path.join(pg, "index.html")):
            shutil.copytree(pg, os.path.join(out, "play", str(i)))
    with open(os.path.join(out, "data", "runs.json"), "w") as f:
        json.dump(listing, f, indent=1)
    with open(os.path.join(out, "data", "me.json"), "w") as f:
        json.dump({"name": ""}, f)

    files = {"index.html": open(os.path.join(HERE, "index.html")).read(),
             "app.js": open(os.path.join(HERE, "app.js")).read()}
    shift = """// Static demo: move every timestamp so the demo's "now" is the real now, keeping it looking recent.
const demoLocal = off => t => { if (!t) return t; const x = new Date(new Date(t).getTime() + off), p = n => String(n).padStart(2, '0');
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}T${p(x.getHours())}:${p(x.getMinutes())}:${p(x.getSeconds())}`; };
const demoOff = d => d && d.demoNow ? Date.now() - new Date(d.demoNow).getTime() : 0;
function demoShift(d) {
  if (!d.demoNow) return d;
  const off = demoOff(d), L = demoLocal(off);
  d.created = L(d.created); d.updated = L(d.updated);
  (d.agents || []).forEach(a => { a.started = L(a.started); a.finished = L(a.finished); });
  (d.events || []).forEach(e => { e.t = L(e.t); });
  (d.files || []).forEach(f => { f.mtime += off / 1000; });
  if (d.playground) { d.playground.started = L(d.playground.started); d.playground.finished = L(d.playground.finished); }
  delete d.demoNow; return d;
}
function demoRuns(rs) { rs.forEach(r => { const L = demoLocal(demoOff(r)); r.created = L(r.created); r.updated = L(r.updated); delete r.demoNow; }); return rs; }
"""
    swaps = [
        ("fetch('/icons/' + file + '.svg')", "fetch('icons/' + file + '.svg')"),
        ('<script src="/office3d.js"></script>', '<script src="office3d.js"></script>'),
        ("await (await fetch('/api/runs')).json()", "demoRuns(await (await fetch('data/runs.json')).json())"),
        ("fetch('/api/me')", "fetch('data/me.json')"),
        ("foldFinder(await (await fetch('/api/run?id=' + runId)).json())",
         "foldFinder(demoShift(await (await fetch('data/run-' + runId + '.json')).json()))"),
        ("await fetch('/api/start', ", "await Promise.reject(new Error('demo')) || fetch('', "),
        ("askSay('The viewer could not start it.'", "askSay('This is a demo, so nothing starts here. Install Arsenal, then in Claude Code type it:'"),
        ('<span class="conn"><i></i>Reading your assignment folders</span>', '<span class="conn"><i></i>Demo data, not a real assignment</span>'),
        ("const askToken =", shift + "const askToken ="),
    ]
    for a, b in swaps:
        name = next((n for n, text in files.items() if a in text), None)
        if not name:
            sys.exit(f"build_static: expected text not found: {a[:70]}")
        files[name] = files[name].replace(a, b, 1)
    for name, text in files.items():
        with open(os.path.join(out, name), "w") as f:
            f.write(text)

    shutil.copy(os.path.join(HERE, "playground.html"), os.path.join(out, "playground.html"))
    js = open(os.path.join(HERE, "playground.js")).read()
    live = "const API = { runs: '/api/runs', run: id => '/api/run?id=' + id, play: id => '/play/' + id + '/index.html' };"
    if live not in js:
        sys.exit("build_static: playground.js no longer has the API line this build rewrites")
    with open(os.path.join(out, "playground.js"), "w") as f:
        f.write(js.replace(live, "const API = { runs: 'data/runs.json', run: id => 'data/run-' + id + '.json', play: id => 'play/' + id + '/index.html' };", 1))

    # last guard: nothing from this machine may leak into the published copy
    leak = re.compile(r"/Users/|/home/[a-z]|" + re.escape(os.path.expanduser("~")))
    for root, _, names in os.walk(out):
        for n in names:
            p = os.path.join(root, n)
            if n.endswith((".json", ".html", ".js", ".md", ".css")):
                with open(p, errors="replace") as f:
                    if leak.search(f.read()):
                        sys.exit(f"build_static: a local path is in {os.path.relpath(p, out)}; not publishing")
    print("built", out)


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    build(os.path.abspath(os.path.expanduser(sys.argv[1])), os.path.abspath(os.path.expanduser(sys.argv[2])))
