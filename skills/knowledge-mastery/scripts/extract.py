#!/usr/bin/env python3
"""Recover the source from an unmodified KM book without opening it in a browser."""
import argparse
import json
from pathlib import Path
import re

DATA = re.compile(r'<script type="application/json" id="handbook">(.*?)</script>', re.S)


def extract(source):
    matches = DATA.findall(source)
    if len(matches) != 1:
        raise ValueError("未找到唯一的 Knowledge Mastery 手册数据")
    payload = json.loads(matches[0])
    if not isinstance(payload, dict) or not isinstance(payload.get("manuscript"), str):
        raise ValueError("手册内没有可用原稿")
    return payload["manuscript"]


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("html", type=Path)
    p.add_argument("markdown", type=Path)
    args = p.parse_args()
    try:
        if args.markdown.suffix.lower() != ".md":
            raise ValueError("请选择新的 .md 文件")
        result = extract(args.html.read_text(encoding="utf-8"))
        with args.markdown.open("x", encoding="utf-8", newline="") as out:
            out.write(result)
    except (OSError, ValueError) as exc:
        p.exit(2, f"未导出书稿　{exc}\n")


if __name__ == "__main__":
    main()

