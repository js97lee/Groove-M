const issues = [
  {
    title: "On the Record",
    meta: "Issue 01  /  Sound",
    heading: "한 장의 레코드를 듣는 시간",
    image: "assets/on-the-record.webp",
    alt: "주홍색 테이블 위, 종이 슬리브에서 반쯤 꺼낸 바이닐 레코드",
    paragraphs: [
      "엄지로 가장자리를 받치고, 종이 슬리브에서 판을 꺼낸다. 턴테이블 위에 올리면 창가의 빛이 가느다란 홈을 따라 한 바퀴 돈다. 음악을 고르는 데 몇 초면 충분한 날에도 레코드는 두 손을 기다린다.",
      "첫 음이 나오기 직전, 바늘이 내려앉는 작은 소리가 있다. 재킷을 뒤집어 곡 순서를 읽고 다시 자리에 앉는다. A면의 끝에서 잠깐 찾아오는 정적까지, 한 장을 듣는 시간에 포함된다."
    ]
  },
  {
    title: "Quiet Form",
    meta: "Issue 02  /  Object",
    heading: "의자가 공간에 남기는 선",
    image: "assets/quiet-form.webp",
    alt: "햇살이 닿은 합판 의자의 둥근 등받이와 굽은 다리",
    paragraphs: [
      "빈 의자를 옆에서 보면 등받이의 기울기가 먼저 보인다. 몸이 닿는 자리는 완만하게 패였고, 다리는 바닥을 향해 조금씩 벌어진다. 앉아 있는 사람이 없어도 그 선에는 누군가의 자세가 남아 있다.",
      "오후가 되면 등받이의 곡선이 벽에 한 번 더 그려진다. 나뭇결은 빛을 받은 쪽에서만 선명해지고, 좌판 아래에는 손바닥만 한 그늘이 고인다. 의자를 옮기지 않아도 방의 풍경은 달라진다."
    ]
  }
];
const about = {
  title: "About Groove",
  meta: "Independent culture journal",
  heading: "가까이 두고 오래 보는 것들",
  paragraphs: [
    "Groove는 매 호 하나의 소리나 사물을 골라 자세히 들여다보는 독립 매거진입니다. 우리가 관심을 두는 것은 레코드의 첫 음을 기다리는 손, 오래 앉은 의자의 가장자리처럼 사용하면서 생기는 장면입니다.",
    "각 표지를 열면 사진 한 장과 짧은 에세이를 함께 읽을 수 있습니다."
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
document.querySelectorAll(".issue-link").forEach(button => {
  button.addEventListener("click", () => openReader(issues[Number(button.dataset.issue)]));
});
document.querySelector("#about").addEventListener("click", () => openReader(about));
document.querySelector("#close-reader").addEventListener("click", () => reader.close());
reader.addEventListener("click", event => {
  if (event.target !== reader) return;
  const box = reader.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) reader.close();
});
