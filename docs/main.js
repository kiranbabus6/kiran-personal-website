(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Email is assembled at runtime to keep it away from simple scrapers.
  const EMAIL = ["kiranbabus", "gmail.com"].join("@");
  document.querySelectorAll(".js-mail").forEach((a) => (a.href = "mailto:" + EMAIL));
  const mailText = document.getElementById("mailText");
  if (mailText) mailText.textContent = EMAIL;
  document.getElementById("yr").textContent = new Date().getFullYear();

  const toast = (msg) => {
    const t = document.getElementById("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("show"), 2600);
  };

  document.getElementById("copyMail").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
      toast("Email copied: " + EMAIL);
    } catch {
      toast(EMAIL);
    }
  });

  // Contact form → prefilled email (no backend, nothing stored)
  const form = document.getElementById("contactForm");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    let ok = true;
    [...form.elements].forEach((el) => {
      if (!el.name) return;
      const bad = !el.value.trim() || (el.type === "email" && !/^\S+@\S+\.\S+$/.test(el.value));
      el.classList.toggle("invalid", bad);
      if (bad) ok = false;
    });
    if (!ok) return toast("Please fill in all fields with a valid email.");
    const { name, email, message } = Object.fromEntries(new FormData(form));
    const subject = `Hello from ${name.trim()}`;
    const body = `${message.trim()}\n\n— ${name.trim()}\n${email.trim()}`;
    location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    document.getElementById("formNote").textContent = "Your email app should open now. If it doesn't, write to " + EMAIL;
  });

  // Typing rotator
  const rot = document.querySelector(".rot");
  const phrases = [
    "core transaction APIs",
    "systems that cannot go down",
    "real-time fraud decision engines",
    "cloud platforms built for 10x spikes",
    "high-performing global teams",
  ];
  if (!reduce) {
    let i = 0, j = phrases[0].length, del = true;
    const tick = () => {
      const p = phrases[i];
      j += del ? -1 : 1;
      rot.textContent = p.slice(0, j);
      let wait = del ? 28 : 55;
      if (!del && j === p.length) { del = true; wait = 2000; }
      else if (del && j === 0) { del = false; i = (i + 1) % phrases.length; wait = 300; }
      setTimeout(tick, wait);
    };
    setTimeout(tick, 2400);
  }

  // Reveal on scroll + stagger
  const groups = new Map();
  document.querySelectorAll(".reveal").forEach((el) => {
    const parent = el.parentElement;
    const n = groups.get(parent) || 0;
    el.style.setProperty("--d", Math.min(n * 0.08, 0.5) + "s");
    groups.set(parent, n + 1);
  });
  const io = new IntersectionObserver(
    (entries) => entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
    }),
    { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
  );
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

  // Count-up numbers
  const countIO = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (!en.isIntersecting) return;
    const el = en.target, target = +el.dataset.count, t0 = performance.now(), dur = 1600;
    const step = (t) => {
      const k = Math.min((t - t0) / dur, 1), e = 1 - Math.pow(1 - k, 4);
      el.textContent = Math.round(target * e).toLocaleString("en-US");
      if (k < 1) requestAnimationFrame(step);
    };
    reduce ? (el.textContent = target.toLocaleString("en-US")) : requestAnimationFrame(step);
    countIO.unobserve(el);
  }), { threshold: 0.6 });
  document.querySelectorAll("[data-count]").forEach((el) => countIO.observe(el));

  // Scroll: progress bar, nav state, active link, timeline fill
  const nav = document.querySelector(".nav"), bar = document.querySelector(".progress");
  const links = [...document.querySelectorAll(".nav-links a")];
  const sections = links.map((a) => document.querySelector(a.getAttribute("href")));
  const tl = document.querySelector(".timeline");
  const onScroll = () => {
    const y = scrollY, h = document.documentElement.scrollHeight - innerHeight;
    bar.style.width = (y / h) * 100 + "%";
    nav.classList.toggle("scrolled", y > 30);
    let cur = -1;
    sections.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * 0.4) cur = i; });
    links.forEach((a, i) => a.classList.toggle("active", i === cur));
    const r = tl.getBoundingClientRect();
    const fill = Math.max(0, Math.min(1, (innerHeight * 0.6 - r.top) / r.height));
    tl.style.setProperty("--fill", fill * 100 + "%");
  };
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Card spotlight follows the pointer
  document.addEventListener("pointermove", (e) => {
    const card = e.target.closest(".card");
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty("--mx", e.clientX - r.left + "px");
    card.style.setProperty("--my", e.clientY - r.top + "px");
  });

  // Portrait tilt
  const tilt = document.querySelector("[data-tilt]");
  if (tilt && !reduce && matchMedia("(pointer: fine)").matches) {
    const hero = document.querySelector(".hero");
    hero.addEventListener("pointermove", (e) => {
      const r = tilt.getBoundingClientRect();
      const x = (e.clientX - (r.left + r.width / 2)) / innerWidth;
      const y = (e.clientY - (r.top + r.height / 2)) / innerHeight;
      tilt.style.transform = `perspective(900px) rotateY(${x * 14}deg) rotateX(${-y * 14}deg)`;
    });
    hero.addEventListener("pointerleave", () => (tilt.style.transform = ""));
  }

  // Background: a living "transaction network" — nodes, links and packets in flight
  const cv = document.getElementById("net");
  const ctx = cv.getContext("2d");
  let W, H, nodes = [], packets = [], mouse = { x: -999, y: -999 };
  const DPR = Math.min(devicePixelRatio || 1, 2);
  const colors = ["34,211,238", "167,139,250", "244,114,182"];
  const resize = () => {
    W = cv.width = innerWidth * DPR;
    H = cv.height = innerHeight * DPR;
    const count = Math.round(Math.min(90, (innerWidth * innerHeight) / 16000));
    nodes = Array.from({ length: count }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      vx: (Math.random() - 0.5) * 0.25 * DPR, vy: (Math.random() - 0.5) * 0.25 * DPR,
      r: (Math.random() * 1.4 + 0.6) * DPR,
    }));
    packets = [];
  };
  addEventListener("resize", resize);
  addEventListener("pointermove", (e) => { mouse.x = e.clientX * DPR; mouse.y = e.clientY * DPR; });
  resize();
  const LINK = 150 * DPR;
  const draw = () => {
    ctx.clearRect(0, 0, W, H);
    for (const n of nodes) {
      n.x += n.vx; n.y += n.vy;
      if (n.x < 0 || n.x > W) n.vx *= -1;
      if (n.y < 0 || n.y > H) n.vy *= -1;
    }
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i], b = nodes[j], dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy);
        if (d < LINK) {
          const md = Math.hypot(a.x - mouse.x, a.y - mouse.y);
          const boost = md < 220 * DPR ? 0.35 : 0;
          ctx.strokeStyle = `rgba(140,150,255,${(1 - d / LINK) * 0.18 + boost * (1 - d / LINK)})`;
          ctx.lineWidth = DPR * 0.7;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          if (!reduce && packets.length < 26 && Math.random() < 0.0009)
            packets.push({ a, b, t: 0, c: colors[(Math.random() * 3) | 0] });
        }
      }
    }
    for (const n of nodes) {
      ctx.fillStyle = "rgba(200,210,255,.55)";
      ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, 7); ctx.fill();
    }
    packets = packets.filter((p) => (p.t += 0.012) < 1);
    for (const p of packets) {
      const x = p.a.x + (p.b.x - p.a.x) * p.t, y = p.a.y + (p.b.y - p.a.y) * p.t;
      const g = ctx.createRadialGradient(x, y, 0, x, y, 9 * DPR);
      g.addColorStop(0, `rgba(${p.c},1)`); g.addColorStop(1, `rgba(${p.c},0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 9 * DPR, 0, 7); ctx.fill();
    }
    if (!reduce) requestAnimationFrame(draw);
  };
  draw();
})();
