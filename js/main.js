// 今日の営業状況（日本時間）。祝日と臨時休業は下のリストに足す
const HOLIDAYS = ["2027-01-01", "2027-01-11", "2027-02-11", "2027-02-23", "2027-03-22", "2027-04-29", "2027-05-03", "2027-05-04", "2027-05-05", "2027-07-19", "2027-08-11", "2027-09-20", "2027-09-23", "2027-10-11", "2027-11-03", "2027-11-23"];
const CLOSED_DAYS = ["2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04"]; // 臨時休業の日付（お正月休み）
const EXTRA_OPEN_DAYS = ["2026-12-29", "2026-12-30"]; // 通常は休みだが営業する日（17:00まで）

const OPEN_WEEKDAYS = [0, 1, 5, 6]; // 日・月・金・土
const WEEK = "日月火水木金土";

function japanNow() {
  return new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Tokyo" }));
}
function key(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function isOpenDay(d) {
  if (EXTRA_OPEN_DAYS.includes(key(d))) return true;
  return OPEN_WEEKDAYS.includes(d.getDay()) && !CLOSED_DAYS.includes(key(d));
}
function closingHour(d) {
  return d.getDay() === 0 || d.getDay() === 6 || HOLIDAYS.includes(key(d)) ? 18 : 17;
}
function statusText(now) {
  if (isOpenDay(now)) {
    const h = now.getHours();
    if (h < 12) return `今日は12:00から${closingHour(now)}:00まで`;
    if (h < closingHour(now)) return `ただいま営業中（${closingHour(now)}:00まで）`;
  }
  const next = new Date(now);
  let days = 0; // 次の営業日まで何日か
  do { next.setDate(next.getDate() + 1); days += 1; } while (!isOpenDay(next));
  const head = isOpenDay(now) ? "本日の営業は終了しました" : "今日はお休みです";
  const far = days > 3; // 4日以上先なら日付も書く（年始など）
  const when = days === 1 ? "明日" : far ? `${next.getMonth() + 1}/${next.getDate()}(${WEEK[next.getDay()]}) ` : `${WEEK[next.getDay()]}曜 `;
  return `${head}\n次は${when}12:00から`; // \n は画面で改行になる（CSS: white-space:pre-line）
}
// 配色：かき氷の時期（4〜9月）はC、それ以外はB。かき氷の期間が変わったら下の月を直す
// （URLの末尾に ?color=c や ?color=b を付けると、時期に関係なく確認できる）
const KAKIGORI_MONTHS = [4, 5, 6, 7, 8, 9];
const color = new URLSearchParams(location.search).get("color");
document.documentElement.dataset.theme = ["b", "c"].includes(color)
  ? color
  : KAKIGORI_MONTHS.includes(japanNow().getMonth() + 1) ? "c" : "b";

const status = document.getElementById("status");
// 数字（時刻や日付）は日本語より小さく見えるので、少し大きくする（大きさはCSSの .hero__status .num）
status.replaceChildren(...statusText(japanNow()).split(/([0-9][0-9:/]*)/).map((part, i) => {
  if (i % 2 === 0) return part;
  const num = document.createElement("span");
  num.className = "num";
  num.textContent = part;
  return num;
}));
status.hidden = false;

// 動画があれば仮の画像と入れ替える
const hero = document.querySelector(".hero");
const video = document.querySelector(".hero__video");
video.addEventListener("loadeddata", () => {
  hero.classList.add("has-video");
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) video.play().catch(() => {});
});
// 公開先（Cloudflare）は動画の部分読み込みに対応せず、iPhoneで再生できないため、丸ごと読み込んでから再生する
fetch(matchMedia("(orientation: portrait)").matches ? video.dataset.sp : video.dataset.pc)
  .then((res) => (res.ok ? res.blob() : Promise.reject()))
  .then((blob) => { video.muted = true; video.src = URL.createObjectURL(blob); video.load(); })
  .catch(() => {}); // 読み込めない時は1コマ目の静止画のまま

// AboutとFAQの左右の生クリーム柄
const creamAreas = document.querySelectorAll(".about, .faq");
const DRIFT = 280; // 大きくするとよく動く（単位はpx）
document.querySelectorAll(".drift > div").forEach((col) => {
  col.innerHTML = '<svg viewBox="0 0 104 102"><use href="#cream"/></svg>'.repeat(18);
});
function drift() {
  creamAreas.forEach((area) => {
    const r = area.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight + r.height)));
    area.style.setProperty("--drift", `${Math.round((1 - (1 - p) ** 2) * DRIFT)}px`); // だんだんゆっくりに
  });
}
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  addEventListener("scroll", drift, { passive: true });
  addEventListener("resize", drift);
  drift();
}

// お店の写真は途切れないように必要な分だけ並べ足し、全部読み込んでから流し始める
const photos = document.querySelector(".photos__track");
const set = [...photos.children];
const half = Math.ceil(Math.max(innerWidth, screen.width) / photos.offsetWidth);
for (let i = 1; i < half * 2; i++) {
  set.forEach((figure) => {
    const copy = figure.cloneNode(true);
    copy.setAttribute("aria-hidden", "true");
    photos.append(copy);
  });
}
photos.style.animationDuration = `${half * 29}s`;
Promise.all([...photos.querySelectorAll("img")].map((img) => img.decode().catch(() => {})))
  .then(() => photos.classList.add("is-moving"));

// スマホのメニューと季節限定：カードを重ねる。下になったカードは少しずつ小さくなる
const phone = matchMedia("(max-width:767px)");
const still = matchMedia("(prefers-reduced-motion: reduce)");
// 期間限定の終了：data-until（含む）を過ぎたら日本時間で自動的に外す。?d=2026-12-26 で確認できる
(function () {
  const today = new URLSearchParams(location.search).get("d") || key(japanNow());
  document.querySelectorAll("[data-until]").forEach((el) => { if (today > el.dataset.until) el.remove(); });
})();

const stacks = [...document.querySelectorAll(".stack")].map((list) => {
  const items = [...list.children];
  items.forEach((li, i) => li.style.setProperty("--i", i));
  return { list, items, h: 0, head: list.parentElement.querySelector(".stack-head") };
});
function stack() {
  // 見出しがヘッダーの段にある間は、ヘッダーの帯を消す
  const inHeader = stacks.some(({ head }) => {
    const r = head.getBoundingClientRect();
    return r.top < 72 && r.bottom >= 71;
  });
  document.querySelector(".header").classList.toggle("is-clear", phone.matches && inHeader);
  if (still.matches) return;
  stacks.forEach(({ list, items, h }) => {
    if (!list.classList.contains("is-stack")) return;
    const tops = items.map((li, i) => li.getBoundingClientRect().top + i * 10);
    items.forEach((li, i) => {
      const depth = tops.slice(i + 1).reduce((sum, top) => sum + Math.max(0, Math.min(1, (h - (top - tops[i])) / (h - 10))), 0);
      li.firstElementChild.style.transform = `scale(${1 - depth * 0.04})`;
    });
  });
}
function fit() {
  stacks.forEach((s) => {
    const { list, items, head } = s;
    list.classList.remove("is-stack");
    ["--img-h", "--card-h"].forEach((name) => list.style.removeProperty(name));
    items.forEach((li) => { li.firstElementChild.style.transform = ""; });
    if (!phone.matches) return;
    const top = head ? head.offsetHeight : 72; // カードが止まる位置（見出しやヘッダーの下）
    // 絵を一旦0にして文章の高さを測り、画面の残りをできるだけ絵に使う
    list.classList.add("is-stack");
    list.style.setProperty("--img-h", "0px");
    const text = Math.max(...items.map((li) => li.firstElementChild.offsetHeight));
    const picture = items[0].querySelector(".card__img, img");
    const full = picture.clientWidth * (list.classList.contains("plates") ? 0.9 : 0.75); // 季節限定の写真は正方形より少し低め、メニューは横長
    const imgH = Math.floor(Math.min(full, innerHeight - top - 34 - text));
    if (imgH < 110) { // 画面に収まらない時は重ねない（下が読めなくなるため）
      list.classList.remove("is-stack");
      list.style.removeProperty("--img-h");
      return;
    }
    s.h = text + imgH;
    list.style.setProperty("--img-h", `${imgH}px`);
    list.style.setProperty("--stick", `${top}px`);
    list.style.setProperty("--card-h", `${s.h}px`);
  });
  stack();
}
let width = innerWidth;
addEventListener("resize", () => {
  if (innerWidth !== width) { width = innerWidth; fit(); } // アドレスバーの出入りでは組み直さない
});
addEventListener("scroll", stack, { passive: true });
document.fonts.ready.then(fit);
fit();

// ヘッダーとメニュー
const header = document.querySelector(".header");
const nav = document.getElementById("nav");
const btn = document.querySelector(".menu-btn");
const onScroll = () => header.classList.toggle("is-scrolled", scrollY > innerHeight * 0.6);
addEventListener("scroll", onScroll, { passive: true });
onScroll();

function setMenu(open) {
  nav.classList.toggle("is-open", open);
  header.classList.toggle("is-open", open);
  nav.inert = !open;
  btn.setAttribute("aria-expanded", open);
  btn.setAttribute("aria-label", open ? "メニューを閉じる" : "メニューを開く");
  document.body.style.overflow = open ? "hidden" : "";
}
btn.addEventListener("click", () => setMenu(btn.getAttribute("aria-expanded") !== "true"));
nav.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });

// 営業カレンダー（今月と来月）。休み・営業時間は上の予定表と同じものを使う
const cal = document.getElementById("cal");
const calMonth = cal.querySelector(".cal__month");
const calGrid = cal.querySelector(".cal__grid");
const calButtons = cal.querySelectorAll(".cal__nav");
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function calCell(text, className, label) {
  const cell = document.createElement("div");
  cell.className = className;
  cell.textContent = text;
  if (label) { cell.setAttribute("role", "img"); cell.setAttribute("aria-label", label); }
  return cell;
}
function showMonth(step) {
  const now = japanNow();
  const first = new Date(now.getFullYear(), now.getMonth() + step, 1);
  const y = first.getFullYear();
  const m = first.getMonth();
  const today = key(now);
  const cells = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((w) => calCell(w, `cal__week is-${w.toLowerCase()}`)); // 月曜始まり（Instagramのカレンダーと同じ）
  for (let i = 0; i < (first.getDay() + 6) % 7; i++) cells.push(calCell("", ""));
  for (let day = 1; day <= new Date(y, m + 1, 0).getDate(); day++) {
    const d = new Date(y, m, day);
    const open = isOpenDay(d);
    const end = closingHour(d);
    const past = key(d) < today ? " is-past" : ""; // 過ぎた日は斜線
    cells.push(calCell(day, `cal__day ${open ? `is-${end}` : "is-closed"}${past}`, `${m + 1}月${day}日 ${open ? `12:00〜${end}:00` : "お休み"}`));
  }
  calGrid.replaceChildren(...cells);
  calMonth.textContent = MONTHS[m];
  calButtons.forEach((b) => { b.disabled = Number(b.dataset.step) === step; });
}
calButtons.forEach((b) => b.addEventListener("click", () => showMonth(Number(b.dataset.step))));
showMonth(0);
cal.hidden = false;

// 道順の上に、ペンギンの足跡が増える。スマホは写真の横スクロールに、PCは画面の縦スクロールに合わせる
const steps = document.querySelector(".steps");
const route = document.querySelector(".route");
const narrow = matchMedia("(max-width: 767px)");
function layPrints() {
  const n = Math.floor(steps.clientWidth / 32);
  steps.innerHTML = Array.from({ length: n }, (_, i) =>
    `<svg viewBox="0 0 40 44" style="left:${((i + 0.5) / n) * 100}%;top:${i % 2 ? 26 : 4}px;rotate:${i % 2 ? 86 : 58}deg"><use href="#foot"/></svg>`).join("");
  walkPrints();
}
// 横スクロールの進み具合：1枚目で1/3、2枚目で2/3、最後で全部
function swiped() {
  const max = route.scrollWidth - route.clientWidth;
  if (max <= 0) return 1;
  const x = Math.min(max, Math.max(0, route.scrollLeft));
  const second = Math.min(max - 1, route.children[1].offsetLeft - route.children[0].offsetLeft);
  return (x <= second ? 1 + x / second : 2 + (x - second) / (max - second)) / 3;
}
function walkPrints() {
  const prints = [...steps.children];
  const top = steps.getBoundingClientRect().top;
  let p;
  if (still.matches) p = 1;
  else if (narrow.matches) p = top < innerHeight * 0.85 ? swiped() : 0;
  else p = Math.min(1, Math.max(0, (innerHeight * 0.92 - top) / (innerHeight * 0.8)));
  const on = Math.round(p * prints.length);
  const shown = prints.filter((el) => el.classList.contains("is-on")).length;
  prints.forEach((el, i) => {
    if (el.classList.contains("is-on") === i < on) return;
    el.style.transitionDelay = i < on ? `${(i - shown) * 0.14}s` : "0s"; // まとめて増える時も一歩ずつ
    el.classList.toggle("is-on", i < on);
  });
}
route.addEventListener("scroll", walkPrints, { passive: true });
addEventListener("scroll", walkPrints, { passive: true });
let stepsWidth = innerWidth;
addEventListener("resize", () => { if (innerWidth !== stepsWidth) { stepsWidth = innerWidth; layPrints(); } });
layPrints();

// Informationのお店の写真を、スクロールより少しゆっくり動かす
const infoFig = document.querySelector(".info__photo");
const infoImg = infoFig.querySelector("img");
const SHIFT = 150; // 大きくするとよく動く（px）
function parallax() {
  const r = infoFig.getBoundingClientRect();
  const p = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight + r.height)));
  infoImg.style.objectPosition = `50% calc(48% + ${Math.round((p - 0.5) * SHIFT)}px)`;
}
if (!still.matches) {
  addEventListener("scroll", parallax, { passive: true });
  addEventListener("resize", parallax);
  parallax();
}

// 道順：いま見ている写真の番号を光らせる。番号を押すとその写真へ
const stepBtns = [...document.querySelectorAll(".stepnav button")];
const stepLeft = (i) => route.children[i].offsetLeft - route.children[0].offsetLeft;
function markStep() {
  const x = route.scrollLeft;
  let now = 0;
  if (x >= route.scrollWidth - route.clientWidth - 4 && x > 0) now = stepBtns.length - 1;
  else stepBtns.forEach((_, i) => { if (Math.abs(stepLeft(i) - x) < Math.abs(stepLeft(now) - x)) now = i; });
  stepBtns.forEach((b, i) => { b.classList.toggle("is-on", i === now); b.setAttribute("aria-current", i === now ? "step" : "false"); });
}
route.addEventListener("scroll", markStep, { passive: true });
stepBtns.forEach((b, i) => b.addEventListener("click", () => route.scrollTo({ left: stepLeft(i), behavior: still.matches ? "auto" : "smooth" })));

// 定番の生スコーン：お皿かペンギンのボタンを押すと、その味のひとことを出す
const flavorBtns = [...document.querySelectorAll(".flavor")];
const flavorSay = document.querySelector(".flavors__say");
let flavorNow = -1;
function pickFlavor(i) {
  flavorNow = i;
  flavorBtns.forEach((b) => b.classList.remove("is-on"));
  void flavorSay.offsetWidth; // 同じお皿を続けて押しても跳ねるように
  flavorBtns[i].classList.add("is-on");
  const name = document.createElement("b");
  name.textContent = flavorBtns[i].querySelector("span").textContent;
  const [first, second] = flavorBtns[i].dataset.say.split("|");
  flavorSay.replaceChildren(name, first, document.createElement("br"), second);
}
flavorBtns.forEach((b, i) => b.addEventListener("click", () => pickFlavor(i)));
document.querySelector(".flavors__btn").addEventListener("click", () => {
  let i;
  do { i = Math.floor(Math.random() * flavorBtns.length); } while (i === flavorNow);
  pickFlavor(i);
});
document.querySelector(".flavors__ask").hidden = false;
