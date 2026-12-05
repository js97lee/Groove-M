const about = {
  title: "About Groove",
  meta: "Independent culture journal",
  heading: "가까이 두고 오래 보는 것들",
  paragraphs: [
    "Groove는 매 호 하나의 소리나 사물을 골라 자세히 들여다보는 독립 매거진입니다. 음악을 고르는 방식부터 간식을 만드는 재료까지, 일상에서 만나는 선택을 기록합니다.",
    "첫 번째 카드에서는 Groove XR을, 두 번째 카드에서는 서울약과 뉴스와 음악을 만날 수 있습니다. 세 번째 카드는 AI·IT 뉴스를 들려주는 Groove Daily입니다."
  ]
};
const track = document.querySelector("#track");
const number = document.querySelector("#number");
const announcement = document.querySelector("#announcement");
const rail = document.querySelector(".rail");
const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
const cards = Array.from(track.querySelectorAll(".card"));
const indexLinks = Array.from(document.querySelectorAll(".issue-index a"));
let current = 0;

// The outer covers snap to the edges, with the middle cover centered.
function stopFor(index) {
  const maximum = track.scrollWidth - track.clientWidth;
  if (index === 0) return 0;
  if (index === cards.length - 1) return maximum;
  const card = cards[index];
  return Math.max(0, Math.min(maximum, card.offsetLeft + (card.offsetWidth - track.clientWidth) / 2));
}
function reflectScroll() {
  const distance = i => Math.abs(track.scrollLeft - stopFor(i));
  let closest = 0;
  for (let i = 1; i < cards.length; i++) {
    if (distance(i) < distance(closest)) closest = i;
  }
  const previous = current;
  current = closest;
  track.style.setProperty("--active-height", Math.ceil(cards[current].getBoundingClientRect().height) + "px");
  rail.style.setProperty("--progress", current * 100 + "%");
  number.textContent = String(current + 1).padStart(2, "0");
  indexLinks.forEach((link, index) => {
    if (index === current) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  });
  if (previous !== current) announcement.textContent = (current + 1) + " / " + cards.length + ", " + cards[current].dataset.issue;
}
function goToIssue(index, animate = true) {
  const wrapped = (index + cards.length) % cards.length;
  track.scrollTo({left: stopFor(wrapped), behavior: animate && !motion.matches ? "smooth" : "instant"});
}
document.querySelector("#prev").addEventListener("click", () => goToIssue(current - 1));
document.querySelector("#next").addEventListener("click", () => goToIssue(current + 1));
indexLinks.forEach((link, i) => link.addEventListener("click", event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  history.replaceState(null, "", link.hash);
  goToIssue(i);
}));
track.addEventListener("scroll", reflectScroll, {passive:true});
const resize = new ResizeObserver(reflectScroll);
cards.forEach(card => resize.observe(card));
track.addEventListener("keydown", event => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  if (event.target !== track && !event.target.closest(".issue-link")) return;
  event.preventDefault();
  const index = (current + (event.key === "ArrowLeft" ? -1 : 1) + cards.length) % cards.length;
  if (event.target !== track) cards[index].querySelector(".issue-link").focus({preventScroll:true});
  goToIssue(index);
});
function showLinkedCard() {
  const target = document.getElementById(location.hash.slice(1));
  const index = cards.indexOf(target?.closest(".card"));
  if (index >= 0) goToIssue(index, false);
}
window.addEventListener("hashchange", showLinkedCard);
window.addEventListener("pageshow", showLinkedCard);
showLinkedCard();
reflectScroll();

function renderPodcastNews(episode) {
  const stories = episode?.stories?.filter(item => item?.title && GrooveCatalog.validHttps(item.url));
  if (!stories?.length) return;
  const date = new Intl.DateTimeFormat("sv-SE", {timeZone:"Asia/Seoul"}).format(new Date(episode.date));
  const stamp = document.querySelector("#daily-news-date");
  if (date < stamp.dateTime) return;
  stamp.dateTime = date;
  stamp.textContent = date.replaceAll("-", ".");
  const entries = stories.slice(0, 2).map(item => {
    const li = document.createElement("li");
    const link = document.createElement("a");
    link.href = item.url;
    link.textContent = item.title;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    li.append(link);
    return li;
  });
  document.querySelector("#daily-stories").replaceChildren(...entries);
}
async function refreshPodcastNews() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8500);
  try {
    const episodes = await GrooveCatalog.latest(controller.signal);
    renderPodcastNews(episodes.find(episode => episode.stories.length));
  } catch { /* The dated headlines from the bundled episode are already on the card. */ }
  finally { clearTimeout(timer); }
}
refreshPodcastNews();

const reader = document.querySelector("#reader");
const readerImage = document.querySelector("#reader-image");
const readerCopy = document.querySelector("#reader-copy");
function openReader(entry) {
  document.querySelector("#reader-title").textContent = entry.title;
  document.querySelector("#reader-meta").textContent = entry.meta;
  readerImage.hidden = !entry.image;
  if (entry.image) {
    readerImage.src = entry.image;
    readerImage.alt = entry.alt;
  } else {
    readerImage.removeAttribute("src");
    readerImage.alt = "";
  }
  const heading = document.createElement("h3");
  heading.textContent = entry.heading;
  readerCopy.replaceChildren(heading, ...entry.paragraphs.map(text => {
    const p = document.createElement("p");
    p.textContent = text;
    return p;
  }));
  reader.showModal();
  reader.scrollTop = 0;
  document.querySelector("#close-reader").focus({preventScroll:true});
}
document.querySelector("#about").addEventListener("click", () => openReader(about));
document.querySelector("#close-reader").addEventListener("click", () => reader.close());
reader.addEventListener("click", event => {
  if (event.target !== reader) return;
  const box = reader.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) reader.close();
});
