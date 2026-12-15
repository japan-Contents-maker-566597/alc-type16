(function () {
  const postId = document.body.dataset.postId;
  if (!postId) return;

  const INITIAL_COMMENTS = {
    "post-5": [
      { name: "通りすがり", time: "2026-12-06 09:14", body: "この記事の人の言っていることは全部デマですよ。皆さん騙されないでください。" },
      { name: "元同僚", time: "2026-12-06 11:02", body: "佐伯は昔から虚言癖がひどく、前の職場でも部下へのパワハラで問題を起こして辞めた人間です。頭がおかしくなったんだと思います。" },
      { name: "近隣住民", time: "2026-12-06 14:38", body: "ただのアクセス稼ぎの妄想記事ですね。真面目にボランティア活動をされている団体をカルト扱いするのは悪質すぎるので、すでに通報しておきました。" },
      { name: "一般市民", time: "2026-12-07 02:11", body: "上のコメントの方々に同意です。この記者の言うことは一切信用できません。診断サイトもただの楽しいエンタメなのに迷惑ですね。" }
    ],
    "post-4": [
      { name: "渋谷・青年部", time: "2026-12-05 03:21", body: "佐伯様、夜分遅くまでお疲れ様でございます。ただいま玄関の前にお迎えが上がっておりますので、どうぞ鍵をお開けください。" },
      { name: "考察班K", time: "2026-12-06 01:08", body: "え、3:18投稿の3分後にヤバいコメントついてない？しかも記事にある『謎の占い師』の目をクリックしたら本当に黒い認証画面出た。合言葉は『聖ノパル教会』の教義ページに書いてあった聖地・聖名のカタカナだったわ。" },
      { name: "通りすがり", time: "2026-12-06 23:45", body: ">>考察班K ちなみに占い師の『相性のいい天職』リンクから、酒を注ぐ人→奇術師→道化→音を回す人→配信者って順に6回辿っても裏の入り口に飛ばされたんだけど、これ何の仕掛け？タブの文字まで勝手におかしくなった。" }
    ],
    "post-3": [
      { name: "匿名", time: "2026-12-04 10:15", body: "この人の言っていること全部嘘ですよ。近所の人もみんな迷惑しています。あと、今住んでるの杉並区の〇〇ですよね？" },
      { name: "通りすがり", time: "2026-12-04 19:12", body: "どこに住んでるのか教えてくれませんか？直接お話がしたいです。今夜ご自宅に伺ってもよろしいですか？" },
      { name: "オカルト民", time: "2026-12-04 22:40", body: "コメント欄なんかめちゃくちゃ怖くない？信者か知らんけど佐伯の住所特定しようとしてるやつ湧いてるぞ…" }
    ],
    "post-2": [
      { name: "都内在住", time: "2026-12-01 21:05", body: "うちの近所の友達も最近やたら部屋の北北東にサボテン置いてインスタ上げててゾッとした。" },
      { name: "匿名", time: "2026-12-02 01:33", body: "あんた嘘ばっかり書いて恥ずかしくないの？2階の角部屋でしたよね？玄関の鍵、ちゃんと閉まってますか？" }
    ],
    "post-1": [
      { name: "匿名", time: "2026-11-26 11:30", body: "普通に面白い診断だと思ってやってたけど、よく見たら古本屋の店主とかのタグ変だよね。" },
      { name: "無記名", time: "2026-11-27 18:40", body: "デマばかり書くな。お前がどこに住んでるか、もうすぐ分かるからな。" }
    ]
  };

  const storageKey = "saeki_comments_" + postId;
  const listEl = document.getElementById("comments-list");
  const countEl = document.getElementById("comments-count");
  const formEl = document.getElementById("comment-form");

  function loadComments() {
    const base = INITIAL_COMMENTS[postId] || [];
    let userAdded = [];
    try {
      userAdded = JSON.parse(localStorage.getItem(storageKey) || "[]");
    } catch (_) {}
    return [...base, ...userAdded];
  }

  function render() {
    const items = loadComments();
    if (countEl) countEl.textContent = items.length;
    if (!listEl) return;
    listEl.innerHTML = "";
    items.forEach((c) => {
      const div = document.createElement("div");
      div.className = "comment-item";
      const meta = document.createElement("div");
      meta.className = "comment-meta";
      meta.textContent = `${c.name} ／ ${c.time}`;
      const p = document.createElement("p");
      p.textContent = c.body;
      div.appendChild(meta);
      div.appendChild(p);
      listEl.appendChild(div);
    });
  }

  if (formEl) {
    formEl.addEventListener("submit", (e) => {
      e.preventDefault();
      const nameInput = document.getElementById("comment-name");
      const bodyInput = document.getElementById("comment-body");
      const name = (nameInput.value || "").trim() || "名無しの読者";
      const body = (bodyInput.value || "").trim();
      if (!body) return;

      const now = new Date();
      const time = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")} ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

      let userAdded = [];
      try {
        userAdded = JSON.parse(localStorage.getItem(storageKey) || "[]");
      } catch (_) {}
      userAdded.push({ name, time, body });
      localStorage.setItem(storageKey, JSON.stringify(userAdded));

      bodyInput.value = "";
      render();
    });
  }

  render();
})();
