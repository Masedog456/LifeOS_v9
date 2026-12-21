// Standalone sandboxed map. Data is inserted only as escaped JSON by project().
export const view = `<!doctype html>
<html lang="en">
  <meta charset="utf-8" /><meta
    http-equiv="Content-Security-Policy"
    content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"
  /><meta name="viewport" content="width=device-width,initial-scale=1" /><title>
    LifeOS · Idea map
  </title>
  <style>
    * {
      box-sizing: border-box;
    }
    body {
      margin: 0;
      background: #09141f;
      color: #eaf1f6;
      font: 14px system-ui;
      overflow: hidden;
    }
    canvas {
      position: fixed;
      inset: 0;
      touch-action: none;
      cursor: grab;
    }
    nav,
    aside,
    footer,
    #hint {
      position: fixed;
      background: #112332f7;
      border: 1px solid #304354;
      border-radius: 16px;
      padding: 10px;
      box-shadow: 0 8px 30px #0003;
    }
    nav,
    footer {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    nav {
      top: 14px;
      left: 14px;
      right: 14px;
    }
    strong {
      font: 23px Georgia;
      margin: 0 10px;
    }
    input,
    button,
    select {
      font: inherit;
      background: #1b3447;
      color: inherit;
      border: none;
      padding: 10px;
      border-radius: 9px;
      min-width: 0;
      cursor: pointer;
    }
    input {
      flex: 1;
      cursor: text;
      background: #091927;
    }
    input::placeholder {
      color: #b6c7d3;
    }
    button:hover,
    button.active {
      background: #396378;
    }
    footer {
      bottom: 14px;
      left: 14px;
    }
    #hint {
      bottom: 16px;
      right: 14px;
      font-size: 13px;
      color: #c6d8e1;
      pointer-events: none;
    }
    aside {
      overflow-wrap: anywhere;
      right: 14px;
      top: 96px;
      width: 330px;
      max-height: calc(100% - 174px);
      overflow: auto;
      padding: 16px;
    }
    aside button {
      width: 100%;
      margin: 3px 0;
      text-align: left;
    }
    #close {
      float: right;
      width: auto;
    }
    h2 {
      font: 23px Georgia;
      line-height: 1.25;
    }
    small {
      color: #83dec7;
      letter-spacing: 1px;
      text-transform: uppercase;
      display: block;
      margin: 13px 0 6px;
    }
    p {
      color: #b8cbd7;
      line-height: 1.5;
    }
    #pct {
      text-align: center;
      min-width: 48px;
    }
    #trace {
      background: #ffcb84;
      color: #102435;
      font-weight: bold;
    }
    #trace:disabled {
      opacity: 0.55;
    }
    #hint b {
      color: #92dfcd;
    }
    @media (max-width: 760px) {
      nav {
        flex-wrap: wrap;
        inset: 6px 6px auto;
      }
      strong,
      #hint {
        display: none;
      }
      input {
        flex: 1 0 100%;
      }
      select {
        flex: 1;
        width: 50px;
      }
      aside {
        inset: auto 6px 72px;
        width: auto;
        max-height: 36dvh;
      }
      footer {
        bottom: 6px;
        left: 6px;
        padding: 6px;
      }
      button,
      select {
        font-size: 13px;
      }
    }
  </style>
  <canvas
    id="c"
    aria-label="Interactive network. Use search or branches for keyboard navigation."
  ></canvas>
  <nav>
    <strong>Idea atlas</strong
    ><input
      type="search"
      id="q"
      placeholder="Search ideas, branches or themes"
      aria-label="Search map"
    /><select id="jump" aria-label="Branches">
      <option value="">Branches</option></select
    ><button id="recent">Ideas</button><button id="relations">Links</button
    ><button id="guide">Guide</button>
  </nav>
  <aside hidden id="panel">
    <button id="close" aria-label="Close panel">X</button>
    <div id="detail"></div>
  </aside>
  <footer>
    <button id="minus">-</button><span id="pct"></span
    ><button id="plus">+</button><button id="fit">Fit all</button
    ><button id="back">Back</button><button id="clear">Reset</button>
  </footer>
  <div id="hint">
    <b>ideas</b>　 Drag to pan · Pinch or scroll to zoom · Select a node
  </div>
  <script type="application/json" id="payload">
    REPLACE_PAYLOAD
  </script>
  <script>
    const {
      branches: D,
      themes: T,
      records,
    } = JSON.parse(document.getElementById("payload").textContent);
    const $ = (id) => document.getElementById(id),
      ctx = $("c").getContext("2d"),
      N = [],
      E = [],
      A = [],
      L = [],
      B = [],
      palette = ["#75e4c4", "#ffbf7a", "#b5a5ff"],
      groups = [
        [0, 1, 2, 9],
        [3, 4, 5, 10],
        [6, 7, 8, 11],
      ],
      words = ["UNDERSTAND", "LIBERATE", "CREATE"],
      tau = Math.PI * 2;
    let W,
      H,
      S,
      X,
      Y,
      sel = null,
      origin = null,
      path = [],
      hist = [],
      theme = "",
      links = false,
      found = [],
      hits = [],
      pending = false;
    function edge(a, b, r = "") {
      E.push([a, b, r]);
      A[a.id].push([b, r]);
      A[b.id].push([a, r]);
    }
    function add(t, x, y, w, h, k, p = null, col = "#ffffff") {
      let o = { t, x, y, w, h, k, p, col, id: N.length, kids: [] };
      N.push(o);
      A.push([]);
      if (p) {
        p.kids.push(o);
        edge(p, o);
      }
      return o;
    }
    let root = add("IDEA MAP", 0, 0, 1070, 340, 0);
    let hubs = (D.length ? words : []).map((s, j) => {
      let a = ((j * 4 + 1.5) * tau) / 12 - Math.PI * 0.75;
      return add(
        s,
        Math.cos(a) * 1320,
        Math.sin(a) * 995,
        825,
        220,
        1,
        root,
        palette[j],
      );
    });
    D.forEach(([a, ...gs], i) => {
      let j = groups.findIndex((g) => g.includes(i)),
        ang = ((4 * j + groups[j].indexOf(i)) * tau) / 12 - Math.PI * 0.75,
        x = Math.cos(ang) * 2970,
        y = Math.sin(ang) * 2390,
        col = palette[j],
        b = add(a[0], x, y - 390, 1120, 94, 2, hubs[j], col);
      B.push(b);
      b.i = i;
      $("jump").add(new Option(i + 1 + " · " + b.t, b.id));
      gs.forEach(([t, ...r], m) => {
        let u = x + (m - 1) * 390,
          g = add(t, u, y - 274, 374, 62, 3, b, col);
        r.forEach((v, z) => {
          let n = add(v, u, y - 200 + z * 65, 351, 59, 4, g, col);
          n.num = L.length;
          L.push(n);
        });
      });
    });
    for (let [r, ids] of Object.entries(T))
      ids.forEach((v, i) =>
        ids.slice(i + 1).forEach((w) => edge(L[v], L[w], r)),
      );
    const stop = new Set(
      "his her hers she him who which where its are was had our any get out has did been not but too those here all something don than still these much such one two said him this that the and event events care current first second test new way each added store interests system practice for you how work with this what they about that into use more new ideas idea create build make from have could through over give when can would your life personal using need like want should people every some their them just doing help thing things first like onto think being only after around other time take also there then going them many start app concept program system project online local private".split(
        " ",
      ),
    );
    const aliases = {
      hoops: "basketball",
      nba: "basketball",
      hoop: "basketball",
      bball: "basketball",
      kittens: "cat",
      kitten: "cat",
      cats: "cat",
      feline: "cat",
      kitty: "cat",
      animals: "animal",
      dogs: "dog",
      puppy: "dog",
      deliveries: "delivery",
      driver: "delivery",
      domino: "pizza",
      dominos: "pizza",
      movies: "film",
      movie: "film",
      cinema: "film",
      filmmaking: "film",
      vipassana: "meditation",
      meditate: "meditation",
      mindfulness: "meditation",
      kids: "child",
      kid: "child",
      children: "child",
      childhood: "child",
      childcare: "child",
      schools: "school",
      education: "teaching",
      teacher: "teaching",
      teach: "teaching",
      songs: "music",
      song: "music",
      choir: "music",
      gospel: "music",
      musical: "music",
      automated: "automation",
      automate: "automation",
      robots: "robot",
      robotics: "robot",
      entrepreneur: "business",
      businesses: "business",
      reading: "book",
      books: "book",
      sales: "selling",
      sell: "selling",
      fitness: "workout",
      training: "workout",
      knowledge: "research",
      running: "run",
      conqify: "lifeos",
      hoopsball: "basketball",
    };
    function tokens(s) {
      let words =
        s
          .slice(0, 8000)
          .normalize("NFKD")
          .toLowerCase()
          .replace(/['’]s\\b/g, "")
          .match(/[\\p{L}\\p{N}]+/gu) || [];
      return new Set(
        words
          .filter((w) => (w.length >= 3 || w === "ai") && !stop.has(w))
          .map((w) =>
            Object.hasOwn(aliases, w)
              ? aliases[w]
              : w.length > 4 && w.endsWith("s") && !w.endsWith("ss")
                ? w.slice(0, -1)
                : w,
          ),
      );
    }
    const posting = new Map(),
      seen = new Set(),
      fresh = [],
      cross = [];
    function key(s) {
      return s.trim().toLowerCase().replace(/\\s+/g, " ");
    }
    function indexNode(o) {
      seen.add(key(o.t));
      for (let w of tokens(o.t)) {
        if (!posting.has(w)) posting.set(w, []);
        posting.get(w).push(o);
      }
    }
    L.forEach(indexNode);
    let trays = [];
    for (let entry of records) {
      let text = entry.trim();
      if (!text || seen.has(key(text))) continue;
      let matches = new Map();
      for (let w of tokens(text)) {
        const peers = posting.get(w) || [];
        if (peers.length > 60) continue;
        for (let n of peers) {
          if (!matches.has(n)) matches.set(n, []);
          matches.get(n).push(w);
        }
      }
      let i = fresh.length,
        j = i % 30;
      if (j === 0) {
        let page = Math.floor(i / 30),
          bx = ((page % 5) - 2) * 1220,
          by = 3400 + Math.floor(page / 5) * 960;
        let b = add(
          "Ideas " + (page + 1),
          bx,
          by - 390,
          1120,
          94,
          2,
          root,
          "#ffd993",
        );
        b.extra = true;
        B.push(b);
        $("jump").add(new Option(b.t, b.id));
        trays = [-1, 0, 1].map((v, m) =>
          add(
            "Captures " + (i + 10 * m + 1) + " – " + (i + 10 * m + 10),
            bx + v * 390,
            by - 274,
            374,
            62,
            3,
            b,
            b.col,
          ),
        );
      }
      let g = trays[Math.floor(j / 10)],
        o = add(text, g.x, g.y + 74 + (j % 10) * 65, 351, 59, 4, g, g.col);
      o.num = L.length;
      o.auto = true;
      fresh.push(o);
      L.push(o);
      for (let [peer, terms] of matches) {
        let reason = "Shared terms · " + terms.join(", ");
        edge(o, peer, reason);
        cross.push([o, peer]);
      }
      indexNode(o);
    }
    function suggestions(o) {
      let rows = A[o.id]
        .filter(([v, r]) => r && (o.auto || v.auto))
        .sort((a, b) => b[1].length - a[1].length);
      return rows.length
        ? "<small>Suggested matches · " +
            rows.length +
            "</small>" +
            rows.map(([v, r]) => btn(v) + "<p>" + esc(r) + "</p>").join("")
        : o.auto
          ? "<p>No strong word match yet. This stays on the map and can match a future idea.</p>"
          : "";
    }
    function esc(s) {
      return String(s)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");
    }
    $("q").placeholder = "Search " + L.length + " entries";
    $("hint").textContent =
      L.length +
      " entries · " +
      fresh.length +
      " added · Scroll or pinch to zoom";
    $("recent").onclick = () => {
      openPanel(
        "<small>LifeOS · " +
          fresh.length +
          " added</small><p>Active captures and notes. Exact text repeats collapse. Suggested links use shared words and related terms on this device.</p>" +
          fresh.slice().reverse().map(btn).join(""),
      );
      if (fresh.length) overview(fresh.slice(-30));
    };

    function resize() {
      W = innerWidth;
      H = innerHeight;
      let d = Math.min(2, devicePixelRatio);
      $("c").width = W * d;
      $("c").height = H * d;
      $("c").style.width = W + "px";
      $("c").style.height = H + "px";
      ctx.setTransform(d, 0, 0, d, 0, 0);
      if (!S) fit();
      paint();
    }
    function center(x, y, s) {
      S = Math.min(4, Math.max(0.002, s));
      X = (W - (!$("panel").hidden && W > 760 ? 345 : 0)) / 2 - x * S;
      Y =
        (H +
          topY() -
          (!$("panel").hidden && W <= 760
            ? Math.min(H * 0.36, $("panel").offsetHeight)
            : 0) -
          68) /
          2 -
        y * S;
      paint();
    }
    function topY() {
      return $("jump").getBoundingClientRect().bottom + 15;
    }
    function fit() {
      let extra = 960 * Math.ceil(fresh.length / 150);
      center(
        0,
        extra / 2,
        Math.min((W - 20) / 7200, (H - topY() - 83) / (5800 + extra)),
      );
    }
    function zoom(s, x = W / 2, y = H / 2) {
      s = Math.max(0.002, Math.min(4, s));
      X = x + ((X - x) * s) / S;
      Y = y + ((Y - y) * s) / S;
      S = s;
      paint();
    }
    function paint() {
      if (!pending) {
        pending = true;
        requestAnimationFrame(draw);
      }
    }
    function rect(x, y, w, h, r, b, f, l = 1) {
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - h / 2, w, h, r);
      ctx.fillStyle = b;
      ctx.fill();
      if (f) {
        ctx.strokeStyle = f;
        ctx.lineWidth = l;
        ctx.stroke();
      }
    }
    function label(s, x, y, size, col, max, weight = 600) {
      ctx.font = weight + " " + size + "px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = col;
      ctx.fillText(s, x, y, max);
    }
    function line(a, b, col, width, dash = false) {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = col;
      ctx.lineWidth = width;
      if (dash) ctx.setLineDash([6, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    function draw() {
      pending = false;
      ctx.clearRect(0, 0, W, H);
      $("pct").textContent = Math.round(S * 100) + "%";
      hits = [];
      let related = new Set(sel ? A[sel.id].map((x) => x[0]) : []),
        focus = new Set([
          ...path,
          ...found,
          ...(theme ? T[theme].map((i) => L[i]) : []),
        ]);
      if (sel) focus.add(sel);
      let glow = new Set([...related, ...focus]);
      for (let o of glow) if (o.p) glow.add(o.p);
      let P = N.map((o) => ({ x: X + o.x * S, y: Y + o.y * S })),
        p = (o) => P[o.id];
      for (let b of B) {
        let { x, y } = p(b);
        rect(
          x,
          y + 390 * S,
          1178 * S,
          906 * S,
          30 * S,
          "#112331",
          glow.has(b) ? b.col : "#253e51",
          1.4,
        );
      }
      for (let [a, b, r] of E) {
        if (r || b.k > 2) continue;
        let u = p(a),
          v = p(b);
        if (b.k == 2) v = { x: v.x, y: v.y + 390 * S };
        line(u, v, b.col + "80", Math.max(1.2, 9 * S));
      }
      if (links || theme)
        for (let [r, ids] of Object.entries(T)) {
          if (theme && theme != r) continue;
          for (let i of ids.slice(1))
            line(
              p(L[ids[0]]),
              p(L[i]),
              theme ? "#ffe6aab0" : "#96bcdb38",
              theme ? 1.6 : 1,
              true,
            );
        }
      if (links)
        for (let [a, b] of cross) line(p(a), p(b), "#ffd99355", 1, true);
      if (sel)
        for (let [b, r] of A[sel.id])
          if (r || b.k >= 3)
            line(p(sel), p(b), r ? "#ffe0a49c" : "#90ffdf98", 1.6, !!r);
      path.slice(1).forEach((b, i) => line(p(path[i]), p(b), "#ffd170", 3));
      for (let o of [...N].reverse()) {
        let { x, y } = p(o),
          w = o.w * S,
          h = o.h * S,
          k = o.k,
          hot = focus.has(o),
          lit = related.has(o) || glow.has(o),
          col = o.col;
        if (k == 2 && S < 0.25) {
          y += 390 * S;
          h = Math.max(24, 150 * S);
          w = Math.max(Math.min(76, W * 0.19), w);
        }
        if (k < 2) {
          w = Math.max(w, k ? 74 : 94);
          h = Math.max(h, k ? 22 : 32);
        }
        if (x + w < 0 || x - w > W || y + h < 0 || y - h > H) continue;
        let fill = hot
          ? "#ffe0a3"
          : k < 3
            ? col
            : lit
              ? "#355563"
              : k == 3
                ? "#234254"
                : "#182e3e";
        rect(
          x,
          y,
          w,
          h,
          Math.min(12, h / 4),
          fill,
          hot ? "white" : lit ? col : null,
          hot ? 2 : 1,
        );
        hits.push({ x, y, w, h, o });
        if (k == 0) {
          label(
            o.t,
            x,
            y - h * 0.12,
            Math.max(11, 98 * S),
            "#102435",
            w * 0.94,
          );
          label(
            "CAPTURES AND NOTES",
            x,
            y + h * 0.22,
            Math.max(7, 45 * S),
            "#254454",
            w * 0.9,
          );
          continue;
        }
        if (k < 3) {
          label(
            o.t,
            x,
            y,
            Math.max(11, (k == 1 ? 75 : 48) * S),
            "#112332",
            w * 0.93,
          );
          continue;
        }
        if (k == 3 && S > 0.29)
          label(o.t, x, y, 23 * S, hot ? "#102435" : col, w * 0.93);
        if (k == 4 && S >= 0.43) {
          let size = 16 * S;
          ctx.font = "500 " + size + "px system-ui";
          let lines = [""];
          for (let word of o.t.slice(0, 160).split(" ")) {
            let l = lines.length - 1;
            if (
              ctx.measureText(lines[l] + " " + word).width > w - 18 * S &&
              l < 2
            )
              lines.push(word);
            else lines[l] += " " + word;
          }
          lines.forEach((t, i) =>
            label(
              t,
              x,
              y + (i - (lines.length - 1) / 2) * 17 * S,
              size,
              hot ? "#102435" : "#f4f8fa",
              w * 0.94,
              500,
            ),
          );
        }
      }
    }
    function openPanel(html) {
      $("panel").hidden = false;
      $("detail").innerHTML = html;
      $("panel").scrollTop = 0;
    }
    function btn(o) {
      return '<button data-id="' + o.id + '">' + esc(o.t) + "</button>";
    }
    function route(a, b) {
      let Q = [[a]],
        seen = new Set([a]);
      for (let r of Q) {
        let u = r.at(-1);
        if (u === b) return r;
        for (let [v] of A[u.id])
          if (!seen.has(v)) {
            seen.add(v);
            Q.push([...r, v]);
          }
      }
    }
    function overview(nodes) {
      let xs = nodes.map((o) => o.x),
        ys = nodes.map((o) => o.y),
        x = Math.min(...xs),
        y = Math.min(...ys),
        w = Math.max(...xs) - x,
        h = Math.max(...ys) - y;
      center(
        x + w / 2,
        y + h / 2,
        Math.min(
          (W - (W > 760 ? 370 : 24)) / (w + 520),
          (H - topY() - (W > 760 ? 90 : H * 0.36 + 82)) / (h + 230),
          1.4,
        ),
      );
    }
    function visit(o, save = true) {
      if (save && sel && sel != o) hist.push(sel);
      sel = o;
      found = [];
      theme = "";
      path = [];
      $("q").value = "";
      $("jump").value = "";
      if (origin && origin !== o) {
        path = route(origin, o);
        origin = null;
        openPanel(
          "<small>One shortest path · " +
            (path.length - 1) +
            " steps</small>" +
            path
              .map(
                (v, i) =>
                  (i
                    ? "<p>↳ " +
                      esc(
                        A[path[i - 1].id].find((a) => a[0] === v)[1] ||
                          "Map hierarchy",
                      ) +
                      "</p>"
                    : "") + btn(v),
              )
              .join(""),
        );
        overview(path);
        return;
      }
      let chain = [],
        u = o;
      while (u.p) {
        u = u.p;
        chain.unshift(u.t);
      }
      let ts = Object.keys(T).filter((r) => T[r].includes(o.num));
      openPanel(
        "<small>" +
          chain.join(" / ") +
          "</small><h2>" +
          esc(o.t) +
          "</h2>" +
          suggestions(o) +
          (o.k == 2 && !o.extra
            ? "<p>" + D[o.i][0][1] + "</p><p>" + D[o.i][0][3] + "</p>"
            : "") +
          "<button id=trace>Trace from here →</button>" +
          (ts.length
            ? "<small>Shared themes · suggested</small>" +
              ts
                .map(
                  (r) =>
                    '<button data-theme="' +
                    r +
                    '">' +
                    r +
                    " · " +
                    T[r].length +
                    "</button>",
                )
                .join("")
            : "") +
          (o.kids.length
            ? "<small>Explore</small>" + o.kids.map(btn).join("")
            : "") +
          (o.p ? "<small>Parent</small>" + btn(o.p) : "") +
          (o.k == 2
            ? "<small>Related branches</small>" +
              D[o.i][0][2]
                .split(",")
                .map((i) => btn(B[i]))
                .join("")
            : ""),
      );
      $("trace").onclick = () => {
        origin = o;
        openPanel(
          "<p>Start · " +
            esc(o.t) +
            "</p>Choose another node on the map or search for a destination. Reset cancels.",
        );
        $("q").focus();
      };
      if (o.k == 4) center(o.x, o.y, Math.min(1.4, (W - 26) / 360));
      else if (o.k == 3)
        center(
          o.x,
          o.y + 310,
          Math.min(
            (W - 28) / 390,
            (H - topY() - 80 - (W <= 760 ? H * 0.36 : 0)) / 710,
          ),
        );
      else if (o.k == 2)
        center(
          o.x,
          o.y + 390,
          Math.min(
            (W - (W > 760 ? 370 : 20)) / 1200,
            (H - topY() - 80 - (W <= 760 ? H * 0.36 : 0)) / 935,
          ),
        );
      else if (o.kids.length) overview(o.k ? o.kids : [...B]);
      else fit();
    }
    $("detail").onclick = (e) => {
      let t = e.target.dataset;
      if (t.id) visit(N[t.id]);
      if (t.theme) {
        theme = t.theme;
        path = [];
        found = [];
        let a = T[theme].map((i) => L[i]);
        sel = null;
        openPanel(
          "<small>Suggested relationship</small><h2>" +
            theme +
            "</h2>" +
            a.map(btn).join(""),
        );
        overview(a);
      }
    };
    $("close").onclick = () => {
      $("panel").hidden = true;
      paint();
    };
    $("jump").onchange = (e) => {
      if (e.target.value) visit(N[e.target.value]);
    };
    $("q").oninput = (e) => {
      let s = e.target.value.trim().toLowerCase();
      found = s ? N.filter((o) => o.t.toLowerCase().includes(s)) : [];
      let a = Object.keys(T).filter((r) => r.toLowerCase().includes(s));
      if (!s) {
        $("panel").hidden = true;
        paint();
        return;
      }
      openPanel(
        "<small>" +
          (origin ? "Trace from " + esc(origin.t) + " · " : "") +
          found.length +
          " nodes</small>" +
          found.map(btn).join("") +
          (a.length
            ? "<small>Themes</small>" +
              a
                .map((r) => '<button data-theme="' + r + '">' + r + "</button>")
                .join("")
            : ""),
      );
      paint();
    };
    $("q").onkeydown = (e) => {
      if (e.key == "Enter" && found.length) visit(found[0]);
    };
    $("relations").onclick = () => {
      links = !links;
      $("relations").classList.toggle("active", links);
      paint();
    };
    $("guide").onclick = () =>
      openPanel(
        "<small>LifeOS · Idea map</small><h2>Your idea map</h2><p>Pinch or scroll to zoom. Drag anywhere to move. Tap a branch to open it, then a group or entry. Zoom in for full labels.</p><p>Solid lines and nested boxes show the original hierarchy. Dashed lines show suggested common themes. Links displays a sample of connections across the whole chart. Tap an entry for its neighbors. Automatic links use word overlap and a small synonym list. They do not change your saved text.</p><p>Tap Trace from here, then search for a second entry. Gold shows a shortest route. It can run through categories or shared themes. This is an interpretation, not a dependency or priority list.</p><p>Fit all keeps your highlights. Reset clears them. Arrow keys pan, + and − zoom.</p><small>Browse " +
          Object.keys(T).length +
          " themes</small>" +
          Object.keys(T)
            .map((r) => '<button data-theme="' + r + '">' + r + "</button>")
            .join(""),
      );
    $("clear").onclick = () => {
      sel = origin = null;
      theme = "";
      links = false;
      path = [];
      found = [];
      hist = [];
      $("q").value = "";
      $("relations").classList.remove("active");
      $("panel").hidden = true;
      fit();
    };
    $("back").onclick = () => {
      origin = null;
      if (hist.length) visit(hist.pop(), false);
      else $("clear").click();
    };
    $("plus").onclick = () => zoom(S * 1.55);
    $("minus").onclick = () => zoom(S / 1.55);
    $("fit").onclick = () => {
      $("panel").hidden = true;
      fit();
    };
    let c = $("c"),
      pts = new Map(),
      tap = null;
    c.onwheel = (e) => {
      e.preventDefault();
      zoom(S * Math.exp(-e.deltaY * 0.002), e.clientX, e.clientY);
    };
    c.onpointerdown = (e) => {
      c.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, e);
      tap = pts.size == 1 ? e : null;
    };
    c.onpointermove = (e) => {
      let a = pts.get(e.pointerId);
      if (!a) return;
      let dx = e.clientX - a.clientX,
        dy = e.clientY - a.clientY;
      if (
        tap &&
        Math.hypot(e.clientX - tap.clientX, e.clientY - tap.clientY) > 5
      )
        tap = null;
      if (pts.size == 2) {
        let b = [...pts.values()].find((v) => v !== a),
          dist = (v) =>
            Math.hypot(v.clientX - b.clientX, v.clientY - b.clientY);
        zoom(
          (S * dist(e)) / Math.max(1, dist(a)),
          (a.clientX + b.clientX) / 2,
          (a.clientY + b.clientY) / 2,
        );
        dx /= 2;
        dy /= 2;
      }
      X += dx;
      Y += dy;
      pts.set(e.pointerId, e);
      paint();
    };
    c.onpointerup = (e) => {
      pts.delete(e.pointerId);
      if (tap) {
        let h = hits
          .slice()
          .reverse()
          .find(
            (h) =>
              Math.abs(e.clientX - h.x) < h.w / 2 &&
              Math.abs(e.clientY - h.y) < h.h / 2,
          );
        if (h) visit(h.o);
        else $("panel").hidden = true;
      }
      tap = null;
    };
    c.onpointercancel = (e) => {
      pts.delete(e.pointerId);
      tap = null;
    };
    onkeydown = (e) => {
      if (e.key == "Escape") $("clear").click();
      if (e.target.tagName == "INPUT" || e.target.tagName == "SELECT") return;
      if (e.key == "+" || e.key == "=") zoom(S * 1.4);
      if (e.key == "-") zoom(S / 1.4);
      if (e.key == "ArrowLeft") X += 100;
      if (e.key == "ArrowRight") X -= 100;
      if (e.key == "ArrowDown") Y -= 100;
      if (e.key == "ArrowUp") Y += 100;
      paint();
    };
    onresize = resize;
    resize();
    if (fresh.length) {
      visit(fresh.at(-1));
    } else if (!D.length) {
      openPanel(
        "<h2>Start with one idea</h2><p>Save a thought above or use Capture in LifeOS. A second idea with related wording will link automatically.</p>",
      );
    }
  </script>
</html>
`;
