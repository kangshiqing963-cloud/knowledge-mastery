"""Behavioral tests for the Knowledge Mastery chapter compiler."""

import html
import json
import unittest
from html.parser import HTMLParser

from markup import compile_chapter


def render(body):
    return compile_chapter("start", "概述。\n\n" + body)


class ParsedTags(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.tags = {}
        self.feed(source)
        self.close()

    def handle_starttag(self, tag, attrs):
        self.tags.setdefault(tag, []).append(dict(attrs))


class MarkupTests(unittest.TestCase):
    def test_outline_summary_and_deduplicated_navigation(self):
        page = compile_chapter("git-basics", """
**概述**。[S3]

### 先看 `git add`

见[演示](#stage)和[对照](#stage)。[S1][S3]

### 第二步
1. 提交
2. [查看](#review)
""")
        self.assertIn("<strong>概述</strong>", page["summary"])
        self.assertNotIn("概述", page["body"])
        self.assertEqual(page["refs"], ["S3", "S1"])
        self.assertEqual(page["links"], ["stage", "review"])
        self.assertEqual(page["topics"], [
            {"id": "git-basics-h1", "title": "先看 git add"},
            {"id": "git-basics-h2", "title": "第二步"},
        ])
        tags = ParsedTags(page["body"]).tags
        self.assertEqual(tags["a"][0]["href"], "#read/stage")
        self.assertEqual(tags["a"][2]["href"], "#source/S1")
        self.assertEqual(tags["a"][2]["data-ref"], "S1")
        self.assertEqual(len(tags["ol"]), 1)

    def test_plain_text_and_code_are_inert(self):
        page = render("""<img src="example">
- `[S23]`

```shell
[演示](#ignored)
<X> & [S2] </code>
:::
```""")
        self.assertEqual(page["refs"], [])
        self.assertEqual(page["links"], [])
        tags = ParsedTags(page["body"]).tags
        self.assertNotIn("img", tags)
        self.assertNotIn("x", tags)
        self.assertEqual(len(tags["code"]), 2)
        self.assertIn("<X> & [S2] </code>", html.unescape(page["body"]))

    def test_external_links(self):
        src = "[**资料**](https://example.org/book_(one)?lang=zh&v=1)"
        a = ParsedTags(render(src)["body"]).tags["a"][0]
        self.assertEqual(a["href"], "https://example.org/book_(one)?lang=zh&v=1")
        self.assertEqual(a["target"], "_blank")
        self.assertEqual(set(a["rel"].split()), {"noopener", "noreferrer"})

    def test_disallowed_links_fail_with_chapter_and_line(self):
        for href in ("javascript:void(0)", "file:///tmp/file", "//example.org",
                     "http://example.org", "https://", "#bad id", "https://a b"):
            with self.subTest(href=href), self.assertRaisesRegex(ValueError, "start 第 3 行"):
                render(f"[链接]({href})")

    def test_callouts_and_flow(self):
        page = render(""":::deep 为什么
- **实证**[S1]
- [延伸](#other)
:::

:::warn 注意
把证据标清。
:::

:::flow 判断方法
先看 | 读一下 **证据**
再查 | [参考](#next)
验证 | [S2]
:::""")
        tags = ParsedTags(page["body"]).tags
        self.assertEqual(page["deep"], 1)
        self.assertEqual(page["flows"], 1)
        self.assertEqual(page["links"], ["other", "next"])
        self.assertEqual(page["refs"], ["S1", "S2"])
        self.assertEqual(tags["section"][0]["class"], "deep")
        self.assertEqual(tags["aside"][0]["class"], "warn")
        self.assertEqual(tags["ol"][0]["class"], "flow")
        self.assertEqual(len(tags["b"]), 3)
        self.assertEqual(len(tags["span"]), 3)

    def test_task_keys_survive_reordering_and_repetition(self):
        def keys(s):
            doc = render(s)
            tags = ParsedTags(doc["body"]).tags
            self.assertEqual(len(tags["input"]), doc["checks"])
            return [i["data-task"] for i in tags["input"]]

        a = keys("- [ ] 甲\n- [ ] 乙\n- [ ] 甲")
        b = keys("- [ ] 丙\n- [X] 乙\n- [ ] 甲")
        self.assertEqual(len(set(a)), 3)
        self.assertEqual((a[0], a[1]), (b[2], b[1]))
        self.assertTrue(all(k.startswith("start-") for k in a))

    def test_pipe_tables(self):
        doc = render(r"""| **字段** | 值 |
| :--- | ---: |
| `a | b` | 一\|二 |
| [解释](#other) | [S9] |""")
        self.assertEqual(doc["tables"], 1)
        self.assertIn("<code>a | b</code>", doc["body"])
        self.assertIn("一|二", doc["body"])
        self.assertEqual(doc["refs"], ["S9"])
        self.assertEqual(doc["links"], ["other"])

    def test_invalid_blocks(self):
        for body in (":::foo 标题\n内容\n:::", ":::tip 缺少结束\n正文", ":::",
                     ":::deep 外层\n:::case 内层\n:::\n:::", "###", "```sh\n未结束",
                     "| A | B |\n| --- | --- |\n| x |", ":::flow 阶段\nA | B\n:::"):
            with self.subTest(body=body), self.assertRaisesRegex(ValueError, "章节 start"):
                render(body)

    def test_required_summary_and_chapter_id(self):
        for slug, text in (("Title!", "概述\n\n正文"), ("intro", ""),
                           ("intro", "### 没有概述"), ("intro", "没有正文")):
            with self.subTest(slug=slug), self.assertRaises(ValueError):
                compile_chapter(slug, text)


class CalculatorTests(unittest.TestCase):
    def calc(self, formula, fields="rent | 租金 | 3200\nfee | 费用 | 2000"):
        return render(f":::calc 签约金额\n{fields}\n= 合计 | {formula}\n:::")

    def test_postfix_data_and_initial_result(self):
        doc = self.calc("rent * (3 + 1) + fee")
        self.assertEqual(doc["calculators"], 1)
        tags = ParsedTags(doc["body"]).tags
        prog = next(d["data-rpn"] for d in tags["div"] if "data-rpn" in d)
        self.assertEqual(json.loads(prog), ["rent", 3, 1, "+", "*", "fee", "+"])
        self.assertEqual([t["data-var"] for t in tags["input"]], ["rent", "fee"])
        self.assertEqual(tags["input"][0]["min"], "0")
        self.assertIn("data-reset", tags["button"][0])
        self.assertIn("<output>14800.00</output>", doc["body"])

    def test_arithmetic(self):
        doc = self.calc("-(fee - rent) / 3 + 0.5")
        self.assertIn("<output>400.50</output>", doc["body"])

    def test_only_supported_expressions(self):
        for formula in ("rent / (fee - fee)", "rent / missing", "rent + fee ** 2",
                        "abs(rent - fee)", "rent + fee.real", "rent if fee else 0",
                        "rent // fee", "rent * fee + 1e900", "rent + fee % 2",
                        "rent + fee # comment", "rent", "rent + fee +"):
            with self.subTest(formula=formula), self.assertRaisesRegex(ValueError, "第 6 行"):
                self.calc(formula)

    def test_bad_defaults_and_duplicate_variables(self):
        for fields in ("rent | 月租 | -1", "rent | 月租 | NaN", "rent | 月租 | Infinity",
                       "rent | 月租 | 1\nrent | 押金 | 2", "rent! | 月租 | 5"):
            with self.subTest(fields=fields), self.assertRaises(ValueError):
                self.calc("rent", fields)


if __name__ == "__main__":
    unittest.main()

