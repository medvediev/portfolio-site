// Where the contact form and footer link send to. Assembled from parts so
// simple scrapers reading the page source don't pick up the full address.
const CONTACT_EMAIL = ["i.medviediev", "gmail.com"].join("@");

document.querySelectorAll("[data-email-link]").forEach((a) => {
  a.href = `mailto:${CONTACT_EMAIL}`;
});

/* ---------- Tree-ring illustration ---------- */
(function drawRings() {
  const svg = document.getElementById("rings");
  if (!svg) return;
  const NS = "http://www.w3.org/2000/svg";

  // Small seeded random so the drawing is the same on every visit.
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  const cx = 206, cy = 192;
  const waves = [2, 3, 5, 7].map((k) => ({ k, phase: rand() * Math.PI * 2, amp: rand() }));
  let r = 6;
  const rings = 22;
  const paths = [];

  for (let i = 0; i < rings; i++) {
    r += 4 + rand() * 6 + (i > 14 ? 1 : 0);
    const wobble = 0.6 + i * 0.35;
    const pts = [];
    for (let a = 0; a <= 360; a += 4) {
      const t = (a * Math.PI) / 180;
      let d = r;
      for (const w of waves) d += Math.sin(t * w.k + w.phase) * w.amp * wobble * (w.k === 2 ? 1.6 : 0.6);
      d += (rand() - 0.5) * 0.8;
      pts.push([cx + Math.cos(t) * d * 1.04, cy + Math.sin(t) * d]);
    }
    const path = document.createElementNS(NS, "path");
    path.setAttribute("d", "M" + pts.map((p) => p.map((n) => n.toFixed(1)).join(",")).join("L") + "Z");
    // Filled rings: a lime band of sapwood between rings 9 and 15.
    if (i === 15) path.setAttribute("class", "lime");
    if (i === 9) path.setAttribute("class", "white");
    if (i === rings - 1) path.setAttribute("stroke-width", "2.4");
    paths.push(path);
  }
  // Outermost first, so each filled ring sits behind the ones inside it.
  paths.reverse().forEach((p) => svg.appendChild(p));

  // A drying check running in from the bark.
  const crack = document.createElementNS(NS, "path");
  crack.setAttribute("class", "crack");
  crack.setAttribute("d", `M${cx + r * 1.0},${cy + 30} L${cx + r * 0.82},${cy + 26} L${cx + r * 0.68},${cy + 22} L${cx + r * 0.56},${cy + 20}`);
  svg.appendChild(crack);
})();

/* ---------- Sticky nav border + mobile menu ---------- */
const nav = document.querySelector(".nav");
const toggle = document.querySelector(".nav__toggle");
const menu = document.getElementById("nav-menu");

const page = document.documentElement;
const onScroll = () => {
  nav.classList.toggle("is-scrolled", window.scrollY > 8);
  // Colour behind the page, seen when it bounces past the end: dark like the
  // footer in the lower half, white like the nav in the upper half.
  page.classList.toggle("is-low", window.scrollY > (page.scrollHeight - window.innerHeight) / 2);
};
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

const setMenu = (open) => {
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  menu.classList.toggle("is-open", open);
  nav.classList.toggle("is-open", open);
  document.body.style.overflow = open ? "hidden" : "";
};
toggle.addEventListener("click", () => setMenu(toggle.getAttribute("aria-expanded") !== "true"));
menu.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });

/* ---------- Links that pass the carving scene jump instead of gliding ---------- */
document.addEventListener("click", (e) => {
  const link = e.target.closest('a[href^="#"]');
  const scene = document.querySelector(".carve.is-live");
  const goal = link && document.getElementById(link.hash.slice(1));
  if (!scene || !goal) return;
  const to = goal.getBoundingClientRect().top; // distance from the top of the window
  const { top, bottom } = scene.getBoundingClientRect(), half = window.innerHeight / 2;
  if (Math.min(0, to) > bottom - half || Math.max(0, to) < top + half) return;
  page.style.scrollBehavior = "auto";
  setTimeout(() => { page.style.scrollBehavior = ""; }, 100);
});

/* ---------- Gallery filter ---------- */
const tabs = document.querySelectorAll(".tab");
const pieces = document.querySelectorAll(".piece");
tabs.forEach((tab) =>
  tab.addEventListener("click", () => {
    tabs.forEach((t) => {
      t.classList.toggle("is-active", t === tab);
      t.setAttribute("aria-selected", String(t === tab));
    });
    const f = tab.dataset.filter;
    pieces.forEach((p) => p.classList.toggle("is-hidden", f !== "all" && p.dataset.category !== f));
  })
);

/* ---------- Contact form → sent via Web3Forms ---------- */
// Public form key from web3forms.com. It can only deliver messages to the
// inbox it was registered with, so it is safe to keep in the page.
const WEB3FORMS_KEY = "6e436e35-37e9-4a41-8942-b3ef261cefd0";

const form = document.getElementById("contact-form");
const note = form.querySelector(".form__note");
const submitBtn = form.querySelector('button[type="submit"]');

const openMailApp = (data) => {
  const subject = encodeURIComponent(`Commission enquiry from ${data.get("name")}`);
  const body = encodeURIComponent(`${data.get("message")}\n\n— ${data.get("name")} (${data.get("email")})`);
  window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
};

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const data = new FormData(form);
  if (data.get("botcheck")) return; // spam trap ticked

  submitBtn.disabled = true;
  submitBtn.textContent = "Sending…";
  note.textContent = "";

  try {
    const res = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        access_key: WEB3FORMS_KEY,
        subject: `Commission enquiry from ${data.get("name")}`,
        from_name: "ivnme.com",
        name: data.get("name"),
        email: data.get("email"), // becomes the reply-to address
        message: data.get("message"),
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) throw new Error(json.message || `HTTP ${res.status}`);

    form.reset();
    note.textContent = "Thank you — your message is on its way. I'll reply by email soon.";
  } catch (err) {
    note.textContent = "Sorry, the message couldn't be sent. Opening your email app instead…";
    setTimeout(() => openMailApp(data), 1200);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Send message";
  }
});

document.getElementById("year").textContent = new Date().getFullYear();
