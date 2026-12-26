# Git 与 GitHub

从一张咖啡馆菜单学会保存版本、对照改动、与同伴合并提案，最后判断一个公开项目能否拿来用。

<!-- km {"id":"git-github","kind":"learn","cover":"branches","audience":"零基础读者与初次参与协作的团队成员","groups":[["本地版本","where"],["分支与协作","branch"],["排错与开源","repair"]],"scope":"以虚构菜单演示版本管理。实操使用 macOS 或 Linux、Git 2.28 及以上版本，不联网。GitHub 评审为情景示例。"} -->

## 保存后，谁看得见 {#where}

一份菜单可以有四种状态。你保存了文件，Git 记录了版本，团队仓库收到了版本，同伴把版本合进了自己的工作区。四件事各有证据。先判断哪一步已经发生，就知道下一步该查什么。

### 一条消息里的三个问题

周五下午，店长发来消息，“燕麦奶加价我已经改过了，你那边怎么还是旧菜单？”你在共享群里翻了半天，找到了三个文件，名字分别叫“终稿”“终稿新”和“打印用”。文件名没有告诉你，哪份保留了同事昨天改过的营业时间。

换一种管理方式。把菜单、营业时间和说明放在一个项目里，每次定稿时，记下当时项目里有哪些文件、内容是什么、这次为何要改。Git 负责在自己的电脑里保存这样的版本记录，还能比较两次记录、合并不同人的工作。GitHub 可以在网上托管 Git 仓库，提供讨论、评审和自动检查等协作工具。[S1][S2]

:::flow 从你手里到同伴手里
保存 | 编辑器把改动写入本地文件
提交 | Git 把选好的内容记进本地历史
推送 | 团队仓库接受指定分支的更新
接收 | 同伴获取这次更新并整合到自己的分支
:::

这条路线描述的是直接共享一个分支的简化情形。团队若要求[先评审再合并](#review)，推送通常只把提案送到另一条分支，还要等它合入正式版。这个区别能解释为什么 GitHub 已经显示新提交，店长却依然看不到新菜单。

### 接到“没看到”时要问什么

| 问题 | 最有用的证据 | 证据的边界 |
| --- | --- | --- |
| 我到底存下了什么 | 在编辑器里重新打开磁盘文件 | 只知道工作文件的内容 |
| 哪个版本收进了加价说明 | 对照提交编号与当时的菜单 | 能定位本地记录，尚不知团队是否接收 |
| 大家看的是同一份吗 | 对照仓库、分支和具体提交 | 同名分支可以停在不同的版本 |

如果 GitHub 暂时打不开，你仍能在已有的本地仓库里提交、比较和阅读已有历史。若只在电脑上保存过，换一台电脑登录 GitHub 也不会凭空找回文件。一台断网的电脑最多能完成流程图里的哪一步？通常能完成前两步。如果共享仓库也在本机，甚至连推送都能做，[双人同步演习](#sync)会展示这个例外。[S2][S15]

:::deep 同一个菜单为什么能有两个版本号
Git 可以让两次提交引用相同的文件内容。一次提交还记录了作者、时间、说明和指向先前提交的关系。假如有人先把加价改错，随后又改回，最终菜单和最初菜单可以逐字相同，历史里却多了两次决定。想知道今天能否打印，只比较成品内容就行。想解释收银台昨天为何算错钱，就必须查它经过了哪些版本。[S3]
:::

## 给菜单留下第一份记录 {#start}

把演习放在新目录里，先确认操作位置，再创建一个仓库。第一次提交后，用 Git 读出刚保存的菜单。做到这一步，你已经拥有一份可追溯的本地记录，无需注册账号或连接网络。

### 先把实验和日常工作隔开

实操段落使用 Git 2.28 或更新版本，以及 macOS 或 Linux 的 Bash、Zsh。先在可写、独立于其他项目的文件夹打开终端。仅在这个窗口中按顺序做一次。遇到报错，先停下来核对目录和上一步的输出。若进入了分页阅读画面，按 `q` 退出。

```bash
git --version
lab=$(mktemp -d ./menu-lab.XXXXXXXX) && cd "$lab" && mkdir cafe && cd cafe
pwd
```

检查最后一行，路径应该以 `menu-lab.` 加一段随机字符、再接 `/cafe` 结尾。记下完整路径，稍后另开窗口时可以据此回来。以下步骤只在这个新建的 `cafe` 里继续。

```bash
git init -b main
git config --local user.name "Menu Learner"
git config --local user.email "learner@example.invalid"
git rev-parse --show-toplevel
```

`git init` 创建仓库的管理目录 `.git`，`-b main` 指定首个分支名。最后一行输出仓库根目录，应指向刚才的 `cafe`。两条 `--local` 命令把练习用署名写到这个仓库，其他项目的设置保持原样。提交署名回答谁写下了记录，登录和仓库权限另行管理。[S4][S5][S6]

### 从一份普通文件到可以点名的版本

```bash
printf '%s\n' '美式 18 元' '拿铁 24 元' > menu.txt
git status --short
git add -- menu.txt
git diff --cached
git commit -m "记录开店首日的两款饮品和价格"
git log -1 --oneline
git show HEAD:menu.txt
```

第一次看状态时，`?? menu.txt` 表示这个新文件还没有进入跟踪范围。执行 `add` 后，`diff --cached` 应显示两行带加号的饮品记录。第一次提交之前没有旧版本可比较，这时它会列出所有已暂存的内容。[S7][S8]

最后两条命令回答不同的问题。`log` 给出最近一次提交的简短编号和说明，`show` 直接从这个版本读出菜单。你应看到美式 18 元、拿铁 24 元。请看内容核对结果，每个人生成的编号通常不同。[S9][S10]

如果价格写对了，却忘了把新的营业时间选进来，提交仍可能成功。下一步要练的正是[分清已选和未选的改动](#stage)。

:::deep 为什么第一份记录常常最难整理
一个仓库可以同时装下不同用途的文件。菜单与面向店员的说明需要一起更新，放在同一仓库能保留当时的配套关系。临时导出的打印稿可以重新生成，顾客联系方式也不属于菜单项目。先逐个选择要收录的文件。`.gitignore` 能让 Git 忽略指定的未跟踪文件，已经进入跟踪范围的文件不会因此消失，早先提交的内容也会留在历史中。[S11]
:::

## 一份文件，两份改动 {#stage}

暂存区让你选择下一次要提交的内容。把“燕麦奶加价”暂存后又写了“周末试卖”，即使两句在同一个文件里，直接提交也只会收进前一句。学会比较三份内容，就能在提交前发现遗漏。

### 先预测，再看两次差异

店长已确认燕麦奶价格，周末试卖的饮品还在讨论。沿用前章的 `menu.txt`，这一次用两个大于号追加内容，保留原来的两行。

```bash
printf '%s\n' '换燕麦奶加 3 元' >> menu.txt
git add -- menu.txt
printf '%s\n' '周末试卖冷萃 22 元' >> menu.txt
git status --short
git diff -- menu.txt
git diff --cached -- menu.txt
```

状态里的 `MM menu.txt` 并非重复显示。正常、无冲突时，第一位描述暂存区相对上次提交的变化，第二位描述工作文件相对暂存区的变化。两边都发生过修改，所以两个位置都有 `M`。[S7]

| 想确认什么 | 查看方法 | 本次能看到的新增内容 |
| --- | --- | --- |
| 已经定过稿的版本 | `git show HEAD:menu.txt` | 只有原来的两款饮品 |
| 写了但还没选入的部分 | `git diff` | 周末试卖冷萃 |
| 下次普通提交会加什么 | `git diff --cached` | 换燕麦奶加价 |

`git add` 选中的是执行当时的具体内容。后续保存文件只会更新工作区。理解这一点，就能解释为什么有时 `git diff` 一片空白，接着运行 `git diff --cached` 却看到了很多改动。它们比较的两端不同。[S2][S8][S32]

### 只把确认过的那一行交出去

```bash
git commit -m "明确换燕麦奶的加价，方便收银核对"
git show HEAD:menu.txt
cat menu.txt
git status --short
```

Git 记住了前三行，磁盘文件仍有四行。状态中第二列出现 `M`，说明冷萃那行还在你手里。先留着这行，下一章会把它放进专门的试卖分支。

:::case 练习中多执行了一次 add 怎么办
若你已按上方步骤完成提交，跳过这段。若提交前误把冷萃也暂存了，先用 `git diff --cached` 确认。此时 `git restore --staged -- menu.txt` 会把这个文件的暂存内容调回当前提交，磁盘上的四行仍在。用编辑器暂时拿掉最后一行，保存后重新执行 `git add -- menu.txt`，再把冷萃写回磁盘。对照上表，确保两份差异分开了再提交。[S12]
:::

:::deep 为什么拆开提交比写长说明更有用
周末试卖结束后，只有冷萃需要下架。如果加价说明与冷萃一起进入一份提交，整笔撤销就会把仍有效的加价一起拿掉。把它们拆开，日后可以分别查依据、分别评审、分别撤销。划分一次提交的边界时，可以问自己一个问题。将来这两件事会因为同一个理由一起撤销吗？如果不会，值得分开处理。对照[撤销一次改动的练习](#repair)，就能看到这笔整理工作省在哪里。
:::

## 一条分支怎样变成正式版 {#branch}

分支名指向一份提交。先在新分支上收录冷萃，主菜单仍停在加价那一版。店长同意试卖后，让主分支前进到新版本。对照两个分支各自存下的内容，就能看懂合并改变了什么。

### 把草稿变成单独的提案

沿用[暂存练习](#stage)，确认工作文件比已经提交的菜单多出一行冷萃。接下来从当前提交创建 `weekend` 分支并切换过去。在这个例子里，新分支起点与原分支完全相同，未提交的冷萃草稿会跟过来。[S13]

```bash
git switch -c weekend
git diff -- menu.txt
git add -- menu.txt
git commit -m "周末试卖冷萃，价格定为 22 元"
git show main:menu.txt
git show weekend:menu.txt
git log --oneline --decorate --graph --all
```

两次 `show` 应相差一行。Git 用 `HEAD` 表示当前检出的位置，平常它指向你当前工作的分支。这里 `HEAD` 跟着 `weekend`，写下新的提交后，`weekend` 前进了，`main` 仍指着上一份提交。[S3]

:::warn 切换之前先看状态
分支主要帮你区分已经提交的历史。未提交的修改有时会跟着切换，有时会阻止切换，取决于目标版本是否会覆盖它们。看到 Git 提醒可能丢失修改，先读 `git status` 和两种 `diff`，保留自己需要的内容再继续。[S13]
:::

### 接收一个可以直接前进的版本

```bash
git switch main
cat menu.txt
git merge --ff-only weekend
cat menu.txt
git branch -v
```

第一次查看时还没有冷萃，第二次就有了。看两个分支名后面的简短编号，它们现在应当一致。由于 `main` 从分开以来没有其他提交，它可以沿现有历史直接前进到 `weekend`。这叫快进合并，不会额外产生一笔合并提交。[S14]

:::deep 快进被拒绝和内容冲突是两回事
假设店长先在 `main` 上新增了营业时间，同伴在 `weekend` 上新增冷萃。此时两条历史都前进了，`--ff-only` 会停下。即使一个人改菜单、另一个人改营业时间文件，根本没碰同一行，历史依然已经分叉。普通合并可能自动成功。若两人把同一个价格分别改成 20 元和 22 元，Git 还可能需要人决定保留哪一项。前者问历史能不能直达，后者问内容怎么协调。[S14]
:::

## 模拟两个人同步菜单 {#sync}

同伴成功推送后，你眼前的文件仍然可以是旧的。用同一台电脑里的三个目录扮演自己、共享仓库和同伴，亲眼看一次获取和合并之间的间隔。整段演习都不接触 GitHub 账号。

### 让三份仓库各司其职

先确认你还在练习用的 `cafe` 里，当前分支为 `main`，菜单已有四行，`git status --short` 没有输出。用 `git remote -v` 查看登记的远程地址，此时也应为空。若出现其他路径或网址，先停下核对仓库。

```bash
git init --bare -b main ../counter.git
git remote add origin ../counter.git
git remote -v
```

`counter.git` 是专门接收和提供版本的裸仓库，没有给人日常编辑的工作区。`origin` 只是你为它登记的名字。确认取回和推送地址都指向新建的 `../counter.git`，再运行下段。Git 允许把本机的另一个仓库当成远程端。[S4][S15][S16]

```bash
git push -u origin main
git clone -o origin ../counter.git ../partner
git -C ../partner config --local user.name "Menu Partner"
git -C ../partner config --local user.email "partner@example.invalid"
```

推送让共享仓库的 `main` 收到之前的提交，`-u` 还为本地分支登记以后跟踪的上游。`clone` 让同伴有了可单独编辑的仓库。`-C ../partner` 表示仅让这一条 Git 命令在同伴目录执行，你的终端仍留在 `cafe`。[S17][S18]

### 同伴加了一行，为什么你看不见

```bash
printf '%s\n' '周日 17 点后停售冷萃' >> ../partner/menu.txt
git -C ../partner add -- menu.txt
git -C ../partner commit -m "标明周日冷萃停售时间"
git -C ../partner push origin main
cat menu.txt
```

同伴的文件现在有五行。检查你的菜单，末行依旧只有试卖价格。接下来先获取更新，再对比两边这次差了什么。

```bash
git fetch origin
git log --oneline HEAD..origin/main
git diff HEAD origin/main -- menu.txt
cat menu.txt
```

`log` 应列出同伴刚刚写的那一笔提交，`diff` 会显示周日停售时间。可是 `cat` 仍然读出四行。`fetch` 把共享仓库的更新带回来了，你可以审查它，还没必要让它改写正在工作的菜单。[S9][S19]

```bash
git merge --ff-only origin/main
cat menu.txt
git status --short --branch
```

看到第五行后，你已经能解释[店长的开场问题](#where)。同伴确实成功推送了，你自己的 `main` 也要接收这份更新，双方才会读到相同的文件。

:::deep 区分三个看似相同的 main
`main` 是你在本地推动的分支。共享仓库也有自己的 `main`。`origin/main` 是你本机记下的远程跟踪分支，反映最近同步到的状态。如果同伴刚推送而你还没获取，本地显示“与上游一致”也可能是旧消息。`git pull` 将获取与整合串起来，整合方式受参数和配置影响。担心同伴改到了同一处时，把两步拆开更容易查清情况。[S15][S19][S20]
:::

## 从改菜单到发起评审 {#review}

当同伴需要先看改动再决定是否接受，可以在 GitHub 上用拉取请求集中展示理由、文件差异和检查结果。先看目标分支，再看改动分支，最后对着验收条件逐项核对。

### 先把需求写到可以验收

下面转到一个假设的 GitHub 团队场景。[同步演习](#sync)的练习仓库仍留在电脑上，无需上传。假定店员反馈“顾客周日傍晚仍然点了冷萃”。你可以在 Issue 里记录问题，附上菜单现状和验收条件。这样即便团队最终采用另一种改法，大家仍然知道要解决什么。[S21]

| 记录项 | 含糊的写法 | 方便同伴验证的写法 |
| --- | --- | --- |
| 现象 | 菜单有问题 | 周日 17 点后仍有人点冷萃 |
| 预期 | 改清楚 | 顾客选饮品时能看到冷萃的停售时间 |
| 范围 | 优化菜单 | 同步检查纸质版和手机菜单，其他价格保持原样 |

### 让评审者看到你实际改了什么

在真实团队仓库里，一种常见做法是从最新的主分支创建 `cold-brew-hours`，在这条分支提交并推送修改，再发起 Pull Request，简称 PR。创建时把准备接收变化的 `main` 选为 base，把带有新改动的 `cold-brew-hours` 选为 compare。若目标选反，页面展示的差异和计划改变的分支都会偏离你的意图。[S22][S23]

:::flow 评审一份提案
看理由 | Conversation 里核对投诉与目标
读差异 | Files changed 里查出每一处增删
查结果 | Checks 里看配置过的自动检查
做决定 | 留意见、要求修改或按规则合并
:::

假如自动检查只验证了价格格式，它能发现“价格缺单位”，却未必发现“纸质版写周六，手机端写周日”。读完变更后亲自按订单场景走一次，往往能补足这些遗漏。提案需要返工时，向同一来源分支追加提交，原有 PR 就能继续评审。[S23][S24]

:::deep 为什么合并后搜不到原来的提交编号
GitHub 的仓库可允许不同合并方式。普通合并可以保留分支上的提交并增加合并记录。压缩合并会把分散的修改整理成一个新提交。变基合并则逐个重新记录提交，产生新的编号。若同伴说“已经合入”，先读 PR 的合并记录，再查看目标分支上的菜单。只搜你原来的编号，在后两种情况下可能找不到。[S25]
:::

## 出错时，先找对那一层 {#repair}

撤掉暂存、纠正已提交的价格、处理推送拒绝，分别发生在不同的位置。先查当前分支、磁盘改动、已暂存内容和提交历史。若错误已经共享，补一笔清楚的修正通常更容易向同伴交代。

### 看状态，再选动作

| 你遇到的现象 | 第一件要查的事 | 下一步判断 |
| --- | --- | --- |
| 文件刚写完，差异却是空白 | 用 `git status --short` 查有无 `??` | 新文件可能尚未跟踪，也可能已经暂存 |
| 选错了文件，尚未提交 | 用 `git diff --cached` 查内容 | 已有提交时只取消该文件的暂存，保留工作文件 |
| 记得提交过，当前菜单却没变 | 用 `git log --all --decorate --oneline` 查分支 | 看提交是否留在另一条分支，别急着再写一遍 |
| 推送因远端领先而被拒绝 | 获取远端状态，比较两边各自独有的提交 | 查清同伴新增了什么，再按团队方式整合 |

最后一种情况可以在获取之后分别看 `HEAD..origin/main` 和 `origin/main..HEAD`。两个点右边的分支提供候选提交，左边排除已经包含的历史。若两个方向都有结果，双方都推进了。此时要保留彼此的工作，回到[快进与分叉](#branch)检查条件。[S9][S15]

### 演示一次可追溯的撤销

回到上文的 `cafe`。请先确认 `git status --short` 为空，`git log -1 --oneline` 显示“标明周日冷萃停售时间”，然后才运行下一段。这次我们故意添加一条与 22 元矛盾的价格，只在本地提交。

```bash
printf '%s\n' '冷萃特价 12 元' >> menu.txt
git add -- menu.txt
git commit -m "练习用，误加未获批准的特价"
git log -1 --oneline
git show HEAD:menu.txt
```

**确认最后一笔是你刚才的练习错误。** 若提交失败或最后一笔写的是其他内容，就不要继续。核对通过后，让 Git 新增一次方向相反的改动。[S26]

```bash
git revert --no-edit HEAD
git log -3 --oneline
git diff HEAD~2 HEAD -- menu.txt
cat menu.txt
```

历史里先后留下误加和撤销两笔记录。`HEAD~2` 从当前位置顺着第一条父提交关系回退两步，两版菜单相同，所以这次 `diff` 不应输出内容。再次查看文件，菜单仍有周日停售提醒，练习用特价已经消失。演习到这里结束，两笔新提交都只存在于你的 `cafe`。[S10][S26]

:::deep 撤销的边界
如果误加特价的提交同时改对了营业时间，整笔反向操作会把后者也带走。这时直接编辑并提交一次针对价格的修正更清楚。若错误涉及私密内容，后续撤销也不会抹掉原始记录。不要继续传播仓库，先按团队流程处理。回想[暂存时如何拆分修改](#stage)，一次只收录一个决定，能让未来的纠正范围更小。
:::

## 读懂一个陌生的公开项目 {#reuse}

看到一个值得收藏的 GitHub 项目，先弄清自己要阅读源码、运行某个版本、修改项目，还是对外分发。不同目标决定你要找的是说明、发行包、带历史的仓库副本，还是明确的许可条款。

### 用五分钟决定下一步

先读 README 的用途、适用环境和最小示例。假设项目号称“把文本菜单转换成打印版”。检查示例里的输入格式、输出格式和依赖，再挑一条你真正关心的需求，例如中文饮品名能否正常换行。找不到相应证据，就把它列为待验证项。收藏量不能回答这个问题。[S27]

| 你的目标 | 优先入口 | 得到什么 |
| --- | --- | --- |
| 只读某个版本的源码 | Download ZIP | 一份快照，不含完整历史 |
| 想知道某行为什么这样写 | Clone | 默认常规克隆能在本地查看项目历史 |
| 想使用作者发布的成品 | Releases | 版本说明和作者可能附上的发行文件 |
| 想向无写权限的项目贡献 | Fork 后建分支 | 在权限允许时有一份独立托管的副本，可向原项目提案 |

下载源码压缩包后找不到版本历史很正常。发布页里的源码包也可能需要自行构建。要复现一次测试结果，记下你检查的具体提交编号。分支名会前进，标签有时也能移动。记录版本比只收藏首页更可靠。[S18][S28][S29][S30]

### 公开可见和允许分发要分别查

假如你准备把菜单工具改名后交给客户，先找项目的 LICENSE，查看你准备使用的版本究竟允许哪些用途、要求保留哪些声明。样例照片、字体和附带的第三方组件还可能适用其他条款。如果没有找到明确授权，先把复制、修改后分发等用途记作待确认，向权利人核实。具体项目有争议时应另行寻求专业意见。[S31]

:::deep 给作者一条值得处理的反馈
把测试压缩到能复现问题的最小输入。假设中文菜单里只有“周末限定燕麦拿铁”这一行被截断，报告时写清项目版本、操作环境、预期换行和实际截断位置，附上只含虚构商品的样例。若知道如何修复，可以按项目的贡献指南把改动整理成[一份可评审的提案](#review)。先留下能让第二个人看到相同现象的证据，维护者才能判断修复是否有效。
:::

### 收藏项目时，顺手留下这份记录

- [ ] 写下一句话说明它能替我解决哪个问题。
- [ ] 记下仓库地址、查看日期和测试过的版本或提交编号。
- [ ] 找到适配我设备和系统的说明，标记尚未验证的条件。
- [ ] 区分我准备直接使用的发行文件和需要自行构建的源码。
- [ ] 若要对外复用，记录许可文件位置、适用范围和待确认的第三方材料。

## 术语表

- Git | 在本地记录项目版本、比较差异和整合历史的工具。 | where
- GitHub | 托管 Git 仓库并提供在线协作能力的平台。 | where
- 仓库 Repository | 保存项目历史和引用等信息的地方，普通仓库通常配有工作区。 | start
- 工作区 Working tree | 当前检出并可以直接编辑的那批项目文件。 | start
- 提交 Commit | 带有作者、说明、历史关系和项目快照引用的一条记录。 | start
- 暂存区 Index | 下一份普通提交准备采用的内容集合。 | stage
- 差异 Diff | 两种指定状态之间具体增加、删除或修改了什么。 | stage
- 分支 Branch | 指向某次提交、可以随工作推进而移动的名字。 | branch
- HEAD | 标识当前检出位置，通常指向正在工作的分支。 | branch
- 快进 Fast-forward | 沿已有历史向前移动分支，无需额外生成合并提交。 | branch
- 远程仓库 Remote | 可供当前仓库交换版本的另一个仓库，也可以在本机。 | sync
- 裸仓库 Bare repository | 只有版本管理所需数据、没有日常编辑工作区的仓库。 | sync
- origin | 常见的远程仓库别名，具体地址由本地配置确定。 | sync
- 推送 Push | 把本地提交发送给另一仓库并请求更新指定引用。 | sync
- 获取 Fetch | 获取远端记录并依照配置更新本地保存的远端状态。 | sync
- 拉取 Pull | 获取更新并尝试整合进当前分支。 | sync
- Issue | 用于描述、讨论和跟踪问题或计划的条目。 | review
- 拉取请求 Pull Request | 邀请他人审查一组改动并考虑合入目标分支的提案。 | review
- 撤销提交 Revert | 以新增提交的方式抵消某次已有提交的改动。 | repair
- 克隆 Clone | 把已有仓库复制成一份可在本地使用的仓库。 | reuse
- 派生仓库 Fork | 与上游保有关联、具有独立设置和权限的仓库副本。 | reuse
- 发行版 Release | 围绕某个版本标签整理的发布记录，可附带构建好的成品。 | reuse
- 许可证 License | 说明哪些使用方式获得授权，以及需要满足哪些条件的文件。 | reuse

## 参考资料

- [S1] Git 与 GitHub 的分工 | GitHub Docs | https://docs.github.com/en/get-started/start-your-journey/what-is-github | 2026-12-26
- [S2] 版本快照和三种状态 | Pro Git | https://git-scm.com/book/en/v2/Getting-Started-What-is-Git%3F | 2026-12-26
- [S3] 分支与提交之间的关系 | Pro Git | https://git-scm.com/book/en/v2/Git-Branching-Branches-in-a-Nutshell | 2026-12-26
- [S4] git init 的初始分支与裸仓库 | Git | https://git-scm.com/docs/git-init/2.28.0 | 2026-12-26
- [S5] git config 的作用域与署名 | Git | https://git-scm.com/docs/git-config | 2026-12-26
- [S6] git rev-parse 的工作区根目录 | Git | https://git-scm.com/docs/git-rev-parse | 2026-12-26
- [S7] git status 的双列简短格式 | Git | https://git-scm.com/docs/git-status | 2026-12-26
- [S8] git diff 的比较范围 | Git | https://git-scm.com/docs/git-diff | 2026-12-26
- [S9] git log 的历史范围 | Git | https://git-scm.com/docs/git-log | 2026-12-26
- [S10] 指定提交、父提交与路径的语法 | Git | https://git-scm.com/docs/gitrevisions | 2026-12-26
- [S11] 忽略规则对已跟踪文件的影响 | Git | https://git-scm.com/docs/gitignore | 2026-12-26
- [S12] git restore 的暂存目标 | Git | https://git-scm.com/docs/git-restore | 2026-12-26
- [S13] git switch 与本地改动 | Git | https://git-scm.com/docs/git-switch | 2026-12-26
- [S14] git merge 的快进条件 | Git | https://git-scm.com/docs/git-merge | 2026-12-26
- [S15] 本地和远程仓库的协作 | Pro Git | https://git-scm.com/book/en/v2/Git-Basics-Working-with-Remotes | 2026-12-26
- [S16] git remote 的名称与地址 | Git | https://git-scm.com/docs/git-remote | 2026-12-26
- [S17] git push 与上游关系 | Git | https://git-scm.com/docs/git-push | 2026-12-26
- [S18] git clone 的默认行为与可选参数 | Git | https://git-scm.com/docs/git-clone | 2026-12-26
- [S19] git fetch 与远程跟踪分支 | Git | https://git-scm.com/docs/git-fetch | 2026-12-26
- [S20] git pull 的获取与整合步骤 | Git | https://git-scm.com/docs/git-pull | 2026-12-26
- [S21] 用 Issue 记录和跟踪任务 | GitHub Docs | https://docs.github.com/en/issues/tracking-your-work-with-issues/learning-about-issues/about-issues | 2026-12-26
- [S22] GitHub 的分支协作流程 | GitHub Docs | https://docs.github.com/en/get-started/using-github/github-flow | 2026-12-26
- [S23] 选择目标分支与提案分支 | GitHub Docs | https://docs.github.com/en/pull-requests/how-tos/create-pull-requests/creating-a-pull-request | 2026-12-26
- [S24] PR 的变更、检查与讨论 | GitHub Docs | https://docs.github.com/en/pull-requests/reference/pull-requests | 2026-12-26
- [S25] GitHub 的三种合并方法 | GitHub Docs | https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/about-merge-methods-on-github | 2026-12-26
- [S26] git revert 的反向提交 | Git | https://git-scm.com/docs/git-revert | 2026-12-26
- [S27] README 的用途 | GitHub Docs | https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes | 2026-12-26
- [S28] 源码快照与归档版本的稳定性 | GitHub Docs | https://docs.github.com/en/repositories/working-with-files/using-files/downloading-source-code-archives | 2026-12-26
- [S29] 发行版本与标签 | GitHub Docs | https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases | 2026-12-26
- [S30] Fork 与上游仓库的关系 | GitHub Docs | https://docs.github.com/en/pull-requests/reference/forks | 2026-12-26
- [S31] 公开仓库的许可与用途 | GitHub Docs | https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository | 2026-12-26
- [S32] 同一文件中的已暂存和未暂存改动 | Pro Git | https://git-scm.com/book/en/v2/Git-Basics-Recording-Changes-to-the-Repository | 2026-12-26

