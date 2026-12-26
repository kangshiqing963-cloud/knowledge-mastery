#!/usr/bin/env python3
"""Compile one Knowledge Mastery manuscript to a portable, self-contained book."""
import argparse
import base64
import datetime as dt
import hashlib
from html import unescape
import json
import os
from pathlib import Path
import re
import sys
import tempfile
from urllib.parse import urlsplit

from markup import compile_chapter

ASSETS = Path(__file__).resolve().parent.parent / "assets"
SLUG = r"[a-z][a-z0-9]*(?:-[a-z0-9]+)*"
COVERS = ("branches", "city", "orbit", "layers", "network", "auto")
HEADER = re.compile(r"## (.+?)\s+\{#(" + SLUG + r")\}\s*$")
META = re.compile(r"<!-- km (.+) -->$")
VERSION = "0.3.0"


def require(condition, msg):
    if not condition:
        raise ValueError(msg)


def plain(html):
    return unescape(re.sub(r"<[^>]*>", " ", html)).strip()


def volume(text):
    """Chinese characters plus contiguous runs of letters/numbers, not a time log."""
    return len(re.findall(r"[\u3400-\u9fff]|[A-Za-z0-9]+|[^\W\d_]", text))


def parse_table(rows, kind):
    for num, line in rows:
        if not line.strip():
            continue
        parts = [x.strip() for x in line[2:].split("|")]
        require(line.startswith("- ") and len(parts) == (3 if kind == "terms" else 4)
                and all(parts), f"第 {num} 行的词条或资料格式有误")
        yield num, parts


def source(num, parts):
    key, publisher, url, checked = parts
    match = re.fullmatch(r"\[(S[1-9]\d*)\]\s+(.+)", key)
    require(match, f"第 {num} 行缺少 [S编号] 和标题")
    if url.startswith("local:"):
        key = url[6:].strip()
        require(bool(key) and not key.startswith(("/", "~", "..")) and "\\" not in key,
                f"第 {num} 行请用脱敏的材料名称和页码，不能填写本机路径")
    else:
        parsed = urlsplit(url)
        require(parsed.scheme == "https" and parsed.hostname and parsed.username is None
                and parsed.password is None and parsed.port != 0 and not re.search(r'[\s\\<>"]', url)
                and not any(ord(c) < 32 for c in url), f"第 {num} 行需使用公开 HTTPS 资料链接")
    require(re.fullmatch(r"\d{4}-\d{2}-\d{2}", checked), f"第 {num} 行核查日期应为 YYYY-MM-DD")
    try:
        dt.date.fromisoformat(checked)
    except ValueError as exc:
        raise ValueError(f"第 {num} 行核查日期无效") from exc

    return dict(id=match[1], title=match[2], publisher=publisher, url=url, checked=checked)


def read_sections(raw):
    """Keep line numbers for author feedback. Headings inside code are literal."""
    rows = raw.lstrip("\ufeff").splitlines()
    require(rows and rows[0].startswith("# ") and rows[0][2:].strip(), "首行需要 # 书名")
    title = rows[0][2:].strip()
    meta, intro, sections, terms, refs = {}, [], [], [], []
    current, fence = intro, False
    for num, rawline in enumerate(rows[1:], 2):
        s = rawline.strip()
        if s.startswith("```"):
            fence = not fence
        if fence:
            current.append((num, rawline))
            continue
        if current is intro and s.startswith("<!-- km"):
            md = META.fullmatch(s)
            require(md and not meta, f"第 {num} 行元数据需要单行 <!-- km {{...}} -->")
            meta = json.loads(md[1])
            require(isinstance(meta, dict), f"第 {num} 行元数据不是对象")
        elif s == "## 术语表":
            require(sections and current is sections[-1]["lines"], "术语表只能在所有章节之后出现一次")
            current = terms
        elif s == "## 参考资料":
            require(current is terms, "参考资料必须位于术语表之后")
            current = refs
        elif s.startswith("## "):
            m = HEADER.fullmatch(s)
            require(m and current is not terms and current is not refs, f"第 {num} 行应为 ## 章节名 {{#slug}}")
            current = []
            sections.append(dict(title=m[1], id=m[2], lines=current, line=num))
        elif s.startswith("# "):
            raise ValueError(f"第 {num} 行有额外的书名")
        else:
            current.append((num, rawline))
    require(not fence, "代码围栏未闭合")
    subtitle = " ".join(line.strip() for _, line in intro if line.strip())
    require(subtitle and sections and terms and refs, "请补齐副标题、正文、术语表和参考资料")
    return title, meta, subtitle, sections, terms, refs


MEDIA = re.compile(r"\[(km-[a-z0-9-]+)\]: (data:image/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+))")


def media_definitions(lines):
    refs, media = [], {}
    for n, row in lines:
        match = MEDIA.fullmatch(row.strip())
        if not match:
            refs.append((n, row))
            continue
        key, url, kind, data = match.groups()
        require(key not in media, f"第 {n} 行图片名重复")
        require(len(data) < 16_000_000, f"第 {n} 行单张图请控制在 12 MB 内")
        try:
            binary = base64.b64decode(data, validate=True)
        except ValueError:
            raise ValueError(f"第 {n} 行图片编码无效") from None
        signatures = {"png": binary.startswith(b"\x89PNG\r\n\x1a\n"),
                      "jpeg": binary.startswith(b"\xff\xd8\xff"),
                      "webp": binary.startswith(b"RIFF") and binary[8:12] == b"WEBP"}
        require(signatures[kind], f"第 {n} 行图片类型与数据不符")
        media[key] = url
    return refs, media


def compile_book(raw):
    title, meta, sub, sections, termlines, reflines = read_sections(raw)
    reflines, media = media_definitions(reflines)
    allowed = {"id", "kind", "cover", "audience", "groups", "scope"}
    require(set(meta) <= allowed, "未知元数据字段 " + ", ".join(sorted(set(meta)-allowed)))
    kind = meta.get("kind", "learn")
    cover = meta.get("cover", "city" if kind == "decide" else "layers")
    uid = meta.get("id", "book-" + hashlib.sha256(title.encode()).hexdigest()[:16])
    require(kind in ("learn", "decide") and cover in COVERS, "请检查 kind 或 cover")
    require(isinstance(uid, str) and re.fullmatch(SLUG, uid), "书籍 id 需要小写英文短名")
    for k in ("audience", "scope"):
        require(isinstance(meta.get(k, ""), str), f"{k} 应为纯文本")
    ids = [s["id"] for s in sections]
    require(len(ids) == len(set(ids)), "章节 slug 重复")
    groups = meta.get("groups", [["正文", ids[0]]])
    require(isinstance(groups, list) and groups and all(
        isinstance(pair, list) and len(pair) == 2 and isinstance(pair[0], str)
        and pair[0] and pair[1] in ids for pair in groups), "groups 应为 [[篇名, 起始章 slug], ...]")
    order = [ids.index(g[1]) for g in groups]
    require(order == sorted(set(order)) and order[0] == 0, "篇名应从第一章开始，按章节顺序排列")
    terms = [dict(name=t, meaning=d, chapter=c) for _, (t, d, c) in parse_table(termlines, "terms")]
    require(terms and len(terms) == len({t["name"].casefold() for t in terms}), "术语表为空或有重复词条")
    for t in terms:
        require(t["chapter"] in ids, f"术语 {t['name']} 指向未知章节 {t['chapter']}")
    refs = [source(n, p) for n, p in parse_table(reflines, "sources")]
    srcids = {r["id"] for r in refs}
    require(refs and len(refs) == len(srcids), "资料编号重复或资料为空")
    unique = {(r["url"], r["title"] if r["url"].startswith("local:") else "") for r in refs}
    require(len(refs) == len(unique), "资料 URL 重复，应复用同一编号")
    chapters, used, warnings = [], set(), []
    for item in refs:
        when = dt.date.fromisoformat(item["checked"])
        if when > dt.date.today() + dt.timedelta(days=1):
            warnings.append(f"{item['id']} 核查日在将来，检查本机时间与稿件日期")
    for sec in sections:
        slug, label = sec["id"], sec["title"]
        try:
            chapter = compile_chapter(slug, "\n".join(l for _, l in sec["lines"]).strip(), media)
        except ValueError as exc:
            raise ValueError(f"第 {sec['line']} 行起《{label}》 {exc}") from exc
        missing = set(chapter["refs"]) - srcids
        require(not missing, f"《{label}》有未定义引文 {sorted(missing)}")
        require(chapter["refs"], f"《{label}》缺少段落资料标记")
        require(chapter["deep"], f"《{label}》缺少深读内容")
        require(chapter["topics"], f"《{label}》缺少 ### 小节")
        require(set(chapter["links"]) <= set(ids), f"《{label}》有未知章节 {set(chapter['links'])-set(ids)}")
        used.update(chapter["refs"])
        chapter["id"] = slug
        chapter["title"] = label
        chapter["size"] = volume(plain(chapter["summary"] + chapter["body"]))
        if chapter["size"] < 700 or len(chapter["topics"]) < 2:
            warnings.append(f"《{label}》较短，检查是否缺少实例、操作或判断依据")
        if len(ids) > 2 and not chapter["links"]:
            warnings.append(f"《{label}》没有正文跨章链接，复查前置知识与后续应用")
        chapters.append(chapter)
    require(used == srcids, "存在未引用资料 " + ", ".join(sorted(srcids - used)))
    if kind == "decide" and not meta.get("scope"):
        warnings.append("生活指南应说明适用地区、时间和决策边界")
    illustrations = {key for c in chapters for key in c["images"]}
    require(illustrations == set(media), "稿末有未使用的图片")
    stats = {key: sum(c[key] for c in chapters)
             for key in ("size", "checks", "deep", "calculators", "flows", "tables", "diagrams")}
    stats.update(images=len(illustrations), topics=sum(len(c["topics"]) for c in chapters), chapters=len(chapters),
                 terms=len(terms), sources=len(refs))
    return dict(id=uid, title=title, subtitle=sub, chapters=chapters, sources=refs, terms=terms,
                groups=groups, cover=cover, kind=kind, audience=meta.get("audience", "通用读者"),
                scope=meta.get("scope", ""), stats=stats, version=VERSION), warnings


def render(book, raw):
    # Insert content exactly once. Never concatenate a manuscript into executable JS.
    payload = json.dumps({**book, "manuscript": raw}, ensure_ascii=False, separators=(",", ":"))
    payload = payload.replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026")
    elements = {"BOOK": payload, "NOTICE": (ASSETS.parent / "LICENSE").read_text(encoding="utf-8").strip()}
    for k, path in [("STYLE", "reader.css"), ("SCRIPT", "reader.js"), ("COVER", book["cover"] + ".svg")]:
        elements[k] = (ASSETS / path).read_text(encoding="utf-8")
    template = (ASSETS / "reader.html").read_text(encoding="utf-8")
    return re.sub(r"@@(BOOK|SCRIPT|STYLE|COVER|NOTICE)@@", lambda m: elements[m[1]], template)


def write_html(dest, content, replace):
    if dest.suffix.lower() != ".html":
        raise ValueError("输出文件名需要 .html 后缀")
    if dest.is_symlink() or (dest.exists() and not replace):
        raise ValueError("输出已存在或为符号链接。请改用新文件名，更新已有手册时使用 --replace")
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=dest.parent, delete=False) as tmp:
        temp_path = Path(tmp.name)
        tmp.write(content)
    try:
        if replace:
            os.replace(temp_path, dest)
        else:
            os.link(temp_path, dest)
    finally:
        temp_path.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="UTF-8 的 Knowledge Mastery Markdown 稿件")
    parser.add_argument("-o", "--output", type=Path, help="默认在稿件旁生成同名 HTML")
    parser.add_argument("--check", action="store_true", help="只验证结构，输出统计和待复查项")
    parser.add_argument("--replace", action="store_true", help="更新已存在的 HTML")
    args = parser.parse_args()
    try:
        raw = args.source.read_text(encoding="utf-8-sig")
        book, warnings = compile_book(raw)
        dest = args.output or args.source.with_suffix(".html")
        if not args.check:
            require(dest.resolve() != args.source.resolve(), "不可覆盖稿件")
            write_html(dest, render(book, raw), args.replace)
        print(json.dumps(dict(title=book["title"], stats=book["stats"], warnings=warnings,
                              output=None if args.check else str(dest)), ensure_ascii=False, indent=2))
    except (ValueError, OSError) as exc:
        parser.exit(2, f"未完成构建　{exc}\n")


if __name__ == "__main__":
    main()
