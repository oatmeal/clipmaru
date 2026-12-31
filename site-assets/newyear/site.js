(() => {
  "use strict";
  if (navigator.webdriver) return;
  const BASE = new URL(".", document.currentScript.src).href;
  const COMMON = { base: BASE, zoom: 1, height: 68, floor: 10, hint: { z: 36 } };
  const LAYOUTS = [
    {
      width: 250,
      sheep: { x: 134 },
      lili: { x: 202 },
      sign: { x: 56, z: 7, size: 1 },
      decor: [{ name: "kadomatsuSmall", x: 14, z: 3 }, { name: "mochi", x: 235, z: 1 }]
    },
    { width: 172, sheep: { x: 70 }, lili: { x: 138 }, sign: null, decor: [] }
  ];
  const $ = (sel) => document.querySelector(sel);
  const rectOf = (el) => {
    const r = el ? el.getBoundingClientRect() : null;
    return r && r.width && r.height ? r : null;
  };
  function room() {
    const h = rectOf($("header"));
    if (!h || h.height < COMMON.height * 2) return null;
    let x0 = h.left + 24, x1 = h.right - 24;
    for (const sel of ["header h1", "#streamer-tag", "#site-desc"]) {
      const r = rectOf($(sel));
      if (r) x0 = Math.max(x0, r.right + 16);
    }
    const ctl = rectOf($("#header-controls"));
    if (ctl) x1 = Math.min(x1, ctl.left - 16);
    const layout = LAYOUTS.find((l) => l.width * 2 <= x1 - x0);
    return layout ? { layout, left: Math.round((x0 + x1) / 2 - layout.width - h.left) } : null;
  }
  const loadScript = (src) => new Promise((ok, no) => {
    const s = document.createElement("script");
    s.onload = ok;
    s.onerror = no;
    s.src = src;
    document.head.append(s);
  });
  async function start() {
    await loadScript(BASE + "newyear.js");
    const cv = document.createElement("canvas");
    cv.className = "newyear-stage";
    cv.hidden = true;
    cv.setAttribute("aria-label", document.documentElement.lang === "en" ? "A cat asleep on a sheep, another in her bed, and the year 2027. Play the dream." : "羊の上で眠る猫と、ベッドで眠る猫と、2027年の看板。クリックで夢を再生");
    $("header").append(cv);
    let now = LAYOUTS[0], onScreen = true;
    const egg = await NewYear.start(cv, { ...COMMON, ...now });
    const idle = () => egg.pause(cv.hidden || !onScreen && egg.time === null);
    function place() {
      const r = room();
      if (r && r.layout !== now) egg.set(now = r.layout);
      if (!r && egg.time !== null) egg.set({});
      cv.hidden = !r;
      if (r) cv.style.left = r.left + "px";
      idle();
    }
    const temari = $("header [data-newyear]");
    if (temari) temari.addEventListener("click", () => {
      if (!cv.hidden) cv.click();
    });
    new IntersectionObserver((es) => {
      onScreen = es.at(-1).isIntersecting;
      idle();
    }).observe($("header"));
    const ro = new ResizeObserver(place);
    for (const el of [document.documentElement, $("header"), $("header h1"), $("#streamer-tag"), $("#header-controls")]) if (el) ro.observe(el);
    place();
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
    if (room()) return whenSettled();
    let timer = 0;
    addEventListener("resize", function onResize() {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!room()) return;
        removeEventListener("resize", onResize);
        whenSettled();
      }, 300);
    });
  }
  if (document.readyState === "complete") whenRoom();
  else addEventListener("load", whenRoom, { once: true });
})();
