/* 提案ナレッジ ─ フロントロジック（ビルド不要のバニラJS） */
(function () {
  "use strict";

  const state = { activeTag: null, query: "" };

  const els = {
    headerMeta: document.getElementById("header-meta"),
    tagFilter: document.getElementById("tag-filter"),
    grid: document.getElementById("card-grid"),
    empty: document.getElementById("empty-state"),
    search: document.getElementById("search-input"),
    consultInput: document.getElementById("consult-input"),
    consultBtn: document.getElementById("consult-btn"),
    recommend: document.getElementById("recommend"),
    exampleChips: document.getElementById("example-chips"),
    overlay: document.getElementById("modal-overlay"),
    modalBody: document.getElementById("modal-body"),
    modalClose: document.getElementById("modal-close"),
  };

  /* ---------- ユーティリティ ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"]/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])
    );
  }

  function allTags() {
    const counts = new Map();
    CASES.forEach((c) =>
      c.tags.forEach((t) => counts.set(t, (counts.get(t) || 0) + 1))
    );
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }

  /* ---------- ヘッダーメタ ---------- */
  els.headerMeta.textContent = `${CASES.length}件の提案書・事例 / ${allTags().length}タグ`;

  /* ---------- タグフィルタ ---------- */
  function renderTagFilter() {
    const tags = allTags();
    const pills = [
      `<button class="tag-pill ${state.activeTag === null ? "active" : ""}" data-tag="">すべて<span class="count">${CASES.length}</span></button>`,
    ];
    tags.forEach(([tag, count]) => {
      pills.push(
        `<button class="tag-pill ${state.activeTag === tag ? "active" : ""}" data-tag="${esc(tag)}">${esc(tag)}<span class="count">${count}</span></button>`
      );
    });
    els.tagFilter.innerHTML = pills.join("");
    els.tagFilter.querySelectorAll(".tag-pill").forEach((b) =>
      b.addEventListener("click", () => {
        state.activeTag = b.dataset.tag || null;
        renderTagFilter();
        renderGrid();
      })
    );
  }

  /* ---------- カード一覧 ---------- */
  function visibleCases() {
    const q = state.query.trim().toLowerCase();
    return CASES.filter((c) => {
      if (state.activeTag && !c.tags.includes(state.activeTag)) return false;
      if (!q) return true;
      const hay = (c.title + " " + c.client + " " + c.summary + " " + c.tags.join(" ") + " " + (c.keywords || []).join(" ")).toLowerCase();
      return hay.includes(q);
    });
  }

  function cardHTML(c) {
    return `
      <article class="card" data-id="${c.id}">
        <div class="card-top">
          ${c.sample ? '<span class="sample-badge">サンプル(参考)</span>' : '<span class="sample-badge" style="color:var(--good);border-color:var(--good)">実提案</span>'}
          <span class="card-date">${esc(c.date)}</span>
        </div>
        <h3 class="card-title">${esc(c.title)}</h3>
        <div class="card-client">${esc(c.client)}</div>
        <p class="card-summary">${esc(c.summary)}</p>
        <div class="card-tags">${c.tags.slice(0, 4).map((t) => `<span class="tag">${esc(t)}</span>`).join("")}${c.tags.length > 4 ? `<span class="tag">+${c.tags.length - 4}</span>` : ""}</div>
        <button class="btn card-btn" data-id="${c.id}">内容を見る →</button>
      </article>`;
  }

  function renderGrid() {
    const list = visibleCases();
    els.grid.innerHTML = list.map(cardHTML).join("");
    els.empty.classList.toggle("hidden", list.length > 0);
    els.grid.querySelectorAll(".card, .card-btn").forEach((el) =>
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        openModal(el.dataset.id);
      })
    );
  }

  /* ---------- 詳細モーダル ---------- */
  function sectionHTML(s) {
    let inner = "";
    if (s.type === "list") {
      inner = `<ul>${s.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;
    } else if (s.type === "kpi") {
      inner = `<div class="kpi-grid">${s.items
        .map((i) => `<div class="kpi-cell"><div class="kpi-value">${esc(i.value)}</div><div class="kpi-label">${esc(i.label)}</div></div>`)
        .join("")}</div>`;
    } else {
      inner = `<p>${esc(s.body)}</p>`;
    }
    return `<div class="modal-section"><h3>${esc(s.heading)}</h3>${inner}</div>`;
  }

  function openModal(id) {
    const c = CASES.find((x) => x.id === id);
    if (!c) return;
    els.modalBody.innerHTML = `
      <div class="modal-eyebrow">${c.sample ? "サンプル(参考)" : "提案書 / 事例"}</div>
      <h2 class="modal-title">${esc(c.title)}</h2>
      <div class="modal-client">${esc(c.client)} ・ ${esc(c.date)}</div>
      <div class="modal-tags">${c.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>
      <div class="modal-section"><h3>サマリー</h3><p>${esc(c.summary)}</p></div>
      ${c.sections.map(sectionHTML).join("")}
    `;
    els.overlay.classList.remove("hidden");
    document.body.style.overflow = "hidden";
  }

  function closeModal() {
    els.overlay.classList.add("hidden");
    document.body.style.overflow = "";
  }
  els.modalClose.addEventListener("click", closeModal);
  els.overlay.addEventListener("click", (e) => {
    if (e.target === els.overlay) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });

  /* ---------- セールス相談（マッチングエンジン） ---------- */
  // 入力文を分解し、各事例のタグ＋キーワードと一致した数でスコアリング。
  function scoreCase(c, text) {
    const t = text.toLowerCase();
    const hitTags = c.tags.filter((tag) => t.includes(tag.toLowerCase().replace(/[・()（）]/g, "")) || tag.split(/[・/]/).some((p) => p.length >= 2 && t.includes(p.toLowerCase())));
    const hitKeywords = (c.keywords || []).filter((k) => t.includes(k.toLowerCase()));
    // 重複語をまとめて理由表示用に整理
    const reasons = [...new Set([...hitTags, ...hitKeywords])];
    const score = hitTags.length * 2 + hitKeywords.length;
    return { score, hitTags, hitKeywords, reasons };
  }

  function recCardHTML(c, res, maxScore) {
    const pct = Math.min(99, Math.round((res.score / Math.max(maxScore, 1)) * 100));
    const topReasons = res.reasons.slice(0, 6);
    const recoSection =
      c.sections.find((s) => s.heading.includes("アプローチ")) ||
      c.sections.find((s) => s.type === "list");
    const reco = recoSection ? recoSection.items.slice(0, 3) : [];
    return `
      <div class="rec-card">
        <div class="rec-top">
          <div>
            <p class="rec-title">${esc(c.title)} ${c.sample ? '<span class="sample-badge">サンプル</span>' : ""}</p>
            <div class="rec-client">${esc(c.client)}</div>
          </div>
          <div class="rec-score">
            <div class="rec-score-num">${pct}%</div>
            <div class="rec-score-label">マッチ度</div>
          </div>
        </div>
        <p class="rec-why"><b>なぜ似ているか：</b>${topReasons.length ? "「" + topReasons.map(esc).join("」「") + "」が共通" : "全体的な文脈が近い"}</p>
        ${reco.length ? `<p class="rec-why"><b>おすすめ提案：</b></p><div class="modal-section" style="border:none;padding:0;margin:6px 0 0"><ul>${reco.map((r) => `<li>${esc(r)}</li>`).join("")}</ul></div>` : ""}
        <div class="rec-match-tags">${c.tags.map((tag) => `<span class="tag ${res.hitTags.includes(tag) ? "hit" : ""}">${esc(tag)}</span>`).join("")}</div>
        <div class="rec-actions"><button class="btn btn-primary" data-id="${c.id}">提案書の中身を見る →</button></div>
      </div>`;
  }

  function runConsult() {
    const text = els.consultInput.value.trim();
    if (!text) {
      els.recommend.classList.remove("hidden");
      els.recommend.innerHTML = `<div class="recommend-head">相談内容を入力してください。</div>`;
      return;
    }
    const scored = CASES.map((c) => ({ c, res: scoreCase(c, text) }))
      .filter((x) => x.res.score > 0)
      .sort((a, b) => b.res.score - a.res.score);

    els.recommend.classList.remove("hidden");
    if (scored.length === 0) {
      els.recommend.innerHTML = `<div class="recommend-head">近い事例が見つかりませんでした。別の言葉（業種・課題・キーワード）でも試してください。</div>`;
      return;
    }
    const maxScore = scored[0].res.score;
    const top = scored.slice(0, 3);
    els.recommend.innerHTML =
      `<div class="recommend-head">相談内容に近い提案書・事例 ${top.length}件（マッチ度順）</div>` +
      top.map((x) => recCardHTML(x.c, x.res, maxScore)).join("");
    els.recommend.querySelectorAll(".btn[data-id]").forEach((b) =>
      b.addEventListener("click", () => openModal(b.dataset.id))
    );
    els.recommend.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
  els.consultBtn.addEventListener("click", runConsult);
  els.consultInput.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") runConsult();
  });

  /* ---------- 相談の例（クリックで入力） ---------- */
  const EXAMPLES = [
    "多店舗で店長ごとに業績がバラつく。標準化したい",
    "社長に判断が集中していて現場で決められない",
    "M&Aで急拡大したが勝ちパターンが言語化できていない",
    "管理職が指示待ち。自走するマネージャーを育てたい",
  ];
  els.exampleChips.innerHTML = EXAMPLES.map((e) => `<button class="chip">${esc(e)}</button>`).join("");
  els.exampleChips.querySelectorAll(".chip").forEach((c) =>
    c.addEventListener("click", () => {
      els.consultInput.value = c.textContent;
      runConsult();
    })
  );

  /* ---------- 検索 ---------- */
  els.search.addEventListener("input", () => {
    state.query = els.search.value;
    renderGrid();
  });

  /* ---------- 初期描画 ---------- */
  renderTagFilter();
  renderGrid();
})();
