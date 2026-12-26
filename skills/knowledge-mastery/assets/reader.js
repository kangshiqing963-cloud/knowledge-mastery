(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const esc = (x) =>
    String(x).replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  const book = JSON.parse($("handbook").textContent);
  const chapters = book.chapters,
    num = (n) => String(n + 1).padStart(2, "0");
  const paths = {
    home: "M3 9l9-6 9 6v12H3z M9 21v-8h6v8",
    book: "M3 4q6-1 9 2 3-3 9-2v16q-6-1-9 2-3-3-9-2zM12 6v16",
    grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
    panel: "M3 4h18v16H3zM9 4v16",
    search: "M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0M16 16l5 5",
    arrow: "M4 12h16m-7-7 7 7-7 7",
    right: "M9 5l7 7-7 7",
    close: "M5 5l14 14M19 5 5 19",
    check: "M4 12l5 5L20 6",
    down: "M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5",
    tag: "M6 3h12v18l-6-4-6 4z",
    note: "M5 3h14v18H5zM9 8h6m-6 4h6m-6 4h3",
    source: "M9 15l6-6m-8 3-2 2a4 4 0 0 0 5 6l3-3M11 7l3-3a4 4 0 1 1 6 5l-3 3",
    notebook: "M5 3h15v18H5zM3 7h4m-4 5h4m-4 5h4M11 8h5m-5 4h4",
    print: "M6 9V3h12v6M6 18H3V9h18v9h-3M6 14h12v8H6zM17 11h1",
    moon: "M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12z",
    sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1 1m14 14 1 1M4 20l1-1M19 5l1-1",
    more: "M5 12h.1m6.9 0h.1m6.9 0h.1",
    top: "M5 10l7-7 7 7M12 3v18",
  };
  const icon = (name, size = 18, fill = false) =>
    `<svg aria-hidden="true" viewBox="0 0 24 24" width="${size}" height="${size}" fill="${fill ? "currentColor" : "none"}" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="${name === "more" ? 3.2 : 1.7}"><path d="${paths[name]}"/></svg>`;
  all("[data-icon]").forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
  document.title = book.title + " · Knowledge Mastery";
  document.body.dataset.art = book.cover;
  $("crumb").textContent = book.title;
  if (!/Mac|iPhone|iPad/.test(navigator.platform)) document.querySelector("kbd").textContent = "Ctrl K";

  const storeKey = "km:1:" + book.id;
  const defaults = {
    dark: false,
    font: 16,
    width: 270,
    mode: "read",
    last: chapters[0].id,
    notes: {},
    saved: {},
    done: {},
    tasks: {},
    positions: {},
  };
  let prefs = { ...defaults },
    cacheOK = true;
  function noStorage() {
    cacheOK = false;
    $("saveHint").textContent = "记录仅本次有效，请导出";
  }
  try {
    const fromDisk = JSON.parse(localStorage.getItem(storeKey) || "{}");
    for (const [k, v] of Object.entries(fromDisk)) {
      if (Object.prototype.hasOwnProperty.call(defaults, k) && v !== null && typeof v === typeof defaults[k])
        prefs[k] = v;
    }
  } catch {
    noStorage();
  }
  const valid = (id) => chapters.some((c) => c.id === id);
  if (!valid(prefs.last)) prefs.last = chapters[0].id;
  if (prefs.mode !== "deep") prefs.mode = "read";
  let route,
    timer,
    scrollTimer,
    resumed = false;
  const minute = (n) => Math.max(1, Math.ceil(n / 340));
  const src = (id) => book.sources.find((s) => s.id === id);
  const ch = (id) => chapters.find((c) => c.id === id);
  const finished = () => chapters.filter((c) => prefs.done[c.id]).length;
  function persist() {
    if (cacheOK)
      try {
        localStorage.setItem(storeKey, JSON.stringify(prefs));
      } catch {
        noStorage();
      }
  }
  function flash(txt) {
    $("toast").textContent = txt;
    $("toast").classList.add("visible");
    clearTimeout(timer);
    timer = setTimeout(() => $("toast").classList.remove("visible"), 2300);
  }
  function appearance() {
    document.body.toggleAttribute("data-dark", !!prefs.dark);
    $("theme").innerHTML = icon(prefs.dark ? "sun" : "moon");
    prefs.font = Math.max(14, Math.min(22, prefs.font));
    setWidth(prefs.width);
    $("fontVal").textContent = prefs.font;
    document.documentElement.style.setProperty("--fs", prefs.font + "px");
  }
  function go(hash) {
    if (location.hash === hash) draw();
    else location.hash = hash;
  }
  const chapterPath = (id, topic = "", mode = prefs.mode) =>
    "#" + mode + "/" + id + (topic ? "/" + topic : "");
  function drawer(show) {
    const mobile = innerWidth <= 980;
    document.body.classList.toggle("drawer", mobile && show);
    $("shade").hidden = !(show && mobile);
    if (!mobile) {
      document.body.classList.toggle("compact", !show);
      keepPlace();
    }
    $("sidebutton").setAttribute("aria-expanded", String(show));
  }
  function setWidth(v) {
    prefs.width = Math.round(Math.min(392, Math.max(232, v)));
    document.documentElement.style.setProperty("--sw", prefs.width + "px");
    $("resizer").setAttribute("aria-valuenow", String(prefs.width));
  }
  $("resizer").onpointerdown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    document.body.classList.add("dragging");
  };
  $("resizer").onpointermove = (e) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      setWidth(e.clientX);
      keepPlace();
    }
  };
  $("resizer").onlostpointercapture = () => {
    document.body.classList.remove("dragging");
    persist();
  };
  $("resizer").onkeydown = (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      setWidth(prefs.width + (e.key === "ArrowRight" ? 10 : -10));
      keepPlace();
      persist();
    }
  };
  function foldLabel() {
    document.querySelector('[data-do="fold"]').textContent = document.querySelector(
      "#outline details:not([open])",
    )
      ? "全部展开"
      : "全部收起";
  }
  $("outline").addEventListener("toggle", foldLabel, true);
  function groupFor(c) {
    const i = chapters.indexOf(c);
    return book.groups.filter(([, id]) => chapters.indexOf(ch(id)) <= i).pop();
  }
  function sideIndex() {
    const c = route.chapter,
      target = $("right");
    const jump = (id, label, n) =>
      `<button data-do="jump" data-anchor="${id}"><i>${num(n)}</i><span>${esc(label)}</span></button>`;
    const groupLinks = book.groups
      .map(([name, id], i) => ($("part-" + id) ? jump("part-" + id, name, i) : ""))
      .join("");
    let markup = "";
    if (c) {
      const ids = [
        ...new Set(c.links.concat(chapters.filter((x) => x.links.includes(c.id)).map((x) => x.id))),
      ].filter((x) => x !== c.id);
      markup = `<h4>本章导航</h4>${c.topics.map((t, i) => jump(t.id, t.title, i)).join("")}`;
      const names = book.terms.filter((t) => t.chapter === c.id);
      if (names.length)
        markup += `<h4>术语速查</h4><div class="pills">${names.map((t) => `<button data-do="define" data-key="${book.terms.indexOf(t)}">${esc(t.name)}</button>`).join("")}</div>`;
      if (ids.length)
        markup +=
          "<h4>关联章节</h4>" +
          ids
            .slice(0, 5)
            .map((id) => `<a href="${chapterPath(id)}">${esc(ch(id).title)} ↗</a>`)
            .join("");
      markup += `<h4>原始资料 · ${c.refs.length}</h4>${c.refs
        .slice(0, 5)
        .map(
          (id) =>
            `<a href="#source/${id}" data-ref="${id}"><i>${id}</i><span>${esc(src(id).title)}</span></a>`,
        )
        .join("")}<button class="link" data-do="refs">查看全部出处 →</button>`;
    } else if (route.page === "tools") {
      markup =
        "<h4>工具导航</h4>" +
        chapters
          .filter((c) => c.calculators)
          .map((c, i) => jump("tool-" + c.id, c.title, i))
          .join("");
    } else if (groupLinks) {
      const s = book.stats;
      markup = "<h4>分篇索引</h4>" + groupLinks;
      if (route.page === "overview")
        markup += `<h4>查阅与实践</h4><a href="#terms">术语词典 <em>${s.terms}</em></a><a href="#sources">原始资料 <em>${s.sources}</em></a>${s.calculators ? `<a href="#tools">计算工具 <em>${s.calculators}</em></a>` : ""}${s.checks ? `<a href="#tasks">核对清单 <em>${s.checks}</em></a>` : ""}<h4>离线使用</h4><button data-do="md">${icon("down", 15)}下载 Markdown</button><button data-do="print">${icon("print", 15)}打印或保存 PDF</button>`;
    } else {
      markup =
        "<h4>继续阅读</h4>" +
        chapters
          .filter((c) => (route.page === "tasks" ? c.checks : prefs.saved[c.id] || prefs.notes[c.id]))
          .map((c) => `<a href="${chapterPath(c.id)}">${esc(c.title)}</a>`)
          .join("") +
        '<a href="#overview">全书总览 →</a>';
    }
    target.innerHTML = markup;
    target.scrollTop = 0;
    spy();
  }
  function spy() {
    const links = all("#right [data-anchor]");
    let active = links[0];
    for (const item of links) if ($(item.dataset.anchor)?.getBoundingClientRect().top <= 110) active = item;
    if (links.length && innerHeight + scrollY >= document.documentElement.scrollHeight - 2 && scrollY > 0)
      active = links.at(-1);
    for (const item of links) item.classList.toggle("here", item === active);
  }

  function navigation() {
    const saved = chapters.filter((c) => prefs.saved[c.id] || prefs.notes[c.id]);
    const categories = [
      ["overview", "grid", "全书总览", book.groups.length + " 篇"],
      ...(book.stats.calculators ? [["tools", "panel", "计算工具", book.stats.calculators]] : []),
      ["terms", "book", "术语词典", book.terms.length],
      ["sources", "source", "参考资料", book.sources.length],
      ...(book.stats.checks ? [["tasks", "check", "随身清单", book.stats.checks]] : []),
      ["saved", "tag", "收藏与笔记", saved.length],
    ];
    $("links").innerHTML = categories
      .map(
        ([id, ic, label, n]) =>
          `<a class="navrow ${route.page === id ? "active" : ""}" href="#${id}">${icon(ic, 17)} ${label}<span class="num">${n}</span></a>`,
      )
      .join("");
    const before = $("outline").scrollTop;
    const collapsed = all("#outline details:not([open])").map((d) => d.dataset.start);
    $("outline").innerHTML = book.groups
      .map(([name, first], i) => {
        const a = chapters.indexOf(ch(first)),
          b = i + 1 < book.groups.length ? chapters.indexOf(ch(book.groups[i + 1][1])) : chapters.length;
        const part = chapters.slice(a, b);
        return (
          `<details data-start="${first}" ${!collapsed.includes(first) || part.includes(route.chapter) ? "open" : ""}><summary><span><i>${num(i)}</i>${esc(name)}</span>${icon("right", 14)}</summary>` +
          part
            .map(
              (c, j) =>
                `<a href="${chapterPath(c.id)}" class="navrow ${route.chapter === c ? "active" : ""}"><span class="index">${i + 1}.${j + 1}</span>${esc(c.title)}${prefs.done[c.id] ? icon("check", 15) : ""}</a>` +
                (route.chapter === c
                  ? `<div class="subtoc">${c.topics.map((t) => `<a href="${chapterPath(c.id, t.id)}">${esc(t.title)}</a>`).join("")}</div>`
                  : ""),
            )
            .join("") +
          "</details>"
        );
      })
      .join("");
    $("outline").scrollTop = before;
    foldLabel();
    let active = $("outline").querySelector(".active");
    if (active) {
      let r = active.getBoundingClientRect(),
        b = $("outline").getBoundingClientRect();
      if (r.top < b.top || r.bottom > b.bottom) $("outline").scrollTop += r.top - b.top - 30;
    }
    $("progress").textContent = finished() + " / " + chapters.length + " 章";
    document.querySelector(".track div").style.width = (finished() / chapters.length) * 100 + "%";
    all("[data-mode]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === route.page)));
  }
  function overview() {
    const s = book.stats,
      next = ch(prefs.last);
    const groups = new Map(book.groups.map(([a, b]) => [b, a]));
    const started = prefs.positions[next.id] !== undefined || finished() > 0;
    const items = chapters
      .map(
        (c, i) =>
          (groups.has(c.id)
            ? `<div class="groupTitle" id="part-${c.id}"><span>第 ${num([...groups.keys()].indexOf(c.id))} 篇</span>${esc(groups.get(c.id))}</div>`
            : "") +
          `<div class="entry"><span class="chapNo">${num(i)}</span><div>
 <a href="${chapterPath(c.id)}" class="chapTitle"><h3>${esc(c.title)}</h3><span class="small">${prefs.done[c.id] ? "已读" : minute(c.size) + " 分钟"} ${icon("arrow", 16)}</span></a>
 <p>${c.summary}</p><div class="chaplinks">${c.topics.map((t) => `<a href="${chapterPath(c.id, t.id)}">${esc(t.title)}</a>`).join("")}</div></div></div>`,
      )
      .join("");
    return `<section class="hero"><div>
 <div class="eyebrow">${book.kind === "learn" ? "专业知识全书" : "生活决策指南"}　/　${esc(book.audience)}</div>
 <h1>${esc(book.title)}</h1><p>${esc(book.subtitle)}</p>
 <div class="heroStats"><span><b>${book.groups.length}</b> 篇</span><i></i><span><b>${s.chapters}</b> 章</span><i></i><span><b>${s.topics}</b> 节</span><i></i>
 <a href="#terms"><b>${s.terms}</b> 个术语</a><i></i><a href="#sources"><b>${s.sources}</b> 份资料</a><i></i><span>约 <b>${minute(s.size)}</b> 分钟</span></div>
 <div class="row"><button class="pill" data-do="begin">${started ? "继续阅读 · " + num(chapters.indexOf(next)) : "开始阅读"} ${icon("arrow", 17)}</button>
 <button class="link" data-do="guide">如何使用本书 ${icon("right", 14)}</button></div>
 </div>${$("art").innerHTML.replace("<svg ", '<svg class="art" ')}</section>
 ${book.scope ? `<p class="scope">${esc(book.scope)}</p>` : ""}
 <div class="between sectionHead"><h2>章节导览</h2><div class="row viewSwitch"><button data-do="density" data-level="long" aria-pressed="true">提要</button><button data-do="density" data-level="short" aria-pressed="false">目录</button></div></div>
 ${items}`;
  }
  function markTools(c) {
    const saved = !!prefs.saved[c.id],
      done = !!prefs.done[c.id];
    return `<div class="row"><button class="link" data-do="bookmark" aria-pressed="${saved}">${icon("tag", 17, saved)}${saved ? "已收藏" : "收藏本章"}</button><button class="link" data-do="note">${icon("note", 17)}${prefs.notes[c.id] ? "编辑笔记" : "记笔记"}</button></div>
 <button class="pill" data-do="done" aria-pressed="${done}">${icon("check", 16)}${done ? "已读完 · 撤销" : "标为已读"}</button>`;
  }
  function article(c, full) {
    const i = chapters.indexOf(c);
    return `<article class="article ${full ? "full" : ""}" data-chapter="${c.id}" data-ordinal="${i}" aria-label="第 ${num(i)} 章 ${esc(c.title)}">
 <div class="between"><a href="#overview" class="eyebrow">${esc(groupFor(c)[0])}　/　第 ${num(i)} 章</a><div class="row">
 <button class="icon" data-do="note" aria-label="记笔记" title="记笔记">${icon("note", 19)}</button>
 <button class="icon" data-do="bookmark" aria-label="收藏本章" title="收藏本章"></button></div></div>
 <h1>${esc(c.title)}</h1>
 <div class="meta"><span>${c.topics.length} 节</span><span>全章约 ${minute(c.size)} 分钟</span><button class="link" data-do="refs">${c.refs.length} 份资料</button><button class="link" data-do="terms">本章术语</button></div>
 <div class="lead">${c.summary}</div>${c.body}
 <div class="expandBox"><button data-do="expand" class="link">让 AI 继续研究本章 ${icon("arrow", 15)}</button><p class="small">生成一段可复制的提问，你来决定是否发送。</p></div>
 <div class="markbar"></div>
 ${i === chapters.length - 1 ? '<div class="chapterNav"><a href="#overview">返回全书导览　↑</a></div>' : ""}</article>`;
  }
  function showMarks(c = route.chapter, el = c && mounted(c.id)) {
    if (!el) return;
    el.querySelector(".markbar").innerHTML = markTools(c);
    const b = el.querySelector('.icon[data-do="bookmark"]');
    b.setAttribute("aria-pressed", String(!!prefs.saved[c.id]));
    b.innerHTML = icon("tag", 19, !!prefs.saved[c.id]);
  }
  function term(t) {
    return `<div class="term"><h3>${esc(t.name)}</h3><p>${esc(t.meaning)}</p><a class="link" href="${chapterPath(t.chapter)}">${esc(ch(t.chapter).title)}　→</a></div>`;
  }
  function source(s) {
    const cited = chapters.filter((c) => c.refs.includes(s.id));
    const target = s.url.startsWith("local:")
      ? esc(s.title) + " · " + esc(s.url.slice(6))
      : `<a rel="noopener noreferrer" target="_blank" href="${esc(s.url)}">${esc(s.title)} ↗</a>`;
    return `<div class="source"><h3><i>${s.id}</i>${target}</h3><p class="small">${esc(s.publisher)}　·　核查于 ${esc(s.checked)}</p><div class="row">${cited.map((c) => `<a class="link" href="${chapterPath(c.id)}">${esc(c.title)} →</a>`).join("")}</div></div>`;
  }
  function collection() {
    if (route.page === "tools") {
      return (
        '<div class="catalog article full"><h1>计算工具</h1><p class="scope">各项均以原章的案例为初值。结果用于情景估算，切换页面后恢复示例值。</p>' +
        chapters
          .filter((c) => c.calculators)
          .map((c) => {
            const tmp = document.createElement("div");
            tmp.innerHTML = c.body;
            return `<section id="tool-${c.id}"><div class="groupTitle">${esc(c.title)} <a class="link" href="${chapterPath(c.id, "", "deep")}">查看假设 →</a></div>${all(
              ".calc",
              tmp,
            )
              .map((x) => x.outerHTML)
              .join("")}</section>`;
          })
          .join("") +
        "</div>"
      );
    }
    if (route.page === "tasks") {
      let html =
        '<div class="catalog"><h1>随身清单</h1><p>把各章的行动项放在一起，勾选结果会同步回原章。可从菜单导出记录。</p>';
      for (const c of chapters.filter((c) => c.checks)) {
        const doc = document.createElement("div");
        doc.innerHTML = c.body;
        html +=
          `<div class="sectionHead between"><h3>${esc(c.title)}</h3><a class="link" href="${chapterPath(c.id, "", "deep")}">回到本章 →</a></div><div class="tasks">` +
          all(".check", doc)
            .map((x) => x.outerHTML)
            .join("") +
          "</div>";
      }
      return html + "</div>";
    }
    if (route.page === "saved") {
      const list = chapters.filter((c) => prefs.saved[c.id] || prefs.notes[c.id]);
      return `<div class="catalog"><h1>收藏与笔记</h1><p>本浏览器中的私人记录。移动文件、清理缓存或换设备前，建议先导出。</p>
  <button class="link" data-do="notes">导出记录 ↓</button>
  ${list.map((c) => `<section class="annotation"><h3><a href="${chapterPath(c.id)}">${prefs.saved[c.id] ? "★ " : ""}${esc(c.title)} →</a></h3><p>${esc(prefs.notes[c.id] || "")}</p><button class="link" data-edit="${c.id}">编辑笔记</button></section>`).join("") || '<p class="scope">还没有记录。打开一章，用右上的书签或笔记图标开始收藏。</p>'}</div>`;
    }
    const terms = route.page === "terms";
    return `<div class="catalog"><h1>${terms ? "术语词典" : "参考资料"}</h1><p>${terms ? "共 " + book.terms.length + " 个词条。点击章节名，回到使用它的地方。" : "共 " + book.sources.length + " 项。查看原始资料需要联网，部分来源可能要求登录。"}</p>
 <input class="filter" id="filter" type="search" placeholder="${terms ? "查找术语或释义" : "搜索标题、机构或编号"}" aria-label="筛选条目"><div id="list"></div></div>`;
  }
  function filter() {
    const q = $("filter").value.trim().toLowerCase(),
      t = route.page === "terms";
    const matches = (t ? book.terms : book.sources).filter((a) =>
      Object.values(a).join(" ").toLowerCase().includes(q),
    );
    const groupOf = new Map();
    for (const c of chapters) {
      const part = groupFor(c)[1];
      if (t) groupOf.set(c.id, part);
      else for (const id of c.refs) if (!groupOf.has(id)) groupOf.set(id, part);
    }
    $("list").innerHTML =
      book.groups
        .map(([name, id], i) => {
          const rows = matches.filter((x) => groupOf.get(t ? x.chapter : x.id) === id);
          return rows.length
            ? `<section id="part-${id}"><div class="groupTitle"><span>第 ${num(i)} 篇</span>${esc(name)} · ${rows.length}</div>${rows.map(t ? term : source).join("")}</section>`
            : "";
        })
        .join("") || "没有匹配项，试试更短的关键词。";
    if (route) sideIndex();
  }
  function modal(title, html) {
    $("dialog").classList.toggle("wide", html.includes('class="zoomed"'));
    $("dialogtitle").textContent = title;
    $("dialogbody").innerHTML = html;
    if (!$("dialog").open) $("dialog").showModal();
    $("dialog").scrollTop = 0;
    $("dialogbody").scrollTop = 0;
  }
  function dismiss() {
    if ($("dialog").open) $("dialog").close();
    $("dialog").classList.remove("wide");
  }
  function search() {
    modal(
      "搜索整本手册",
      '<input type="search" class="filter" id="query" aria-label="搜索整本手册" placeholder="输入关键词，搜索章节、正文和词典"><div id="matches"></div>',
    );
    const box = $("query");
    box.focus();
    const rows = [];
    for (const c of chapters) {
      const tmp = document.createElement("div");
      tmp.innerHTML = c.body;
      rows.push({ title: c.title, text: unhtml(c.summary), url: chapterPath(c.id) });
      let anchor = "";
      let db = 0;
      for (const el of tmp.children) {
        if (el.tagName === "H3") anchor = el.id;
        const deep = el.classList.contains("deep");
        const label = el.querySelector("h4")?.textContent;
        rows.push({
          title: c.title + (deep ? " · 深读" : "") + (label ? " / " + label : ""),
          text: el.textContent,
          url: chapterPath(c.id, deep ? "depth" + db++ : anchor, deep ? "deep" : prefs.mode),
        });
      }
    }
    for (const t of book.terms)
      rows.push({ title: "词典 · " + t.name, text: t.meaning, url: chapterPath(t.chapter) });
    for (const s of book.sources) rows.push({ title: s.title, text: s.publisher, url: "#source/" + s.id });
    box.oninput = () => {
      const q = box.value.trim().toLowerCase();
      if (!q) {
        $("matches").innerHTML = '<p class="small">搜索包含深读内容。按 Esc 关闭。</p>';
        return;
      }
      const hits = rows.filter((r) => (r.text + " " + r.title).toLowerCase().includes(q));
      $("matches").innerHTML =
        `<p class="small">${hits.length} 处匹配${hits.length > 60 ? "，先显示前 60 处" : ""}</p>` +
        hits
          .slice(0, 60)
          .map((r) => {
            const pos = r.text.toLowerCase().indexOf(q),
              begin = Math.max(0, pos - 28);
            const short = (begin ? "…" : "") + r.text.slice(begin, begin + 110);
            const i = short.toLowerCase().indexOf(q);
            const snippet =
              i === -1
                ? esc(short)
                : esc(short.slice(0, i)) +
                  "<mark>" +
                  esc(short.slice(i, i + q.length)) +
                  "</mark>" +
                  esc(short.slice(i + q.length));
            return `<a href="${r.url}" class="match"><b>${esc(r.title)}</b><span>${snippet}</span></a>`;
          })
          .join("");
    };
    box.oninput();
  }
  function unhtml(s) {
    const d = document.createElement("div");
    d.innerHTML = s;
    return d.textContent;
  }
  function hydrate(main, chapter = null) {
    all(":scope > h3", main).forEach((h, i) => {
      h.dataset.number = num(i);
    });
    all(".picture img", main).forEach((img) => img.addEventListener("load", spy, { once: true }));
    if (chapter) {
      const terms = book.terms.filter((t) => t.chapter === chapter.id);
      if (terms.length)
        main
          .querySelector(".expandBox")
          .insertAdjacentHTML(
            "beforebegin",
            `<section class="gloss"><h4>本章关键词</h4>${terms.map((t) => `<button data-do="define" data-key="${book.terms.indexOf(t)}">${esc(t.name)}</button>`).join("")}</section>`,
          );
    }
    all(".article .table-wrap", main).forEach((box, i) => {
      const table = box.querySelector("table");
      if (table.tBodies[0].rows.length >= 3 && table.rows[0].cells.length >= 2) {
        box.id = "compare-" + (chapter?.id || "list") + "-" + i;
        box.insertAdjacentHTML(
          "afterend",
          `<button class="compareButton" data-do="compare" data-table="${box.id}">${icon("panel", 14)} 选择两行对照</button>`,
        );
      }
    });
    all(".cite", main).forEach((a) => {
      a.title = src(a.dataset.ref).title;
      a.setAttribute("aria-label", "参考资料 " + a.dataset.ref + " " + a.title);
    });
    all("[data-task]", main).forEach((b) => {
      b.checked = prefs.tasks[b.dataset.task] ?? b.defaultChecked;
    });
    all("pre", main).forEach((el) =>
      el.insertAdjacentHTML("beforeend", '<button data-do="copy">复制</button>'),
    );
    if (route.page === "read") {
      all(".deep", main).forEach((d, i) => {
        d.insertAdjacentHTML(
          "beforebegin",
          `<button class="goDeep" data-deep="${i}">${icon("book")} 深读　${esc(d.querySelector("h4").textContent)} ${icon("right", 15)}</button>`,
        );
      });
    }
    if (route.page === "deep")
      all('[href^="#read/"]', main).forEach((a) => (a.hash = a.hash.replace("#read/", "#deep/")));
    if ($("filter")) {
      filter();
      $("filter").oninput = filter;
    }
    if (chapter) showMarks(chapter, main);
  }
  function draw() {
    $("content").classList.remove("short");
    dismiss();
    if (innerWidth <= 980) drawer(false);
    menu(false);
    const [, page, slug, anchor] = location.hash.match(/^#([a-z]+)(?:\/([\w-]+))?(?:\/([\w-]+))?$/) || [];
    if (page === "source" && src(slug)) {
      history.replaceState(null, "", "#sources");
    }
    const chapter = ["read", "deep"].includes(page) ? ch(slug) : null;
    route = {
      chapter,
      page: chapter
        ? page
        : ["terms", "saved", "sources", "tasks", "tools"].includes(page)
          ? page
          : page === "source"
            ? "sources"
            : "overview",
    };
    if (chapter) {
      prefs.last = chapter.id;
      prefs.mode = page;
      persist();
    }
    navigation();
    const html = chapter ? '<div id="stream"></div>' : route.page === "overview" ? overview() : collection();
    $("content").innerHTML =
      html +
      `<footer>Knowledge Mastery　·　${esc(book.title)}　/　离线版<br>阅读时长按每分钟约 340 个汉字或英文词估算。上方菜单可导出源稿、打印完整手册。</footer>`;
    if (chapter) openStream(chapter, anchor, resumed);
    else {
      hydrate($("content"));
      window.scrollTo(0, 0);
    }
    sideIndex();
    if (page === "source" && src(slug)) modal("原始资料", source(src(slug)));
    resumed = false;
    remember();
  }
  // Keep one continuous run of chapters, growing at either edge when approached.
  // Chapter controls always use the enclosing article, even at a page boundary.
  const readingTop = () => $("toolbar").offsetHeight + 22;
  const owner = (el) => ch(el?.closest("article[data-chapter]")?.dataset.chapter) || route.chapter;
  const mounted = (id) => $("stream")?.querySelector(`article[data-chapter="${id}"]`);
  function mount(index, before = false) {
    const c = chapters[index],
      stream = $("stream");
    stream.insertAdjacentHTML(before ? "afterbegin" : "beforeend", article(c, route.page === "deep"));
    const el = before ? stream.firstElementChild : stream.lastElementChild;
    hydrate(el, c);
    return el;
  }
  function nearEdges(active) {
    const stream = $("stream");
    if (!stream) return;
    const first = stream.firstElementChild,
      last = stream.lastElementChild;
    const start = Number(first.dataset.ordinal),
      end = Number(last.dataset.ordinal);
    if (start > 0 && (first === active || first.getBoundingClientRect().top > -innerHeight * 1.5)) {
      const top = first.getBoundingClientRect().top;
      mount(start - 1, true);
      // Preserve the exact screen coordinate of the existing text.
      window.scrollBy(0, first.getBoundingClientRect().top - top);
    }
    if (
      end + 1 < chapters.length &&
      (last === active || last.getBoundingClientRect().bottom < innerHeight * 2.5)
    )
      mount(end + 1);
  }
  function openStream(chapter, anchor, resume) {
    const i = chapters.indexOf(chapter),
      start = Math.max(i - 1, 0),
      end = Math.min(i + 1, chapters.length - 1);
    for (let n = start; n <= end; n++) mount(n);
    const el = mounted(chapter.id);
    el.classList.add("current");
    const pos = prefs.positions[chapter.id];
    let top = el.getBoundingClientRect().top + scrollY - readingTop();
    if (resume && pos && typeof pos === "object") {
      const block = el.children[pos.block];
      if (block && block.offsetHeight && pos.mode === route.page) {
        top = scrollY + block.getBoundingClientRect().top + block.offsetHeight * pos.within - readingTop();
      } else top += el.offsetHeight * pos.ratio;
    } else if (resume && typeof pos === "number") {
      // v0.2 recorded the fraction of the scrollable area of one page.
      top += pos * Math.max(0, el.offsetHeight - innerHeight + readingTop());
    } else if (anchor) {
      const target = chapter.topics.some((t) => t.id === anchor)
        ? $(anchor)
        : /^depth\d+$/.test(anchor)
          ? all(".deep", el)[Number(anchor.slice(5))]
          : null;
      if (target && target.offsetHeight) top = scrollY + target.getBoundingClientRect().top - readingTop();
    }
    window.scrollTo(0, Math.max(0, top));
  }
  function followChapter() {
    const stream = $("stream");
    if (!stream) return;
    const line = readingTop() + Math.min(130, innerHeight * 0.17);
    let el = stream.querySelector(".current");
    while (el.nextElementSibling && el.nextElementSibling.getBoundingClientRect().top <= line)
      el = el.nextElementSibling;
    while (el.previousElementSibling && el.getBoundingClientRect().top > line) el = el.previousElementSibling;
    nearEdges(el);
    const c = ch(el.dataset.chapter);
    if (route.chapter !== c) {
      stream.querySelector(".current").classList.remove("current");
      el.classList.add("current");
      route.chapter = c;
      prefs.last = c.id;
      // Passive scrolling should never add a back/forward history entry.
      history.replaceState(null, "", chapterPath(c.id));
      navigation();
      sideIndex();
    }
    const top = readingTop(),
      bounds = el.getBoundingClientRect();
    const ratio = (top - bounds.top) / Math.max(1, bounds.height);
    let block = 0;
    for (let i = 0; i < el.children.length; i++) {
      const child = el.children[i];
      if (!child.offsetHeight) continue;
      if (child.getBoundingClientRect().top > top) break;
      block = i;
    }
    const r = el.children[block].getBoundingClientRect();
    prefs.positions[c.id] = { ratio, block, within: (top - r.top) / Math.max(1, r.height), mode: route.page };
    const final = !el.nextElementSibling && Number(el.dataset.ordinal) === chapters.length - 1;
    const finished = final && innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
    $("position").style.width =
      (finished
        ? 100
        : (100 * (Number(el.dataset.ordinal) + Math.min(1, Math.max(0, ratio)))) / chapters.length) + "%";
  }
  function remember() {
    if (!route || printing) return;
    if (route.chapter) {
      // A new hash may already have been set while hashchange is still queued.
      if (location.hash.split("/").slice(0, 2).join("/") !== chapterPath(route.chapter.id)) return;
      followChapter();
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(persist, 150);
    } else $("position").style.width = "0";
    spy();
  }
  // Width changes reflow all preceding chapters. Keep the reading line attached
  // to the same paragraph instead of retaining the old document-wide scrollY.
  let lastWidth = innerWidth,
    printing = false;
  function keepPlace() {
    const c = route?.chapter;
    if (!c || printing) return;
    const pos = prefs.positions[c.id];
    if (!pos || typeof pos !== "object") return;
    const block = mounted(c.id)?.children[pos.block];
    if (block?.offsetHeight)
      window.scrollBy(0, block.getBoundingClientRect().top + block.offsetHeight * pos.within - readingTop());
    remember();
  }

  function download(suffix, text) {
    const file = new Blob([text], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = book.title.replace(/[\\/:*?"<>|]/g, "-") + suffix + ".md";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
  }
  function exportNotes() {
    const notes = chapters.map((c) => {
      const d = document.createElement("div");
      d.innerHTML = c.body;
      const tasks = all("[data-task]", d).map(
        (el) =>
          "- [" +
          ((prefs.tasks[el.dataset.task] ?? el.checked) ? "x" : " ") +
          "] " +
          el.parentElement.textContent,
      );
      return (
        "## " +
        c.title +
        "\n\n" +
        (prefs.done[c.id] ? "已读" : "未标记") +
        (prefs.saved[c.id] ? " · 已收藏" : "") +
        "\n\n" +
        (prefs.notes[c.id] || "") +
        "\n\n" +
        tasks.join("\n")
      );
    });
    download("-阅读记录", "# " + book.title + " · 阅读记录\n\n" + notes.join("\n\n"));
  }
  function edit(id) {
    modal(
      "笔记 · " + ch(id).title,
      `<textarea id="memo" aria-label="本章笔记" placeholder="记下自己的理解、疑问或下一步行动。">${esc(prefs.notes[id] || "")}</textarea><div class="between"><small>${cacheOK ? "笔记保存在本浏览器中" : "仅在本次打开期间保存，请导出"}</small><button id="save" class="pill">保存笔记</button></div>`,
    );
    $("memo").focus();
    $("save").onclick = () => {
      prefs.notes[id] = $("memo").value.trim();
      persist();
      dismiss();
      if (route.page === "saved") draw();
      else {
        navigation();
        showMarks(ch(id));
      }
      flash(cacheOK ? "笔记已更新" : "请在关闭网页前导出笔记");
    };
  }
  function calculate(box) {
    const vals = new Map();
    for (const el of all("[data-var]", box)) {
      if (!el.validity.valid || !Number.isFinite(el.valueAsNumber)) {
        box.querySelector("output").textContent = el.validity.rangeOverflow
          ? "不得超过 " + el.max
          : el.validity.stepMismatch
            ? "请按步长 " + el.step + " 输入"
            : "请输入有效的非负数";
        return;
      }
      vals.set(el.dataset.var, el.valueAsNumber);
    }
    const stack = [];
    for (const t of JSON.parse(box.dataset.rpn)) {
      if (typeof t === "number") stack.push(t);
      else if (vals.has(t)) stack.push(vals.get(t));
      else {
        const y = stack.pop(),
          x = stack.pop();
        stack.push(t === "+" ? x + y : t === "-" ? x - y : t === "*" ? x * y : y === 0 ? NaN : x / y);
      }
    }
    box.querySelector("output").textContent = Number.isFinite(stack[0])
      ? stack[0].toFixed(2)
      : "无法计算，请检查数值和除数";
  }
  function guide() {
    modal(
      "如何使用本书",
      `<div class="article"><p><strong>全貌速览</strong>　各章提要可单独阅读，点击小节名直接进入相应正文。</p><p><strong>系统阅读</strong>　向下滚动可连续阅读下一章，向上滚动可回看前一章。目录会自动跟随。可按需展开深读段落。</p><p><strong>深度探索</strong>　显示所有原理、特例和判断依据。可连续翻阅。回到总览后点「继续阅读」可回到上次位置。</p><p>点击上标编号查看原文出处。搜索覆盖章节、词典和深读。标记已读、收藏、笔记与清单仅记在此浏览器，浏览器限制可能导致记录丢失。</p><p>选择右上角的「···」下载 Markdown 原稿、导出私人记录，或打印含深读和资料的完整手册。打印使用计算器示例值。手册可离线阅读，原始资料需联网。</p></div>`,
    );
  }
  function expand(el) {
    const c = owner(el);
    modal(
      "继续研究 · " + c.title,
      '<p class="small">复制下方提问，和这本书的 Markdown 源稿一起交给支持 Knowledge Mastery 的助手。可在发送前修改，此页面不会上传内容。</p><textarea id="request" aria-label="继续研究提问"></textarea><div class="between"><button data-do="md" class="link">下载原稿 ↓</button><button class="pill" id="copyRequest">复制提问</button></div>',
    );
    const t = $("request");
    t.value = `用 $knowledge-mastery 修订《${book.title}》的「${c.title}」章（${c.id}）。先阅读原稿，围绕我想解决的具体问题补充最新原始资料、一个能改变判断的反例、可验证的操作或案例，更新必要的关联章节与引用，保留已有章节 ID，另存新版 HTML 和 Markdown。我的问题是……`;
    $("copyRequest").onclick = async () => {
      try {
        await navigator.clipboard.writeText(t.value);
        $("copyRequest").textContent = "已复制";
      } catch {
        t.select();
        $("copyRequest").textContent = "请手动复制";
      }
    };
  }
  function printBook() {
    $("printed").innerHTML =
      `<h1>${esc(book.title)}</h1><p>${esc(book.subtitle)}</p><p>${esc(book.scope)}</p>` +
      chapters
        .map((c, i) => `<div class="entry"><b>${num(i)}　${esc(c.title)}</b><div>${c.summary}</div></div>`)
        .join("") +
      chapters
        .map(
          (c, i) =>
            `<article class="article full"><h1>${num(i)}　${esc(c.title)}</h1><div class="lead">${c.summary}</div>${c.body}</article>`,
        )
        .join("") +
      '<div class="catalog"><h1>术语词典</h1>' +
      book.terms.map(term).join("") +
      '</div><div class="catalog"><h1>参考资料</h1>' +
      book.sources.map(source).join("") +
      "</div>";
    all("img", $("printed")).forEach((el) => (el.loading = "eager"));
    all("[id]", $("printed")).forEach((el) => el.removeAttribute("id"));
    all("[data-task]", $("printed")).forEach((el) => {
      el.checked = prefs.tasks[el.dataset.task] ?? el.defaultChecked;
    });
  }
  function menu(visible) {
    $("more").hidden = !visible;
    document.querySelector('[data-do="more"]').setAttribute("aria-expanded", String(visible));
  }
  const actions = {
    sidebar: () =>
      drawer(
        innerWidth <= 980
          ? !document.body.classList.contains("drawer")
          : document.body.classList.contains("compact"),
      ),
    search,
    density: (el) => {
      $("content").classList.toggle("short", el.dataset.level === "short");
      all('[data-do="density"]').forEach((b) => b.setAttribute("aria-pressed", String(b === el)));
      spy();
    },
    define: (el) => modal("术语释义", term(book.terms[Number(el.dataset.key)])),
    zoom: (el) => {
      const img = el.querySelector("img");

      modal(
        img.alt,
        `<button class="link" data-do="oneToOne" aria-pressed="false">查看原始尺寸</button><div class="imageViewport"><img class="zoomed" src="${img.src}" alt="${esc(img.alt)}"></div>`,
      );
    },
    oneToOne: (el) => {
      const big = document.querySelector("#dialog .zoomed").classList.toggle("native");
      el.setAttribute("aria-pressed", String(big));
      el.textContent = big ? "适应窗口" : "查看原始尺寸";
    },
    compare: (el) => {
      const table = $(el.dataset.table).querySelector("table");
      const values = Array.from(table.tBodies[0].rows);
      const heads = Array.from(table.rows[0].cells);
      const list = (id, sel) =>
        `<select id="${id}" aria-label="${id === "firstChoice" ? "第一项" : "第二项"}">${values.map((r, i) => `<option value="${i}" ${sel === i ? "selected" : ""}>${esc(r.cells[0].textContent)}</option>`).join("")}</select>`;
      modal(
        "并排比较 · " + heads[0].textContent,
        `<div class="choices">${list("firstChoice", 0)}${list("secondChoice", 1)}</div><div id="comparison"></div>`,
      );
      const update = () => {
        let [a, b] = [$("firstChoice").value, $("secondChoice").value];
        $("comparison").innerHTML =
          a === b
            ? "请选择不同的两行。"
            : heads
                .slice(1)
                .map(
                  (h, i) =>
                    `<h4>${esc(h.textContent)}</h4><div class="choices"><div>${values[a].cells[i + 1].innerHTML}</div><div>${values[b].cells[i + 1].innerHTML}</div></div>`,
                )
                .join("");
      };
      $("firstChoice").onchange = $("secondChoice").onchange = update;
      update();
    },
    jump: (el) => {
      const target = $(el.dataset.anchor);
      if (target) target.scrollIntoView({ block: "start" });
    },
    fold: () => {
      const state = !!document.querySelector("#outline details:not([open])");
      all("#outline details").forEach((item) => (item.open = state));
      foldLabel();
    },
    guide,
    expand,
    notes: exportNotes,
    md: () => download("", book.manuscript),
    print: () => window.print(),
    begin: () => {
      resumed = true;
      go(chapterPath(prefs.last));
    },
    more: () => menu($("more").hidden),
    theme: () => {
      prefs.dark = !prefs.dark;
      appearance();
      keepPlace();
      persist();
    },
    less: () => {
      prefs.font--;
      appearance();
      keepPlace();
      persist();
    },
    larger: () => {
      prefs.font++;
      appearance();
      keepPlace();
      persist();
    },
    bookmark: (el) => {
      const id = owner(el).id;
      prefs.saved[id] = !prefs.saved[id];
      showMarks(ch(id));
      navigation();
      persist();
      flash(prefs.saved[id] ? "已加入收藏" : "已取消收藏");
    },
    done: (el) => {
      const id = owner(el).id;
      prefs.done[id] = !prefs.done[id];
      persist();
      showMarks(ch(id));
      navigation();
      flash("已读 " + finished() + " / " + chapters.length + " 章");
    },
    note: (el) => edit(owner(el).id),
    refs: (el) =>
      modal(
        "本章资料",
        owner(el)
          .refs.map((r) => source(src(r)))
          .join(""),
      ),
    terms: (el) => {
      const c = owner(el),
        text = unhtml(c.body);
      modal(
        "本章术语",
        book.terms
          .filter((t) => t.chapter === c.id || text.includes(t.name))
          .map(term)
          .join("") || '<a href="#terms">查看术语词典 →</a>',
      );
    },
    copy: async (el) => {
      const code = el.parentElement.querySelector("code");
      try {
        await navigator.clipboard.writeText(code.textContent);
        flash("代码已复制");
      } catch {
        getSelection().selectAllChildren(code);
        flash("已选中代码，请手动复制");
      }
    },
  };
  document.addEventListener("click", (e) => {
    const el = e.target.closest("button,a");
    if (!e.target.closest('#more,[data-do="more"]')) menu(false);
    if (!el) return;
    const d = el.dataset;
    if (d.do) {
      if (!["less", "larger", "more"].includes(d.do)) menu(false);
      actions[d.do](el);
      return;
    }
    if (d.mode) {
      if (d.mode === "overview") go("#overview");
      else {
        resumed = true;
        go(chapterPath(prefs.last, "", d.mode));
      }
    } else if (d.deep != null) go(chapterPath(owner(el).id, "depth" + d.deep, "deep"));
    else if (d.reset != null) {
      const box = el.closest(".calc");
      all("input", box).forEach((t) => (t.value = t.defaultValue));
      calculate(box);
    } else if (d.edit) edit(d.edit);
    else if (el.tagName === "A" && el.getAttribute("href")?.startsWith("#")) {
      if (el.classList.contains("skip")) {
        e.preventDefault();
        $("content").focus();
        return;
      }
      e.preventDefault();
      dismiss();
      if (innerWidth <= 980) drawer(false);
      if (d.ref) modal("原始资料", source(src(d.ref)));
      else go(el.hash);
    }
  });
  document.addEventListener("change", (e) => {
    const key = e.target.dataset.task;
    if (key) {
      prefs.tasks[key] = e.target.checked;
      persist();
    }
  });
  document.addEventListener("input", (e) => {
    if (e.target.matches("[data-var]")) calculate(e.target.closest(".calc"));
  });
  $("shade").onclick = () => drawer(false);
  $("dismiss").onclick = dismiss;
  $("dialog").onclick = (e) => {
    if (e.target === $("dialog")) {
      const a = e.target.getBoundingClientRect();
      if (e.clientX < a.left || e.clientX > a.right || e.clientY < a.top || e.clientY > a.bottom) dismiss();
    }
  };
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && (!$("dialog").open || !$("memo"))) {
      e.preventDefault();
      search();
    }
    if (e.key === "Escape") {
      menu(false);
      if (innerWidth <= 980) drawer(false);
    }
  });
  window.addEventListener("resize", () => {
    if (lastWidth !== innerWidth) {
      lastWidth = innerWidth;
      keepPlace();
    }
    if (innerWidth > 980) {
      $("shade").hidden = true;
      document.body.classList.remove("drawer");
    }
  });
  window.addEventListener("hashchange", draw);
  window.addEventListener("scroll", remember, { passive: true });
  window.addEventListener("beforeprint", () => {
    printing = true;
    printBook();
  });
  window.addEventListener("afterprint", () => {
    $("printed").replaceChildren();
    printing = false;
  });
  window.addEventListener("pagehide", persist);
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  appearance();
  const reload = performance.getEntriesByType("navigation")[0]?.type === "reload";
  resumed = reload && location.hash.split("/")[1] === prefs.last;
  draw();
})();
