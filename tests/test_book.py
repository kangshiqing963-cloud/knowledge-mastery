"""Rebuild, verify, and round-trip the distributable examples without a network."""

from pathlib import Path
import tempfile
import unittest

from build import compile_book, render, write_html
from extract import extract

ROOT = Path(__file__).resolve().parents[1]
SAMPLE = """# 从句子到手册
<!-- km {"id":"sample","kind":"learn","groups":[["观察","observe"]]} -->

一份完全基于本地观察材料的独立书稿。

## 从哪里开始 {#observe}

先看记录，再判断原因。

### 证据
按时间比较两组结果。[S1]

```md
## 这行在代码内 {#literal}
```

:::deep 另一个解释
同一天还改变了光照。仅看前后两次数据不能区分影响。
:::

## 术语表
- 对照 | 其余条件尽量相同 | observe

## 参考资料
- [S1] 观察日记 | 记录人 | local:第二页 | 2020-03-01
"""


class BookTests(unittest.TestCase):
    def test_reader_attribution(self):
        book, _ = compile_book(SAMPLE)
        notice = (ROOT / "LICENSE").read_text(encoding="utf-8").strip()
        self.assertIn("MIT License", notice)
        self.assertIn(notice, render(book, SAMPLE))

    def test_compilation(self):
        book, _ = compile_book(SAMPLE)
        self.assertEqual(book["stats"]["chapters"], 1)
        self.assertEqual(book["chapters"][0]["topics"][0]["title"], "证据")
        self.assertEqual(book["sources"][0]["url"], "local:第二页")

    def test_examples_are_reproducible(self):
        books = sorted((ROOT / "examples").glob("*.md"))
        self.assertGreaterEqual(len(books), 2)
        for md in books:
            with self.subTest(file=md.name):
                raw = md.read_text(encoding="utf-8")
                book, _ = compile_book(raw)
                page = render(book, raw)
                self.assertEqual(page, md.with_suffix(".html").read_text(encoding="utf-8"))
                self.assertEqual(extract(page), raw)
                self.assertNotIn("<script src=", page)
                self.assertNotIn("<iframe", page)
                self.assertGreaterEqual(book["stats"]["chapters"], 5)
                if book["kind"] == "decide":
                    self.assertGreaterEqual(book["stats"]["calculators"], 1)

    def test_reject_invalid_source_or_structure(self):
        cases = [
            ("[S1] 观察", "[S2] 观察"),
            ("local:第二页", "http://example.org/insecure"),
            ("local:第二页", "local:/private/full/path"),
            ("local:第二页", "javascript:alert(1)"),
            ("2020-03-01", "2020-02-31"),
            ("先看记录", "[先看记录](#missing)"),
            ("| observe", "| nowhere"),
            (":::deep", ":::tip"),
            ("### 证据", "证据"),
            ('"observe"', '"nonexistent"'),
        ]
        for original, replacement in cases:
            with self.subTest(field=original):
                with self.assertRaises(ValueError):
                    compile_book(SAMPLE.replace(original, replacement))

    def test_duplicate_source(self):
        extra = "- [S2] 观察日记 | 记录人 | local:第二页 | 2020-03-01"
        with self.assertRaises(ValueError):
            compile_book(SAMPLE.replace("结果。[S1]", "结果。[S1][S2]") + extra)

    def test_page_data_is_inert_and_recoverable(self):
        payload = "</script><img src=x onerror=alert(1)> @@BOOK@@"
        raw = SAMPLE.replace("从句子到手册", payload)
        book, _ = compile_book(raw)
        html = render(book, raw)
        self.assertNotIn(payload, html)
        self.assertEqual(html.count("</script>"), 2)
        self.assertEqual(extract(html), raw)
        for invalid in ["<html>", html + html]:
            with self.assertRaises(ValueError):
                extract(invalid)

    def test_no_implicit_overwrite(self):
        with tempfile.TemporaryDirectory() as out:
            dest = Path(out) / "book.html"
            write_html(dest, "old", False)
            with self.assertRaises(ValueError):
                write_html(dest, "bad", False)
            self.assertEqual(dest.read_text(), "old")
            write_html(dest, "new", True)
            self.assertEqual(dest.read_text(), "new")
            with self.assertRaises(ValueError):
                write_html(dest.with_suffix(".md"), "x", True)


if __name__ == "__main__":
    unittest.main()

