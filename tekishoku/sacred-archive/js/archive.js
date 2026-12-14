(function () {
  function pad3(n) {
    return String(n).padStart(3, "0");
  }

  // Exact eye-band height for 3:4 portraits (864x1152 -> viewBox 100x133, eyes at y ~ 50..58)
  function buildSealOverlay(seed, styleType, isDamaged) {
    const isRed = styleType === 1;
    const isTape = styleType === 2;
    const isMarker = styleType === 3;
    const centerY = 53 + ((seed % 5) - 2);
    const lines = [];

    // Optional film scratches / ink blotches for damaged records
    const scratch = isDamaged
      ? `<line x1="${15 + (seed % 30)}" y1="0" x2="${20 + (seed % 30)}" y2="133" stroke="#050505" stroke-width="1.2" opacity="0.6"/>
         <circle cx="${70 - (seed % 20)}" cy="${88 + (seed % 15)}" r="10" fill="#040404" opacity="0.75"/>`
      : "";

    if (isTape) {
      const rot = ((seed % 7) - 3) * 0.8;
      return `<svg class="scribble-overlay" viewBox="0 0 100 133" preserveAspectRatio="none">
        ${scratch}
        <rect x="12" y="${centerY - 10}" width="76" height="20" fill="#080808" opacity="0.98" transform="rotate(${rot} 50 ${centerY})"/>
        <rect x="14" y="${centerY - 9}" width="72" height="18" fill="none" stroke="#222" stroke-width="0.6" transform="rotate(${rot} 50 ${centerY})"/>
      </svg>`;
    }

    if (isMarker) {
      const rot = ((seed % 5) - 2) * 1.1;
      return `<svg class="scribble-overlay" viewBox="0 0 100 133" preserveAspectRatio="none">
        ${scratch}
        <path d="M 10 ${centerY} L 90 ${centerY + rot}" stroke="#050505" stroke-width="20" stroke-linecap="butt" opacity="0.97"/>
        <path d="M 14 ${centerY - 3} L 86 ${centerY - 2 + rot}" stroke="#141414" stroke-width="8" stroke-linecap="round" opacity="0.9"/>
      </svg>`;
    }

    const mainColor = isRed ? "#6e0a0a" : "#060606";
    const subColor = isRed ? "#380303" : "#151515";

    lines.push(`<path d="M 16 ${centerY} L 84 ${centerY}" stroke="${mainColor}" stroke-width="13" stroke-linecap="round" opacity="0.92"/>`);
    for (let i = 0; i < 24; i++) {
      const y1 = centerY + ((i * 7 + seed * 3) % 20) - 10;
      const y2 = centerY + ((i * 11 + seed * 5) % 20) - 10;
      const x1 = 10 + ((i * 9 + seed) % 14);
      const x2 = 90 - ((i * 5 + seed) % 14);
      const cx = 50 + ((i % 2 === 0 ? 1 : -1) * (10 + (seed % 8)));
      const cy = (y1 + y2) / 2 + ((i % 3) - 1) * 4;
      const w = 2.8 + ((i + seed) % 3) * 1.1;
      const c = i % 3 === 0 ? subColor : mainColor;
      lines.push(`<path d="M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" opacity="0.95"/>`);
    }
    return `<svg class="scribble-overlay" viewBox="0 0 100 133" preserveAspectRatio="none">${scratch}${lines.join("")}</svg>`;
  }

  function buildPhotoStyle(seed) {
    const flip = seed % 2 === 0 ? -1 : 1;
    const scale = (1.02 + (seed % 4) * 0.04).toFixed(2);
    const rot = (((seed * 3) % 5) - 2) * 0.6;
    const contrast = 125 + (seed % 6) * 12;
    const bright = 68 + (seed % 5) * 6;
    return `transform: scaleX(${flip}) scale(${scale}) rotate(${rot}deg); filter: grayscale(100%) contrast(${contrast}%) brightness(${bright}%);`;
  }

  // Slow viscous coagulated blood-drip overlay while reading dossiers
  if (!document.querySelector(".blood-curtain")) {
    const svgFilter = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svgFilter.setAttribute("style", "position:absolute;width:0;height:0;");
    svgFilter.innerHTML = `<defs><filter id="blood-goo"><feTurbulence type="fractalNoise" baseFrequency="0.02 0.06" numOctaves="2" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="4"/></filter></defs>`;
    document.body.appendChild(svgFilter);

    const curtain = document.createElement("div");
    curtain.className = "blood-curtain";
    const streams = [
      { left: "2.5%", dur: "68s", delay: "0s", w: "14px" },
      { left: "6.5%", dur: "92s", delay: "-18s", w: "7px" },
      { left: "13%", dur: "84s", delay: "-35s", w: "18px" },
      { left: "84%", dur: "78s", delay: "-12s", w: "11px" },
      { left: "91%", dur: "96s", delay: "-41s", w: "20px" },
      { left: "96%", dur: "64s", delay: "-7s", w: "9px" }
    ];
    streams.forEach((s) => {
      const d = document.createElement("div");
      d.className = "blood-stream";
      d.style.left = s.left;
      d.style.width = s.w;
      d.style.setProperty("--dur", s.dur);
      d.style.animationDelay = s.delay;
      curtain.appendChild(d);
    });
    document.body.appendChild(curtain);
  }

  const CLEARANCE_KEY = "nopal_clearance_tier";
  function getClearance() {
    const v = parseInt(localStorage.getItem(CLEARANCE_KEY) || "1", 10);
    return (v >= 1 && v <= 3) ? v : 1;
  }
  function requiredTierForWard(ward) {
    if (!ward) return 1;
    if (ward.includes("第二")) return 2;
    if (ward.includes("第三") || ward.includes("第四") || ward.includes("最奥") || ward.includes("懲罰")) return 3;
    return 1;
  }

  const page = document.body.dataset.archivePage;

  if (page === "index") {
    const grid = document.getElementById("cult-grid");
    const searchInput = document.getElementById("cult-search-input");
    const wardSelect = document.getElementById("cult-ward-select");
    const hitCount = document.getElementById("cult-hit-count");
    const statusLine = document.getElementById("clearance-status-line");
    const gateBox = document.getElementById("clearance-gate-box");
    if (!grid || !window.CULT_RECORDS) return;

    function renderClearanceGate() {
      const tier = getClearance();
      const labels = {
        1: "現在の閲覧権限：見習い信徒（地下第一区画のみ閲覧可）",
        2: "現在の閲覧権限：青年部権限（地下第一・第二区画が解錠されました）",
        3: "現在の閲覧権限：幹部権限（全区画および「記録一〇一：照合の儀」が解錠されました）"
      };
      if (statusLine) statusLine.textContent = labels[tier] || labels[1];

      if (wardSelect) {
        Array.from(wardSelect.options).forEach((opt) => {
          if (opt.value === "第二") opt.disabled = tier < 2;
          if (opt.value === "第三" || opt.value === "第四") opt.disabled = tier < 3;
        });
      }

      if (!gateBox) return;
      if (tier === 1) {
        gateBox.innerHTML = `
          <div style="font-size:13px;color:#d4d8d2;margin-bottom:8px;">
            <strong>【閲覧権限の昇格：青年部権限（第二区画の解錠）】</strong><br>
            第二区画の記録を拝読するには、第一区画の記録（062等）や教団公式サイトにも記されし、御神体の根を拝受した<strong>「メキシコの地区名（カタカナ4文字）」</strong>をご入力ください。
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <input type="text" id="tier-pass-input" placeholder="カタカナ4文字…" style="flex:1;min-width:180px;background:#090b09;color:#d4d8d2;border:1px solid #354235;padding:7px 10px;font-family:inherit;">
            <button type="button" id="tier-pass-btn" style="background:#3a1010;color:#fde2e2;border:1px solid #7f1d1d;padding:7px 14px;cursor:pointer;font-family:inherit;">権限照合</button>
          </div>
          <div id="tier-pass-err" style="font-size:12px;color:#f87171;margin-top:6px;"></div>
        `;
        document.getElementById("tier-pass-btn").addEventListener("click", () => {
          const val = document.getElementById("tier-pass-input").value.trim().toLowerCase();
          if (val === "テピート" || val === "てぴーと" || val === "tepito") {
            localStorage.setItem(CLEARANCE_KEY, "2");
            renderClearanceGate();
            renderGrid();
          } else {
            document.getElementById("tier-pass-err").textContent = "一致いたしません。第一区画の記録（062等）や教団サイトをご確認ください。";
          }
        });
      } else if (tier === 2) {
        gateBox.innerHTML = `
          <div style="font-size:13px;color:#d4d8d2;margin-bottom:8px;">
            <strong>【閲覧権限の昇格：幹部権限（第三・第四区画および記録101の解錠）】</strong><br>
            さらに奥の記録へ進むには、第二区画の記録にも通じる、魂の受信軸となる<strong>「聖なる方角（漢字3文字）」</strong>をご入力ください。
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <input type="text" id="tier-pass-input" placeholder="漢字3文字…" style="flex:1;min-width:180px;background:#090b09;color:#d4d8d2;border:1px solid #354235;padding:7px 10px;font-family:inherit;">
            <button type="button" id="tier-pass-btn" style="background:#3a1010;color:#fde2e2;border:1px solid #7f1d1d;padding:7px 14px;cursor:pointer;font-family:inherit;">権限照合</button>
          </div>
          <div id="tier-pass-err" style="font-size:12px;color:#f87171;margin-top:6px;"></div>
        `;
        document.getElementById("tier-pass-btn").addEventListener("click", () => {
          const val = document.getElementById("tier-pass-input").value.trim();
          if (val === "北北東" || val === "ほくほくとう") {
            localStorage.setItem(CLEARANCE_KEY, "3");
            renderClearanceGate();
            renderGrid();
          } else {
            document.getElementById("tier-pass-err").textContent = "一致いたしません。第二区画の記録や相談掲示板をご確認ください。";
          }
        });
      } else {
        gateBox.innerHTML = `
          <div style="font-size:13px;color:#fca5a5;">
            <strong>【幹部権限 認証済み】</strong> 全百柱の記録および最深部「<a href="ritual.html" style="color:#fff;text-decoration:underline;">記録一〇一：照合の儀</a>」への接続が許可されております。御神体があなた様を歓迎しております。
          </div>
        `;
      }
    }

    function renderGrid() {
      const tier = getClearance();
      const q = (searchInput ? searchInput.value : "").trim();
      const ward = wardSelect ? wardSelect.value : "all";
      grid.innerHTML = "";

      const filtered = window.CULT_RECORDS.filter((rec) => {
        if (requiredTierForWard(rec.ward) > tier) return false;
        const wardOk = ward === "all" || rec.ward.includes(ward);
        const textOk =
          !q ||
          rec.name.includes(q) ||
          rec.background.includes(q) ||
          rec.reason.includes(q) ||
          rec.note.includes(q) ||
          pad3(rec.id).includes(q);
        return wardOk && textOk;
      });

      if (hitCount) hitCount.textContent = `${filtered.length}件表示（全100柱中）`;

      filtered.forEach((rec) => {
        const a = document.createElement("a");
        a.className = "cult-card";
        a.href = `record.html?id=${rec.id}`;
        const dmgCls = rec.redacted ? " is-damaged" : "";
        const imgStyle = buildPhotoStyle(rec.id);
        a.innerHTML = `
          <div class="portrait-frame${dmgCls}">
            <img src="${rec.photo}" alt="記録${pad3(rec.id)}" style="${imgStyle}" loading="lazy">
            ${buildSealOverlay(rec.id, rec.sealStyle, rec.redacted)}
          </div>
          <div class="cult-card-no">記録 ${pad3(rec.id)}</div>
          <div class="cult-card-name">${rec.name}（${rec.age}）</div>
          <div class="cult-card-date">${rec.date}</div>
        `;
        grid.appendChild(a);
      });

      if (!q && ward === "all") {
        const slot101 = document.createElement(tier >= 3 ? "a" : "div");
        slot101.className = "cult-card is-empty";
        if (tier >= 3) {
          slot101.href = "ritual.html";
          slot101.innerHTML = `
            <div class="cult-card-no" style="color:#c53030;">記録 101</div>
            <div class="cult-card-name" style="color:#fca5a5;margin:8px 0;">奉納予定枠（照合待機中）</div>
            <div class="cult-card-date" style="color:#9ca3af;">▶ ここより「記録一〇一：照合の儀」へお進みください</div>
          `;
        } else {
          slot101.innerHTML = `
            <div class="cult-card-no" style="color:#6b7280;">記録 101 [封印中]</div>
            <div class="cult-card-name" style="color:#9ca3af;margin:8px 0;">幹部権限が必要</div>
            <div class="cult-card-date" style="color:#6b7280;">※上の権限照合より段階的に昇格してください</div>
          `;
        }
        grid.appendChild(slot101);
      }
    }

    if (searchInput) searchInput.addEventListener("input", renderGrid);
    if (wardSelect) wardSelect.addEventListener("change", renderGrid);
    renderClearanceGate();
    renderGrid();
  }

  if (page === "record") {
    const params = new URLSearchParams(window.location.search);
    const id = parseInt(params.get("id") || "1", 10);
    const rec = (window.CULT_RECORDS || []).find((r) => r.id === id) || window.CULT_RECORDS[0];
    if (!rec) return;

    const reqTier = requiredTierForWard(rec.ward);
    if (getClearance() < reqTier) {
      const root = document.getElementById("dossier-root");
      if (root) {
        root.innerHTML = `
          <div class="sacred-seal" style="margin-top:0;">【 閲覧権限不足：${rec.ward} 】</div>
          <p class="dossier-body" style="margin-top:14px;">
            この記録（記録 ${pad3(rec.id)}）は上位の閲覧権限（階層${reqTier}）にて封鎖されております。<br>
            秘教本一覧画面の上部「権限照合」より、段階的に昇格をお済ませください。
          </p>
          <div class="dossier-nav" style="margin-top:20px;">
            <a href="./">← 秘教本一覧へ戻る</a>
            <span></span>
          </div>
        `;
      }
      return;
    }

    document.title = `記録 ${pad3(rec.id)}：${rec.name}｜聖ノパル教会 魂の秘教本図鑑`;
    const metaEl = document.getElementById("record-meta-id");
    if (metaEl) metaEl.textContent = `ARCHIVE NO.${pad3(rec.id)} // SEALED`;

    const root = document.getElementById("dossier-root");
    const dmgCls = rec.redacted ? " is-damaged" : "";
    const imgStyle = buildPhotoStyle(rec.id);
    const prevLink = rec.id > 1 ? `<a href="record.html?id=${rec.id - 1}">← 前の記録（${pad3(rec.id - 1)}）</a>` : `<span></span>`;
    const nextLink = rec.id < 100 ? `<a href="record.html?id=${rec.id + 1}">次の記録（${pad3(rec.id + 1)}） →</a>` : `<a href="ritual.html">記録 101：照合の儀へ →</a>`;

    root.innerHTML = `
      <div class="dossier-top">
        <div class="dossier-photo-col">
          <div class="portrait-frame${dmgCls}">
            <img src="${rec.photo}" alt="記録${pad3(rec.id)}" style="${imgStyle}">
            ${buildSealOverlay(rec.id, rec.sealStyle, rec.redacted)}
          </div>
          <div class="dossier-seal-note">※肉体の窓（両眼）は教義に基づき封印済み</div>
        </div>
        <div>
          <table class="dossier-table">
            <tr><th>記録番号</th><td>第 ${pad3(rec.id)} 柱</td></tr>
            <tr><th>俗名（享年）</th><td>${rec.name}（当時 ${rec.age}歳）</td></tr>
            <tr><th>生前の身元</th><td>${rec.background}</td></tr>
            <tr><th>還御日時</th><td>${rec.date}</td></tr>
            <tr><th>保管区画</th><td>${rec.ward}</td></tr>
            <tr><th>奉納部位</th><td>${rec.part}</td></tr>
          </table>
        </div>
      </div>

      ${rec.profile ? `<h2 class="dossier-section-title">一、生前の素性と心の渇き</h2><p class="dossier-body">${rec.profile}</p>` : ""}

      <h2 class="dossier-section-title">${rec.profile ? "二、接触から還御までの経過" : "生前の様子と御許へお迎えした経緯"}</h2>
      <p class="dossier-body">${rec.reason}</p>

      ${rec.excerpt ? `<div class="hand-note" style="color:#d4d8d2;border-color:#3d4d3d;background:#090c09;line-height:1.85;margin:16px 0;"><strong>【添付資料：押収端末・最後の記録】</strong><br>${rec.excerpt}</div>` : ""}

      ${(rec.evidenceType && rec.evidenceType !== "audio") ? `
        <div style="margin:18px 0;padding:12px;border:1px solid #2c3a2c;background:#070907;">
          <div style="font-size:12px;color:#8fa38d;margin-bottom:8px;">▶ 添付画像資料：${rec.evidenceTitle || "押収証拠"}</div>
          <img src="evidence/ev_${rec.id}.png" alt="${rec.evidenceTitle || "添付資料"}" style="width:100%;max-width:520px;display:block;border:1px solid #222;margin:0 auto;">
        </div>
      ` : ""}

      ${rec.evidenceType === "audio" ? `
        <div style="margin:18px 0;padding:14px;border:1px solid #4a1e1e;background:#100808;">
          <div style="font-size:12px;color:#fca5a5;margin-bottom:8px;">▶ 押収録音データ：${rec.evidenceTitle || "音声記録"}</div>
          <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
            <button type="button" id="play-ev-tape" style="background:#3a1010;color:#fde2e2;border:1px solid #7f1d1d;padding:7px 14px;font-size:12px;cursor:pointer;">▶ 録音データを再生（00:03）</button>
            <div style="display:flex;align-items:flex-end;gap:3px;height:22px;">
              <span style="width:3px;height:8px;background:#8b1a1a;"></span>
              <span style="width:3px;height:18px;background:#8b1a1a;"></span>
              <span style="width:3px;height:12px;background:#8b1a1a;"></span>
              <span style="width:3px;height:21px;background:#c53030;"></span>
              <span style="width:3px;height:10px;background:#8b1a1a;"></span>
              <span style="width:3px;height:16px;background:#8b1a1a;"></span>
              <span style="width:3px;height:7px;background:#8b1a1a;"></span>
              <span style="width:3px;height:19px;background:#c53030;"></span>
              <span style="width:3px;height:11px;background:#8b1a1a;"></span>
            </div>
          </div>
          ${(rec.evidenceLines && rec.evidenceLines.length) ? `<p style="font-size:12px;color:#d4d8d2;margin-top:10px;line-height:1.7;">${rec.evidenceLines.join("<br>")}</p>` : ""}
        </div>
      ` : ""}

      <h2 class="dossier-section-title">${rec.profile ? "三、奉納後の所見・御神体の反応" : "記録係・幹部所見"}</h2>
      <p class="dossier-body">${rec.note}</p>

      ${rec.handNote ? `<div class="hand-note">${rec.handNote}</div>` : ""}
      ${rec.redSeal ? `<div class="sacred-seal">${rec.redSeal}</div>` : ""}

      <div class="dossier-nav">
        ${prevLink}
        ${nextLink}
      </div>
    `;

    const tapeBtn = document.getElementById("play-ev-tape");
    if (tapeBtn && window.NopalAudio && window.NopalAudio.playEvidenceTape) {
      tapeBtn.addEventListener("click", () => {
        window.NopalAudio.playEvidenceTape();
        tapeBtn.textContent = "■ 再生中…（雑音混じり）";
        setTimeout(() => { tapeBtn.textContent = "▶ 録音データを再生（00:03）"; }, 3500);
      });
    }
  }
})();
