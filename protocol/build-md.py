#!/usr/bin/env python3
"""Build the Markdown edition of the Frida Protocol guide, for agents.

protocol/index.html is the source. Rendered to text, the whole page runs past what agent fetch
tools read verbatim (about 40,000 characters), so they lose chapter IV onward. This writes the
same text as plain Markdown, a file per chapter, each well under that:

  protocol/index.md          overview, contents, the protocol at a glance
  protocol/<chapter>.md      one per chapter, with the notes it cites
  llms.txt                   the site's index for agents (llmstxt.org)
  llms-full.txt              the whole guide in one file

Run it after editing protocol/index.html:

  python3 protocol/build-md.py           write the files
  python3 protocol/build-md.py --check   exit 1 if any file is out of date

Standard library only. The live demo's controls are left out; its text stays.
"""

import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "protocol" / "index.html"
HOME = ROOT / "index.html"
SITE = "https://frida.chat/"
BASE = SITE + "protocol/"

# Chapter ids on the page, and the Markdown file each becomes.
SLUGS = {"try": "demo"}

# Chapter V is a live demo; say so where its controls used to be.
PREFACES = {
    "try": "> The demo on the web page is live and needs a browser with JavaScript: "
    + BASE + "#try. This file keeps its text and leaves out the controls.",
}

VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
SKIP = {"fieldset", "form", "noscript", "script", "style", "button", "select", "hr"}


# A small DOM, enough for this page.

class Node:
    def __init__(self, tag, attrs, parent=None):
        self.tag = tag
        self.attrs = dict(attrs)
        self.children = []
        self.parent = parent

    def get(self, key, default=None):
        value = self.attrs.get(key)
        return default if value is None else value

    def classes(self):
        return self.get("class", "").split()

    def elements(self):
        return [c for c in self.children if isinstance(c, Node)]

    def iter(self):
        yield self
        for c in self.elements():
            yield from c.iter()

    def find(self, pred):
        return next((n for n in self.iter() if pred(n)), None)

    def find_all(self, pred):
        return [n for n in self.iter() if pred(n)]

    def text(self):
        return "".join(c if isinstance(c, str) else c.text() for c in self.children)


class TreeBuilder(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("#root", [])
        self.cur = self.root

    def handle_starttag(self, tag, attrs):
        node = Node(tag, attrs, self.cur)
        self.cur.children.append(node)
        if tag not in VOID:
            self.cur = node

    def handle_startendtag(self, tag, attrs):
        self.cur.children.append(Node(tag, attrs, self.cur))

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        node = self.cur
        while node is not None and node.tag != tag:
            node = node.parent
        if node is not None and node.parent is not None:
            self.cur = node.parent

    def handle_data(self, data):
        self.cur.children.append(data)


def parse(path):
    builder = TreeBuilder()
    builder.feed(path.read_text(encoding="utf-8"))
    builder.close()
    return builder.root


def tag_is(tag, cls=None, **attrs):
    def pred(n):
        if n.tag != tag or (cls and cls not in n.classes()):
            return False
        return all(n.get(k.replace("_", "-")) == v for k, v in attrs.items())
    return pred


def squash(text):
    return re.sub(r"\s+", " ", text)


# HTML to Markdown.

class Context:
    def __init__(self, anchors, notes):
        self.anchors = anchors  # element id -> chapter slug
        self.notes = notes      # note id -> note number
        self.cited = []
        self.in_cell = False


def escape(text):
    return text.replace("\\", "\\\\").replace("*", "\\*").replace("`", "\\`")


def wrap(mark, text):
    core = text.strip()
    if not core:
        return text
    lead = text[: len(text) - len(text.lstrip())]
    trail = text[len(text.rstrip()):]
    return lead + mark + core + mark + trail


def code_span(text):
    text = squash(text)
    fence = "``" if "`" in text else "`"
    return fence + text + fence


def resolve(href, ctx):
    if href.startswith("#"):
        slug = ctx.anchors.get(href[1:])
        return BASE + slug + ".md" if slug else BASE + href
    return urljoin(BASE, href)


def inline(node, ctx):
    out = []
    for c in node.children:
        out.append(escape(squash(c)) if isinstance(c, str) else inline_element(c, ctx))
    return "".join(out)


def inline_element(n, ctx):
    t = n.tag
    if t in ("b", "strong"):
        return wrap("**", inline(n, ctx))
    if t in ("i", "em"):
        return wrap("*", inline(n, ctx))
    if t == "code":
        return code_span(n.text())
    if t == "br":
        return " " if ctx.in_cell else "  \n"
    if t == "img":
        return ""
    if t == "sup":
        ref = n.find(lambda x: x.tag == "a" and x.get("href", "").startswith("#note-"))
        if ref is not None:
            note = ref.get("href")[1:]
            ctx.cited.append(note)
            return "[^%d]" % ctx.notes[note]
        return "^(" + inline(n, ctx).strip() + ")"
    if t == "a":
        return "[%s](%s)" % (inline(n, ctx).strip(), resolve(n.get("href", ""), ctx))
    if t == "small" and ctx.in_cell:
        return " (" + inline(n, ctx).strip() + ")"
    return inline(n, ctx)


def skipped(n):
    """Live demo widgets: the controls and every element the demo's script fills in."""
    if n.tag in SKIP or any(k.startswith("data-") for k in n.attrs):
        return True
    return n.tag == "details" and n.find(lambda x: "data-board" in x.attrs) is not None


def blocks(node, ctx):
    out = []
    for c in node.children:
        if isinstance(c, str):
            if c.strip():
                out.append(escape(squash(c).strip()))
            continue
        if skipped(c):
            continue
        t = c.tag
        if t == "p":
            text = inline(c, ctx).strip()
            if text:
                out.append(text)
        elif t in ("h3", "h4", "h5"):
            out.append("#" * (int(t[1]) - 1) + " " + inline(c, ctx).strip())
        elif t in ("ul", "ol"):
            out.append(list_md(c, ctx))
        elif t == "table":
            out.append(table_md(c, ctx))
        elif t == "figure":
            out.append(figure_md(c, ctx))
        elif t == "pre":
            out.append(pre_md(c))
        elif t == "details":
            out.append(details_md(c, ctx))
        else:
            out.extend(blocks(c, ctx))
    return out


def list_md(n, ctx):
    items = [li for li in n.elements() if li.tag == "li"]
    lines = []
    for i, li in enumerate(items, 1):
        mark = "%d." % i if n.tag == "ol" else "-"
        lines.append(mark + " " + inline(li, ctx).strip())
    return "\n".join(lines)


def table_md(n, ctx):
    thead = n.find(tag_is("thead"))
    head = thead.find(tag_is("tr")) if thead is not None else None
    rows = [r for r in n.find_all(tag_is("tr")) if r is not head]

    def cells(row):
        ctx.in_cell = True
        try:
            return [inline(c, ctx).strip().replace("|", "\\|")
                    for c in row.elements() if c.tag in ("th", "td")]
        finally:
            ctx.in_cell = False

    body = [cells(r) for r in rows]
    if head is None and all(len(r) == 2 for r in body):
        return "\n".join("- **%s**: %s" % (k, v) for k, v in body)
    header = cells(head) if head is not None else body.pop(0)
    width = max(len(r) for r in [header] + body)

    def line(r):
        r = r + [""] * (width - len(r))
        return "| " + " | ".join(r) + " |"

    return "\n".join([line(header), "|" + "---|" * width] + [line(r) for r in body])


def figure_md(n, ctx):
    img = n.find(tag_is("img"))
    caption = n.find(tag_is("figcaption"))
    parts = []
    if img is not None:
        alt = squash(img.get("alt", "")).strip()
        alt = alt.replace("\\", "\\\\").replace("[", "\\[").replace("]", "\\]")
        parts.append("![%s](%s)" % (alt, resolve(img.get("src", ""), ctx)))
    if caption is not None:
        parts.append(inline(caption, ctx).strip())
    return "\n\n".join(parts)


def pre_md(n):
    code = n.text().strip("\n")
    lang = "json" if code.lstrip()[:1] in ('"', "{", "[") else ""
    return "```%s\n%s\n```" % (lang, code)


def details_md(n, ctx):
    summary = n.find(tag_is("summary"))
    label = squash(summary.text()).strip() if summary is not None else ""
    body = Node("#fragment", [])
    body.children = [c for c in n.children if c is not summary]
    parts = blocks(body, ctx)
    if label == "*" and parts:
        parts[0] = "\\* " + parts[0]
    elif label:
        parts.insert(0, "**%s**" % escape(label))
    return "\n>\n".join("> " + p.replace("\n", "\n> ") for p in parts)


# The page.

def read_page():
    root = parse(SRC)
    article = root.find(tag_is("article", "guide"))

    toc = []
    for li in root.find(tag_is("div", "toc")).find(tag_is("ol")).elements():
        part = li.find(tag_is("a", "toc-part"))
        sections = []
        for a in li.find_all(lambda x: x.tag == "a" and "toc-part" not in x.classes()):
            name, number = [squash(s.text()).strip() for s in a.elements()]
            sections.append((number, name))
        toc.append({"id": part.get("href")[1:], "title": squash(part.text()).strip(), "sections": sections})

    chapters, notes, cur = [], [], None
    for c in article.elements():
        if c.tag == "h2":
            cur = {"id": c.get("id"), "nodes": []}
            chapters.append(cur)
        elif c.tag == "h4" and c.get("id") == "notes":
            cur = None
        elif c.tag == "ol" and "notes" in c.classes():
            notes = [li for li in c.elements() if li.tag == "li"]
        elif cur is not None and c.tag != "hr":
            cur["nodes"].append(c)

    titles = {t["id"]: t for t in toc}
    anchors = {}
    for ch in chapters:
        ch["slug"] = SLUGS.get(ch["id"], ch["id"])
        ch["title"] = titles[ch["id"]]["title"]
        ch["numeral"] = ch["title"].split(".")[0]
        ch["sections"] = titles[ch["id"]]["sections"]
        anchors[ch["id"]] = ch["slug"]
        for n in ch["nodes"]:
            for x in n.iter():
                if x.get("id"):
                    anchors[x.get("id")] = ch["slug"]

    version = root.find(tag_is("p", "version"))
    time = version.find(tag_is("time"))
    nav = root.find(tag_is("nav"))
    home = parse(HOME) if HOME.exists() else None
    return {
        "title": squash(root.find(tag_is("title")).text()).strip(),
        "version": squash(version.children[0]).strip(),
        "date": squash(time.text()).strip(),
        "lede": root.find(tag_is("p", "lede")),
        "summary": root.find(tag_is("meta", property="og:description")).get("content"),
        "home": home.find(tag_is("meta", name="description")).get("content") if home else "",
        "developers": next((a.get("href") for a in nav.find_all(tag_is("a")) if a.text().strip() == "Developers"), None),
        "chapters": chapters,
        "notes": notes,
        "ctx": Context(anchors, {li.get("id"): i for i, li in enumerate(notes, 1)}),
    }


def glance_table(page):
    """The table under 4.1: extension URI, media type, schema, specification, SDK."""
    for ch in page["chapters"]:
        seen = False
        for n in ch["nodes"]:
            if n.tag == "h3" and n.get("id") == "extension":
                seen = True
            elif seen:
                table = n.find(tag_is("table"))
                if table is not None:
                    return table
    return None


def note_md(page, note_id):
    li = page["notes"][page["ctx"].notes[note_id] - 1]
    return "[^%d]: %s" % (page["ctx"].notes[note_id], inline(li, page["ctx"]).strip())


def chapter_body(page, ch):
    ctx = page["ctx"]
    ctx.cited = []
    frag = Node("#fragment", [])
    frag.children = ch["nodes"]
    parts = blocks(frag, ctx)
    cited = sorted(set(ctx.cited), key=lambda k: ctx.notes[k])
    return parts, cited


def chapter_md(page, ch, with_notes=True):
    parts, cited = chapter_body(page, ch)
    out = [
        "# " + ch["title"],
        "Chapter %s of [*%s*](%sindex.md), %s, %s. On the web: %s#%s"
        % (ch["numeral"], page["title"], BASE, page["version"], page["date"], BASE, ch["id"]),
    ]
    if ch["id"] in PREFACES:
        out.append(PREFACES[ch["id"]])
    out += parts
    if with_notes and cited:
        out.append("## Notes")
        out.append("\n".join(note_md(page, k) for k in cited))
    return "\n\n".join(out) + "\n"


def index_md(page):
    ctx = page["ctx"]
    out = [
        "# " + page["title"],
        "%s · %s · On the web: %s" % (page["version"], page["date"], BASE),
        "> " + inline(page["lede"], ctx).strip(),
        "This is the Markdown edition of the guide, for agents and other plain-text readers: "
        "the same text as the web page, a file per chapter, each figure linked and described in "
        "words. Chapter V is a live demo that needs a browser, so only its text is here. "
        "The whole guide in one file: %sllms-full.txt" % SITE,
        "## Contents",
    ]
    lines = []
    for ch in page["chapters"]:
        lines.append("- [%s](%s%s.md)" % (ch["title"], BASE, ch["slug"]))
        lines += ["  - %s %s" % s for s in ch["sections"]]
    out.append("\n".join(lines))
    table = glance_table(page)
    if table is not None:
        out.append("## The protocol at a glance")
        out.append(table_md(table, ctx))
        out.append("To implement it, read [IV. The wire: A2A](%swire.md) and the specification." % BASE
                   if any(c["slug"] == "wire" for c in page["chapters"]) else "")
    return "\n\n".join(p for p in out if p) + "\n"


def llms_txt(page):
    ctx = page["ctx"]
    summary = page["summary"].rstrip(".")
    out = [
        "# Frida",
        "> %s This site also publishes Frida Protocol (`frida-protocol/1`): %s."
        % (page["home"], summary[0].lower() + summary[1:]),
        "The guide below is the Markdown edition of %s (%s, %s), a file per chapter. "
        "Start with the contents, or go straight to chapter IV for the wire format."
        % (BASE, page["version"], page["date"]),
        "## Frida Protocol guide",
    ]
    lines = ["- [Contents and overview](%sindex.md): version, summary, the protocol at a glance, "
             "and every chapter" % BASE]
    for ch in page["chapters"]:
        lines.append("- [%s](%s%s.md): %s" % (ch["title"], BASE, ch["slug"],
                                             "; ".join(name for _, name in ch["sections"])))
    out.append("\n".join(lines))

    links = []
    table = glance_table(page)
    if table is not None:
        rows = []
        for row in table.find_all(tag_is("tr")):
            th, td = row.find(tag_is("th")), row.find(tag_is("td"))
            a = td.find(tag_is("a")) if td is not None else None
            if th is not None and a is not None:
                rows.append((squash(th.text()).strip(), squash(td.text()).strip(), resolve(a.get("href"), ctx)))
        # The specification first, then the schema and the rest.
        rows.sort(key=lambda r: r[0] != "Specification")
        links += ["- [%s](%s): the %s" % (text, url, label.lower()) for label, text, url in rows]
    if page["developers"]:
        links.append("- [Developers](%s): SDK, demo network and integration guides" % page["developers"])
    if links:
        out += ["## Specification", "\n".join(links)]
    out += ["## Optional",
            "- [The whole guide in one file](%sllms-full.txt): every chapter and note, for tools that "
            "read everything at once" % SITE]
    return "\n\n".join(out) + "\n"


def llms_full(page):
    out = [index_md(page).rstrip()]
    for ch in page["chapters"]:
        out.append(chapter_md(page, ch, with_notes=False).rstrip())
    notes = "\n".join(note_md(page, li.get("id")) for li in page["notes"])
    out.append("# Notes\n\n" + notes)
    return "\n\n---\n\n".join(out) + "\n"


def main():
    check = "--check" in sys.argv[1:]
    page = read_page()
    files = {ROOT / "protocol" / "index.md": index_md(page)}
    for ch in page["chapters"]:
        files[ROOT / "protocol" / (ch["slug"] + ".md")] = chapter_md(page, ch)
    files[ROOT / "llms.txt"] = llms_txt(page)
    files[ROOT / "llms-full.txt"] = llms_full(page)

    stale = []
    for path, text in files.items():
        current = path.read_text(encoding="utf-8") if path.exists() else None
        name = path.relative_to(ROOT)
        if current == text:
            print("  unchanged  %6d chars  %s" % (len(text), name))
            continue
        stale.append(name)
        if not check:
            path.write_text(text, encoding="utf-8")
            print("  wrote      %6d chars  %s" % (len(text), name))
    if check and stale:
        print("Out of date: %s. Run python3 protocol/build-md.py." % ", ".join(map(str, stale)))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
