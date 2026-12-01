#!/usr/bin/env bash
# Arsenal installer.
#
#   In one line:     npx Dhaswin86/arsenal install
#   Without Node.js: curl -fsSL https://raw.githubusercontent.com/Dhaswin86/arsenal/main/install.sh | bash
#   From a clone:    ./install.sh
#
# It copies the six agents to ~/.claude/agents/, the skill to ~/.claude/skills/arsenal/
# and the command to ~/.local/bin/arsenal. Files of the same name are backed up first.
# It never uses sudo. The only network call is the download of the repo in one-line mode.
# Installed from a clone, it remembers the clone in ~/.arsenal/source so that "arsenal update"
# installs your edited clone again; otherwise "arsenal update" downloads the newest release.
set -euo pipefail

ARSENAL_REPO="${ARSENAL_REPO:-Dhaswin86/arsenal}"
ARSENAL_BRANCH="${ARSENAL_BRANCH:-main}"

if [ -z "${HOME:-}" ]; then
  echo "HOME is not set, so there is nowhere to install to." >&2
  exit 1
fi

TMP=""
cleanup() { if [ -n "$TMP" ] && [ -d "$TMP" ]; then rm -rf "$TMP"; fi; }
trap cleanup EXIT

# Where are the files? Next to this script when run from a clone (or the npx package); otherwise download them.
SRC=""; FROM_CLONE=no
SELF="${BASH_SOURCE[0]:-}"
if [ -n "$SELF" ] && [ -f "$SELF" ]; then
  HERE="$(cd "$(dirname "$SELF")" && pwd)"
  if [ -f "$HERE/bin/arsenal" ] && [ -d "$HERE/agents" ] && [ -f "$HERE/skill/arsenal/SKILL.md" ]; then
    SRC="$HERE"
    if [ -d "$HERE/.git" ]; then FROM_CLONE=yes; fi
  fi
fi

if [ -z "$SRC" ]; then
  command -v curl >/dev/null 2>&1 || { echo "curl is needed to download Arsenal." >&2; exit 1; }
  command -v tar >/dev/null 2>&1 || { echo "tar is needed to unpack Arsenal." >&2; exit 1; }
  TMP="$(mktemp -d "${TMPDIR:-/tmp}/arsenal.XXXXXX")"
  URL="https://codeload.github.com/$ARSENAL_REPO/tar.gz/refs/heads/$ARSENAL_BRANCH"
  printf '%s\n' "Downloading Arsenal from github.com/$ARSENAL_REPO"
  curl -fsSL "$URL" -o "$TMP/arsenal.tar.gz" || { echo "The download failed. Check your connection and try again." >&2; exit 1; }
  mkdir "$TMP/src"
  tar -xzf "$TMP/arsenal.tar.gz" -C "$TMP/src" --strip-components=1
  SRC="$TMP/src"
  if [ ! -f "$SRC/bin/arsenal" ] || [ ! -f "$SRC/skill/arsenal/SKILL.md" ]; then
    echo "The download does not look like Arsenal. Nothing was installed." >&2
    exit 1
  fi
fi

AGENTS_DIR="$HOME/.claude/agents"
SKILL_DIR="$HOME/.claude/skills/arsenal"
BIN_DIR="$HOME/.local/bin"
CONFIG_DIR="$HOME/.arsenal"
BACKUP_DIR="$CONFIG_DIR/backups/$(date +%Y%m%d-%H%M%S)"

say() { printf '%s\n' "$*"; }

if ! command -v python3 >/dev/null 2>&1; then
  say "Note: python3 was not found. Arsenal needs Python 3; install it from python.org."
fi

backup() {
  # Move an existing file or folder out of the way, keeping it under ~/.arsenal/backups/.
  local target="$1"
  if [ -e "$target" ] || [ -L "$target" ]; then
    mkdir -p "$BACKUP_DIR"
    local name
    name="$(basename "$target")"
    mv "$target" "$BACKUP_DIR/$name"
    say "Backed up your existing $name to $BACKUP_DIR/"
  fi
}

mkdir -p "$AGENTS_DIR" "$HOME/.claude/skills" "$BIN_DIR" "$CONFIG_DIR"

COUNT=0
for f in "$SRC"/agents/arsenal-*.md; do
  COUNT=$((COUNT + 1))
  name="$(basename "$f")"
  backup "$AGENTS_DIR/$name"
  cp "$f" "$AGENTS_DIR/$name"
done
say "Installed $COUNT agents in $AGENTS_DIR"

backup "$SKILL_DIR"
mkdir -p "$SKILL_DIR"
cp -R "$SRC/skill/arsenal/." "$SKILL_DIR/"
find "$SKILL_DIR" -name "__pycache__" -type d -prune -exec rm -rf {} + 2>/dev/null || true
say "Installed the skill in $SKILL_DIR"

backup "$BIN_DIR/arsenal"
cp "$SRC/bin/arsenal" "$BIN_DIR/arsenal"
chmod +x "$BIN_DIR/arsenal"
say "Installed the command at $BIN_DIR/arsenal"

# a clone is remembered so "arsenal update" reinstalls your edits; a download or npx install is not
if [ "$FROM_CLONE" = yes ]; then printf '%s\n' "$SRC" > "$CONFIG_DIR/source"; else rm -f "$CONFIG_DIR/source"; fi

say ""
case ":${PATH:-}:" in
  *":$BIN_DIR:"*) NEXT="arsenal run" ;;
  *)
    say "Note: $BIN_DIR is not on your PATH, so the shell cannot find \"arsenal\" yet."
    say "Add this line to your shell profile (~/.zshrc or ~/.bashrc), then open a new terminal:"
    say "  export PATH=\"\$HOME/.local/bin:\$PATH\""
    say ""
    NEXT="$BIN_DIR/arsenal run"
    ;;
esac

if ! command -v claude >/dev/null 2>&1; then
  say "Note: Claude Code was not found. Get it from https://claude.com/claude-code before you run Arsenal."
  say ""
fi

say "Arsenal is installed. There is nothing to set up."
say "It asks only what each assignment needs, when it needs it."
say "Close Claude Code and open it again so it sees the new agents and the /arsenal command."
say "Next: $NEXT"
