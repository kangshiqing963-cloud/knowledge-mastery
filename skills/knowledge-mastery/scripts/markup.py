"""Render the documented Markdown subset for one chapter. No raw HTML or eval."""

import ast
import base64
import hashlib
import json
import math
import operator
import re
from html import escape, unescape
from urllib.parse import urlsplit


_SLUG = re.compile(r"[a-z][a-z0-9]*(?:-[a-z0-9]+)*")
_INLINE = re.compile(
    r"(?P<code>`[^`\n]+`)"
    r"|(?P<link>\[[^\[\]\n]+\]\()"
    r"|(?P<ref>\[S[0-9]+\])"
    r"|(?P<bold>\*\*[^\n]+?\*\*)"
)
_BULLET = re.compile(r"^(?:[-+*]|\d+\.)\s+(.+)")
_TASK = re.compile(r"^[-+*]\s+\[([ xX])\]\s+(.+)")
_DIVIDER = re.compile(r":?-{3,}:?")
_NUMBER = re.compile(r"(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)")
_OPERATORS = {
    ast.Add: ("+", operator.add),
    ast.Sub: ("-", operator.sub),
    ast.Mult: ("*", operator.mul),
    ast.Div: ("/", operator.truediv),
}


def _formula(expression, defaults):
    """Emit a data-only postfix program and check the example result."""
    if len(expression) > 512 or not re.fullmatch(r"[a-zA-Z0-9_+*/(). \t-]+", expression):
        raise ValueError("公式只支持变量、十进制数、括号及加减乘除")
    try:
        root = ast.parse(expression, mode="eval").body
    except (SyntaxError, RecursionError):
        raise ValueError("计算公式的语法有误") from None

    program = []

    def visit(node):
        if isinstance(node, ast.Constant):
            literal = ast.get_source_segment(expression, node)
            if not literal or not _NUMBER.fullmatch(literal):
                raise ValueError("公式中的常量必须是十进制数")
            value = float(node.value)
            program.append(value)
        elif isinstance(node, ast.Name):
            if node.id not in defaults:
                raise ValueError(f"公式使用了未定义的变量 {node.id}")
            value = defaults[node.id]
            program.append(node.id)
        elif isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.UAdd, ast.USub)):
            negative = isinstance(node.op, ast.USub)
            if negative:
                program.append(0)
            value = visit(node.operand)
            if negative:
                value = -value
                program.append("-")
        elif isinstance(node, ast.BinOp) and type(node.op) in _OPERATORS:
            symbol, calculate = _OPERATORS[type(node.op)]
            value = calculate(visit(node.left), visit(node.right))
            program.append(symbol)
        else:
            raise ValueError("公式中含不支持的表达式")
        if not math.isfinite(value):
            raise ValueError("计算结果超出有效范围")
        return value

    try:
        result = visit(root)
    except ZeroDivisionError:
        raise ValueError("公式按默认数值计算时除数为零") from None
    except OverflowError:
        raise ValueError("计算所用数值过大") from None
    unused = set(defaults).difference(program)
    if unused:
        raise ValueError("公式未使用变量 " + "、".join(sorted(unused)))
    return program, result


def _cells(line):
    """Keep pipes in code spans and escaped pipes inside their cells."""
    raw = line.strip()
    if raw.startswith("|"):
        raw = raw[1:]
    if raw.endswith("|") and not raw.endswith(r"\|"):
        raw = raw[:-1]
    cells, buf, in_code = [], [], False
    for part in re.findall(r"\\\||.", raw):
        if part == "`":
            in_code = not in_code
        if part == "|" and not in_code:
            cells.append("".join(buf).strip())
            buf.clear()
        else:
            buf.append("|" if part == r"\|" else part)
    cells.append("".join(buf).strip())
    return cells


def _list_type(s):
    if _TASK.match(s):
        return "tasks"
    if _BULLET.match(s):
        return "ol" if s[0].isdigit() else "ul"
    return None


def _is_web_url(raw):
    if re.search(r"[\x00-\x20\x7f\\<>]", raw):
        return False
    try:
        url = urlsplit(raw)
        return bool(url.scheme == "https" and url.hostname and
                    url.username is None and url.port != 0)
    except ValueError:
        return False


def _image_layout(url):
    """Reserve a lazy illustration's space so adjacent text stays in place."""
    data = base64.b64decode(url.split(",", 1)[1])
    be = lambda start, n: int.from_bytes(data[start:start+n], "big")
    le = lambda start, n: int.from_bytes(data[start:start+n], "little")
    w = h = 0
    if data[:4] == b"\x89PNG":
        w, h = be(16, 4), be(20, 4)
    elif data[12:16] == b"VP8X":
        w, h = le(24, 3)+1, le(27, 3)+1
    elif data[12:16] == b"VP8L":
        w, h = (le(21, 2) & 16383)+1, ((le(21, 4) >> 14) & 16383)+1
    elif data[12:16] == b"VP8 ":
        w, h = le(26, 2) & 16383, le(28, 2) & 16383
    elif data[:2] == b"\xff\xd8":
        i = 2
        while i+8 < len(data) and data[i] == 255:
            marker = data[i+1]
            if marker in (192, 193, 194, 195):
                h, w = be(i+5, 2), be(i+7, 2)
                break
            if marker in (217, 218):
                break
            i += 2 + be(i+2, 2)
    if 0 < w <= 100000 and 0 < h <= 100000:
        return f' width="{w}" height="{h}" style="width:min(100%,{w}px,{396*w/h:.2f}px);height:auto;aspect-ratio:{w}/{h};object-fit:contain"'
    return ""


class _Chapter:
    def __init__(self, slug, text, media=None):
        self.media = media or {}
        if not _SLUG.fullmatch(slug):
            raise ValueError(f"章节标识不合法 {slug!r}")
        self.slug = slug
        self.lines = text.splitlines()
        self.i = 0
        self.occurrences = {}
        self.data = dict(topics=[], refs=[], links=[], checks=0, deep=0,
                         calculators=0, flows=0, tables=0, diagrams=0, images=[])

    def error(self, index, message):
        raise ValueError(f"章节 {self.slug} 第 {index + 1} 行 · {message}")

    def record(self, key, value):
        if value not in self.data[key]:
            self.data[key].append(value)

    def inline(self, text, line, inside_link=False):
        chunks, pos = [], 0
        while True:
            match = _INLINE.search(text, pos)
            if not match:
                chunks.append(escape(text[pos:]))
                break
            chunks.append(escape(text[pos:match.start()]))
            pos = match.end()
            tok = match.group()
            if match.lastgroup == "code":
                chunks.append("<code>" + escape(tok[1:-1]) + "</code>")
            elif match.lastgroup == "bold":
                chunks.append("<strong>" + self.inline(tok[2:-2], line, inside_link)
                              + "</strong>")
            elif inside_link:
                self.error(line, "链接文字中不能嵌套其他链接或引用")
            elif match.lastgroup == "ref":
                ref = tok[1:-1]
                if ref[1] == "0":
                    self.error(line, f"无效的资料编号 {tok}")
                self.record("refs", ref)
                chunks.append(f'<a class="cite" href="#source/{ref}" '
                              f'data-ref="{ref}">{ref[1:]}</a>')
            else:
                # Support balanced parentheses in URLs, including article names.
                start, depth = pos, 1
                while depth and pos < len(text):
                    depth += (text[pos] == "(") - (text[pos] == ")")
                    pos += 1
                if depth:
                    self.error(line, "链接缺少右括号")
                href = text[start:pos-1]
                label = self.inline(tok[1:-2], line, inside_link=True)
                if href.startswith("#") and _SLUG.fullmatch(href[1:]):
                    self.record("links", href[1:])
                    chunks.append(f'<a href="#read/{href[1:]}">{label}</a>')
                elif _is_web_url(href):
                    chunks.append(f'<a href="{escape(href)}" target="_blank" '
                                  f'rel="noopener noreferrer">{label}</a>')
                else:
                    self.error(line, "链接目标应为 #章节标识 或有效的 HTTPS 网址")
        return "".join(chunks)

    def skip_blanks(self):
        while self.i < len(self.lines) and not self.lines[self.i].strip():
            self.i += 1

    def starts_table(self, i):
        s = self.lines[i].strip()
        return (s.startswith("|") or
                ("|" in s and i + 1 < len(self.lines) and
                 "|" in self.lines[i + 1] and
                 all(_DIVIDER.fullmatch(c) for c in _cells(self.lines[i + 1]))))

    def paragraph(self):
        parts = []
        while self.i < len(self.lines):
            s = self.lines[self.i].strip()
            if (not s or s.startswith((":::", "```", "#")) or
                    _list_type(s) or self.starts_table(self.i) or s.startswith((">", "!["))):
                break
            parts.append(self.inline(s, self.i))
            self.i += 1
        return "\n".join(parts)

    def heading(self):
        s = self.lines[self.i].strip()
        if not s.startswith("### ") or not s[4:].strip():
            self.error(self.i, "正文小标题需采用 ### 标题")
        title = self.inline(s[4:].strip(), self.i)
        hid = f"{self.slug}-h{len(self.data['topics']) + 1}"
        plain = unescape(re.sub(r"<[^>]+>", "", title))
        self.data["topics"].append({"id": hid, "title": plain})
        self.i += 1
        return f'<h3 id="{hid}">{title}</h3>'

    def code(self):
        start = self.i
        lang = self.lines[start].strip()[3:].strip()
        if lang and not re.fullmatch(r"[\w.+#-]+", lang):
            self.error(start, "代码块的语言名称不合法")
        self.i += 1
        while self.i < len(self.lines) and self.lines[self.i].strip() != "```":
            self.i += 1
        if self.i == len(self.lines):
            self.error(start, "代码块缺少结束标记")
        code = "\n".join(self.lines[start+1:self.i])
        self.i += 1
        attr = f' class="language-{lang}"' if lang else ""
        return f"<pre><code{attr}>{escape(code)}</code></pre>"

    def listing(self, kind):
        items = []
        while self.i < len(self.lines):
            s = self.lines[self.i].strip()
            if _list_type(s) != kind:
                break
            if kind == "tasks":
                mark, raw = _TASK.match(s).groups()
                text = self.inline(raw, self.i)
                # Persist progress through unrelated insertions and reordering.
                digest = hashlib.blake2s(raw.encode("utf-8"), digest_size=8).hexdigest()
                n = self.occurrences.get(digest, 0) + 1
                self.occurrences[digest] = n
                key = f"{self.slug}-{digest}-{n}"
                checked = " checked" if mark.lower() == "x" else ""
                items.append('<label class="check"><input type="checkbox" '
                             f'data-task="{key}"{checked}><span>{text}</span></label>')
                self.data["checks"] += 1
            else:
                text = self.inline(_BULLET.match(s).group(1), self.i)
                items.append(f"<li>{text}</li>")
            self.i += 1
        body = "".join(items)
        if kind == "tasks":
            return f'<div class="tasks">{body}</div>'
        return f"<{kind}>{body}</{kind}>"

    def table(self):
        start = self.i
        headers = _cells(self.lines[start])
        if start + 1 == len(self.lines) or not all(headers):
            self.error(start, "表格缺少列标题或分隔行")
        separators = _cells(self.lines[start + 1])
        if len(headers) != len(separators) or not all(_DIVIDER.fullmatch(c) for c in separators):
            self.error(start+1, "表格应有与列数相同的 --- 分隔行")
        head = "".join(f'<th scope="col">{self.inline(c, start)}</th>' for c in headers)
        rows = []
        self.i += 2
        while self.i < len(self.lines) and "|" in self.lines[self.i]:
            row = _cells(self.lines[self.i])
            if len(row) != len(headers):
                self.error(self.i, f"表格应有 {len(headers)} 列，实际为 {len(row)} 列")
            rows.append("<tr>" + "".join(f"<td>{self.inline(c, self.i)}</td>"
                                         for c in row) + "</tr>")
            self.i += 1
        if not rows:
            self.error(start, "表格需要至少一行数据")
        self.data["tables"] += 1
        return ('<div class="table-wrap"><table><thead><tr>' + head +
                "</tr></thead><tbody>" + "".join(rows) + "</tbody></table></div>")

    def flow(self, start, title, rows):
        if len(rows) < 2:
            self.error(start, "流程图至少需要两个阶段")
        items = []
        for i, row in rows:
            fields = _cells(row)
            if len(fields) != 2 or not all(fields):
                self.error(i, "流程图每行需填写 阶段名 | 说明")
            a, b = [self.inline(x, i) for x in fields]
            items.append(f"<li><b>{a}</b><span>{b}</span></li>")
        self.data["flows"] += 1
        return (f'<section class="diagram"><h4>{title}</h4><ol class="flow">' +
                "".join(items) + "</ol></section>")

    def calc(self, start, title, rows):
        if len(rows) < 2 or not rows[-1][1].startswith("="):
            self.error(start, "计算器需包含输入和最后一行 = 结果名称 | 公式")
        defaults, labels = {}, []
        for i, row in rows[:-1]:
            fields = _cells(row)
            if len(fields) not in (3, 4, 5) or not all(fields):
                self.error(i, "计算器输入需填写 变量名 | 中文名 | 默认值，可另加上限和步长")
            name, label, number = fields[:3]
            if (not re.fullmatch(r"[a-zA-Z][a-zA-Z0-9_]*", name) or
                    name in ("prototype", "constructor") or name in defaults):
                self.error(i, f"计算器变量名不合法或重复 {name}")
            if not _NUMBER.fullmatch(number) or not math.isfinite(float(number)):
                self.error(i, f"变量 {name} 的默认值应为非负有限数字")
            maximum = ""
            step = "any"
            if len(fields) >= 4:
                upper = fields[3]
                if not _NUMBER.fullmatch(upper) or not math.isfinite(float(upper)) or float(number) > float(upper):
                    self.error(i, "计算器上限应为有限非负数且不小于默认值")
                maximum = f' max="{upper}"'
            if len(fields) == 5:
                step = fields[4]
                if not _NUMBER.fullmatch(step) or not math.isfinite(float(step)) or float(step) <= 0:
                    self.error(i, "计算器步长应为有限正数")
                ratio = float(number) / float(step)
                if not math.isfinite(ratio) or not math.isclose(ratio, round(ratio), rel_tol=0, abs_tol=1e-8):
                    self.error(i, "默认值应为步长的整数倍")
            defaults[name] = float(number)
            labels.append(f'<label><span>{self.inline(label, i)}</span>'
                          f'<input type="number" min="0"{maximum} step="{step}" data-var="{name}" '
                          f'value="{number}"></label>')
        i, last = rows[-1]
        result = _cells(last[1:].strip())
        if len(result) != 2 or not all(result):
            self.error(i, "计算器最后一行需填写 = 结果名称 | 公式")
        try:
            program, value = _formula(result[1], defaults)
        except ValueError as error:
            self.error(i, str(error))
        rpn = escape(json.dumps(program, allow_nan=False))
        self.data["calculators"] += 1
        return (f'<div class="calc" data-rpn="{rpn}"><h4>{title}</h4>'
                '<div class="calc-fields">' + "".join(labels) + "</div>"
                f'<div class="result"><span>{self.inline(result[0], i)}</span>'
                f'<output>{value:.2f}</output></div>'
                '<button type="button" data-reset>还原示例</button></div>')

    def diagram(self, start, title, rows):
        subtype, _, name = title.partition(" ")
        if subtype not in ("chain", "timeline", "bars") or not name.strip() or len(rows) < 2:
            self.error(start, "diagram 需要 chain、timeline 或 bars，附标题和至少两行数据")
        pairs = []
        for i, row in rows:
            fields = _cells(row)
            if len(fields) != 2 or not all(fields):
                self.error(i, "图解每行需有 名称 | 说明或数字")
            left, right = fields
            if subtype == "bars" and (not _NUMBER.fullmatch(right) or not math.isfinite(float(right))):
                self.error(i, "柱形图值需为非负有限数")
            pairs.append((self.inline(left, i), self.inline(right, i)))
        self.data["diagrams"] += 1
        if subtype == "bars":
            peak = max(float(b) for _, b in pairs) or 1
            items = "".join(f'<li><b>{a}</b><i><em style="width:{float(b)/peak*100:.4f}%"></em></i><strong>{b}</strong></li>' for a,b in pairs)
        else:
            items = "".join(f'<li><b>{a}</b><span>{b}</span></li>' for a,b in pairs)
        return f'<figure class="plate {subtype}"><figcaption>{name}</figcaption><ol>{items}</ol></figure>'

    def picture(self, line):
        m = re.fullmatch(r"!\[([^\[\]]+)\]\[(km-[a-z0-9-]+)\]", line)
        if not m or m[2] not in self.media:
            self.error(self.i, "图片需要 ![图注][km-名称] 以及稿末相应的内嵌图片定义")
        alt, ident = escape(m[1]), m[2]
        self.i += 1
        self.record("images", ident)
        return (f'<figure class="picture"><button data-do="zoom" aria-label="放大图片 · {alt}">'
                f'<img alt="{alt}" loading="lazy"{_image_layout(self.media[ident])} src="{self.media[ident]}"></button>'
                f'<figcaption>{alt}</figcaption></figure>')

    def directive(self):
        start = self.i
        match = re.fullmatch(r":::(deep|case|tip|warn|flow|calc|diagram)\s+(.+)",
                             self.lines[start].strip())
        if not match:
            self.error(start, "未知的指令或缺少标题")
        kind, title = match.groups()
        title = self.inline(title, start)
        self.i += 1
        if kind in ("flow", "calc", "diagram"):
            rows = []
            while self.i < len(self.lines):
                row = self.lines[self.i].strip()
                if row == ":::":
                    break
                if row:
                    rows.append((self.i, row))
                self.i += 1
            else:
                self.error(start, f"{kind} 缺少结束行 :::")
            self.i += 1
            render = {"flow": self.flow, "calc": self.calc, "diagram": self.diagram}[kind]
            return render(start, title, rows)

        body = self.blocks(start)
        if not body:
            self.error(start, f"{kind} 内容不能为空")
        tag = "section" if kind == "deep" else "aside"
        if kind == "deep":
            self.data["deep"] += 1
        return f'<{tag} class="{kind}"><h4>{title}</h4>{body}</{tag}>'

    def blocks(self, start=None):
        blocks = []
        while self.i < len(self.lines):
            s = self.lines[self.i].strip()
            if not s:
                self.i += 1
                continue
            if s == ":::":
                if start is None:
                    self.error(self.i, "多余的结束行 :::")
                self.i += 1
                return "\n".join(blocks)
            if s.startswith(":::"):
                if start is not None:
                    self.error(self.i, "指令不能嵌套，请先用 ::: 结束上一块")
                block = self.directive()
            elif s.startswith("```"):
                block = self.code()
            elif s.startswith("!["):
                block = self.picture(s)
            elif s.startswith(">"):
                lines = []
                while self.i < len(self.lines) and self.lines[self.i].strip().startswith(">"):
                    lines.append(self.inline(self.lines[self.i].strip()[1:].strip(), self.i))
                    self.i += 1
                block = "<blockquote>" + "<br>".join(lines) + "</blockquote>"
            elif s.startswith("#### ") and s[5:].strip():
                block = "<h4>" + self.inline(s[5:].strip(), self.i) + "</h4>"
                self.i += 1
            elif s.startswith("#"):
                if start is not None:
                    self.error(self.i, "请将 ### 小标题放到指令块之外")
                block = self.heading()
            elif _list_type(s):
                block = self.listing(_list_type(s))
            elif self.starts_table(self.i):
                block = self.table()
            else:
                block = f"<p>{self.paragraph()}</p>"
            blocks.append(block)
        if start is not None:
            self.error(start, "指令块缺少结束行 :::")
        return "\n".join(blocks)

    def render(self):
        self.skip_blanks()
        summary = self.paragraph()
        if not summary:
            self.error(self.i, "首段应为本章概述")
        self.data["summary"] = summary
        self.data["body"] = self.blocks()
        if not self.data["body"]:
            self.error(0, "概述之后缺少正文")
        return self.data


def compile_chapter(slug: str, text: str, media=None) -> dict:
    """Return safe HTML fragments, plain-text topics, citations and block counts."""
    return _Chapter(slug, text, media).render()

