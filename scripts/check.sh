#!/usr/bin/env bash
# Static checks for the site. Needs bash and python3; uses node if available.
set -uo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.." || exit 1

status=0

python3 - <<'PY' || status=1
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote

ROOT = Path.cwd().resolve()
REQUIRED = [
    ".nojekyll", "README.md", "index.html", "about.html", "checkout.html",
    "thank-you.html", "site.webmanifest", "favicon.ico", "favicon.svg",
]
EXTERNAL = ("http://", "https://", "//", "mailto:", "tel:", "#", "data:", "javascript:")
SRCSET_URL = re.compile(r"[\s,]*(\S*[^\s,])(?:\s+[^,]*)?(?:,|$)")
CSS_COMMENT = re.compile(r"/\*.*?\*/", re.S)
CSS_URL = re.compile(r"""url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]*))\s*\)""", re.I)

failed = False


def report(label, count, errors):
    global failed
    if errors:
        failed = True
        print(f"FAIL  {label}")
        for error in errors:
            print(f"      - {error}")
    else:
        print(f"ok    {label} ({count})")


def is_local(url):
    return not url.strip().lower().startswith(EXTERNAL)


def resolves(url, source):
    path = unquote(re.split(r"[?#]", url.strip(), maxsplit=1)[0])
    if not path:
        return True
    base = ROOT if path.startswith("/") else source.parent
    target = (base / path.lstrip("/")).resolve()
    if target != ROOT and ROOT not in target.parents:
        return False
    if target.is_dir():
        target = target / "index.html"
    elif path.endswith("/"):
        return False
    return target.is_file()


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.doctype = False
        self.title = ""
        self.refs = []
        self.in_title = False
        self.svg_depth = 0

    def handle_decl(self, decl):
        if decl.lower().split() == ["doctype", "html"]:
            self.doctype = True

    def handle_starttag(self, tag, attrs):
        if tag == "svg":
            self.svg_depth += 1
        elif tag == "title" and not self.svg_depth:
            self.in_title = True
        for name, value in attrs:
            if name in ("href", "src"):
                self.refs.append((self.getpos()[0], name, value or ""))
            elif name == "srcset":
                for url in SRCSET_URL.findall(value or ""):
                    self.refs.append((self.getpos()[0], name, url))

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag == "svg":
            self.svg_depth -= 1

    def handle_endtag(self, tag):
        if tag == "svg" and self.svg_depth:
            self.svg_depth -= 1
        elif tag == "title":
            self.in_title = False

    def handle_data(self, data):
        if self.in_title:
            self.title += data


report("required files", len(REQUIRED),
       [f"missing {name}" for name in REQUIRED if not (ROOT / name).is_file()])

errors, count = [], 0
manifest = ROOT / "site.webmanifest"
try:
    icons = json.loads(manifest.read_text(encoding="utf-8")).get("icons", [])
    for icon in icons:
        src = icon["src"]
        if is_local(src):
            count += 1
            if not src.strip() or not resolves(src, manifest):
                errors.append(f"icon not found: {src!r}")
except (OSError, ValueError, AttributeError, KeyError, TypeError) as exc:
    errors.append(f"invalid manifest: {type(exc).__name__}: {exc}")
report("site.webmanifest icons", count, errors)

pages = sorted(p for p in ROOT.rglob("*.html")
               if not {".git", "node_modules"} & set(p.relative_to(ROOT).parts))
structure, links, count = [], [], 0
for path in pages:
    name = path.relative_to(ROOT)
    page = Page()
    page.feed(path.read_text(encoding="utf-8"))
    page.close()
    if not page.doctype:
        structure.append(f"{name}: missing <!doctype html>")
    if not page.title.strip():
        structure.append(f"{name}: missing or empty <title>")
    for line, attr, url in page.refs:
        if is_local(url):
            count += 1
            if not resolves(url, path):
                links.append(f"{name}:{line}: {attr} not found: {url}")
report("HTML doctype and title", len(pages), structure)
report("HTML local href/src/srcset", count, links)

errors, count = [], 0
for path in sorted((ROOT / "assets/css").glob("*.css")):
    css = CSS_COMMENT.sub("", path.read_text(encoding="utf-8"))
    for groups in CSS_URL.findall(css):
        url = "".join(groups)
        if is_local(url):
            count += 1
            if not resolves(url, path):
                errors.append(f"{path.relative_to(ROOT)}: url() not found: {url}")
report("CSS local url()", count, errors)

sys.exit(failed)
PY

if ! command -v node >/dev/null 2>&1; then
  echo "skip  assets/js/site.js syntax (node not available)"
elif node --check assets/js/site.js; then
  echo "ok    assets/js/site.js syntax"
else
  echo "FAIL  assets/js/site.js syntax"
  status=1
fi

if [ "$status" -eq 0 ]; then
  echo "All checks passed."
else
  echo "Checks failed."
fi
exit "$status"
