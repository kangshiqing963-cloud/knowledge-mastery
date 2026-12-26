"""End-to-end behavior of the chapter workspace and new editorial components."""
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from build import compile_book
from project import assemble, audit, order, split, status
from markup import compile_chapter
from test_book import SAMPLE


ROOT = Path(__file__).resolve().parents[1]


class ProjectTests(unittest.TestCase):
    def test_manuscripts_and_images_round_trip(self):
        with TemporaryDirectory() as tmp:
            for md in (ROOT / "examples").glob("*.md"):
                out = Path(tmp) / md.stem
                split(md, out)
                self.assertEqual(assemble(out), md.read_text(encoding="utf-8"))
                self.assertFalse(status(out)["missing"])
                if md.stem in ("used-car", "ai-guide"):
                    self.assertTrue(list((out / "media").glob("*.png")))

    def test_missing_draft_and_recovery(self):
        with TemporaryDirectory() as tmp:
            path = Path(tmp) / "book"
            split(ROOT / "examples" / "used-car.md", path)
            first_id = order(path)[0]
            first = path / "chapters" / (first_id + ".md")
            first.rename(path / "held.md")
            self.assertIn(first_id, status(path)["missing"])
            with self.assertRaises(FileNotFoundError):
                assemble(path)
            (path / "held.md").rename(first)
            self.assertFalse(status(path)["missing"])

    def test_documentation_heading_in_code(self):
        with TemporaryDirectory() as tmp:
            source = Path(tmp) / "sample.md"
            sample = SAMPLE.replace("## 这行在代码内 {#literal}", "## 术语表\n## 参考资料")
            source.write_text(sample, encoding="utf-8")
            split(source, Path(tmp)/"book")
            self.assertEqual(assemble(Path(tmp)/"book"), sample)

    def test_reject_unlisted_order_mismatch_or_traversal(self):
        with TemporaryDirectory() as tmp:
            out = Path(tmp)/"book"
            split(ROOT / "examples" / "used-car.md", out)
            first, second = order(out)[:2]
            for invalid in ["../bad", f"{first}\n{first}"]:
                (out/"order.txt").write_text(invalid, encoding="utf-8")
                with self.assertRaises(ValueError):
                    assemble(out)
            (out/"order.txt").write_text(first, encoding="utf-8")
            self.assertIn(second + ".md", status(out)["unlisted"])

    def test_no_external_media_or_silent_unused_data(self):
        image = "![标题][km-pic]\n\n"
        sample = SAMPLE.replace("### 证据", image+"### 证据")
        for raw in (sample, SAMPLE.replace("### 证据","![图](https://example.org/file.png)\n### 证据"),
                    sample+"\n[km-pic]: data:image/png;base64,YWJjZA==\n"):
            with self.assertRaises(ValueError):
                compile_book(raw)

    def test_notes_images_and_charts(self):
        c = compile_chapter("plot", "小结\n\n#### 附注\n> <script>内容</script>\n\n"
                           ":::diagram bars 数据\n甲 | 6\n乙 | 3\n:::\n")
        self.assertIn("width:50.0000%", c["body"])
        self.assertNotIn("<script>", c["body"])
        self.assertEqual(c["diagrams"], 1)
        self.assertIn("<blockquote>", c["body"])
        for data in ("甲 | -1\n乙 | 3","甲 | 1","甲 | abc\n乙 | 1"):
            with self.assertRaises(ValueError):
                compile_chapter("chart", "摘要\n\n:::diagram bars 例子\n"+data+"\n:::")

    def test_input_bounds(self):
        calc = "说明\n\n:::calc 剩余数\na | 已完成 | %s\n= 剩余 | 15 - a\n:::"
        html = compile_chapter("cost", calc % "7 | 15 | 1")["body"]
        self.assertIn('max="15"', html)
        self.assertIn('step="1"', html)
        for fields in ("16 | 15 | 1", "1.5 | 15 | 1", "2 | 15 | 0", "2 | x"):
            with self.assertRaises(ValueError):
                compile_chapter("cost", calc % fields)

    def test_report_distinguishes_length_from_verification(self):
        a = audit(SAMPLE,"full")
        self.assertLess(a["actual"]["size"], a["guide"][0])
        self.assertTrue(a["review"])
        self.assertEqual(len(a["chapters"]),1)

    def test_full_book_coverage(self):
        for name, tier in (("ai-guide","full"), ("used-car","pro")):
            raw = (ROOT/"examples"/(name+".md")).read_text(encoding="utf-8")
            report = audit(raw, tier)
            self.assertGreaterEqual(report["actual"]["size"], report["guide"][0])
            self.assertFalse(report["repeated"])
            self.assertTrue(all(c["links"] and c["sections"] >= 3 for c in report["chapters"]))
            self.assertTrue(all(c["sources"] for c in report["chapters"]))

