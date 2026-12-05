const issues = [
  {
    title: "GROOVE XR — Feel the Groove"
  },
  {
    title: "서울 약과"
  }
];
const about = {
  title: "About Groove",
  meta: "Independent culture journal",
  heading: "가까이 두고 오래 보는 것들",
  paragraphs: [
    "Groove는 매 호 하나의 소리나 사물을 골라 자세히 들여다보는 독립 매거진입니다. 음악을 고르는 방식부터 간식을 만드는 재료까지, 일상에서 만나는 선택을 기록합니다.",
    "첫 번째 표지는 Groove 랜딩페이지로 이어집니다. 두 번째 표지를 열면 서울약과를 소개한 뉴스1 기사를 읽을 수 있습니다."
  ]
};
const track = document.querySelector("#track");
const number = document.querySelector("#number");
const announcement = document.querySelector("#announcement");
const rail = document.querySelector(".rail");
const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
let current = 0;

function reflectScroll() {
  const extent = track.scrollWidth - track.clientWidth;
  const progress = extent ? Math.min(1, Math.max(0, track.scrollLeft / extent)) : 0;
  rail.style.setProperty("--progress", progress * 100 + "%");
  const index = Math.round(progress);
  if (current !== index) {
    current = index;
    number.textContent = String(index + 1).padStart(2, "0");
    announcement.textContent = (index + 1) + " / 2, " + issues[index].title;
  }
}
function goToIssue(index) {
  const wrapped = (index + issues.length) % issues.length;
  track.scrollTo({left: wrapped * (track.scrollWidth - track.clientWidth), behavior: motion.matches ? "instant" : "smooth"});
}
document.querySelector("#prev").addEventListener("click", () => goToIssue(current - 1));
document.querySelector("#next").addEventListener("click", () => goToIssue(current + 1));
track.addEventListener("scroll", reflectScroll, {passive:true});
new ResizeObserver(reflectScroll).observe(track);
track.addEventListener("keydown", event => {
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    const target = (current + (event.key === "ArrowLeft" ? -1 : 1) + issues.length) % issues.length;
    if (event.target.closest(".issue-link")) {
      track.querySelectorAll(".issue-link")[target].focus({preventScroll:true});
    }
    goToIssue(target);
  }
});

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
