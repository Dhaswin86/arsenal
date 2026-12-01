<p align="center"><img src="site/demo/icons/logo-a.png" width="96" alt="Arsenal logo"></p>

<h1 align="center">Arsenal</h1>

<p align="center"><b>Your tech assignment, built, run and reviewed.</b><br>
Six Claude Code agents that take a coding assignment from brief to a tested, reviewed project, within the assignment's AI rule.</p>

<p align="center"><a href="https://arsenal-60083996054.development.catalystserverless.in/app/index.html">Start page</a> ·
<a href="https://arsenal-60083996054.development.catalystserverless.in/app/demo/index.html">Live demo</a> ·
<a href="#install">Install</a></p>

<p align="center"><img src="site/img/office.webp" width="860" alt="The Arsenal viewer: a 3D glass office where each agent works in its own room"></p>

## Install

```bash
npx Dhaswin86/arsenal install
```

No Node.js? Use `curl -fsSL https://raw.githubusercontent.com/Dhaswin86/arsenal/main/install.sh | bash`.
From a clone, run `./install.sh`.

This installs the six agents to `~/.claude/agents/`, the skill to `~/.claude/skills/arsenal/` and the
`arsenal` command to `~/.local/bin/`. It needs no sudo, and any file it replaces is backed up to `~/.arsenal/backups/`.
Then restart Claude Code. You need [Claude Code](https://claude.com/claude-code) and Python 3.

## Use

In Claude Code, type `/arsenal`, then do one of these:
- paste the brief
- give a file or a starter-code folder
- give a link (a public page or a GitHub issue)
- ask it to teach you a topic ("learn Docker networking")

| Command | What it does |
|---|---|
| `arsenal run` | starts Claude Code with `/arsenal` |
| `arsenal view` | opens the live viewer (on the first free port from 8860) |
| `arsenal status` | lists your runs, each agent's state and the score |
| `arsenal play` | opens the playground of a run |
| `arsenal doctor` | checks the install and the tools on this computer |
| `arsenal update` | installs the newest version (or your edited clone) |
| `arsenal uninstall` | removes the agents, skill and command (your work stays) |

Work lands in `~/Documents/Arsenal/<Assignment>/`, in the folders `inputs/`, `deliverables/` and `process/`.

## The agents

```
Analyst → Source finder → Researcher → Builder → Evaluator        Tutor (in parallel)
brief.md   sources.md      research.md   deliverables/  evaluation.md     playground/
```

| Agent | What it does |
|---|---|
| **Analyst** | Turns the brief into a checklist where every line has a runnable `Check:` command. Asks only what the brief leaves open, such as the language, framework or database. |
| **Source finder** | Finds the official docs for the pinned version, the specs, and the packages (their licence and upkeep, and any known flaws), plus working examples. It installs nothing. |
| **Researcher** | Checks every API, flag and default against a second source, or by running a few lines in `process/spikes/`. Then it fixes the build plan. |
| **Builder** | Builds inside the folder, runs every check, then follows the README from a **clean copy**. The proof goes in `process/run-proof.md`. |
| **Evaluator** | Re-runs everything, tries to break it, reads the code and searches it for secrets. It scores the work out of 100, runs one fix round, and ends with a concept check on your decisions. |
| **Tutor** | Makes one offline playground page that teaches the idea: step through code, predict the output, fix the bug. It never gives you the assignment's answer. |

## Rules every agent keeps

- Installs and runs only inside the assignment folder, with no sudo and no global installs.
- Never pushes, publishes, deploys or creates a cloud resource. Handing in is your step.
- Never puts real secrets in code; it uses environment variables and a `.env.example` instead.
- Runs servers only on `127.0.0.1`, and stops them all at the end.
- Runs security labs only against a local lab that you run yourself.

The assignment's AI rule decides how far Arsenal goes:

| AI rule | What Arsenal does |
|---|---|
| `preferred` | builds it, proves it and reviews it |
| `not_preferred` | coaches you with a plan, a skeleton with failing tests, and feedback on your code |
| `banned` | gives you the brief, the sources and the playground only |

## Develop

```bash
bash tests/test_cli.sh      # runs in a temporary HOME
site/build.sh               # rebuilds the demo viewer from site/demo-run/
```

MIT licence.
