"use strict";
/* Macro & Energy dashboard. All figures come from data/macro-data.js. */
(() => {
  const M = window.MACRO;
  const $ = s => document.querySelector(s);
  const MON = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
  const parse = s => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d || 1); };
  const day = s => { const d = new Date(parse(s)); return `${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
  const month = s => { const d = new Date(parse(s)); return `${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
  const fix = (v, n = 2) => v.toLocaleString("en-US", { minimumFractionDigits: n, maximumFractionDigits: n });
  const rs = v => "Rs " + fix(v);
  const usd = v => "$" + fix(v);
  const pct = v => fix(v) + "%";
  const signed = (v, n = 2) => (v > 0 ? "+" : v < 0 ? "−" : "") + fix(Math.abs(v), n);
  const cls = v => (v > 0 ? "up" : v < 0 ? "down" : "");
  const arrow = v => (v > 0 ? "▲" : v < 0 ? "▼" : "■");
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const H = M.headline;

  const PAGES = [["today", "Today"], ["inflation", "Inflation"], ["crude", "Crude oil"], ["fuel", "Petrol & diesel"], ["economy", "Economy"], ["data", "All data"]];
  const state = { page: "today", range: {}, bench: "br", fuel: "petrol", build: 3, sort: 3, set: 0 };
  let charts = [];

  /* ---------- line chart ---------- */
  function ticks(lo, hi) {
    const raw = (hi - lo) / 4 || 1, mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map(k => k * mag).find(s => s >= raw);
    const out = [];
    for (let v = Math.floor(lo / step) * step; v < hi + step * .999; v += step) out.push(+v.toFixed(6));
    return out;
  }

  /* o: {dates, series:[{name, color, values, dash, width, area, quiet}], fmt, axisFmt, height, monthly, events, zero, mini} */
  function draw(el, o) {
    const W = Math.max(el.clientWidth, 200), H_ = o.height || 250, mini = o.mini;
    const L = mini ? 2 : 46, R = mini ? 4 : 12, T = mini ? 4 : (o.events ? 18 : 8), B = mini ? 4 : 24;
    const xs = o.dates.map(parse), x0 = xs[0], x1 = xs[xs.length - 1];
    const X = t => L + (W - L - R) * (x1 === x0 ? .5 : (t - x0) / (x1 - x0));
    const all = o.series.flatMap(s => s.values).filter(v => v != null);
    let lo = Math.min(...all), hi = Math.max(...all);
    if (o.zero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
    const tk = ticks(lo, hi);
    if (!mini) { lo = tk[0]; hi = tk[tk.length - 1]; }
    const Y = v => T + (H_ - T - B) * (1 - (v - lo) / (hi - lo || 1));
    let g = "";
    if (!mini) {
      for (const v of tk) g += `<line class="${v === 0 ? "zero" : "gridline"}" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 7}" y="${Y(v) + 4}" text-anchor="end">${(o.axisFmt || String)(v)}</text>`;
      const span = (x1 - x0) / 864e5, months = [];
      const d = new Date(x0); d.setUTCDate(1);
      for (; d.getTime() <= x1; d.setUTCMonth(d.getUTCMonth() + 1)) if (d.getTime() >= x0) months.push(d.getTime());
      let labels;
      if (span > 45) {
        const every = Math.max(1, Math.ceil(months.length / Math.max(2, Math.floor((W - L) / 66))));
        labels = months.filter((_, i) => i % every === 0).map(t => [t, `${MON[new Date(t).getUTCMonth()]} ${String(new Date(t).getUTCFullYear()).slice(2)}`]);
      } else {
        const every = Math.max(1, Math.ceil(xs.length / Math.max(2, Math.floor((W - L) / 66))));
        labels = xs.filter((_, i) => i % every === 0).map(t => [t, `${new Date(t).getUTCDate()} ${MON[new Date(t).getUTCMonth()]}`]);
      }
      for (const [t, s] of labels) g += `<text x="${Math.min(Math.max(X(t), L + 16), W - R - 16)}" y="${H_ - 6}" text-anchor="middle">${s}</text>`;
    }
    for (const e of o.events || []) {
      const t = parse(e.date);
      if (t < x0 || t > x1) continue;
      g += `<line class="event" x1="${X(t)}" x2="${X(t)}" y1="${T - 4}" y2="${H_ - B}"/><text class="evlabel" x="${Math.min(X(t), W - R - 30)}" y="${T - 7}" text-anchor="middle">${esc(e.label)}</text>`;
    }
    for (const s of o.series) {
      const runs = [];
      let cur = [];
      s.values.forEach((v, i) => {
        if (v == null) { if (cur.length) runs.push(cur); cur = []; }
        else cur.push([X(xs[i]), Y(v)]);
      });
      if (cur.length) runs.push(cur);
      for (const r of runs) {
        const path = r.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("");
        if (s.area) g += `<path d="${path}L${r[r.length - 1][0].toFixed(1)} ${H_ - B}L${r[0][0].toFixed(1)} ${H_ - B}Z" style="fill:${s.color};opacity:.09"/>`;
        g += `<path class="line" d="${path}" style="stroke:${s.color};stroke-width:${s.width || 2.2}${s.dash ? ";stroke-dasharray:6 5" : ""}"/>`;
      }
      if (mini) {
        const r = runs[runs.length - 1];
        if (r) g += `<circle class="dot" cx="${r[r.length - 1][0]}" cy="${r[r.length - 1][1]}" r="4" style="fill:${s.color}"/>`;
      }
    }
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H_}" height="${H_}" role="img" aria-label="${esc(o.label || "Line chart")}">${g}<g class="hover"></g></svg>`;
    if (mini) return;
    const svg = el.firstChild, hover = svg.querySelector(".hover");
    const move = ev => {
      const box = svg.getBoundingClientRect(), px = (ev.clientX - box.left) * W / box.width;
      let best = 0;
      xs.forEach((t, i) => { if (Math.abs(X(t) - px) < Math.abs(X(xs[best]) - px)) best = i; });
      let h = `<line class="cross" x1="${X(xs[best])}" x2="${X(xs[best])}" y1="${T}" y2="${H_ - B}"/>`, rows = "";
      for (const s of o.series) {
        const v = s.values[best];
        if (v == null) continue;
        if (!s.quiet) h += `<circle class="dot" cx="${X(xs[best])}" cy="${Y(v)}" r="5" style="fill:${s.color}"/>`;
        rows += `<div><span><i style="background:${s.color}"></i>${esc(s.name)}</span><span>${o.fmt(v)}</span></div>`;
      }
      hover.innerHTML = h;
      showTip(ev, `<b>${(o.monthly ? month : day)(o.dates[best])}</b>${rows}`);
    };
    svg.addEventListener("pointermove", move);
    svg.addEventListener("pointerdown", move);
    svg.addEventListener("pointerleave", () => { hover.innerHTML = ""; $("#tip").hidden = true; });
  }

  function showTip(ev, html) {
    const tip = $("#tip");
    tip.innerHTML = html;
    tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(8, ev.clientX + 16 + w > innerWidth ? ev.clientX - w - 16 : ev.clientX + 16) + "px";
    tip.style.top = Math.max(8, Math.min(ev.clientY - h / 2, innerHeight - h - 8)) + "px";
  }

  /* a chart slot: registered now, drawn once it is on the page */
  function chart(make, key, ranges) {
    const id = "ch" + charts.length;
    charts.push({ id, make, key, ranges });
    return `<div class="chart" id="${id}"></div>`;
  }
  const RANGES = [["3 months", 3], ["6 months", 6], ["1 year", 12], ["All", 0]];
  const rangeButtons = (key, list = RANGES, initial = 0) => {
    if (state.range[key] == null) state.range[key] = initial;
    return `<div class="seg" role="group" aria-label="Time range">${list.map(([n, m]) => `<button type="button" data-range="${key}:${m}" aria-pressed="${state.range[key] === m}">${n}</button>`).join("")}</div>`;
  };
  function within(o, months) {
    if (!months) return o;
    const d = new Date(parse(o.dates[o.dates.length - 1]));
    d.setUTCMonth(d.getUTCMonth() - months);
    const i = Math.max(0, o.dates.findIndex(s => parse(s) >= d.getTime()));
    return { ...o, dates: o.dates.slice(i), series: o.series.map(s => ({ ...s, values: s.values.slice(i) })) };
  }
  function paint() {
    for (const c of charts) {
      const el = document.getElementById(c.id);
      if (el) draw(el, within(c.make(), c.key ? state.range[c.key] : 0));
    }
  }

  /* ---------- shared pieces ---------- */
  const card = (size, title, sub, body, tools = "", extra = "") =>
    `<section class="card ${size} ${extra}"><div class="head"><div><h3>${title}</h3>${sub ? `<p class="sub">${sub}</p>` : ""}</div>${tools}</div>${body}</section>`;
  const legend = list => `<div class="legend">${list.map(([n, c, dash]) => `<span><i class="${dash ? "dash" : ""}" style="background:${c};border-color:${c}"></i>${n}</span>`).join("")}</div>`;
  const intro = (title, text) => `<div class="intro"><h2>${title}</h2><p>${text}</p></div>`;
  const table = (heads, rows, tall) =>
    `<div class="scroll${tall ? " tall" : ""}"><table><thead><tr>${heads.map(h => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;

  function cpiSeries() {
    const C = M.cpiMonthly, dates = [...new Set([...C.actual, ...C.forecast].map(r => r[0]))].sort();
    const at = list => { const m = new Map(list); return dates.map(d => (m.has(d) ? m.get(d) : null)); };
    return {
      dates, monthly: true, fmt: pct, axisFmt: v => v + "%", label: "National inflation by month",
      series: [{ name: "Inflation", color: "var(--s1)", values: at(C.actual), width: 3, area: true },
        { name: "Forecast", color: "var(--s3)", values: at(C.forecast), dash: true }]
    };
  }

  function movers(limit) {
    const list = up => M.spiMovers.filter(r => (up ? r[2] > 0 : r[2] < 0)).sort((a, b) => Math.abs(b[2]) - Math.abs(a[2])).slice(0, limit)
      .map(r => `<div class="move"><span>${esc(r[0])}<small>${rs(r[1])} · ${signed(r[3])}% in a year</small></span><em class="${cls(r[2])}">${arrow(r[2])} ${fix(Math.abs(r[2]))}%</em></div>`).join("");
    return `<div class="moves"><div><h4 class="up">Dearer this week</h4>${list(true)}</div><div><h4 class="down">Cheaper this week</h4>${list(false)}</div></div>`;
  }

  function policy(size) {
    const p = H.policy, max = 15, at = v => (100 * v / max) + "%";
    const [lo, hi] = p.targetRange;
    return card(size, "Interest rate set by the State Bank", `Decided ${day(p.decided)} · next decision ${day(p.next)}`,
      `<p class="big">${pct(p.rate)}</p>
       <p class="sub">After taking inflation away, the real rate is <b>${signed(p.realRate)}%</b>.</p>
       <div class="gauge" role="img" aria-label="Inflation ${pct(H.cpi.yoy)} against a target of ${lo} to ${hi} per cent">
         <i style="left:${at(lo)};width:${at(hi - lo)}"></i>
         <b style="left:${at(H.cpi.yoy)}"></b><span style="left:${at(H.cpi.yoy)}">Inflation ${pct(H.cpi.yoy)}</span>
       </div>
       <div class="scale"><span>0%</span><span>Shaded: target ${lo}–${hi}%</span><span>${max}%</span></div>`);
  }

  /* ---------- pages ---------- */
  const views = {
    today() {
      const stat = (title, value, unit, delta, deltaText, make, sub) =>
        card("c4 stat", title, sub, `<p class="big">${value}<small> ${unit}</small></p><p class="change ${cls(delta)}">${arrow(delta)} ${deltaText}</p>${chart(make)}`);
      const pump = (k, name) => () => ({ dates: M.pump.dates, mini: true, height: 70, label: name + " price history", series: [{ name, color: "var(--s2)", values: M.pump[k], area: true }] });
      const p = H.petrol, d = H.diesel, c = H.cpi;
      return intro("Today at a glance", "What fuel costs, how fast prices are rising and what moved this week.") +
        `<div class="grid">
          ${stat("Petrol", rs(p.price), "a litre", p.price - p.previous, `${rs(Math.abs(p.price - p.previous))} since the day before`, pump("petrol", "Petrol"), "From " + day(p.date))}
          ${stat("Diesel", rs(d.price), "a litre", d.price - d.previous, `${rs(Math.abs(d.price - d.previous))} since the day before`, pump("diesel", "Diesel"), "From " + day(d.date))}
          ${stat("Inflation", pct(c.yoy), "in a year", c.yoy - c.previous, `${fix(Math.abs(c.yoy - c.previous))} points from the month before`, () => { const s = cpiSeries(); return { ...s, mini: true, height: 70, series: [{ ...s.series[0], color: "var(--s2)" }] }; }, month(c.month))}
        </div>
        <div class="grid">
          ${card("c8", "Inflation, month by month", "How much prices rose compared with a year earlier",
            chart(() => ({ ...cpiSeries(), height: 360 }), "todayCpi") + legend([["Recorded", "var(--s1)"], [M.cpiMonthly.forecastLabel, "var(--s3)", true]]) + `<p class="note">${esc(M.notes.cpi)}</p>`,
            rangeButtons("todayCpi", [["6 months", 6], ["1 year", 12], ["All", 0]]))}
          ${card("c4 one", "What moved", "Essential items, week to " + day(H.spi.week), movers(4))}
        </div>
        <div class="grid">
          ${policy("c6")}
          ${card("c6", "Weekly price index", "Essential items (SPI), week to " + day(H.spi.week),
            `<p class="big">${pct(H.spi.yoy)}<small> in a year</small></p><p class="change ${cls(H.spi.wow)}">${arrow(H.spi.wow)} ${fix(Math.abs(H.spi.wow))}% in a week</p>
             <p class="note">Of the items tracked, ${H.spi.itemsUp} went up, ${H.spi.itemsDown} went down and ${H.spi.itemsSame} stayed the same.</p>`)}
        </div>`;
    },

    inflation() {
      const G = M.cpiGroups, max = Math.ceil(Math.max(...G.flatMap(r => [r[3], r[4], r[5]])) / 5) * 5;
      const sorted = [...G].sort((a, b) => b[state.sort] - a[state.sort]);
      const at = v => (100 * Math.max(v, 0) / max) + "%";
      const dots = sorted.map(r => `<div class="row"><span>${esc(r[0])}<small>${fix(r[1])}% of the basket · ${signed(r[2])}% in the month</small></span>
        <div class="track" role="img" aria-label="${esc(r[0])}: ${pct(r[3])} overall, towns ${pct(r[4])}, villages ${pct(r[5])}"><i style="left:${at(H.cpi.yoy)}"></i><b class="u" style="left:${at(r[4])}"></b><b class="r" style="left:${at(r[5])}"></b><b style="left:${at(r[3])}"></b></div><em>${pct(r[3])}</em></div>`).join("");
      const sortButtons = `<div class="seg" role="group" aria-label="Order by">${[[3, "Rise in a year"], [2, "Rise in the month"], [1, "Size in basket"]].map(([i, n]) => `<button type="button" data-sort="${i}" aria-pressed="${state.sort === i}">${n}</button>`).join("")}</div>`;
      const compare = () => ({
        dates: M.compare.months, monthly: true, fmt: pct, axisFmt: v => v + "%", label: "Food and energy inflation against all items",
        series: [{ name: "All items", color: "var(--s1)", values: M.compare.all, width: 3 }, { name: "Food", color: "var(--s2)", values: M.compare.food }, { name: "Energy and transport", color: "var(--s3)", values: M.compare.energy }]
      });
      const spi = () => ({ dates: M.spiWeekly.dates, fmt: pct, axisFmt: v => v + "%", label: "Weekly price index, change in a year", series: [{ name: "Weekly index", color: "var(--s2)", values: M.spiWeekly.values, area: true }] });
      return intro("Inflation", `Prices in ${month(H.cpi.month)} were ${pct(H.cpi.yoy)} higher than a year before: ${pct(H.cpi.urban)} in towns and ${pct(H.cpi.rural)} in villages.`) +
        `<div class="grid">
          ${card("c6", "Food and energy against all items", "Change compared with a year earlier",
            chart(compare) + legend([["All items", "var(--s1)"], ["Food", "var(--s2)"], ["Energy and transport", "var(--s3)"]]) + `<p class="note">${esc(M.notes.food)}</p><p class="note">${esc(M.notes.energy)}</p>`)}
          ${card("c6", "Essential items, week by week", "Change compared with a year earlier",
            chart(spi, "spi") + `<p class="note">${esc(M.notes.spi)}</p>`, rangeButtons("spi", [["3 months", 3], ["6 months", 6], ["1 year", 0]]))}
        </div>
        <div class="grid">
          ${card("c12", "Which things are rising fastest?", `${month(H.cpi.month)}, change in a year. The gold line marks all items at ${pct(H.cpi.yoy)}.`,
            dots + `<div class="axis"><span></span><p><span>0%</span><span>${max / 2}%</span><span>${max}%</span></p><span></span></div>` +
            `<div class="legend"><span><b style="background:var(--s2)"></b>Whole country</span><span><b style="background:var(--ghost)"></b>Towns</span><span><b style="border:2px solid var(--muted)"></b>Villages</span></div>`, sortButtons)}
        </div>
        <div class="grid">
          ${card("c12", "How it feels at different incomes", "Weekly index by monthly household spending, week to " + day(H.spi.week),
            `<div class="quint">${M.spiByIncome.map(r => `<div><p>${esc(r[0].replace(/^Q\d — /, "").replace("Combined SPI", "All households"))}</p><b>${pct(r[3])}</b><small>in a year</small><small class="${cls(r[2])}">${arrow(r[2])} ${fix(Math.abs(r[2]))}% in a week</small></div>`).slice(0, 5).join("")}</div>
             <p class="note">All households together: <b>${pct(H.spi.yoy)}</b> in a year, index ${fix(H.spi.index)}.</p>`)}
        </div>
        <div class="grid">${card("c12", "Biggest price moves", "Week to " + day(H.spi.week), movers(8))}</div>`;
    },

    crude() {
      const W = M.crudeWeekly;
      const tiles = M.crude.map((b, i) => {
        const d = b.price - b.previous;
        return `<button type="button" data-bench="${b.key}" aria-pressed="${state.bench === b.key}"><span>${b.name}</span><small>${b.market} · ${day(b.date)}</small><b>${usd(b.price)}</b><em class="${cls(d)}">${arrow(d)} ${usd(Math.abs(d))} (${fix(Math.abs(100 * d / b.previous))}%)</em></button>`;
      }).join("");
      const chosen = M.crude.find(b => b.key === state.bench);
      const year = () => ({
        dates: W.dates, fmt: usd, axisFmt: v => "$" + v, events: M.events, height: 320, label: "Crude oil prices over one year",
        series: [...M.crude.filter(b => b.key !== state.bench).map(b => ({ name: b.name, color: "var(--ghost)", values: W[b.key], width: 1.8, quiet: true })),
          { name: chosen.name, color: "var(--s1)", values: W[chosen.key], width: 3.2, area: true }]
      });
      const wti = () => ({ dates: M.wtiDaily.dates, fmt: usd, axisFmt: v => "$" + v, label: "WTI daily price", series: [{ name: "WTI", color: "var(--s2)", values: M.wtiDaily.values }] });
      return intro("Crude oil", "US dollars a barrel. Choose a benchmark to bring its line forward.") +
        `<div class="bench">${tiles}</div>
        <div class="grid">${card("c12", `${chosen.name} over the past year`, "Weekly closes. The other three benchmarks are shown in grey.",
          chart(year, "crude") + legend([[chosen.name, "var(--s1)"], ["Other benchmarks", "var(--ghost)"]]), rangeButtons("crude", [["3 months", 3], ["6 months", 6], ["1 year", 0]]))}</div>
        <div class="grid">
          ${card("c8", "WTI, day by day", "February to December 2026", chart(wti, "wti"), rangeButtons("wti", [["1 month", 1], ["3 months", 3], ["6 months", 6], ["All", 0]]))}
          ${card("c4", "Scenario estimates", M.scenarios.note, table(["Case", "Estimate"], M.scenarios.rows.filter(r => r[0].startsWith("WTI")).map(r => [esc(r[0].replace("WTI crude, ", "").replace(/^./, c => c.toUpperCase())), r[2].map(([m, v]) => `${m}: <b>${usd(v)}</b>`).join("<br>")])))}
        </div>`;
    },

    fuel() {
      const k = state.fuel, name = k === "petrol" ? "Petrol" : "Diesel", h = H[k];
      const build = M.priceBuildUp[k], b = build[state.build];
      const COL = ["var(--s1)", "var(--s2)", "var(--ghost)", "var(--gold)"];
      const PART = ["Imported fuel and freight", "Customs duty, exchange rate and incidentals", "Margins: transport, oil companies and dealers", "Levies: petroleum development and climate"];
      let off = 0;
      const R = 80, C = 2 * Math.PI * R;
      const ring = b.parts.map((v, i) => {
        const len = C * v / b.total, seg = `<circle cx="110" cy="110" r="${R}" fill="none" style="stroke:${COL[i]}" stroke-width="34" stroke-dasharray="${Math.max(len - 2, 0)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 110 110)"/>`;
        off += len;
        return seg;
      }).join("");
      const short = ["Before the war", "Highest", "Lowest", "Latest"];
      const when = `<div class="seg" role="group" aria-label="Date">${build.map((x, i) => `<button type="button" data-build="${i}" aria-pressed="${state.build === i}">${short[i] || esc(x.date)}</button>`).join("")}</div>`;
      const price = () => ({ dates: M.pump.dates, fmt: rs, axisFmt: v => v, label: name + " pump price", height: 280, series: [{ name: name + " price", color: "var(--s2)", values: M.pump[k], width: 2.8, area: true }] });
      const levy = () => ({
        dates: M.levy.dates, fmt: rs, axisFmt: v => v, zero: true, label: name + " levy and price differential claim",
        series: [{ name: "Levy (PDL)", color: "var(--s1)", values: M.levy[k + "Levy"] }, { name: "Claim (PDC)", color: "var(--s3)", values: M.levy[k + "Claim"] }]
      });
      const platts = () => ({
        dates: M.platts.dates, fmt: usd, axisFmt: v => "$" + v, label: "International Platts prices",
        series: [{ name: "Petrol", color: "var(--s2)", values: M.platts.petrol }, { name: "Diesel", color: "var(--s3)", values: M.platts.diesel }]
      });
      const list = Object.entries(M.countries[k]).sort((a, c) => a[1] - c[1]);
      const max = Math.ceil(list[list.length - 1][1] * 2) / 2;
      const world = list.map(([n, v]) => `<div class="row"><span>${esc(n)}</span><div class="track" role="img" aria-label="${esc(n)} ${v} dollars a litre"><b class="${n === "Pakistan" ? "pk" : ""}" style="left:${100 * v / max}%"></b></div><em>$${v.toFixed(3)}</em></div>`).join("");
      const fuelButtons = `<div class="seg" role="group" aria-label="Fuel">${[["petrol", "Petrol"], ["diesel", "Diesel"]].map(([f, n]) => `<button type="button" data-fuel="${f}" aria-pressed="${k === f}">${n}</button>`).join("")}</div>`;
      return intro("Petrol and diesel", "Choose a fuel. Every chart on this page follows your choice, except the international prices.") +
        `<div style="margin-bottom:16px">${fuelButtons}</div>
        <div class="grid">
          ${card("c8", `${name} price at the pump`, "Rupees a litre", chart(price, "pump"), rangeButtons("pump"))}
          ${card("c4", "Today", "From " + day(h.date), `<p class="big">${rs(h.price)}<small> a litre</small></p><p class="change ${cls(h.price - h.previous)}">${arrow(h.price - h.previous)} ${rs(Math.abs(h.price - h.previous))} since the day before</p>
            <p class="note">Petroleum levy: <b>${rs(h.levy)}</b> a litre. ${esc(h.levyNote)}.</p>
            <p class="note">Combined levy on petrol and diesel: <b>${rs(H.petrol.levy + H.diesel.levy)}</b>.</p>`)}
        </div>
        <div class="grid">
          ${card("c7", "What you pay for in one litre", `${esc(b.date)} · ${esc(b.role)}`,
            `<div class="litre"><svg viewBox="0 0 220 220" role="img" aria-label="${name} price of ${rs(b.total)} split into four parts">${ring}<text x="110" y="108" text-anchor="middle" font-size="26">${fix(b.total, 1)}</text><text x="110" y="128" text-anchor="middle" font-size="12">rupees a litre</text></svg>
             <div>${b.parts.map((v, i) => `<div class="part"><i style="background:${COL[i]}"></i><span>${PART[i]}</span><b>${rs(v)}</b><small>${fix(100 * v / b.total, 1)}%</small></div>`).join("")}</div></div>`, when)}
          ${card("c5", "How the price was built, then and now", "Rupees a litre",
            table(["Part", ...short], [...PART.map((p, i) => [p.split(":")[0].split(",")[0], ...build.map(x => fix(x.parts[i], 1))]), ["Pump price", ...build.map(x => `<b>${fix(x.total, 1)}</b>`)]]))}
        </div>
        <div class="grid">
          ${card("c6", "Levy and price differential claim", "Rupees a litre. A claim below zero is a subsidy paid back to oil companies.",
            chart(levy, "levy") + legend([["Levy (PDL)", "var(--s1)"], ["Claim (PDC)", "var(--s3)"]]), rangeButtons("levy", [["3 months", 3], ["6 months", 6], ["All", 0]]))}
          ${card("c6", "International prices", "Platts, Arab Gulf, US dollars a barrel",
            chart(platts, "platts") + legend([["Petrol", "var(--s2)"], ["Diesel", "var(--s3)"]]) + `<p class="note">7-day average used for pricing: petrol <b>${usd(M.platts.average7.petrol)}</b>, diesel <b>${usd(M.platts.average7.diesel)}</b>. Exchange rate Rs ${fix(H.usdPkr)} to the dollar.</p>`,
            rangeButtons("platts", [["1 month", 1], ["3 months", 3], ["All", 0]]))}
        </div>
        <div class="grid">
          ${card("c7", `${name} price in other countries`, `US dollars a litre. Others as of ${day(M.countries.asOf)}, Pakistan as of ${day(M.countries.pakistanAsOf)}.`,
            world + `<div class="axis"><span></span><p><span>$0</span><span>$${(max / 2).toFixed(2)}</span><span>$${max.toFixed(2)}</span></p><span></span></div>`)}
          ${card("c5", "Scenario estimates", M.scenarios.note + ", rupees a litre", table(["Case", "Estimate"], M.scenarios.rows.filter(r => r[0].startsWith(name)).map(r => [esc(r[0].split(", ")[1].replace(/^./, c => c.toUpperCase())), r[2].map(([m, v]) => `${m}: <b>${rs(v)}</b>`).join("<br>")])))}
        </div>`;
    },

    economy() {
      const R = M.review;
      return intro("Economy", esc(M.notes.review)) +
        `<div class="grid">${card("c12", R.title, "Survey figures marked provisional cover July to March",
          table(["Measure", ...R.columns, "Survey against IMF"], R.rows.map(r => [r[0], r[1] ?? "—", r[2] ?? "—", `<b>${r[3]}</b>`, r[5] == null ? "—" : `<span class="${r[5] ? "down" : "up"}">${r[5] ? "✓ better" : "✕ worse"} (${r[4]})</span>`])))}</div>
        <div class="grid">
          ${policy("c6")}
          ${card("c6", "Inflation in past years", "Average for each financial year",
            [...H.cpi.history, [H.cpi.yearAverageLabel.replace(" average", ""), H.cpi.yearAverage]].map(([y, v]) => `<div class="row"><span>${y}</span><div class="track" role="img" aria-label="${y}: ${v} per cent"><b style="left:${100 * v / 25}%"></b></div><em>${pct(v)}</em></div>`).join("") +
            `<div class="axis"><span></span><p><span>0%</span><span>12.5%</span><span>25%</span></p><span></span></div>`)}
        </div>`;
    },

    data() {
      const S = sets(), s = S[state.set];
      const shown = s.rows.slice().reverse();
      return intro("All data", "Every series behind the charts. Choose one, read it here or download it.") +
        `<div class="grid">${card("c12", s.name, `${s.rows.length} rows, newest or last first`, table(s.heads, shown.map(r => r.map(v => (v == null ? "—" : esc(v)))), true),
          `<div><select id="pickSet" aria-label="Data set">${S.map((x, i) => `<option value="${i}"${i === state.set ? " selected" : ""}>${x.name}</option>`).join("")}</select> <button type="button" class="btn" id="csv">Download CSV</button></div>`)}</div>`;
    }
  };

  function sets() {
    const zip = (dates, ...cols) => dates.map((d, i) => [d, ...cols.map(c => c[i])]);
    const c = cpiSeries();
    return [
      { name: "Inflation by month", heads: ["Month", "Recorded %", "Forecast %"], rows: zip(c.dates, c.series[0].values, c.series[1].values) },
      { name: "Food and energy inflation", heads: ["Month", "All items %", "Food %", "Energy and transport %"], rows: zip(M.compare.months, M.compare.all, M.compare.food, M.compare.energy) },
      { name: "Weekly price index", heads: ["Week", "Change in a year %"], rows: zip(M.spiWeekly.dates, M.spiWeekly.values) },
      { name: "Inflation by group", heads: ["Group", "Weight %", "Month %", "Year %", "Towns %", "Villages %"], rows: M.cpiGroups },
      { name: "Crude oil, weekly", heads: ["Week", "Brent", "WTI", "Arab Light", "Dubai"], rows: zip(M.crudeWeekly.dates, M.crudeWeekly.br, M.crudeWeekly.wti, M.crudeWeekly.al, M.crudeWeekly.db) },
      { name: "WTI, daily", heads: ["Date", "US$ a barrel"], rows: zip(M.wtiDaily.dates, M.wtiDaily.values) },
      { name: "Pump prices", heads: ["Date", "Petrol Rs", "Diesel Rs"], rows: zip(M.pump.dates, M.pump.petrol, M.pump.diesel) },
      { name: "Levy and claim", heads: ["Date", "Petrol levy", "Petrol claim", "Diesel levy", "Diesel claim"], rows: zip(M.levy.dates, M.levy.petrolLevy, M.levy.petrolClaim, M.levy.dieselLevy, M.levy.dieselClaim) },
      { name: "International Platts prices", heads: ["Date", "Petrol US$", "Diesel US$"], rows: zip(M.platts.dates, M.platts.petrol, M.platts.diesel) }
    ];
  }

  /* ---------- frame ---------- */
  function ticker() {
    const item = (page, label, value, delta, text) => `<button type="button" class="tick" data-go="${page}"><span>${label}</span><b>${value}</b><small class="${cls(delta)}">${arrow(delta)} ${text}</small></button>`;
    const c = H.cpi, s = H.spi;
    $("#ticker").innerHTML =
      item("inflation", "Inflation, " + month(c.month).split(" ")[0], pct(c.yoy), c.yoy - c.previous, `${fix(Math.abs(c.yoy - c.previous))} pts`) +
      item("inflation", "Weekly index", pct(s.yoy), s.wow, `${fix(Math.abs(s.wow))}% week`) +
      ["petrol", "diesel"].map(k => item("fuel", k === "petrol" ? "Petrol, litre" : "Diesel, litre", rs(H[k].price), H[k].price - H[k].previous, rs(Math.abs(H[k].price - H[k].previous)))).join("") +
      M.crude.map(b => item("crude", b.name, usd(b.price), b.price - b.previous, `${fix(Math.abs(100 * (b.price - b.previous) / b.previous))}%`)).join("");
  }

  function render() {
    charts = [];
    $("#tip").hidden = true;
    $("#nav").innerHTML = PAGES.map(([id, n]) => `<button type="button" data-page="${id}"${state.page === id ? ' aria-current="page"' : ""}>${n}</button>`).join("");
    $("#page").innerHTML = views[state.page]();
    paint();
    history.replaceState(null, "", "#page=" + state.page);
  }

  document.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.page || d.go) {
      state.page = d.page || d.go;
      if (d.go && /Diesel|Petrol/.test(b.textContent)) state.fuel = b.textContent.startsWith("Diesel") ? "diesel" : "petrol";
      const crude = d.go === "crude" && M.crude.find(c => b.querySelector("span").textContent === c.name);
      if (crude) state.bench = crude.key;
      render();
      const nav = $(".tabs");
      if (scrollY > nav.offsetTop) scrollTo(0, nav.offsetTop);
    } else if (d.range) {
      const [key, m] = d.range.split(":");
      state.range[key] = +m;
      b.parentNode.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b));
      paint();
    } else if (d.bench || d.fuel || d.sort || d.build) {
      if (d.bench) state.bench = d.bench;
      if (d.fuel) state.fuel = d.fuel;
      if (d.sort) state.sort = +d.sort;
      if (d.build) state.build = +d.build;
      const y = scrollY;
      render();
      scrollTo(0, y);
    } else if (b.id === "csv") {
      const s = sets()[state.set];
      const cell = v => (v == null ? "" : /[",\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : v);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob(["﻿" + [s.heads, ...s.rows].map(r => r.map(cell).join(",")).join("\r\n")], { type: "text/csv" }));
      a.download = "pfas-" + s.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".csv";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
  });
  document.addEventListener("change", e => {
    if (e.target.id === "pickSet") { state.set = +e.target.value; render(); }
  });
  let width = innerWidth, timer;
  addEventListener("resize", () => {
    if (innerWidth === width) return;
    width = innerWidth;
    clearTimeout(timer);
    timer = setTimeout(paint, 120);
  });
  addEventListener("scroll", () => { $("#tip").hidden = true; }, { passive: true });

  $("#asof").textContent = "Figures to " + day(M.updated);
  $("#foot").innerHTML = "Sources: " + M.sources.map(([a, b]) => `${a}: ${b}`).join(" · ") + ".";
  ticker();
  const asked = new URLSearchParams(location.hash.slice(1)).get("page");
  if (views[asked]) state.page = asked;
  render();
  if (document.fonts) document.fonts.ready.then(paint);
})();
