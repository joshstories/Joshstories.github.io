// Solitär (Klondike). Tap a column or the waste: the card, or its run, goes to the best place that the rules allow.
const settingsOf = ctx => ctx.settings ?? Object.fromEntries(Object.entries(widget.settings).map(([key, s]) => [key, s.default]));
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const P = (light, dark) => ({ light, dark });
const GROUND = P("#0B7A4B", "#0A4A30"), INK = "#FFFFFF", GRAY = "#FFFFFFD9", WELL = "#00000033", PAPER = "#FFFFFF", MISS = "#FFD9A8", BACK = P("#1D2F7A", "#2B3F96"), RED = "#C4202A", BLACK = "#15181D";
const SUITS = ["spade", "heart", "club", "diamond"], NAMES = ["Pik", "Herz", "Kreuz", "Karo"], RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "B", "D", "K"];

// RULES. A card is 0 to 51. g: s stock, w waste, f cards on each foundation, h covered and u open cards of each column, m moves
const rank = c => c % 13, suit = c => Math.floor(c / 13), last = a => a[a.length - 1];
const dice = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const fits = (c, on) => on === undefined ? rank(c) === 12 : rank(c) === rank(on) - 1 && suit(c) % 2 !== suit(on) % 2;
const home = (g, c) => g.f[suit(c)] === rank(c);
const target = (g, c, from) => {   // a column for this card, the next one to the right first, an empty one last
  let free = -1;
  for (let d = 1; d <= 7; d++) { const j = (from + d) % 7; if (j === from || !fits(c, last(g.u[j]))) continue; if (g.u[j].length) return j; if (free < 0) free = j; }
  return free;
};
const colMove = (g, i) => {
  const u = g.u[i]; if (!u.length) return null;
  if (home(g, last(u))) return { home: true };
  for (let k = 0; k < u.length; k++) { const j = target(g, u[k], i); if (j >= 0 && (g.u[j].length || k > 0 || g.h[i].length)) return { k, j }; }
  return null;
};
const wasteMove = g => { if (!g.w.length) return null; const c = last(g.w); if (home(g, c)) return { home: true }; const j = target(g, c, 7); return j >= 0 ? { j } : null; };
const playCol = (g, i, mv) => {
  if (mv.home) { const c = g.u[i].pop(); g.f[suit(c)]++; } else g.u[mv.j].push(...g.u[i].splice(mv.k));
  if (!g.u[i].length && g.h[i].length) g.u[i].push(g.h[i].pop());
  g.m++;
};
const playWaste = (g, mv) => { const c = g.w.pop(); if (mv.home) g.f[suit(c)]++; else g.u[mv.j].push(c); g.m++; };
const turn = (g, n) => { if (g.s.length) for (let i = 0; i < n && g.s.length; i++) g.w.push(g.s.pop()); else { g.s = g.w.reverse(); g.w = []; } g.m++; };
const done = g => g.f.every(n => n === 13);
const safe = (g, n) => g.h.every(h => !h.length) && (n === 1 || !g.s.length && !g.w.length);   // all cards open: the rest plays itself
const deal = rnd => {
  const d = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  const h = [], u = [];
  for (let i = 0; i < 7; i++) { h.push(d.splice(0, i)); u.push(d.splice(0, 1)); }
  return { s: d, w: [], f: [0, 0, 0, 0], h, u, m: 0 };
};
const winnable = (start, n) => {   // plays the deal once with the same taps that the person has
  const g = JSON.parse(JSON.stringify(start));
  for (let idle = 0; idle < 60;) {
    if (safe(g, n)) return true;
    let i = 0, mv = null;
    for (; i < 7; i++) { mv = colMove(g, i); if (mv && (mv.home || mv.k === 0 && g.h[i].length)) break; mv = null; }
    if (mv) { playCol(g, i, mv); idle = 0; continue; }
    const wm = wasteMove(g);
    if (wm) { playWaste(g, wm); idle = 0; continue; }
    if (!g.s.length && !g.w.length) return false;
    turn(g, n); idle++;
  }
  return false;
};
const newGame = (seed, n) => { const rnd = dice(seed); let g; for (let i = 0; i < 400; i++) { g = deal(rnd); if (winnable(g, n)) return g; } return g; };
const FIRST = {};
const drawOf = ctx => settingsOf(ctx).option === "3 Karten" ? 3 : 1;
const gameOf = ctx => ctx.state.g ?? (FIRST[drawOf(ctx)] ??= newGame(31676, drawOf(ctx)));

const change = (ctx, where, play) => {   // 1 tap: play it, keep the way back, look for the win
  const s = ctx.state, before = JSON.stringify(gameOf(ctx)), g = JSON.parse(before);
  if (done(g)) return;
  if (!play(g)) { s.no = where; return; }
  s.no = null; s.g = g; s.past = [...s.past, before].slice(-60);
  if (safe(g, drawOf(ctx))) { g.f = [13, 13, 13, 13]; g.s = []; g.w = []; g.u = g.u.map(() => []); }
  if (done(g)) { s.wins++; s.past = []; }
};

// PARTS
const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });
const paint = c => suit(c) % 2 ? RED : BLACK;
const suitIcon = (c, font, o) => Icon(SUITS[suit(c)], { font, style: "fill", color: paint(c), label: NAMES[suit(c)] + (o.background === MISS ? ", kein Zug" : "") });
const strip = (c, w, h, o = {}) => HStack({ spacing: w < 38 ? 0 : 2, width: w, height: h, background: PAPER, cornerRadius: 5, ...o }, t(RANKS[rank(c)], 13, "bold", { color: paint(c) }), suitIcon(c, w < 38 ? 11 : 13, o));
const card = (c, w, h, o = {}) => h < 33 ? strip(c, w, h, o)
  : VStack({ spacing: 0, width: w, height: h, background: PAPER, cornerRadius: 6, ...o }, t(RANKS[rank(c)], h >= 66 ? 20 : h < 40 ? 13 : 17, "bold", { color: paint(c) }), suitIcon(c, h >= 66 ? 20 : h < 40 ? 13 : 15, o));
const slot = (w, h, ...kids) => VStack({ spacing: 0, width: w, height: h, background: WELL, cornerRadius: 6 }, kids);
const stock = (g, w, h, cornerRadius = 6, padding = 0) => {
  if (!g.s.length && !g.w.length) return slot(w, h);
  const label = g.s.length ? t(g.s.length, 15, "bold") : Icon("arrow-clockwise", { font: 17, weight: "bold", color: INK });
  return Button({ action: "draw", padding, label: g.s.length ? "Karte aufdecken" : "Stapel umdrehen" }, VStack({ width: w, height: h, background: g.s.length ? BACK : WELL, cornerRadius }, label));
};
const waste = (g, w, h, no, padding = 0) => g.w.length ? Button({ action: "waste", padding }, card(last(g.w), w, h, no === "w" ? { background: MISS } : {})) : slot(w, h);
const base = (g, i, w, h) => g.f[i] ? card(i * 13 + g.f[i] - 1, w, h) : Icon(SUITS[i], { font: h >= 90 ? 48 : h >= 40 ? 28 : 20, style: "fill", color: GRAY, label: NAMES[i] + ", leer", width: w, height: h });
const column = (g, i, w, H, big, no) => {   // covered cards as thin blue strips, open ones as white strips, the last one whole
  const u = g.u[i], hid = g.h[i].length, n = u.length;
  if (!n) return VStack({ width: w, height: H, frameAlign: "top" }, slot(w, Math.min(big, H)));
  const roomy = hid * 10 + (n - 1) * 22 + big <= H, hs = roomy ? 10 : 5, lastH = roomy ? big : Math.min(big, H > 150 ? 44 : 28);
  const room = H - hid * hs - lastH, k = Math.max(1, Math.floor(room / 17)), all = n - 1 <= k;
  const sh = Math.min(22, Math.floor(room / Math.max(1, Math.min(n - 1, k)))), top = all ? u.slice(0, -1) : u.slice(0, Math.max(1, k - 1));
  const mark = no === "c" + i ? { background: MISS } : {};
  return Button({ action: "col", args: { i } }, VStack({ spacing: 0, width: w, height: H, frameAlign: "top" },
    Array.from({ length: hid }, () => VStack({ width: w, height: hs, frameAlign: "top" }, RoundedRectangle({ radius: 2, fill: BACK, width: w, height: hs - 1 }))),
    top.map(c => VStack({ spacing: 0, width: w, height: sh, frameAlign: "top" }, strip(c, w, sh - 1))),
    !all && k > 1 ? VStack({ width: w, height: sh, frameAlign: "top" }, HStack({ width: w, height: sh - 1, background: PAPER, cornerRadius: 5 }, Icon("dots-three", { font: 13, weight: "bold", color: BLACK, label: "weitere Karten" }))) : null,
    card(last(u), w, lastH, mark)));
};
const tableau = (g, w, gap, H, big, no) => HStack({ spacing: gap, align: "top", height: H }, g.u.map((_, i) => column(g, i, w, H, big, no)));
const tool = (action, icon, label, w, h, hidden = false, cornerRadius = 6, padding = 0) => Button({ action, label, hidden, padding }, Icon(icon, { font: 17, weight: "bold", color: INK, width: w, height: h, background: WELL, cornerRadius }));
const undo = (ctx, w, h, r, pad) => tool("undo", "arrow-bend-up-left", "Zug zurück", w, h, !ctx.state.past.length, r, pad);
const fresh = (w, h, r, pad) => tool("fresh", "shuffle", "Neues Spiel", w, h, false, r, pad);
const wide = (action, icon, label, w, h, hidden = false) => Button({ action, hidden }, HStack({ spacing: 6, width: w, height: h, background: WELL, cornerRadius: 8 }, Icon(icon, { font: 17, weight: "bold", color: INK }), t(label, 15, "semibold", { padding: { trailing: 4 } })));
const plural = (n, one, many) => n + " " + (n === 1 ? one : many);
const head = (ctx, g, ...kids) => HStack({ spacing: 8, height: 32, maxWidth: "infinity", padding: { leading: 4 } },
  t("Solitär", 15, "semibold"), t(plural(g.m, "Zug", "Züge") + (ctx.state.wins && !kids.length ? " · " + plural(ctx.state.wins, "Sieg", "Siege") : ""), 15, "regular", { color: GRAY, maxWidth: "infinity", frameAlign: "leading", contentTransition: "numericText" }), kids);

const won = (ctx, g) => {   // the 4 kings, the word and a new game
  const f = ctx.family, small = f === "small", medium = f === "medium", w = small ? 28 : medium ? 48 : 66, h = small ? 40 : medium ? 48 : 96;
  const kings = HStack({ spacing: small ? 3 : 8 }, [0, 1, 2, 3].map(i => card(i * 13 + 12, w, h)));
  const words = VStack({ spacing: 4 }, t("Gewonnen!", small ? 20 : 28, "bold", { accentable: true }), small || medium ? null : t(plural(g.m, "Zug", "Züge") + " · " + plural(ctx.state.wins, "Sieg", "Siege"), 15, "regular", { color: GRAY }));
  return VStack({ spacing: small ? 8 : medium ? 6 : 24, ...FULL }, kings, words,
    Button({ action: "fresh" }, HStack({ height: small || medium ? 36 : 44, ...(small || medium ? { width: small ? 122 : 216 } : { width: 288 }), background: PAPER, clip: "capsule" }, t("Neues Spiel", 15, "semibold", { color: BLACK }))));
};

widget = {
  layout: 2,
  settings: { option: { title: "Aufdecken", type: "list", choices: ["1 Karte", "3 Karten"], default: "1 Karte" } },
  initialState: { g: null, past: [], wins: 0, no: null },   // past: the games before each tap, for Undo. no: the pile whose tap had no move
  actions: {
    col(ctx, { i }) { change(ctx, "c" + i, g => { const mv = colMove(g, i); if (mv) playCol(g, i, mv); return mv; }); },
    waste(ctx) { change(ctx, "w", g => { const mv = wasteMove(g); if (mv) playWaste(g, mv); return mv; }); },
    draw(ctx) { change(ctx, null, g => { if (!g.s.length && !g.w.length) return false; turn(g, drawOf(ctx)); return true; }); },
    undo(ctx) { const s = ctx.state; if (!s.past.length) return; s.g = JSON.parse(last(s.past)); s.past = s.past.slice(0, -1); s.no = null; },
    fresh(ctx) { const s = ctx.state, old = gameOf(ctx); s.past = done(old) ? [] : [...s.past, JSON.stringify(old)].slice(-60); s.g = newGame(1 + Math.floor(Math.random() * 2000000000), drawOf(ctx)); s.no = null; },
  },
  extraWide: ctx => widget.render(ctx),
  render(ctx) {
    const g = gameOf(ctx), f = ctx.family, no = ctx.state.no, W = ctx.width - 32, H = ctx.height - 32;
    const root = { containerBackground: { linear: [GROUND, GROUND] }, tint: INK, color: INK, design: "rounded", ...FULL };
    if (done(g)) return VStack(root, won(ctx, g));
    if (f === "small") {   // 12 keys: 7 columns as first and last card, then stock, waste, the count, undo, new
      const pad = 0.75, cw = W / 4, ch = H / 3, w = cw - 2 * pad, h = ch - 2 * pad;   // no gaps: the air is part of each tap area
      const key = i => { const u = g.u[i], mark = { ...(no === "c" + i ? { background: MISS } : {}), ...(i === 4 ? { cornerRadius: "concentric" } : {}) };
        if (!u.length) return slot(w, h);
        return Button({ action: "col", args: { i }, padding: pad }, u.length === 1 ? card(u[0], w, h, mark) : VStack({ spacing: 1, width: w, height: h }, strip(u[0], w, (h - 1) / 2), strip(last(u), w, (h - 1) / 2, mark))); };
      const sum = g.f.reduce((a, b) => a + b, 0);
      const count = VStack({ spacing: 5, width: w, height: h, label: sum + " von 52 Karten abgelegt" }, t(sum, 15, "bold", { contentTransition: "numericText" }), t("/ 52", 13, "regular"));
      const row = (...kids) => HStack({ spacing: 0 }, kids.map(k => VStack({ width: cw, height: ch }, k)));
      return VStack({ ...root, spacing: 0 },
        row(stock(g, w, h, "concentric", pad), waste(g, w, h, no, pad), count, undo(ctx, w, h, "concentric", pad)), row(key(0), key(1), key(2), key(3)), row(key(4), key(5), key(6), fresh(w, h, "concentric", pad)));
    }
    const gap = 5, w = Math.floor((W - 6 * gap) / 7);
    if (f === "medium") {
      const pw = (W - 7 * gap) / 8, ph = 34;
      return VStack({ ...root, spacing: 8 }, HStack({ spacing: gap }, stock(g, pw, ph), waste(g, pw, ph, no), [0, 1, 2, 3].map(i => base(g, i, pw, ph)), undo(ctx, pw, ph), fresh(pw, ph)),
        tableau(g, w, gap, H - ph - 8, 44, no));
    }
    if (f === "large") {
      const ph = 60;
      return VStack({ ...root, spacing: 8 }, head(ctx, g, undo(ctx, 40, 32), fresh(40, 32)),
        HStack({ spacing: gap }, stock(g, w, ph), waste(g, w, ph, no), Spacer({ minLength: 0 }), [0, 1, 2, 3].map(i => base(g, i, w, ph))),
        tableau(g, w, gap, H - 32 - ph - 16, 72, no));
    }
    // extraLarge and extraWide: big foundations, and the stock with the 2 buttons
    const side = f === "extraWide", A = side ? (W - 32) / 2 : W, bw = (A - 24) / 4, bh = side ? 128 : 100, dh = side ? H - 32 - bh - 32 : 100;
    const bases = HStack({ spacing: 8 }, [0, 1, 2, 3].map(i => base(g, i, bw, bh)));
    const hand = HStack({ spacing: 8 }, stock(g, bw, dh, "concentric"), waste(g, bw, dh, no), VStack({ spacing: 8 }, wide("undo", "arrow-bend-up-left", "Zurück", bw * 2 + 8, (dh - 8) / 2, !ctx.state.past.length), wide("fresh", "shuffle", "Neues Spiel", bw * 2 + 8, (dh - 8) / 2)));
    if (side) return HStack({ ...root, spacing: 32 }, VStack({ spacing: 16, width: A, height: H }, head(ctx, g), bases, hand), tableau(g, Math.floor((A - 6 * gap) / 7), gap, H, 80, no));
    return VStack({ ...root, spacing: 12 }, head(ctx, g), bases, tableau(g, w, gap, H - 32 - bh - dh - 36, 80, no), hand);
  },
};
