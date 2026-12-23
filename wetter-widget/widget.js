// Wetter in Schwarz. Daten: Open-Meteo, ohne Schlüssel. Ort: der Standort, oder der Ort aus "Widget bearbeiten".
const settingsOf = ctx => ctx.settings ?? Object.fromEntries(Object.entries(widget.settings).map(([key, s]) => [key, s.default]));
const FULL = { maxWidth: "infinity", maxHeight: "infinity" }, LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const GROUND = "#0A0A0B", INK = "#F5F5F5", GRAY = "#F5F5F5B3", TRACK = "#F5F5F52B", WARM = "#FF9F45", SUN = "#FFC53D", CLOUD = "#D5DAE1", WET = "#5AB8FF";
const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });
const second = (s, font = 15, o = {}) => t(s, font, "regular", { color: GRAY, ...o });
const root = { containerBackground: { linear: [GROUND, GROUND] }, tint: WARM, color: INK, lineGap: 3, padding: 4, ...FULL };

// SKY SIGNS, on a grid of 20 x 20
const draw = (d, w, h, paint) => Path({ d, width: w, height: h, ...paint });
const line = (color, lineWidth = 2) => ({ stroke: color, lineWidth, lineCap: "round" });
const onGrid = s => s.match(/[A-Z][^A-Z]*/g).map(c => [c[0], ...(c.slice(1).match(/[\d.]+/g) || []).map((v, i) => (c[0] === "A" && i > 2 ? +v : v / 20))]);
const SKY_GLYPHS = { low: "M5 17.4C3.3 17.4 2 16.1 2 14.4C2 12.9 3.1 11.6 4.6 11.4C5.3 9.6 7 8.4 9 8.4C11.4 8.4 13.3 10.1 13.7 12.4C14.9 12.7 15.8 13.7 15.8 14.9C15.8 16.3 14.7 17.4 13.3 17.4Z", mid: "M5.6 15.6C3.7 15.6 2.2 14.1 2.2 12.2C2.2 10.5 3.5 9 5.2 8.8C6 6.4 7.9 4.6 10.2 4.6C12.9 4.6 15.1 6.8 15.5 9.6C16.9 9.9 17.8 11.2 17.8 12.6C17.8 14.3 16.6 15.6 15 15.6Z", high: "M5.6 12.4C3.7 12.4 2.2 10.9 2.2 9C2.2 7.3 3.5 5.8 5.2 5.6C6 3.6 7.9 2.2 10.2 2.2C12.9 2.2 15.1 4.2 15.5 6.8C16.9 7.1 17.8 8.2 17.8 9.6C17.8 11.2 16.6 12.4 15 12.4Z",
  sun: "M9.4 6.8C9.9 5.2 11.4 4.2 13 4.2C15.1 4.2 16.8 5.9 16.8 8C16.8 9.1 16.3 10.1 15.6 10.8C15.3 10.7 15.1 10.6 14.9 10.6C14 8.4 11.9 6.9 9.4 6.8Z", rays: "M13 1L13 2.2M17.9 3.1L17.1 3.9M20 8L18.8 8M8.1 3.1L8.9 3.9", moon: "M10.4 6.9C10.5 4.6 11.9 2.7 13.9 2C13.5 4.9 15.6 7.6 18.6 7.7C18.1 9.3 16.9 10.5 15.4 11C15.2 10.9 15.1 10.8 14.9 10.7C14.1 8.7 12.4 7.3 10.4 6.9Z",
  rain: "M6.4 14.6L5.4 17.8M10.4 14.6L9.4 17.8M14.4 14.6L13.4 17.8", drizzle: "M6 14.8L5.7 15.8M10 16.6L9.7 17.6M14 14.8L13.7 15.8", snow: "M6 15.2L6 15.3M10 15.2L10 15.3M14 15.2L14 15.3M8 17.8L8 17.9M12 17.8L12 17.9", fog: "M4 14.9L14 14.9M6 17.6L16 17.6", storm: "M10.8 13.2L7.6 16.6L9.8 16.6L9 19.4L12.6 15.6L10.2 15.6Z" };
const skyGlyph = (kind, font, label, night) => { const s = font * 1.2, fill = (k, c) => draw(onGrid(SKY_GLYPHS[k]), s, s, { fill: c }), rule = (k, c, w = 13) => draw(onGrid(SKY_GLYPHS[k]), s, s, line(c, s / w));
  return kind === "clear" ? Icon(night ? "moon" : "sun", { style: "fill", font, color: SUN, label }) : ZStack({ width: s, height: s, label }, kind === "partly" ? [fill("low", CLOUD), fill(night ? "moon" : "sun", SUN), night ? null : rule("rays", SUN, 16)] : kind === "cloud" ? fill("mid", CLOUD) : [fill("high", CLOUD), kind === "storm" ? fill(kind, SUN) : rule(kind, kind === "rain" || kind === "drizzle" ? WET : CLOUD, kind === "snow" ? 11 : 13)]); };
const kindOf = c => c <= 1 ? "clear" : c === 2 ? "partly" : c === 3 ? "cloud" : c <= 48 ? "fog" : c <= 57 ? "drizzle" : c <= 67 ? "rain" : c <= 77 ? "snow" : c <= 82 ? "rain" : c <= 86 ? "snow" : "storm";
const word = c => c === 0 ? "Klar" : c === 1 ? "Meist klar" : c === 2 ? "Teils bewölkt" : c === 3 ? "Bedeckt" : c <= 48 ? "Nebel" : c <= 57 ? "Nieselregen" : c <= 67 ? "Regen" : c <= 77 ? "Schnee" : c <= 82 ? "Schauer" : c <= 86 ? "Schneeschauer" : "Gewitter";
const skyOf = (c, day, font) => skyGlyph(kindOf(c), font, word(c), !day);
const PLAIN = { clear: "sun", partly: "cloud-sun", cloud: "cloud", fog: "cloud-fog", drizzle: "cloud-rain", rain: "cloud-rain", snow: "cloud-snow", storm: "cloud-lightning" };
const deg = v => v == null ? "–" : (Math.round(v) || 0) + "°";
const pct = v => v == null ? "–" : Math.round(v) + " %";

const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const clock = (ctx, ms) => formatOf(ctx.units.hours === 12 ? "en-US" : "de-DE", { hour: ctx.units.hours === 12 ? "numeric" : "2-digit", minute: "2-digit", hour12: ctx.units.hours === 12, timeZone: ctx.state.w.zone }).format(new Date(ms));
const hourOf = (ctx, ms) => ctx.units.hours === 12 ? formatOf("en-US", { hour: "numeric", hour12: true, timeZone: ctx.state.w.zone }).format(new Date(ms)) : clock(ctx, ms);
const weekday = (ctx, ms) => formatOf("de-DE", { weekday: "short", timeZone: ctx.state.w.zone }).format(new Date(ms + 43200000)).replace(".", "");

const get = async (url, name) => { const r = await fetch(url); if (!r.ok) throw new Error("HTTP " + r.status + " for " + name + ": " + (await r.text()).slice(0, 200)); return r.json(); };
const lookUp = async text => {   // a typed place. With no comma: also "Moscow, Idaho" out of "Moscow Idaho"
  const ask = async name => (await get("https://geocoding-api.open-meteo.com/v1/search?count=1&language=de&format=json&name=" + encodeURIComponent(name), "place")).results?.[0];
  const hit = await ask(text), parts = text.split(/\s+/);
  if (hit || text.includes(",") || parts.length < 2) return hit;
  const more = [1, 2].filter(n => parts.length > n).map(n => ask(parts.slice(0, -n).join(" ") + ", " + parts.slice(-n).join(" ")));
  return (await Promise.all(more)).find(Boolean);
};

// What holds at ctx.now, also between 2 loads
const view = ctx => {
  const w = ctx.state.w, i = Math.max(0, w.hours.findLastIndex(h => h.at <= ctx.now)), hour = w.hours[i], fresh = ctx.now - w.got < 3600000;
  const today = w.days.findLast(d => d.at <= ctx.now) ?? w.days[0], now = fresh ? { temp: w.temp, code: w.code, day: w.day } : hour;
  return { w, now, today, rain: hour.rain, hours: w.hours.slice(i), days: w.days.filter(d => d.at >= today.at) };
};
const span = d => "H " + deg(d.hi) + "  T " + deg(d.lo);

// PARTS
const refresh = () => Button({ action: "refresh" }, Icon("arrow-clockwise", { label: "Aktualisieren", font: 17, color: GRAY, width: 32, height: 32, frameAlign: "topTrailing" }));
const tempText = (ctx, v, font) => t(v.now.temp == null ? "–" : deg(v.now.temp) + (ctx.units.temperature === "fahrenheit" ? "F" : "C"), font, "bold", { contentTransition: "numericText", accentable: true });
const place = (ctx, font, o = {}) => second(ctx.state.place || "Hier", font, { privacy: true, ...o });
const range = (ctx, v, font) => ctx.now - v.w.got > 7200000 ? Text({ date: v.w.got, style: "relative", font, color: GRAY, lineLimit: 1, ...LEFT }) : second(span(v.today), font, LEFT);
const curve = (ctx, v, W, h, cols, step) => {   // the motif: 1 warm line, over the hours that it runs through
  const list = v.hours.slice(0, (cols - 1) * step + 1), temps = list.map(p => p.temp ?? v.now.temp ?? 0), lo = Math.min(...temps), range = Math.max(4, Math.max(...temps) - lo), cw = W / cols;
  const x = i => (cw / 2 + i / step * cw) / W, y = i => (6 + (h - 12) * (1 - (temps[i] - lo) / range)) / h, last = temps.length - 1;
  const d = [["M", x(0), y(0)], ...temps.slice(1, -1).map((_, k) => ["Q", x(k + 1), y(k + 1), (x(k + 1) + x(k + 2)) / 2, (y(k + 1) + y(k + 2)) / 2]), ["L", x(last), y(last)]];
  const marks = list.filter((_, i) => i % step === 0);
  return VStack({ spacing: 4, width: W }, ZStack({ align: "topLeading", width: W, height: h, label: "Temperatur der nächsten Stunden" }, draw(d, W, h, line(WARM, 3)), Circle({ fill: INK, width: 10, height: 10, offset: { x: x(0) * W - 5, y: y(0) * h - 5 } })),
    HStack({ spacing: 0 }, marks.map((p, i) => VStack({ spacing: 5, width: cw }, t(deg(p.temp), 13, "semibold", { monospacedDigit: true }), second(i ? hourOf(ctx, p.at) : "Jetzt", 13)))));
};
const dayRows = (ctx, v, W, n, height) => {   // each day's span on 1 scale
  const days = v.days.slice(0, n), low = Math.min(...days.map(d => d.lo)), high = Math.max(...days.map(d => d.hi)), bar = W - 50 - 24 - 46 - 34 - 34 - 40, x = d => bar * (d - low) / Math.max(1, high - low), num = { monospacedDigit: true, width: 34, frameAlign: "trailing" };
  return VStack({ spacing: 0 }, days.map((d, i) => HStack({ spacing: 8, height }, t(i ? weekday(ctx, d.at) : "Heute", 15, "semibold", { width: 50, frameAlign: "leading" }), ZStack({ width: 24 }, skyOf(d.code, true, 17)),
    t(pct(d.rain), 13, "semibold", { color: WET, width: 46, frameAlign: "leading", monospacedDigit: true }), second(deg(d.lo), 15, num),
    ZStack({ align: "leading", width: bar, height: 8 }, Capsule({ fill: TRACK, width: bar, height: 8 }), Capsule({ fill: WARM, width: Math.max(8, x(d.hi) - x(d.lo)), height: 8, offset: { x: Math.min(bar - 8, x(d.lo)) } })), t(deg(d.hi), 15, "semibold", num))));
};
const top = (ctx, v, key = true) => HStack({ align: "top", spacing: 8, height: 104 }, VStack({ align: "leading", spacing: 2, ...LEFT }, place(ctx, 15), tempText(ctx, v, 48), HStack({ spacing: 8 }, t(word(v.now.code), 15, "semibold", { fixedSize: true }), range(ctx, v, 15))), skyOf(v.now.code, v.now.day, 56), key ? refresh() : null);
const facts = (ctx, v) => HStack({ spacing: 0, height: 38 }, [["Wind", v.w.wind == null ? "–" : Math.round(v.w.wind) + (ctx.units.system === "metric" ? " km/h" : " mph")], ["Feuchte", pct(v.w.humid)], ["Aufgang", clock(ctx, v.today.rise)], ["Untergang", clock(ctx, v.today.set)]]
  .map(([name, value]) => VStack({ align: "leading", spacing: 4, ...LEFT }, second(name, 13), t(value, 13, "semibold"))));

widget = {
  layout: 2,
  settings: { location: { title: "Ort", type: "text", default: "", reload: true } },   // empty: where the iPhone is
  perSettings: ["w", "place", "miss"],
  initialState: { w: null, place: "", miss: "" },
  refreshMinutes: 30,
  leftOut: { small: ["refresh"] },
  async load(ctx) {
    const s = ctx.state, typed = (settingsOf(ctx).location || "").trim(), lost = why => { s.w = null; s.place = ""; s.miss = why; };
    let here, name;
    if (typed) {
      here = await lookUp(typed);
      if (!here) return lost("city");
      name = [here.name, ["US", "CA", "AU"].includes(here.country_code) ? here.admin1 : here.country].filter(Boolean).join(", ");
    } else {
      try { here = await location.current({ maxAge: 600, place: true }); } catch (e) { if (!s.w) throw e; return lost("location"); }
      name = here.place?.city ?? here.place?.name ?? "";
    }
    const d = await get("https://api.open-meteo.com/v1/forecast?latitude=" + here.latitude.toFixed(2) + "&longitude=" + here.longitude.toFixed(2)
      + "&current=temperature_2m,weather_code,is_day,wind_speed_10m,relative_humidity_2m&hourly=temperature_2m,weather_code,is_day,precipitation_probability"
      + "&daily=temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max,sunrise,sunset&forecast_days=8&timezone=auto&timeformat=unixtime"
      + "&temperature_unit=" + ctx.units.temperature + "&wind_speed_unit=" + (ctx.units.system === "metric" ? "kmh" : "mph"), "forecast");
    const c = d.current, h = d.hourly, y = d.daily;
    s.w = { zone: d.timezone, got: ctx.now, temp: c.temperature_2m, code: c.weather_code, day: c.is_day === 1, wind: c.wind_speed_10m, humid: c.relative_humidity_2m,
      hours: h.time.map((at, i) => ({ at: at * 1000, temp: h.temperature_2m[i], code: h.weather_code[i], day: h.is_day[i] === 1, rain: h.precipitation_probability?.[i] })).filter(p => p.at > ctx.now - 3600000).slice(0, 36),
      days: y.time.map((at, i) => ({ at: at * 1000, hi: y.temperature_2m_max[i], lo: y.temperature_2m_min[i], code: y.weather_code[i], rain: y.precipitation_probability_max?.[i], rise: y.sunrise[i] * 1000, set: y.sunset[i] * 1000 })) };
    s.place = name; s.miss = "";
  },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  timeline(ctx) { const next = Math.ceil((ctx.now + 1000) / 3600000) * 3600000; return Array.from({ length: 6 }, (_, i) => ({ at: next + i * 3600000, state: {} })); },   // the line moves on between 2 loads
  lockScreen: {
    circular: ctx => { const w = ctx.state.w; if (!w) return Icon("cloud-sun", { font: 28, label: "Wetter" }); const v = view(ctx); return VStack({ spacing: 0 }, Icon(PLAIN[kindOf(v.now.code)], { font: 17, style: "fill", label: word(v.now.code) }), t(deg(v.now.temp), 17, "semibold", { color: "primary", minScale: 0.6 })); },
    rectangular: ctx => { const plain = { color: "primary" }, w = ctx.state.w; if (!w) return VStack({ align: "leading", spacing: 0, ...LEFT }, t("Wetter", 15, "semibold", plain), t("Noch keine Daten", 15, "regular", plain)); const v = view(ctx);
      return VStack({ align: "leading", spacing: 0, ...LEFT }, t(deg(v.now.temp) + " " + word(v.now.code), 15, "semibold", plain), t(span(v.today), 15, "regular", plain), t("Regen " + pct(v.today.rain), 15, "regular", plain)); },
    inline: ctx => { if (!ctx.state.w) return Text("Wetter"); const v = view(ctx); return Text(deg(v.now.temp) + " " + word(v.now.code)); },
  },
  extraWide: ctx => widget.render(ctx),
  render(ctx) {
    const f = ctx.family, W = ctx.width - 40, H = ctx.height - 40, s = ctx.state;
    if (!s.w) { const small = f === "small", flat = small || f === "medium", big = small ? 48 : flat ? 56 : f === "extraLarge" ? 230 : 150;
      const says = t(s.miss === "city" ? "Ort nicht gefunden" : s.miss === "location" ? "Kein Standort" : "Wetter kommt", small ? 17 : 28, "bold", { ...LEFT, lineLimit: small ? 2 : 1 });
      return VStack({ ...root, align: "leading", spacing: 0 }, HStack({ align: "top", ...LEFT }, flat ? skyGlyph("partly", big, "Wetter", false) : null, Spacer({ minLength: 0 }), small ? null : refresh()), flat ? null : VStack({ ...FULL }, skyGlyph("partly", big, "Wetter", false)), Spacer({ minLength: 0 }), says); }
    const v = view(ctx);
    if (f === "small") return VStack({ ...root, align: "leading", spacing: 2 }, place(ctx, 13, { lineLimit: 2 }), HStack({ spacing: 0, ...LEFT }, tempText(ctx, v, 34), Spacer({ minLength: 0 }), skyOf(v.now.code, v.now.day, 28)), Spacer({ minLength: 0 }), VStack({ align: "leading", spacing: 4, ...LEFT }, t(word(v.now.code), 15, "semibold"), range(ctx, v, 13)));
    if (f === "medium") { const lw = 118, rw = W - lw - 12;
      return HStack({ ...root, align: "top", spacing: 12 }, VStack({ align: "leading", spacing: 0, width: lw, height: H }, place(ctx, 15, { lineLimit: 2, lineGap: 0, ...LEFT }), tempText(ctx, v, 34), Spacer({ minLength: 0 }), VStack({ align: "leading", spacing: 6, ...LEFT }, t(word(v.now.code), 15, "semibold", LEFT), range(ctx, v, 13))),
        VStack({ spacing: 2, width: rw, height: H }, HStack({ align: "top", spacing: 6, height: 32 }, skyOf(v.now.code, v.now.day, 24), Spacer({ minLength: 0 }), HStack({ spacing: 4, height: 24 }, Icon("drop", { font: 17, style: "fill", color: WET, label: "Regen" }), t(pct(v.rain), 13, "semibold", { color: WET })), refresh()), curve(ctx, v, rw, H - 32 - 2 - 4 - 39, 4, 2))); }
    if (f === "large") return VStack({ ...root, spacing: 12 }, top(ctx, v), curve(ctx, v, W, 46, 6, 2), dayRows(ctx, v, W, 4, Math.floor((H - 104 - 24 - 89) / 4)));
    if (f === "extraWide") { const A = (W - 32) / 2; return HStack({ ...root, align: "top", spacing: 32 }, VStack({ spacing: 20, width: A, height: H }, top(ctx, v, false), curve(ctx, v, A, H - 104 - 40 - 38 - 43, 6, 2), facts(ctx, v)), VStack({ spacing: 4, width: A, height: H }, HStack({ align: "top", height: 32, ...LEFT }, t("Nächste Tage", 17, "semibold", LEFT), refresh()), dayRows(ctx, v, A, 7, Math.floor((H - 36) / 7)))); }
    return VStack({ ...root, spacing: 16 }, top(ctx, v), curve(ctx, v, W, 64, 6, 2), facts(ctx, v), dayRows(ctx, v, W, 7, Math.floor((H - 104 - 48 - 107 - 38) / 7)));
  },
};
