(function () {
  const params = new URLSearchParams(window.location.search);
  const isNoriMode = params.get("ref") === "n";
  const pageType = document.body.dataset.page || "intro";

  // Preserve ?ref=n on links when Nori mode is active
  if (isNoriMode) {
    document.querySelectorAll("a[data-keep-ref]").forEach((a) => {
      const url = new URL(a.getAttribute("href"), window.location.href);
      url.searchParams.set("ref", "n");
      a.setAttribute("href", url.pathname + url.search);
    });
  }

  const MAZE_ROUTE = ["fortuneteller", "bartender", "magician", "comedian", "dj", "youtuber"];
  const MAZE_KEY = "nopal_maze_step";
  const TAB_TITLES = ["……", "見ています", "あと三人", "近づいています", "まもなくです"];

  // Creepy tab title once user has entered the hidden side (no clock time)
  if (!isNoriMode && localStorage.getItem("nopal_awakened") === "1") {
    document.title = localStorage.getItem("nopal_ritual_done") === "1"
      ? "ありがとうございます。きんじつ おむかえに あがります"
      : "きろくを よんでくださり ありがとうございます";
  }

  // --- INTRO PAGE: Realtime rotating X feed ---
  if (pageType === "intro") {
    const feedEl = document.getElementById("x-realtime-feed");
    if (feedEl) {
      const normalPosts = [
        { avatar: "assets/avatars/av_1.jpg", name: "けんた", handle: "@kenta_0928", body: "ゆるっと100タイプ天職診断やったら『カリスマ美容師』だったｗ 当たりすぎて草 #ゆるっと100タイプ天職診断", likes: 128, rt: 24 },
        { avatar: "assets/avatars/av_2.jpg", name: "りょう", handle: "@ryo_gamer", body: "100タイプ全部カートゥーンの絵柄違うの凄すぎ。図鑑眺めてるだけで時間溶けるｗ", likes: 312, rt: 51 },
        { avatar: "assets/avatars/av_3.jpg", name: "はる", handle: "@haru_run", body: "相性のいい相手タップするとそのまま詳細見れるの便利！みんな自分の相棒見つけて〜", likes: 88, rt: 12 },
        { avatar: "assets/avatars/av_2.jpg", name: "あおい", handle: "@aoi_cafe", body: "飲み会でみんなにやらせたら全員違う職業出てめっちゃ盛り上がったｗ", likes: 74, rt: 15 },
        { avatar: "assets/avatars/av_1.jpg", name: "しゅん", handle: "@shun_works", body: "BGMちょっと不気味でクセになるなｗ 友達とシェアカード送り合ってる", likes: 95, rt: 18 }
      ];
      const eeriePosts = [
        { avatar: "assets/avatars/av_4.jpg", name: "名無しの視聴者", handle: "@mimi_check", body: "ねえこれ右上のBGM、録音して逆再生してみたんだけど…女の人の声で何か言ってない？怖くなってきた", href: "terms/", likes: 19, rt: 7 },
        { avatar: "assets/avatars/av_4.jpg", name: "通りすがりのK", handle: "@k_dev_log", body: "利用規約の一番下にある『検証記録_bk』っていう謎のリンク、誰が仕込んだの？開いたら変な記者のブログ出てきたんだが…", href: "terms/", likes: 11, rt: 4 }
      ];
      let feedItems = [
        { ...normalPosts[0], mins: 1 },
        { ...normalPosts[1], mins: 3 },
        { ...normalPosts[2], mins: 6 }
      ];
      let tickCount = 0;

      function formatTweetBody(txt) {
        return txt.replace(/(#[^\s#]+)/g, '<span class="x-hash">$1</span>');
      }

      function renderFeed() {
        const xLogo = '<svg viewBox="0 0 24 24" width="16" height="16" fill="#0f1419"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>';
        const rows = feedItems.map((p) => {
          const timeStr = p.mins === 0 ? "たった今" : `${p.mins}分`;
          const inner = `
            <img class="x-tweet-avatar" src="${p.avatar}" alt="${p.name}" loading="lazy">
            <div class="x-tweet-main">
              <div class="x-tweet-head">
                <span class="x-tweet-name">${p.name}</span>
                <span class="x-tweet-handle">${p.handle} · ${timeStr}</span>
                <span style="margin-left:auto;opacity:0.75;">${xLogo}</span>
              </div>
              <p class="x-tweet-body">${formatTweetBody(p.body)}</p>
              <div class="x-tweet-actions">
                <span><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg> ${Math.max(1, Math.floor(p.rt / 3))}</span>
                <span><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M17 1l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg> ${p.rt}</span>
                <span><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg> ${p.likes}</span>
                <span><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 3v18h18"/><path d="M7 16v-4"/><path d="M12 16V8"/><path d="M17 16v-7"/></svg> ${(p.likes * 18).toLocaleString()}</span>
              </div>
            </div>
          `;
          if (p.href) {
            return `<a class="x-tweet-row" href="${p.href}" data-keep-ref>${inner}</a>`;
          }
          return `<div class="x-tweet-row">${inner}</div>`;
        }).join("");
        feedEl.innerHTML = `<div class="x-timeline-box">${rows}</div>`;
      }

      renderFeed();
      setInterval(() => {
        tickCount++;
        feedItems = feedItems.map((item) => ({ ...item, mins: item.mins + 1 })).slice(0, 3);
        const nextPost = (!isNoriMode && tickCount % 4 === 0)
          ? eeriePosts[(tickCount / 4 - 1) % eeriePosts.length]
          : normalPosts[tickCount % normalPosts.length];
        feedItems.unshift({ ...nextPost, mins: 0 });
        renderFeed();
      }, 3800);
    }
  }

  // --- QUIZ PAGE ---
  if (pageType === "quiz") {
    let currentQ = 0;
    let scores = { vibes: 0, craft: 0, brains: 0, action: 0 };
    let answerIndices = [];
    let answerLabels = [];

    const quizBox = document.getElementById("quiz-box");
    const loadingBox = document.getElementById("loading-box");

    function renderQuestion() {
      const q = QUESTIONS[currentQ];
      const total = QUESTIONS.length;
      const pct = Math.round(((currentQ + 1) / total) * 100);

      document.getElementById("q-counter").textContent = `Q${currentQ + 1} / ${total}`;
      document.getElementById("q-percent").textContent = `${pct}%`;
      document.getElementById("q-progress-fill").style.width = `${pct}%`;
      document.getElementById("q-title").textContent = q.title;

      const optionsEl = document.getElementById("q-options");
      optionsEl.innerHTML = "";
      const keys = ["A", "B", "C", "D"];

      q.options.forEach((opt, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "option-btn";
        btn.innerHTML = `<span class="option-key">${keys[idx]}</span><span>${opt.label}</span>`;
        btn.addEventListener("click", () => handleAnswer(opt.scores, idx, opt.label));
        optionsEl.appendChild(btn);
      });
    }

    function determineResultId() {
      if (isNoriMode) {
        return "detective";
      }
      const sortedCats = Object.entries(scores).sort((a, b) => b[1] - a[1]);
      const topCat = sortedCats[0][0];
      const candidates = CAREER_TYPES.filter((t) => t.category === topCat && t.id !== "detective");
      const base4 = answerIndices.reduce((acc, v) => acc * 4 + v, 0);
      const picked = candidates[base4 % candidates.length] || CAREER_TYPES[0];
      return picked.id;
    }

    function handleAnswer(optScores, idx, label) {
      Object.entries(optScores).forEach(([k, v]) => {
        scores[k] = (scores[k] || 0) + v;
      });
      answerIndices.push(idx);
      answerLabels.push(label);
      currentQ++;

      if (currentQ < QUESTIONS.length) {
        renderQuestion();
      } else {
        try {
          localStorage.setItem("nopal_user_answers", JSON.stringify(answerLabels));
        } catch (_) {}
        quizBox.style.display = "none";
        loadingBox.style.display = "block";
        const targetId = determineResultId();
        try {
          const matchedType = CAREER_TYPES.find((t) => t.id === targetId);
          if (matchedType) localStorage.setItem("nopal_user_type_name", matchedType.name);
        } catch (_) {}
        setTimeout(() => {
          window.location.href = `../types/${targetId}/`;
        }, 900);
      }
    }

    renderQuestion();
    return;
  }

  // --- CATALOG PAGE (/types/) ---
  if (pageType === "catalog") {
    let activeCat = "all";
    let searchQuery = "";
    const grid = document.getElementById("catalog-page-grid");
    const countLabel = document.getElementById("catalog-count");

    function renderCatalog() {
      const q = searchQuery.trim().toLowerCase();
      const filtered = CAREER_TYPES.filter((t) => {
        const catOk = activeCat === "all" || t.category === activeCat;
        const textOk =
          !q ||
          t.name.toLowerCase().includes(q) ||
          t.catch.toLowerCase().includes(q) ||
          t.eightTraits.some((tr) => tr.toLowerCase().includes(q));
        return catOk && textOk;
      });

      countLabel.textContent = `${filtered.length}タイプ表示中`;
      grid.innerHTML = "";

      filtered.forEach((t) => {
        const card = document.createElement("a");
        card.className = "catalog-item";
        card.href = `${t.id}/`;
        card.innerHTML = `
          <img src="../${t.image}" alt="${t.name}" loading="lazy">
          <h4>${t.name}</h4>
          <p>${t.catch}</p>
        `;
        grid.appendChild(card);
      });

      // Secret search-box hack for ARG investigation
      const secretTriggers = ["佐伯", "北北東", "きたきたひがし", "サボテン", "相談", "失踪", "089", "2011", "拓海", "七海", "ノパル", "救済", "000", "録音"];
      if (q && secretTriggers.some((kw) => q.includes(kw.toLowerCase()))) {
        const cache = document.createElement("div");
        cache.className = "search-cache-hit";
        cache.innerHTML = `
          <div>[ARCHIVE CACHE MATCH: "${q}"]</div>
          <div>・関連スレッド：<a href="../notes/soudan.html">おしえて！匿名相談室（保存ログ）</a></div>
          <div>・調査メモ：<a href="../notes/matome.html">都内連続失踪と「聖ノパル教会」関連メモ</a></div>
          <div>・記者手記：<a href="https://sync-loft.com/saeki-report/" target="_blank" rel="noopener">佐伯の取材メモ（外部アーカイブ）</a></div>
        `;
        grid.appendChild(cache);
      }
    }

    document.querySelectorAll("#catalog-tabs .cat-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#catalog-tabs .cat-tab").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        activeCat = btn.dataset.cat;
        renderCatalog();
      });
    });

    document.getElementById("catalog-search").addEventListener("input", (e) => {
      searchQuery = e.target.value;
      renderCatalog();
    });

    renderCatalog();
    return;
  }

  // --- DETAIL PAGE (/types/<id>/) ---
  if (pageType === "detail") {
    const typeId = document.body.dataset.typeId;
    const typeIdx = CAREER_TYPES.findIndex((t) => t.id === typeId);
    const typeObj = CAREER_TYPES[typeIdx];
    if (!typeObj) return;
    try {
      if (!localStorage.getItem("nopal_user_type_name")) {
        localStorage.setItem("nopal_user_type_name", typeObj.name);
      }
    } catch (_) {}

    // 1. Track Compatibility Maze Progress silently (no game UI)
    if (!isNoriMode) {
      const prevStep = parseInt(sessionStorage.getItem(MAZE_KEY) || "-1", 10);
      let nextStep = -1;
      if (typeId === MAZE_ROUTE[0]) {
        nextStep = 0;
      } else if (prevStep >= 0 && typeId === MAZE_ROUTE[prevStep + 1]) {
        nextStep = prevStep + 1;
      }

      if (nextStep >= 0) {
        sessionStorage.setItem(MAZE_KEY, String(nextStep));
        if (nextStep === MAZE_ROUTE.length - 1) {
          sessionStorage.removeItem(MAZE_KEY);
          window.location.replace("../../sacred-archive/");
          return;
        } else if (nextStep >= 1) {
          document.title = TAB_TITLES[nextStep - 1] || "……";
          document.body.style.backgroundColor = "#f5efe6";
          const footerP = document.querySelector(".app-footer p");
          if (footerP) {
            const msgs = [
              "© 2026 ……見ています",
              "© 2026 あと三人です",
              "© 2026 もうすぐお迎えできます",
              "© 2026 扉が開きます"
            ];
            footerP.textContent = msgs[nextStep - 1] || "……";
            footerP.style.color = "#991b1b";
          }
        }
      } else {
        sessionStorage.removeItem(MAZE_KEY);
      }
    }

    // 2. Hidden Terminal Trigger + subtle uncanny eye-shift on fortuneteller
    if (!isNoriMode && typeId === "fortuneteller") {
      const avatar = document.querySelector(".result-avatar");
      if (avatar) {
        avatar.style.cursor = "pointer";
        avatar.addEventListener("click", openSecretTerminalModal);
        setInterval(() => {
          avatar.style.transition = "transform 0.12s ease, filter 0.12s ease";
          avatar.style.transform = "scale(1.03) translateX(1.5px)";
          avatar.style.filter = "contrast(120%)";
          setTimeout(() => {
            avatar.style.transform = "";
            avatar.style.filter = "";
          }, 180);
        }, 4200);
      }
    }

    function openSecretTerminalModal() {
      let modal = document.getElementById("secret-terminal-modal");
      if (!modal) {
        modal = document.createElement("div");
        modal.id = "secret-terminal-modal";
        modal.className = "modal open";
        modal.innerHTML = `
          <div class="terminal-modal-box">
            <h3>ST. NOPAL // 霊跡記録室 認証</h3>
            <p>教団内部記録庫への接続を確認しています。<br>代表の聖名、または本山の地名を入力してください。</p>
            <input type="text" id="terminal-pass-input" placeholder="認証語を入力…">
            <div id="terminal-pass-err" class="terminal-modal-err"></div>
            <div class="terminal-modal-actions">
              <button type="button" id="terminal-pass-submit" class="terminal-btn">照合</button>
              <button type="button" id="terminal-pass-close" class="terminal-btn secondary">閉じる</button>
            </div>
          </div>
        `;
        document.body.appendChild(modal);

        document.getElementById("terminal-pass-close").addEventListener("click", () => {
          modal.classList.remove("open");
        });

        document.getElementById("terminal-pass-submit").addEventListener("click", () => {
          const val = document.getElementById("terminal-pass-input").value.trim().toLowerCase();
          const valid = ["テピート", "ノパリ", "マテオ・ノパリ", "マテオノパリ", "nohpalli", "nopales", "tepito"];
          if (valid.includes(val)) {
            window.location.href = "../../protocol/";
          } else {
            document.getElementById("terminal-pass-err").textContent = "認証に失敗しました。";
          }
        });
      } else {
        modal.classList.add("open");
      }
    }

    // 3. Radar Chart & Stat Bars
    const cat = CATEGORIES[typeObj.category];
    const svg = document.getElementById("res-radar");
    if (svg) {
      const cx = 130;
      const cy = 130;
      const maxR = 82;
      const stats = typeObj.stats;
      const count = stats.length;

      let html = "";
      [0.25, 0.5, 0.75, 1].forEach((rRatio) => {
        const pts = [];
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
          const r = maxR * rRatio;
          pts.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
        }
        html += `<polygon points="${pts.join(" ")}" fill="none" stroke="#cbd5e1" stroke-width="1.5"/>`;
      });

      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
        const x2 = cx + maxR * Math.cos(angle);
        const y2 = cy + maxR * Math.sin(angle);
        html += `<line x1="${cx}" y1="${cy}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#cbd5e1" stroke-width="1.5"/>`;

        const lx = cx + (maxR + 22) * Math.cos(angle);
        const ly = cy + (maxR + 22) * Math.sin(angle);
        html += `<text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#111827">${STAT_LABELS[i]}</text>`;
      }

      const dataPts = stats.map((val, i) => {
        const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
        const r = (val / 100) * maxR;
        return `${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`;
      });

      html += `<polygon points="${dataPts.join(" ")}" fill="${cat.color}" fill-opacity="0.38" stroke="#111827" stroke-width="2.5"/>`;
      svg.innerHTML = html;
    }

    const barsEl = document.getElementById("res-stat-bars");
    if (barsEl) {
      barsEl.innerHTML = "";
      typeObj.stats.forEach((val, idx) => {
        const row = document.createElement("div");
        row.className = "stat-row";
        row.innerHTML = `
          <span class="stat-name">${STAT_LABELS[idx]}</span>
          <div class="stat-track">
            <div class="stat-fill" style="width:${val}%;background:${cat.color}"></div>
          </div>
          <span class="stat-score">${val}</span>
        `;
        barsEl.appendChild(row);
      });
    }

    // 4. SNS Share Buttons (X, Instagram, TikTok)
    const shareText = `私のゆるっと天職診断は【${typeObj.name}】（シンクロ率${typeObj.matchRate}%）でした！\n友達と被ったら奇跡レベルｗ あなたはどれ？👇\n#ゆるっと100タイプ天職診断`;
    const shareUrl = window.location.origin + window.location.pathname;
    const xBtn = document.getElementById("share-x-btn");
    const igBtn = document.getElementById("share-ig-btn");
    const ttBtn = document.getElementById("share-tt-btn");

    if (xBtn) {
      xBtn.href = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`;
    }
    if (igBtn) {
      igBtn.addEventListener("click", (e) => {
        e.preventDefault();
        if (navigator.clipboard) navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
        alert("診断結果とURLをコピーしました！Instagramを開きます。");
        window.open("https://www.instagram.com/", "_blank", "noopener");
      });
    }
    if (ttBtn) {
      ttBtn.addEventListener("click", (e) => {
        e.preventDefault();
        if (navigator.clipboard) navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
        alert("診断結果とURLをコピーしました！TikTokを開きます。");
        window.open("https://www.tiktok.com/", "_blank", "noopener");
      });
    }
  }
})();
