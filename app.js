import { createStore, demo } from "./store.js";

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const CATS = ["شوق", "تفاصيل يومي", "موقف حلو", "اعتراف", "شعر", "دعاء لكِ"];
const SIZES = { small: "صغير", medium: "متوسط", wide: "عريض" };
const FRAMES = { soft: "ناعم", gold: "ذهبي", polaroid: "بولارويد", circle: "دائري", arch: "قوس" };
const DEFAULTS = {
  title: "إلى غرام", welcome: "كل عام وأنتِ أجمل ما في أيامي ♥", signature: "بكل حبي، لكِ وحدكِ",
  since: "2026-10-26T00:00", bg: "#faf5ef", card: "#fffdfb", main: "#6e2334",
  gold: "#c69c6d", rose: "#e8cfcb", ink: "#3d2a2d", hSize: 32, tSize: 17
};

let store, settings = { ...DEFAULTS }, entries = [], buttons = [], images = {};
let tab = "diary", cat = "", isAdmin = false, editing = null, editingBtn = null, draft = [], unsubs = [];


// كل النصوص تُضاف عبر textContent لمنع حقن HTML
function el(tag, props = {}, ...kids) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter(Boolean));
  return n;
}
function toast(msg) {
  const t = $("#toast");
  // داخل النافذة المفتوحة حتى يظهر فوقها
  ($("dialog[open]") || document.body).append(t);
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove("show"), 3000);
}
const safeUrl = u => /^https?:\/\//i.test(u || "");
const fail = e => { console.error(e); toast(`تعذّر الحفظ: ${e.code || e.message}`); };

/* ---------- العرض ---------- */
function applySettings() {
  const r = document.documentElement.style;
  for (const k of ["bg", "card", "main", "gold", "rose", "ink"]) r.setProperty("--" + k, settings[k]);
  r.setProperty("--h", settings.hSize + "px");
  r.setProperty("--t", settings.tSize + "px");
  $("#siteTitle").textContent = settings.title;
  $("#welcome").textContent = settings.welcome;
  $("#signature").textContent = settings.signature;
  tick();
}
function tick() {
  let s = Math.max(0, Math.floor((Date.now() - new Date(settings.since)) / 1000)) || 0;
  digits("#cD", Math.floor(s / 86400));
  digits("#cH", Math.floor(s / 3600) % 24);
  digits("#cM", Math.floor(s / 60) % 60);
  digits("#cS", s % 60);
}
// كل رقم في خانة ثابتة العرض حتى لا يهتز العداد مهما كان الخط
function digits(sel, value) {
  $(sel).replaceChildren(...[...String(value).padStart(2, "0")].map(d => el("i", { textContent: d })));
}

const sorted = () => [...entries].sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
const hasPhotos = e => (e.imageIds || []).length > 0;

function photo(id) {
  const im = images[id];
  if (!im) return null;
  const img = el("img", { src: im.src, alt: "صورة من ذكرياتنا", loading: "lazy" });
  img.onclick = () => { $("#viewerImg").src = im.src; $("#viewer").showModal(); };
  return el("div", { className: `ph ${im.size} frame-${im.frame}` }, img);
}

function card(e) {
  const date = new Date(e.date + "T" + e.time);
  return el("article", { className: "card " + e.type },
    el("div", { className: "meta" },
      el("span", { textContent: date.toLocaleDateString("ar-SY", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) }),
      e.type === "diary" && el("span", { textContent: date.toLocaleTimeString("ar-SY", { hour: "numeric", minute: "2-digit" }) }),
      e.type === "diary" && el("span", { className: "tag", textContent: e.category }),
      e.favorite && el("span", { className: "fav", textContent: "★" })),
    e.title && el("h2", { textContent: e.title }),
    e.text && el("p", { className: "text", textContent: e.text }),
    el("div", { className: "photos" }, ...(e.imageIds || []).map(photo)));
}

function render() {
  $("#filters").hidden = tab !== "diary";
  const q = $("#search").value.trim(), day = $("#dateFilter").value;
  // توحيد الحروف العربية حتى يعمل البحث دون تشكيل أو همزات
  const norm = s => (s || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").toLowerCase();
  let list = sorted().filter(e =>
    tab === "fav" ? e.favorite : tab === "photos" ? hasPhotos(e) : e.type === tab);
  if (tab === "diary") list = list.filter(e =>
    (!cat || e.category === cat) && (!day || e.date === day) &&
    norm(e.title + " " + e.text).includes(norm(q)));
  if (tab === "milestone") list.reverse();
  $("#list").replaceChildren(...list.map(card));
  $("#status").textContent = list.length ? "" : "لا يوجد شيء هنا بعد ♥";
}

function renderButtons() {
  $("#buttons").replaceChildren(...buttons.map(b => {
    const n = el("button", { type: "button", textContent: b.label });
    n.style.background = b.color;
    n.onclick = () => {
      if (b.kind === "popup") {
        $("#popupTitle").textContent = b.label;
        $("#popupText").textContent = b.content;
        $("#popup").showModal();
      } else if (safeUrl(b.url)) window.open(b.url, "_blank", "noopener,noreferrer");
    };
    return n;
  }));
}

/* ---------- الأدمن ---------- */
const form = () => $("#entryForm").elements;

function row(label, onEdit, onDelete) {
  return el("div", { className: "item" },
    el("span", { textContent: label }),
    el("button", { type: "button", textContent: "تعديل", onclick: onEdit }),
    el("button", { type: "button", textContent: "حذف", onclick: onDelete }));
}

function renderAdmin() {
  if (!isAdmin) return;
  const names = { diary: "يومية", letter: "رسالة", milestone: "محطة", photos: "صور" };
  $("#adminEntries").replaceChildren(...sorted().map(e =>
    row(`${names[e.type]} • ${e.date} • ${e.title || e.text || "بدون نص"}`,
      () => editEntry(e),
      async () => {
        if (!confirm("حذف نهائي؟")) return;
        try {
          await store.remove("entries", e.id);
          await Promise.all((e.imageIds || []).map(id => store.remove("images", id)));
          if (editing?.id === e.id) resetEntry();
        } catch (x) { fail(x); }
      })));
  $("#adminButtons").replaceChildren(...buttons.map(b =>
    row(b.label,
      () => {
        editingBtn = b;
        const f = $("#btnForm").elements;
        for (const k of ["label", "color", "kind", "url", "content"]) f[k].value = b[k] || "";
        showKind();
      },
      () => confirm("حذف الزر؟") && store.remove("buttons", b.id).catch(fail))));
}

function renderDraft() {
  const pick = (im, key, opts) => {
    const s = el("select", {}, ...Object.entries(opts).map(([v, t]) => el("option", { value: v, textContent: t })));
    s.value = im[key];
    s.onchange = () => { im[key] = s.value; };
    return s;
  };
  $("#imgList").replaceChildren(...draft.map((im, i) =>
    el("div", { className: "imgrow" },
      el("img", { src: im.src, alt: "" }),
      pick(im, "size", SIZES), pick(im, "frame", FRAMES),
      el("button", { type: "button", textContent: "✕", onclick: () => { draft.splice(i, 1); renderDraft(); } }))));
}

function addImage(src) {
  if (draft.length >= 4) return toast("أربع صور كحد أقصى لكل إضافة");
  draft.push({ src, size: "medium", frame: "soft" });
  renderDraft();
}

// ضغط الصورة قبل الحفظ (حد المستند في Firestore هو 1 ميجابايت)
async function compress(file) {
  const bmp = await createImageBitmap(file);
  let max = 1400, q = 0.82, out;
  do {
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = el("canvas", { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
    const x = c.getContext("2d");
    x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(bmp, 0, 0, c.width, c.height);
    out = c.toDataURL("image/jpeg", q);
    max *= 0.85; q -= 0.04;
  } while (out.length > 700000);
  return out;
}

function resetEntry() {
  editing = null; draft = [];
  $("#entryForm").reset();
  const n = new Date(), p = x => String(x).padStart(2, "0");
  form().date.value = `${n.getFullYear()}-${p(n.getMonth() + 1)}-${p(n.getDate())}`;
  form().time.value = `${p(n.getHours())}:${p(n.getMinutes())}`;
  $("#entryFormTitle").textContent = "إضافة جديدة";
  $("#cancelEdit").hidden = true;
  renderDraft();
}

function editEntry(e) {
  resetEntry();
  editing = e;
  for (const k of ["type", "date", "time", "category", "title", "text"]) form()[k].value = e[k] || "";
  form().favorite.checked = e.favorite;
  draft = (e.imageIds || []).filter(id => images[id]).map(id => ({ ...images[id], id }));
  renderDraft();
  $("#entryFormTitle").textContent = "تعديل";
  $("#cancelEdit").hidden = false;
  $("#adminDlg").scrollTop = 0;
}

async function saveEntry(ev) {
  ev.preventDefault();
  if (!form().text.value.trim() && !form().title.value.trim() && !draft.length)
    return toast("اكتب نصاً أو أضف صورة");
  $("#saveEntry").disabled = true;
  try {
    const ids = [];
    for (const im of draft) {
      const id = im.id || crypto.randomUUID();
      await store.save("images", id, { src: im.src, size: im.size, frame: im.frame });
      ids.push(id);
    }
    const data = { imageIds: ids, favorite: form().favorite.checked };
    for (const k of ["type", "date", "time", "category", "title", "text"]) data[k] = form()[k].value.trim();
    await store.save("entries", editing?.id, data);
    for (const id of editing?.imageIds || []) if (!ids.includes(id)) await store.remove("images", id);
    resetEntry();
    toast("تم الحفظ ♥");
  } catch (x) { fail(x); }
  $("#saveEntry").disabled = false;
}

function showKind() {
  const kind = $("#btnForm").elements.kind.value;
  $$("[data-kind]").forEach(n => n.hidden = n.dataset.kind !== kind);
}
function fillLook(values) {
  const f = $("#lookForm").elements;
  for (const k in DEFAULTS) f[k].value = values[k];
}

function openAdmin() {
  if ($("#adminDlg").open) return;
  $("#adminDlg").showModal();
}

/* ---------- الأحداث ---------- */
function bind() {
  $$("#tabs button").forEach(b => b.onclick = () => {
    tab = b.dataset.tab;
    $$("#tabs button").forEach(x => x.classList.toggle("active", x === b));
    render();
  });
  const chips = ["", ...CATS].map(c => {
    const b = el("button", { type: "button", textContent: c || "الكل", className: c ? "" : "active" });
    b.onclick = () => {
      cat = c;
      chips.forEach(x => x.classList.toggle("active", x === b));
      render();
    };
    return b;
  });
  $("#chips").append(...chips);
  form().category.append(...CATS.map(c => el("option", { textContent: c })));
  $("#search").oninput = $("#dateFilter").onchange = render;
  $("#clearDate").onclick = () => { $("#dateFilter").value = ""; render(); };
  $$("[data-close]").forEach(b => b.onclick = () => b.closest("dialog").close());

  // الدخول السري: خمس نقرات على القلب أو ?admin=true
  let taps = 0, timer;
  $("#secret").onclick = () => {
    clearTimeout(timer);
    timer = setTimeout(() => taps = 0, 1500);
    if (++taps >= 5) { taps = 0; openAdmin(); }
  };
  $("#gateForm").onsubmit = async e => {
    e.preventDefault();
    $("#gateError").textContent = "";
    const btn = e.target.querySelector("button");
    btn.disabled = true;
    try {
      await store.loginViewer($("#gatePassword").value);
      $("#gatePassword").value = "";
    } catch (x) {
      console.error(x);
      $("#gateError").textContent = "الرمز غير صحيح ♥";
    }
    btn.disabled = false;
  };
  
  $("#loginForm").onsubmit = async e => {
    e.preventDefault();
    $("#loginError").textContent = "";
    try { await store.login($("#password").value); $("#password").value = ""; }
    catch (x) {
      console.error(x);
      $("#loginError").textContent = `تعذّر تسجيل الدخول\ncode: ${x.code || "بدون رمز"}\nmessage: ${x.message}`;
    }
  };
  $("#logout").onclick = () => store.logout();

  $$(".ptabs button").forEach(b => b.onclick = () => {
    $$(".ptabs button").forEach(x => x.classList.toggle("active", x === b));
    $$("[data-pane]").forEach(p => p.hidden = p.dataset.pane !== b.dataset.p);
    if (b.dataset.p === "look") fillLook(settings);
  });

  $("#entryForm").onsubmit = saveEntry;
  $("#cancelEdit").onclick = resetEntry;
  $("#files").onchange = async e => {
    for (const f of [...e.target.files]) {
      try { addImage(await compress(f)); }
      catch { toast("تعذّرت قراءة الصورة، جرّب JPG أو PNG"); }
    }
    e.target.value = "";
  };
  $("#addUrl").onclick = () => {
    const u = $("#imgUrl").value.trim();
    if (!safeUrl(u)) return toast("الرابط يجب أن يبدأ بـ https://");
    addImage(u); $("#imgUrl").value = "";
  };

  $("#btnForm").elements.kind.onchange = showKind;
  const resetBtn = () => { editingBtn = null; $("#btnForm").reset(); showKind(); };
  $("#cancelBtn").onclick = resetBtn;
  $("#btnForm").onsubmit = async e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    if (data.kind === "link" && !safeUrl(data.url)) return toast("أدخل رابطاً يبدأ بـ https://");
    data.order = editingBtn?.order || Date.now();
    try { await store.save("buttons", editingBtn?.id, data); resetBtn(); toast("تم حفظ الزر"); }
    catch (x) { fail(x); }
  };

  $("#lookForm").onsubmit = async e => {
    e.preventDefault();
    try { await store.save("settings", "main", Object.fromEntries(new FormData(e.target))); toast("تم حفظ المظهر"); }
    catch (x) { fail(x); }
  };
  $("#resetLook").onclick = () => {
    const f = $("#lookForm").elements;
    for (const k of ["bg", "card", "main", "gold", "rose", "ink", "hSize", "tSize"]) f[k].value = DEFAULTS[k];
    toast("اضغط «حفظ المظهر» للتطبيق");
  };

  const link = location.origin + location.pathname;
  $("#shareLink").value = link;
  $("#copyLink").onclick = () => navigator.clipboard.writeText(link).then(() => toast("تم النسخ"));
}

/* ---------- التشغيل ---------- */
function startWatching() {
  stopWatching();
  const offline = x => { console.error(x); $("#status").textContent = "تعذّر تحميل الذكريات الآن"; };
  unsubs = [
    store.watch("settings", d => {
      settings = { ...DEFAULTS, ...d.find(x => x.id === "main") };
      applySettings();
    }, offline),
    store.watch("images", d => { images = Object.fromEntries(d.map(i => [i.id, i])); render(); }, offline),
    store.watch("entries", d => { entries = d; render(); renderAdmin(); }, offline),
    store.watch("buttons", d => {
      buttons = d.sort((a, b) => a.order - b.order);
      renderButtons(); renderAdmin();
    }, offline)
  ];
}
function stopWatching() {
  unsubs.forEach(fn => typeof fn === "function" && fn());
  unsubs = [];
}

async function start() {
  $("#demoBar").hidden = !demo;
  applySettings();
  setInterval(tick, 1000);
  try { store = await createStore(); }
  catch (x) { console.error(x); $("#status").textContent = "تعذّر الاتصال، أعيدي تحميل الصفحة"; return; }
  bind();
  resetEntry();
  showKind();
  store.onAuth(user => {
    const loggedIn = !!user;
    isAdmin = !!user?.isAdmin;
    $("#gate").hidden = loggedIn;
    $("#loginForm").hidden = isAdmin;
    $("#panel").hidden = !isAdmin;
    if (loggedIn) {
      startWatching();
      if (isAdmin) renderAdmin();
    } else {
      stopWatching();
      entries = []; buttons = []; images = {};
      render(); renderButtons();
    }
  });
  if (new URLSearchParams(location.search).get("admin") === "true") openAdmin();
}
start();
