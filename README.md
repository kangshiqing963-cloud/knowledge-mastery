# Knowledge Mastery · 万物知识全书

**输入一个主题，带走一本能持续修订的图文全书。**

[下载 Skill 安装包](https://github.com/kangshiqing963-cloud/knowledge-mastery/releases/download/v0.3.0/knowledge-mastery-skill-v0.3.0.zip) · [安装与移除](#安装与移除) · [查看发布说明](https://github.com/kangshiqing963-cloud/knowledge-mastery/releases/tag/v0.3.0)

AI 助手分篇调查原始资料，组织概念、人物、原理和真实应用。阅读器呈现紧凑的多级目录、可跳转的章节、资料与术语索引。读者得到一份离线单文件 HTML、一份可编辑 Markdown，也能把书拆回含独立图片的章节目录。

![AI完全自学手册的三栏总览、目录与篇章索引](docs/ai-guide.png)

## 先读样书

| 手册 | 试试这项操作 | 文件 |
| --- | --- | --- |
| **AI完全自学手册** · 10 篇 64 章 229 节 | 翻到第 36 章，读一次 MCP 会话。再打开第九篇的电商案例，调整退货单数看选品判断怎样变化。 | [下载 HTML](https://github.com/kangshiqing963-cloud/knowledge-mastery/releases/download/v0.3.0/ai-guide.html) · [原稿](examples/ai-guide.md) |
| **打工人的二手车购买避坑指南** · 10 篇 23 章 92 节 | 放大车身结构图。并排比较两种动力形式，重算三年持有支出，带着清单去看车。 | [下载 HTML](https://github.com/kangshiqing963-cloud/knowledge-mastery/releases/download/v0.3.0/used-car.html) · [原稿](examples/used-car.md) |
| Git 与 GitHub · 8 章 | 用咖啡馆菜单练习本地版本管理与协作。 | [下载 HTML](https://github.com/kangshiqing963-cloud/knowledge-mastery/releases/download/v0.3.0/git-and-github.html) · [原稿](examples/git-and-github.md) |
| 第一次在上海租房 · 6 章 | 对比预付月份与全年开销，核对入住和交还材料。 | [下载 HTML](https://github.com/kangshiqing963-cloud/knowledge-mastery/releases/download/v0.3.0/renting-in-shanghai.html) · [原稿](examples/renting-in-shanghai.md) |

在 GitHub 中下载原始 HTML 文件，用启用 JavaScript 的浏览器打开。浏览器只在你主动打开外部资料时访问原文。示例中的费用和业务数据属于教学演算，实际交易应按当地现行规则、合同与专业检测结果核实。涉及产品界面与版本的文档可从书内来源打开。仓库随附的插图由本项目绘制，未把第三方官方截图纳入 MIT 发行包。

![MCP 章节，含原始规范、技术架构和术语速查](docs/mcp.png)

## 选一种规模

| 规格 | 建议篇幅 | 适用任务 |
| --- | --- | --- |
| 精华版 | 1–2 万 | 查清核心判断，保留一个完整案例 |
| 专业版（默认） | 3–5 万 | 系统学习或做一项复杂决策 |
| 全书版 | 8–15 万 | 多个分支、发展背景、应用专题与参考索引 |

篇幅用汉字、英文词等近似计量，包含表格和例子。题目范围与可核验材料决定实际规模。长书适合分批完成，工具可报告缺章、已写章节和待核对处。研究依赖宿主助手、可访问的资料与上下文，生成时间和覆盖深度随任务变化。

## 用一句话开始

安装后，在 Codex 对话里输入下面任意一句。也可以只给一个主题，让助手从零基础读者的实际任务开始规划。

> 用 $knowledge-mastery 给我做一本普通人的 AI 使用手册。从把一份杂乱的会议记录整理成行动清单开始，讲清模型、上下文、CLI、MCP、Skill 和 Agent 分别解决什么问题。用同一个案例比较选择，标出要人工复核的环节。

> 用 $knowledge-mastery 帮第一次买二手车的我做一份杭州看车手册。预算 8 万，分开算买车当天和第一年要花的钱。核实本地要求，给我现场能用的核验清单。

> 用 $knowledge-mastery 更新我附上的租房手册。把第一章改成合租两个人分摊费用，保留原案例，分别演算中途有人退租的情况。只更新受影响的章节，另存新版。

### 安装与移除

需要能读取 Skill、写文件、运行 Python 3.9 或更高版本的 AI 助手。需要最新资料时，还要让助手能检索并阅读原文。单纯阅读成书只需启用 JavaScript 的现代浏览器。

1. 从源码找到 [skills/knowledge-mastery](skills/knowledge-mastery)，或解压单独的 Skill 包。要复制的文件夹里直接包含 `SKILL.md`、`assets`、`scripts` 等文件。
2. 在 Codex 中，可将该文件夹放到个人目录 `~/.agents/skills/knowledge-mastery`，或项目的 `.agents/skills/knowledge-mastery`。已有相同技能时先核对路径，保留一份即可。参见 [Codex 的 Skill 使用说明](https://learn.chatgpt.com/docs/build-skills)。
3. 新建对话，输入 `$knowledge-mastery`。若列表尚未刷新，重新打开客户端。移除时只需把这一整个文件夹移出技能目录。将成书保存在独立目录，升级或移除技能都不会影响它们。

其他客户端可以尝试导入标准 `SKILL.md` 文件夹。WorkBuddy、豆包、通义千问的导入方式和本机执行能力尚未实测。

## 同一本书，三种读法

- **全貌速览**　先看范围、读完要多久、目录和每章判断。标题下的小节可直接跳读。
- **系统阅读**　沿着一个案例看过程、对照表和结果。碰到生词可查词典，正文上标可追溯资料。
- **深度探索**　保留当前章节，展开推理、反例、例外条件和决策依据。所有核心章节在生成时就已写完。

系统阅读与深度探索都支持连续滚动。上下翻过章界时，章节高亮与本章导航自动跟随。用「继续阅读」回到上次的位置。拖动左栏边界可调整目录宽度。右栏支持小节定位和术语速查。点图片可查看原始尺寸，长表可选两行对照，计算工具集中提供本书算例。

按 `⌘ K` 或 `Ctrl K` 搜索。读到一半可以收藏、写笔记、勾选清单。需要继续查证时，点章末的「让 AI 继续研究本章」，把生成的问题和原稿交回助手。由你决定发送哪些信息，离线页面不会自行调用模型。

![上海租房手册，封面为街区地图，包含预算、签约、入住和退房](docs/renting-in-shanghai.png)

### 文件怎样保存

**HTML** 适合阅读、打印成 PDF 或分享。网页包含完整书稿，分享前检查正文、注释和资料定位中是否有隐私信息。**Markdown** 适合修改、长期留存、管理版本或交给 AI 续写。只有 HTML 时，也可从右上角菜单下载原稿。

进度、收藏、清单和笔记保存在当前浏览器可用的本地存储中。浏览器策略、清理数据、更换设备或移动文件都可能让记录不可用。请通过「导出个人阅读记录」单独备份。记录不会自动写回原稿或同步到其他设备。

## 如何保证内容有用

1. [研究与编辑](skills/knowledge-mastery/references/editorial.md) 规定先列出会影响选择的问题，再逐项追到原文，反查适用时间、地区、证据局限和例外。资料不够就明确留下缺口。
2. [稿件格式](skills/knowledge-mastery/references/manuscript.md) 规定摘要、正文、深读、术语、资料和跨章链接如何配合。按需使用流程图、比较表、清单和可重算的公式。
3. [交付检查](skills/knowledge-mastery/references/verification.md) 覆盖内容复核、抽读、窄屏显示、交互、计算与导出。编译器只检查格式、引用关系和部分计算。事实核查由助手和编辑完成，质量受资料可得性影响。

生活指南需按当地现行规则和本人情况复核。示例中的人物与费用为教学假设。此版本聚焦知识阅读与生活决策，3D 科学实验另行规划。

## 从源码构建

在仓库根目录运行以下命令。编译与还原只依赖 Python 标准库，均可离线执行。输入为符合上述稿件格式的 Markdown。

```sh
python3 -B skills/knowledge-mastery/scripts/build.py examples/git-and-github.md --check
python3 -B skills/knowledge-mastery/scripts/build.py examples/git-and-github.md -o dist/demo.html
python3 -B skills/knowledge-mastery/scripts/extract.py dist/demo.html dist/recovered.md
```

文件已存在时默认停止。修改源稿后，确认需要覆盖再给构建命令加 `--replace`。还原工具只读取内嵌书稿，不执行网页代码。

### 分章维护与中断恢复

下面是一次从单文件到工作目录再重建的往返操作。在仓库根目录运行。没有网络时仍可重建已写完的稿件。

```sh
python3 -B skills/knowledge-mastery/scripts/project.py split examples/ai-guide.md dist/ai
python3 -B skills/knowledge-mastery/scripts/project.py status dist/ai
python3 -B skills/knowledge-mastery/scripts/project.py join dist/ai dist/ai-revised.md
python3 -B skills/knowledge-mastery/scripts/project.py audit dist/ai-revised.md --tier full
python3 -B skills/knowledge-mastery/scripts/build.py dist/ai-revised.md
```

`order.txt` 控制顺序，`chapters/` 每章一个文件，`media/` 保存插图，`terms.md` 和 `sources.md` 分别是术语与参考资料。编译后的 HTML 和合并版 Markdown 均保留内嵌图片。把目录和新增资料交给安装了 Skill 的助手，可从缺失处继续，或只更新受影响的章节。重新启动助手后不会自动在后台运行。

[分章工程与图文规范](skills/knowledge-mastery/references/project.md) 说明如何自行编排、添加图片、生成时间轴和对比图。`audit` 用于发现章节体量异常、跨章重复长段、来源单薄等编辑问题。它不能判断引用是否真实支持论点。


### 测试与贡献

- 运行 `python3 -B verify.py` 检查编译、公式、资料标记、输出保护、章节拆分、图片与示例还原。
- 要在自己的仓库启用 GitHub Actions，可将[测试工作流模板](docs/verify.yml)复制到 `.github/workflows/verify.yml`。启用后，每次推送和提交拉取请求都会在 Python 3.9 和 3.13 下执行离线测试。
- 可选浏览器测试需要 Node.js、Chrome 和 `playwright-core`。在本地开发副本运行 `npm install --no-save --ignore-scripts --package-lock=false playwright-core@1.55.0`，再运行 `node tests/browser.cjs`。可用 `CHROME_BIN` 指定 Chrome 路径。
- 修改阅读器、编译器或示例稿后，重新生成四份示例 HTML，并运行测试。欢迎提交能复现的问题、明确的资料勘误和带测试的改进。请剔除私有资料、个人阅读记录和本机路径。

## 许可

[MIT](LICENSE) · Copyright (c) 2026 Knowledge Mastery contributors

允许商用、修改和再分发，分发副本或实质性部分时请保留版权与许可声明。构建器会把阅读器的许可声明写入 HTML 源码。你自己的书稿可以独立选择授权方式。引用的外部资料仍遵循各自的许可。
