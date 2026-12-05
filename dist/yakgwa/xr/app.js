(() => {
  const $ = id => document.getElementById(id);
  const rows = Array.from(document.querySelectorAll("[data-package]"));
  const tracks = rows.map(row => ({
    id: row.dataset.package,
    place: row.querySelector("b").textContent,
    title: row.querySelector("span").textContent,
    edition: row.dataset.edition,
    seconds: Number(row.dataset.seconds),
    packageImage: row.querySelector("img")
  }));
  const audio = $("music");
  const player = document.querySelector(".player");
  const scanner = $("scanner");
  let index = 0;
  let primer = null;
  const clock = t => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");

  function refresh() {
    const track = tracks[index];
    const playing = !audio.paused && !audio.ended && !primer;
    rows.forEach((row, i) => row.setAttribute("aria-pressed", String(i === index)));
    $("sample-image").src = track.packageImage.src;
    $("sample-image").alt = track.place + " 그림 서울약과 패키지 정면";
    $("sample").setAttribute("aria-label", track.place + " 패키지로 " + track.title + (playing ? " 일시정지" : " 재생"));
    $("scene-count").textContent = String(index + 1).padStart(2, "0") + " / 05";
    $("landmark").textContent = track.place;
    if (document.querySelector("[data-place-card=main]").dataset.current !== track.id) window.SeoulPlaces.show(track.id);
    $("cover").src = "../../playlist/" + track.id + "-front.webp";
    $("edition").textContent = track.edition;
    $("track-title").textContent = track.title;
    $("duration").textContent = clock(track.seconds);
    $("play").setAttribute("aria-label", playing ? "일시정지" : "재생");
    player.classList.toggle("is-playing", playing);
    window.dispatchEvent(new Event("yakgwa-sound"));
  }
  function updateTime() {
    const duration = Number.isFinite(audio.duration) ? audio.duration : tracks[index].seconds;
    $("seek").max = duration;
    $("seek").value = audio.currentTime || 0;
    $("elapsed").textContent = clock(audio.currentTime || 0);
  }
  function finishPrimer() {
    if (!primer) return;
    audio.pause();
    audio.muted = primer.muted;
    audio.currentTime = primer.time;
    primer = null;
  }
  function prepareForScan() {
    if (!audio.paused || primer || audio.ended) return;
    const token = {muted: audio.muted, time: audio.currentTime || 0};
    primer = token;
    audio.muted = true;
    audio.play().catch(() => {}).finally(() => {
      if (primer === token) finishPrimer();
    });
  }
  async function select(i) {
    finishPrimer();
    $("play-status").textContent = "";
    const target = (i + tracks.length) % tracks.length;
    if (index !== target) {
      index = target;
      audio.src = "../../playlist/" + tracks[index].id + ".mp3";
      updateTime();
    } else if (audio.ended) {
      audio.currentTime = 0;
    }
    refresh();
    try {
      await audio.play();
      return index === target && !audio.paused;
    } catch (error) {
      if (index === target && error.name !== "AbortError") $("play-status").textContent = "재생을 시작하지 못했어요. 재생 버튼을 다시 눌러 주세요.";
      return false;
    }
  }
  function toggle() {
    if (audio.paused || primer) return select(index);
    audio.pause();
  }
  function step(delta) { return select(index + delta); }
  $("play").addEventListener("click", toggle);
  $("sample").addEventListener("click", toggle);
  $("prev").addEventListener("click", () => step(-1));
  $("next").addEventListener("click", () => step(1));
  $("seek").addEventListener("input", event => {
    audio.currentTime = Number(event.target.value);
    updateTime();
  });
  rows.forEach((row, i) => row.addEventListener("click", () => select(i)));
  audio.addEventListener("play", refresh);
  audio.addEventListener("pause", refresh);
  audio.addEventListener("timeupdate", updateTime);
  audio.addEventListener("loadedmetadata", updateTime);
  audio.addEventListener("ended", () => {
    if (index < tracks.length - 1) step(1);
    else refresh();
  });
  $("open-scanner").addEventListener("click", () => scanner.showModal());
  $("close-scan").addEventListener("click", () => scanner.close());
  scanner.addEventListener("close", () => {
    if (!$("scan-stop").hidden) $("scan-stop").click();
  });
  window.YakgwaMusic = {
    prepareForScan,
    playPackageTrack(id) {
      const i = tracks.findIndex(t => t.id === id);
      return i >= 0 ? select(i) : Promise.resolve(false);
    }
  };
  window.SeoulSound = {tracks, get index() { return index; }, get playing() { return !audio.paused && !primer && !audio.ended; }, toggle, step};
  refresh();
})();
