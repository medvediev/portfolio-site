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
    if (i === 15) path.setAttribute("class", "accent");
    if (i === rings - 1) path.setAttribute("stroke-width", "2.2");
    svg.appendChild(path);
  }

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

const onScroll = () => nav.classList.toggle("is-scrolled", window.scrollY > 8);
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

/* ---------- Reveal on scroll ---------- */
const revealables = document.querySelectorAll(".section__head, .card, .piece, .steps li, .quote, .callout");
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver(
    (entries) => entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add("is-visible"); io.unobserve(en.target); }
    }),
    { threshold: 0.12 }
  );
  revealables.forEach((el) => { el.classList.add("reveal"); io.observe(el); });
}

/* ---------- Contact form → opens the visitor's mail app ---------- */
const form = document.getElementById("contact-form");
form.addEventListener("submit", (e) => {
  e.preventDefault();
  const data = new FormData(form);
  const subject = encodeURIComponent(`Commission enquiry from ${data.get("name")}`);
  const body = encodeURIComponent(`${data.get("message")}\n\n— ${data.get("name")} (${data.get("email")})`);
  window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
  form.querySelector(".form__note").textContent = "Opening your email app…";
});

document.getElementById("year").textContent = new Date().getFullYear();
