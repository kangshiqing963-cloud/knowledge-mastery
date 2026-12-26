#!/usr/bin/env python3
"""Maintain an inspectable book project. No network access or implicit overwrites."""
import argparse
import base64
import json
from pathlib import Path
import re
from collections import defaultdict

from build import SLUG, compile_book, read_sections, require, media_definitions, plain, volume

TARGET = {"compact": (10000, 20000), "pro": (30000, 50000), "full": (80000, 150000)}
BASE = ("intro.md", "terms.md", "sources.md")


def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("x", encoding="utf-8", newline="\n") as f:
        f.write(text)


def read(path):
    return path.read_text(encoding="utf-8-sig")


def order(folder):
    ids = read(folder / "order.txt").split()
    require(ids and all(re.fullmatch(SLUG, i) for i in ids), "order.txt 每行填一个小写章节标识")
    require(len(set(ids)) == len(ids), "order.txt 有重复章节")
    return ids


def split(md, folder):
    raw = read(md)
    compile_book(raw)
    _, _, _, chapters, termlines, reflines = read_sections(raw)
    rows = raw.splitlines(keepends=True)
    terms = termlines[0][0] - 2
    refs = reflines[0][0] - 2
    marks = [c["line"]-1 for c in chapters] + [terms, refs, len(rows)]
    folder.mkdir(parents=True, exist_ok=False)
    write(folder / "intro.md", "".join(rows[:marks[0]]))
    write(folder / "order.txt", "".join(c["id"] + "\n" for c in chapters))
    for i, c in enumerate(chapters):
        write(folder / "chapters" / (c["id"]+".md"), "".join(rows[marks[i]:marks[i+1]]))
    write(folder / "terms.md", "".join(rows[terms:refs]))
    rest = "".join(rows[refs:])
    media = media_definitions(reflines)[1]
    for key, url in media.items():
        match = re.search(r"(?m)^\[" + key + r"\]: .+$", rest)
        require(match, "图片定义应顶格书写")
        rest = rest[:match.start()] + "[" + key + "]: @" + key + rest[match.end():]
        mime, data = url.split(",", 1)
        name = key + "." + mime.split(";")[0].split("/")[1]
        path = folder / "media" / name
        path.parent.mkdir(exist_ok=True)
        path.write_bytes(base64.b64decode(data))
    write(folder / "sources.md", rest)


def assemble(folder):
    ids = order(folder)
    files = [folder / "intro.md"] + [folder/"chapters"/(i+".md") for i in ids] + [folder/n for n in BASE[1:]]
    chunks = []
    for f in files:
        text = read(f)
        if chunks and not chunks[-1].endswith("\n"):
            chunks.append("\n")
        chunks.append(text)
    raw = "".join(chunks)
    for key in re.findall(r"(?m)^\[(km-[a-z0-9-]+)\]: @\1$", raw):
        choices = [folder/"media"/(key+"."+ext) for ext in ("png", "webp", "jpeg", "jpg")]
        files = [f for f in choices if f.is_file() and not f.is_symlink()]
        require(len(files) == 1 and not (folder / "media").is_symlink(), f"请提供唯一的图片 media/{key}，不支持符号链接")
        pic = files[0]
        require(pic.stat().st_size < 12000000, "单张图请控制在 12 MB 内")
        typ = pic.suffix[1:].replace("jpg", "jpeg")
        encoded = base64.b64encode(pic.read_bytes()).decode("ascii")
        raw = re.sub(r"(?m)^\[" + key + r"\]: @" + key + "$", lambda _: f"[{key}]: data:image/{typ};base64,{encoded}", raw)
    book, _ = compile_book(raw)
    require(ids == [c["id"] for c in book["chapters"]], "实际章节顺序或标识与 order.txt 不符")
    return raw


def status(folder):
    report = {"missing": [], "drafted": [], "check_heading": [], "unlisted": []}
    ids = order(folder)
    for name in BASE:
        if not (folder/name).is_file():
            report["missing"].append(name)
    for key in ids:
        path = folder/"chapters"/(key+".md")
        if not path.is_file() or not read(path).strip():
            report["missing"].append(key)
            continue
        text = read(path).strip()
        if not text.splitlines()[0].endswith("{#"+key+"}"):
            report["check_heading"].append(key)
        report["drafted"].append({"id":key, "sections":len(re.findall(r"(?m)^### ",text)),
                                  "deep":":::deep " in text, "cited":bool(re.search(r"\[S\d+\]",text))})
    report["unlisted"] = sorted(p.name for p in (folder/"chapters").glob("*.md") if p.stem not in ids)
    return report


def audit(raw, tier):
    book, warnings = compile_book(raw)
    seen = defaultdict(set)
    chapters = []
    for c in book["chapters"]:
        name = c["title"]
        txt = plain(re.sub(r"(?s)<(pre|table|figure|h[34]|ol|ul)\b[^>]*>.*?</\1>", "", c["body"]))
        for p in txt.splitlines():
            key = "".join(p.split())
            if len(key) > 70:
                seen[key].add(c["id"])
        if len(c["refs"]) == 1:
            warnings.append(f"《{name}》仅一项来源，检查原文是否足以覆盖关键判断")
        if len(c["topics"]) < 3 and tier != "compact":
            warnings.append(f"《{name}》核对概念、机制、应用与例外的覆盖")
        if volume(txt) < 450:
            warnings.append(f"《{name}》去掉表格、代码、图示和列表后文字较少，复查是否过度依赖罗列")
        chapters.append({"id":c["id"], "size":c["size"], "sections":len(c["topics"]),
                         "sources":len(c["refs"]), "links":len(c["links"]), "prose":volume(txt)})
    lo, hi = TARGET[tier]
    if book["stats"]["size"] < lo:
        warnings.append("低于选定版本的建议规模，按读者问题查缺。不要填充重复材料")
    return {"tier":tier, "guide":[lo, hi], "actual":book["stats"], "review":warnings,
            "repeated":[{"opening":p[:32], "chapters":sorted(ids)} for p,ids in seen.items() if len(ids)>1],
            "chapters":chapters}


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    sub = cli.add_subparsers(dest="action", required=True)
    for cmd in ("split","join","status","audit"):
        p = sub.add_parser(cmd)
        p.add_argument("input", type=Path)
        if cmd in ("split","join"):
            p.add_argument("output", type=Path)
        if cmd == "audit":
            p.add_argument("--tier", choices=TARGET, default="pro")
    args = cli.parse_args()
    try:
        if args.action == "split":
            split(args.input,args.output)
        elif args.action == "join":
            require(args.output.suffix.lower() == ".md", "输出应为 .md")
            write(args.output, assemble(args.input))
        else:
            data = status(args.input) if args.action == "status" else audit(read(args.input),args.tier)
            print(json.dumps(data,ensure_ascii=False,indent=2))
    except (OSError,ValueError) as exc:
        cli.exit(2,f"项目处理失败　{exc}\n")


if __name__ == "__main__":
    main()
