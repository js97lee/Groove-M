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

let requested = null;

function stopFor(index) {
  return Math.min(cards[index].offsetLeft, track.scrollWidth - track.clientWidth);
}
function reflectScroll() {
  const distance = i => Math.abs(track.scrollLeft - stopFor(i));
  let closest = 0;
  for (let i = 1; i < cards.length; i++) {
    if (distance(i) < distance(closest)) closest = i;
  }
  const previous = current;
  current = closest;
  if (requested !== null && distance(requested) < 2) requested = null;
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
  // Crossing an end jumps directly to the other end, without sweeping past the middle issue.
  const smooth = animate && !motion.matches && index === wrapped;
  requested = wrapped;
  track.scrollTo({left:stopFor(wrapped), behavior:smooth ? "smooth" : "instant"});
  reflectScroll();
}
document.querySelector("#prev").addEventListener("click", () => goToIssue((requested ?? current) - 1));
document.querySelector("#next").addEventListener("click", () => goToIssue((requested ?? current) + 1));
// Restore the same cover when the visitor returns from an issue.
cards.forEach((card, i) => {
  const remember = event => {
    if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      history.replaceState(null, "", "#" + card.id);
    }
  };
  indexLinks[i].addEventListener("click", remember);
  card.querySelector(".issue-link").addEventListener("click", remember);
});
track.addEventListener("scroll", reflectScroll, {passive:true});
// A swipe or trackpad gesture takes over from an in-flight button animation.
for (const name of ["pointerdown","wheel"]) {
  track.addEventListener(name, () => { requested = null; }, {passive:true});
}
new ResizeObserver(reflectScroll).observe(track);
track.addEventListener("keydown", event => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  if (event.target !== track && !event.target.closest(".issue-link")) return;
  event.preventDefault();
  const index = (requested ?? current) + (event.key === "ArrowLeft" ? -1 : 1);
  const wrapped = (index + cards.length) % cards.length;
  if (event.target !== track) cards[wrapped].querySelector(".issue-link").focus({preventScroll:true});
  goToIssue(index);
});
function showLinkedCard() {
  if (["#playlist", "#templestay"].includes(location.hash)) {
    location.replace("./yakgwa/" + location.hash);
    return;
  }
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
  document.querySelector("#daily-story").textContent = stories[0].title;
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
