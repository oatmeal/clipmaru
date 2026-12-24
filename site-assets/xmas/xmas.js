(() => {
  "use strict";
  if (navigator.webdriver) return;
  const BASE = new URL(".", document.currentScript.src).href;
  const LIFT = 24;
  const LEFT = 140, RIGHT = 214;
  const TREE = { x: -114, y: -1, w: 48, h: 57, ax: 24, ay: 54 };
  const NUDGE = [7e3, 13e3];
  function makeScene(PACK, IMG, L, R) {
    const S = PACK.scale, SHEETS = { ...PACK.cats, ...PACK.props };
    const total = (c, dir = "E") => c.frames[dir].reduce((a, f) => a + f[1], 0);
    function frameAt(sheet, clip, dir, ms) {
      const c = SHEETS[sheet].clips[clip], fr = c.frames[dir];
      if (c.hold) return 0;
      const L2 = total(c, dir);
      let t = c.loop ? (ms % L2 + L2) % L2 : Math.min(ms, L2 - 1e-3);
      for (let i = 0; i < fr.length; i++) {
        if (t < fr[i][1]) return i;
        t -= fr[i][1];
      }
      return fr.length - 1;
    }
    const cellAt = (sheet, clip, dir, ms) => SHEETS[sheet].clips[clip].frames[dir][frameAt(sheet, clip, dir, ms)][0];
    function blit(g, sheet, cell, px, py) {
      const P = SHEETS[sheet], [w, h] = P.cell;
      g.drawImage(IMG[P.image], cell % P.cols * w, Math.floor(cell / P.cols) * h, w, h, Math.round(px) - P.anchor[0], Math.round(py) - P.anchor[1], w, h);
    }
    const X0 = 0, FLOOR = 0;
    const ACTORS = [], MARKS = {};
    function actor(sheet, order, dir = "E") {
      const a = { sheet, order, dir, t: 0, x: 0, z: 0, steps: [] };
      ACTORS.push(a);
      a.len = (clip) => total(SHEETS[sheet].clips[clip], a.dir);
      a.play = (clip, o = {}) => {
        const ms = o.ms ?? a.len(clip) * (o.n ?? 1) / (o.rate || 1), x1 = o.x ?? a.x, z1 = o.z ?? a.z;
        a.steps.push({ t: a.t, ms, clip, dir: a.dir, x0: a.x, z0: a.z, x1, z1, order: o.order ?? a.order, o });
        a.t += ms;
        a.x = x1;
        a.z = z1;
        return a;
      };
      a.go = (clip, x1, rate = 1) => a.play(clip, { x: x1, rate, ms: Math.abs(x1 - a.x) * S * 1e3 / SHEETS[sheet].clips[clip].speed / rate });
      a.rest = (clip, ms) => a.play(clip, { ms, rate: 0 });
      a.at = (t) => {
        a.t = t;
        return a;
      };
      a.put = (x, z = 0) => {
        a.x = x;
        a.z = z;
        return a;
      };
      a.face = (d) => {
        a.dir = d;
        return a;
      };
      a.hide = () => {
        a.steps.push({ t: a.t, clip: null, o: {} });
        return a;
      };
      return a;
    }
    const lid = actor("lid", 0), back = actor("giftBack", 1), lili = actor("lili", 2, "W"), toy = actor("toy", 2.5, "W"), suzu = actor("suzu", 3), front = actor("giftFront", 4);
    const poof = actor("poof", 5), bow = actor("bow", 7), heart = actor("emote", 8), heart2 = actor("emote", 8), mark = actor("emote", 8), zzz = actor("emote", 8);
    const gift = { at(t) {
      back.at(t);
      front.at(t);
      return gift;
    }, play(c, o) {
      back.play(c, o);
      front.play(c, o);
      return gift;
    }, get t() {
      return back.t;
    } };
    const TOP = (SHEETS.lid.anchor[1] - SHEETS.lid.points.bow[1]) / S;
    const TICK = 1e3 / 60, PECK = 24;
    const STRANDS = [];
    const mix = (p, q, u) => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u], ramp = (t, t0, ms) => Math.max(0, Math.min(1, (t - t0) / ms));
    const at = (x, z) => [(X0 + x) * S, (FLOOR - z) * S];
    function mouthOf(a, t) {
      const h = where(a, t), P = SHEETS[a.sheet], q = P.attach.mouth[h.cell];
      return [Math.round(h.px) - P.anchor[0] + q[0], Math.round(h.py) - P.anchor[1] + q[1]];
    }
    function strand(cat, side, tGrab, tFree, tGone) {
      const rest = mouthOf(cat, tGrab), left = mouthOf(cat, tFree);
      STRANDS.push((t) => {
        if (t >= tGone) return null;
        const g = where(back, t), dy = g && t < tGrab ? g.py - FLOOR * S : 0, up = (p) => [p[0], p[1] + dy], knot = up(at(0, TOP)), edge = up(at(side * 11, TOP - 2));
        if (t < tFree) {
          const pull = ramp(t, tGrab + 150, 300), b2 = t < tGrab ? up(rest) : mouthOf(cat, t);
          return { a: knot, b: b2, c: mix([edge[0] + side * 5, edge[1] + 3], mix(knot, b2, 0.5), pull), order: 4.6, alpha: 1 };
        }
        const u = ramp(t, tFree, 380), f = u * u, a = mix(knot, at(side * 13, -4), f), b = mix(left, at(side * 34, 1), f);
        return { a, b, c: mix(mix(a, b, 0.5), [(a[0] + b[0]) / 2 - side * 9, a[1] + 11], f), order: u < 1 ? 4.6 : 0.5, alpha: 1 - ramp(t, tGone - 500, 500) };
      });
    }
    function drawStrand(g, s) {
      const on = new Map(), n = Math.ceil(Math.hypot(s.a[0] - s.b[0], s.a[1] - s.b[1]) + 20), key = (x, y) => x + "," + y;
      for (let k = 0; k <= n; k++) {
        const u = k / n, v = 1 - u, x = Math.round(v * v * s.a[0] + 2 * u * v * s.c[0] + u * u * s.b[0]), y = Math.round(v * v * s.a[1] + 2 * u * v * s.c[1] + u * u * s.b[1]);
        on.set(key(x, y), [x, y, "#ffe27a"]);
        if (!on.has(key(x, y + 1))) on.set(key(x, y + 1), [x, y + 1, "#d99a1f"]);
      }
      g.fillStyle = "#23233a";
      for (const [x, y] of on.values()) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!on.has(key(x + i, y + j))) g.fillRect(x + i, y + j, 1, 1);
      for (const [x, y, c] of on.values()) {
        g.fillStyle = c;
        g.fillRect(x, y, 1, 1);
      }
    }
    function story() {
      const DROP = 420, HIGH = 100;
      for (const a of [back, front, lid]) a.put(0, HIGH);
      gift.play("closed", { ms: DROP, z: 0, fall: 1 }).play("land").play("closed", { ms: 10 });
      lid.play("on", { ms: DROP, z: 0, fall: 1, order: 4.2 }).play("land", { order: 4.2 }).play("on", { ms: 10, order: 4.2 });
      bow.put(0, HIGH + TOP).play("sit", { ms: DROP, z: TOP, fall: 1 }).play("plop").play("sit", { ms: 10 });
      const REST = MARKS.rest = bow.t + 400, SHAKE = MARKS.nudged = REST + 800;
      gift.at(REST).play("wobble", { ms: 800 }).play("closed", { ms: 10 });
      lid.at(REST).play("wobble", { ms: 800, order: 4.2 }).play("on", { ms: 10, order: 4.2 });
      bow.at(REST).play("tug", { ms: 800 }).play("sit", { ms: 10 });
      const runS = (-42 - L) * S * 1e3 / SHEETS.suzu.clips.run.speed, runL = (R - 39) * S * 1e3 / SHEETS.lili.clips.run.speed, LATER = 578;
      const here = SHAKE + Math.max(runS, runL - LATER);
      suzu.at(here - runS).put(L).go("run", -42).rest("stand", 140).play("sniff").go("walk", -36);
      lili.at(here + LATER - runL).put(R).go("run", 39).rest("stand", 320).go("walk", 34);
      const pulls = [], pull = (a, clip, rate) => {
        pulls.push([a.t + 80, a.t + a.len(clip) / rate - 80]);
        a.play(clip, { rate });
      };
      lili.play("ribbonGrab");
      const grabL = lili.t - 16 * TICK;
      suzu.rest("stand", Math.max(0, lili.t + 250 - suzu.t)).play("watch").play("ribbonGrab");
      const grabS = suzu.t - 13 * TICK;
      suzu.rest("heave", 180);
      pull(suzu, "heaveBig", 1);
      suzu.rest("heave", 330);
      const last = MARKS.last = suzu.t, free = last + 640;
      suzu.play("heaveBig", { ms: 640 }).play("heaveFree");
      for (const [clip, rate, wait] of [["tugQuick", 1, 420], ["ribbonTug", 1.12, 260], ["tugQuick", 0.9, 700], ["ribbonTug", 0.95, 140], ["tugQuick", 1.1, 380], ["ribbonTug", 1.05, 200], ["tugQuick", 1, 300]]) {
        if (lili.t + lili.len(clip) / rate > last) break;
        pull(lili, clip, rate);
        lili.rest("ribbonTug", wait);
      }
      lili.at(last + 200).play("ribbonTug", { ms: free + 110 - last - 200 }).play("tugFree");
      pulls.push([last, free]);
      let q = lili.steps[0].t;
      for (const [t0, t1] of pulls.sort((a, b) => a[0] - b[0])) {
        if (t1 <= q) continue;
        const t = Math.max(q, t0);
        q = t1;
        gift.at(t).play("wobble", { ms: t1 - t }).play("closed", { ms: 10 });
        lid.at(t).play("wobble", { ms: t1 - t, order: 4.2 }).play("on", { ms: 10, order: 4.2 });
        bow.at(t).play("tug", { ms: t1 - t }).play("sit", { ms: 10 });
      }
      gift.at(free).play("open", { ms: 10 });
      bow.at(free).play("spin", { ms: 430, x: 15, z: -11, arc: 9 }).play("plop").play("sit", { ms: 10 });
      suzu.go("walk", -26);
      lili.rest("stand", 260).go("walk", 26);
      const push = Math.max(suzu.t, lili.t - 60);
      suzu.rest("stand", Math.max(0, push - suzu.t)).at(push).play("rimPush", { x: -21, win: [0, 0.3], order: 4.5 });
      lili.at(Math.max(lili.t, push + 100)).play("rimPush", { x: 21, win: [0, 0.3], order: 4.4 });
      lid.at(push + 19 * TICK).play("push", { order: 4.2 }).play("off", { order: 0 }).play("gone", { ms: 10, order: 0 });
      suzu.play("rimLook", { ms: 750 });
      lili.play("rimLook", { ms: 480, from: 300, rate: 1.2 });
      lili.play("dive");
      const dig = lili.t;
      lili.play("peekDig", { n: 1.45 });
      const out = lili.t;
      lili.play("diveOut");
      const empty = lili.t;
      gift.at(dig).play("wobble", { ms: 420 }).play("open", { ms: 260 }).play("wobble", { ms: Math.max(60, out - dig - 680) }).play("open", { ms: 10 });
      suzu.play("rimFish", { ms: empty - suzu.t - 250 });
      const offer = suzu.t;
      suzu.play("rimOffer");
      MARKS.offer = offer;
      const take = offer + 42 * TICK;
      lili.play("rimLook", { ms: Math.max(0, take - lili.t), rate: 0.8 }).at(take).play("rimTake");
      const hers = take + 52 * TICK;
      toy.at(offer + 34 * TICK).play("carried", { ms: hers - offer - 34 * TICK, on: [suzu, "mouth"], order: 3.5 });
      heart.at(offer + 116 * TICK).put(42, 16).play("heart", { ms: 900, z: 21 }).hide();
      lili.play("turn").face("E").go("run", 84).face("W").rest("stand", 180).play("lieDown");
      const down = lili.t;
      toy.at(hers).play("carried", { ms: down - hers, on: [lili, "mouth"] }).put(84);
      suzu.play("rimLook", { ms: 950, rate: 0.85 });
      mark.at(suzu.t - 600).put(9, 16).play("alert", { ms: 520 }).hide();
      MARKS.hop = suzu.t;
      suzu.play("boxHop", { x: 0 });
      const inn = suzu.t;
      suzu.play("boxTurn");
      gift.at(inn - 160).play("wobble", { ms: 520 }).play("open", { ms: 10 });
      const sat = suzu.t;
      suzu.play("boxKnead").play("boxSit", { ms: 1500 });
      const curl = suzu.t;
      gift.at(sat).play("strain1", { ms: curl - sat });
      heart2.at(sat + 900).put(24, 13).play("heart", { ms: 1e3, z: 19 }).hide();
      suzu.play("boxCurl");
      gift.play("swell");
      const zz = suzu.t, breath = suzu.len("boxSleep"), pop = zz + breath + 110 * TICK;
      suzu.play("boxSleep", { ms: pop - zz });
      gift.at(zz).play("strain2", { ms: breath }).play("strain3", { ms: pop - zz - breath });
      zzz.at(zz + 300).put(20, 8).play("zzz", { ms: pop - zz - 300 }).hide();
      {
        const until = pop + 120, both = (clip, ms, o = {}) => {
          lili.play(clip, { ms, overAt: 2.6, ...o });
          toy.play("play", { ms, ...o, ...clip === "toyPlay" ? {} : { rate: 0, from: 0 } });
        };
        toy.at(down);
        const L2 = lili.len("toyPlay");
        for (const [clip, rate, wait] of [["toyPlay", 1, 900], ["lookUp", 1, 500], ["toyPlay", 0.88, 300], ["toyPlay", 1.1, 1700], ["lookUp", 0.8, 900], ["toyPlay", 0.95, 600], ["toyPlay", 1.05, 1200]]) {
          const ms = lili.len(clip) / rate;
          if (lili.t + ms > until) break;
          both(clip, ms, { rate });
          both("toyPlay", Math.min(wait, until - lili.t), { rate: 0, from: 0 });
        }
        if (lili.t < until) both("toyPlay", until - lili.t, { rate: 0, from: 0 });
      }
      gift.at(pop).play("burst").play("flat", { ms: 10 });
      MARKS.pop = pop;
      poof.at(pop).play("poof").hide();
      lid.at(pop).play("kick", { order: 0 }).play("down", { ms: 10, order: 0 });
      suzu.at(pop).play("boxPop").play("boxWash", { n: 1 }).play("boxWash", { n: 1 }).play("boxLoaf", { ms: 10 });
      lili.at(pop + 120).play("lookUp");
      toy.at(lili.t).put(68).play("rest", { ms: 10 });
      lili.order = 3.5;
      lili.play("standUp").play("run", { x: 31, z: -11, ms: 53 * S * 1e3 / SHEETS.lili.clips.run.speed }).play("ribbonGrab");
      bow.at(lili.t - 14 * TICK).play("carried", { ms: 10, on: [lili, "mouth"] });
      lili.play("stand", { ms: 120 }).play("walk", { x: 24, z: 0, ms: 420 });
      const give = Math.max(lili.t, suzu.t - 10), drop = give + 43 * TICK;
      suzu.at(give).play("boxGift");
      lili.play("stand", { ms: 10 }).at(give);
      {
        const s = lili.steps.length;
        lili.play("giveBow");
        const h = where(suzu, drop), P = SHEETS.suzu, q2 = P.attach.head[h.cell], m = mouthOf(lili, drop), dx = Math.round((h.px - P.anchor[0] + q2[0] - m[0]) / S);
        lili.steps[s].x0 += dx;
        lili.steps[s].x1 += dx;
        lili.x += dx;
        lili.steps[s - 1].x0 += dx;
        lili.steps[s - 1].x1 += dx;
        lili.steps[s - 2].x1 += dx;
      }
      bow.at(drop).play("plop", { on: [suzu, "head"] }).play("sit", { ms: 10, on: [suzu, "head"] });
      const peck = MARKS.peck = Math.max(suzu.t, lili.t);
      lili.at(peck).play("peck", { x: PECK, win: [0, 0.2] });
      suzu.at(peck + 3 * TICK).play("boxPecked");
      heart.at(peck + 330).put(-20, 15).play("heart", { ms: 900, z: 21 }).hide();
      lili.play("turn").face("E");
      const gone = lili.t;
      lili.go("walk", 52, 0.8);
      suzu.play("boxLoaf", { ms: Math.max(10, gone + 200 - suzu.t) });
      mark.at(suzu.t - 380).put(17, 17).play("alert", { ms: 500 }).hide();
      suzu.play("boxLeave").go("zoomies", R);
      const off = suzu.steps[suzu.steps.length - 1], pass = (x) => off.t + off.ms * (x - 16) / (R - 16), reach = pass(68 - 14);
      suzu.hide();
      bow.at(suzu.t).hide();
      toy.at(reach).face("E").play("carried", { ms: 10, on: [suzu, "mouth"] }).at(suzu.t).hide();
      const jump = Math.min(lili.t, pass(lili.x - 6));
      lili.x = Math.min(lili.x, where(lili, jump).px / S - X0);
      lili.at(jump).play("startle").play("startleLand").rest("stand", 260).go("run", R).hide();
      const end = lili.t - 500;
      gift.at(end).play("flat", { ms: 500, fade: 1 });
      back.hide();
      front.hide();
      lid.at(end).play("down", { ms: 500, fade: 1, order: 0 }).hide();
      strand(suzu, -1, grabS, free, end + 500);
      strand(lili, 1, grabL, free + 110, end + 500);
      return Math.max(end + 900, lili.t);
    }
    const LENGTH = story();
    for (const a of ACTORS) a.steps.sort((p, q) => p.t - q.t);
    function where(a, t) {
      let s = null;
      for (const q of a.steps) if (q.t <= t) s = q;
      else break;
      if (!s || !s.clip) return null;
      const u0 = Math.max(0, Math.min(1, s.ms ? (t - s.t) / s.ms : 1)), [w0, w1] = s.o.win || [0, 1], u = Math.max(0, Math.min(1, (u0 - w0) / (w1 - w0))), v = s.o.fall ? u * u : u;
      const c = SHEETS[a.sheet].clips[s.clip], i = frameAt(a.sheet, s.clip, s.dir, (t - s.t) * (s.o.rate ?? 1) + (s.o.from || 0)), cell = c.frames[s.dir][i][0], over = c.over ? c.over[s.dir][i] : -1;
      let px = (X0 + (c.x ? c.x[i] * (s.dir === "W" ? -1 : 1) : s.x0 + (s.x1 - s.x0) * u)) * S, py = (FLOOR - (s.z0 + (s.z1 - s.z0) * v + 4 * (s.o.arc || 0) * u * (1 - u))) * S;
      if (s.o.on) {
        const [host, pt] = s.o.on, h = where(host, t);
        if (!h) return null;
        const P = SHEETS[host.sheet], q = P.attach[pt][h.cell];
        px = Math.round(h.px) - P.anchor[0] + q[0];
        py = Math.round(h.py) - P.anchor[1] + q[1];
      }
      return { cell, over, overAt: s.o.overAt ?? 4.1, px, py, order: s.order, alpha: s.o.fade ? 1 - u : 1 };
    }
    function draw(g, t) {
      const list = ACTORS.map((a) => ({ a, w: where(a, t) })).filter((e) => e.w);
      for (const f of STRANDS) {
        const w = f(t);
        if (w) list.push({ w });
      }
      for (const { a, w } of [...list]) if (a && w.over >= 0) list.push({ a, w: { ...w, cell: w.over, order: w.overAt } });
      list.sort((p, q) => p.w.order - q.w.order);
      for (const { a, w } of list) {
        g.globalAlpha = w.alpha;
        if (a) blit(g, a.sheet, w.cell, w.px, w.py);
        else drawStrand(g, w);
      }
      g.globalAlpha = 1;
    }
    return { marks: MARKS, length: LENGTH, draw };
  }
  const $ = (sel) => document.querySelector(sel);
  const rand = (a, b) => a + Math.random() * (b - a);
  const loadImage = async (src, into) => {
    const i = new Image();
    i.src = BASE + src;
    await i.decode();
    into[src] = i;
  };
  const rectOf = (el) => {
    const r = el && el.isConnected ? el.getBoundingClientRect() : null;
    return r && r.width && r.height ? r : null;
  };
  function gap() {
    const h = rectOf($("header"));
    if (!h) return null;
    let x0 = h.left + 24, x1 = h.right - 24;
    for (const sel of ["header h1", "#streamer-tag", "#site-desc"]) {
      const r = rectOf($(sel));
      if (r) x0 = Math.max(x0, r.right + 24);
    }
    const ctl = rectOf($("#header-controls"));
    if (ctl) x1 = Math.min(x1, ctl.left - 16);
    return x1 - x0 >= LEFT + RIGHT ? { x0, x1, floor: Math.round(h.height) - LIFT } : null;
  }
  async function start() {
    const PACK = await (await fetch(BASE + "pack.json")).json(), IMG = {};
    await Promise.all([...Object.values(PACK.props).map((p) => loadImage(p.image, IMG)), loadImage("treeSmall-twinkle.png", {})]);
    const cats = Promise.all(Object.values(PACK.cats).map((c) => loadImage(c.image, IMG)));
    cats.catch(() => {
    });
    const layer = document.createElement("div"), tree = document.createElement("div"), cv = document.createElement("canvas"), hit = document.createElement("div");
    layer.className = "xmas-layer";
    tree.className = "xmas-tree";
    cv.className = "xmas-stage";
    hit.className = "xmas-hit";
    layer.setAttribute("aria-hidden", "true");
    layer.append(tree, cv, hit);
    document.body.append(layer);
    const g = cv.getContext("2d");
    let scene = makeScene(PACK, IMG, -200, 200), boxX = 0, floor = 0, shown = false;
    let t = 0, until = scene.marks.rest, playing = false, wanted = false, raf = 0, last = 0, timer = 0;
    function paint() {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, cv.width, cv.height);
      g.translate(boxX, floor);
      scene.draw(g, t);
    }
    function layout() {
      const q = gap();
      layer.hidden = !q;
      shown = !!q;
      if (!q) {
        if (playing) rest();
        return;
      }
      boxX = Math.round(q.x0 + LEFT + (q.x1 - q.x0 - LEFT - RIGHT) / 2);
      floor = q.floor;
      const w = document.documentElement.clientWidth, h = floor + LIFT + 12;
      if (cv.width !== w) cv.width = w;
      if (cv.height !== h) cv.height = h;
      tree.style.transform = `translate(${boxX + TREE.x - TREE.ax}px, ${floor + TREE.y - TREE.ay}px)`;
      hit.style.transform = `translate(${boxX - 30}px, ${floor - 44}px)`;
      paint();
      go();
    }
    function go() {
      if (!raf && shown && t < until) {
        last = 0;
        raf = requestAnimationFrame(tick);
      }
    }
    function tick(now) {
      raf = 0;
      if (!shown) return;
      t = Math.min(until, t + (last ? Math.min(50, now - last) : 0));
      last = now;
      if (t >= until) arrive();
      paint();
      if (t < until) raf = requestAnimationFrame(tick);
    }
    function arrive() {
      if (playing) {
        playing = false;
        t = 0;
        until = scene.marks.rest;
      } else if (wanted) begin();
      else rest();
    }
    function rest() {
      playing = false;
      t = until = scene.marks.rest;
      layer.classList.remove("busy");
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!playing && !wanted) {
          until = scene.marks.nudged;
          go();
        }
      }, rand(...NUDGE));
    }
    function begin() {
      wanted = false;
      playing = true;
      clearTimeout(timer);
      layer.classList.add("busy");
      const s = PACK.scale, edge = 70;
      scene = makeScene(PACK, IMG, (-boxX - edge) / s, (cv.width - boxX + edge) / s);
      if (t < scene.marks.rest || t >= scene.marks.nudged) t = scene.marks.rest;
      until = scene.length;
    }
    function open() {
      if (!shown || playing || wanted) return;
      wanted = true;
      cats.then(() => {
        if (t >= until || t >= scene.marks.rest) begin();
        go();
      }, () => {
        wanted = false;
      });
    }
    hit.addEventListener("click", open);
    const bauble = $("header [data-xmas]");
    if (bauble) bauble.addEventListener("click", open);
    const ro = new ResizeObserver(layout);
    for (const el of [document.documentElement, $("header"), $("header h1"), $("#header-controls")]) if (el) ro.observe(el);
    layout();
  }
  function whenSettled() {
    const idle = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 2e3 }) : (f) => setTimeout(f, 200);
    let tries = 0;
    (function check() {
      const l = document.getElementById("loading");
      if (!l || l.style.display === "none" || ++tries > 80) idle(() => start().catch(() => {
      }));
      else setTimeout(check, 250);
    })();
  }
  function whenRoom() {
    if (gap()) return whenSettled();
    let timer = 0;
    addEventListener("resize", function onResize() {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (gap()) {
          removeEventListener("resize", onResize);
          whenSettled();
        }
      }, 300);
    });
  }
  if (document.readyState === "complete") whenRoom();
  else addEventListener("load", whenRoom, { once: true });
})();
