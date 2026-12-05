(() => {
  const player = document.querySelector("#playlist");
  if (!player) return;
  const audio = player.querySelector("audio");
  const rows = Array.from(player.querySelectorAll(".mix-track"));
  const playButton = player.querySelector(".mix-play");
  const repeatButton = player.querySelector(".mix-repeat");
  const cover = document.querySelector(".issue-art");
  const title = player.querySelector(".mix-song");
  const genre = player.querySelector(".mix-genre");
  const originalGenre = genre.textContent;
  const seek = player.querySelector(".mix-seek");
  const now = player.querySelector(".mix-status");
  const clock = player.querySelector(".mix-current");
  const total = player.querySelector(".mix-total");
  const error = player.querySelector(".mix-error");
  let current = 0;
  let repeat = false;
  let finished = false;
  let selection = 0;
  let primer = null;

  function timestamp(seconds) {
    const value = Math.max(0, Math.floor(Number(seconds) || 0));
    return Math.floor(value / 60) + ":" + String(value % 60).padStart(2, "0");
  }

  function duration() {
    return Number.isFinite(audio.duration) && audio.readyState >= 1
      ? audio.duration : Number(rows[current].dataset.duration);
  }

  function updateTime() {
    const end = duration();
    const at = Math.min(audio.currentTime || 0, end);
    seek.max = String(end);
    seek.value = String(at);
    seek.style.setProperty("--mix-fill", (end ? at / end * 100 : 0) + "%");
    seek.setAttribute("aria-valuetext", timestamp(at) + " / " + timestamp(end));
    clock.textContent = timestamp(at);
    total.textContent = timestamp(end);
    if (navigator.mediaSession?.setPositionState && end > 0 && !audio.paused) {
      try { navigator.mediaSession.setPositionState({ duration:end, playbackRate:1, position:at }); } catch {}
    }
  }

  function updateState() {
    const playing = !audio.paused && !audio.ended;
    const title = rows[current].dataset.title;
    playButton.classList.toggle("is-playing", playing);
    playButton.querySelector(".mix-play-label").textContent = playing ? "일시정지" : finished ? "처음부터 듣기" : "재생";
    playButton.setAttribute("aria-label", playing ? title + " 일시정지" : finished ? "플레이리스트 처음부터 듣기" : title + " 재생");
    rows.forEach((row, index) => {
      row.setAttribute("aria-pressed", String(index === current));
      row.setAttribute("aria-label", row.dataset.title + (index === current && playing ? " 일시정지" : " 재생"));
    });
    now.textContent = title + (playing ? " 재생 중" : finished ? " · 재생 완료" : " · 선택됨");
  }

  function setMediaMetadata() {
    if ("mediaSession" in navigator && "MediaMetadata" in window) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title:rows[current].dataset.title,
        artist:"Groove Journal",
        album:"서울약과 Sessions",
        artwork:[{src:cover.src, sizes:"1200x900", type:"image/webp"}]
      });
    }
  }

  function choose(index) {
    finishPrimer();
    selection++;
    current = (index + rows.length) % rows.length;
    const row = rows[current];
    finished = false;
    error.textContent = "";
    audio.pause();
    audio.src = row.dataset.src;
    title.textContent = row.dataset.title;
    cover.src = row.dataset.cover;
    cover.alt = row.dataset.alt;
    genre.textContent = row.dataset.edition === "templestay" ? "템플스테이 · AI 명상 연주곡" : originalGenre;
    player.dataset.color = row.dataset.color;
    window.SeoulPlaces?.show(row.dataset.track);
    updateTime();
    updateState();
  }

  async function start() {
    finishPrimer();
    if (finished) choose(0);
    const pending = selection;
    if (audio.error) audio.load();
    error.textContent = "";
    setMediaMetadata();
    try {
      await audio.play();
    } catch (problem) {
      if (pending === selection && problem.name !== "AbortError") {
        error.textContent = problem.name === "NotAllowedError" ? "재생 버튼을 눌러 음악을 시작해 주세요." : "음원을 재생할 수 없습니다. 연결을 확인하고 다시 눌러 주세요.";
        updateState();
      }
    }
  }

  function toggle() {
    if (!audio.paused && !audio.ended) audio.pause();
    else start();
  }
  function skip(step) { choose(current + step); start(); }
  function setTime(value) {
    if (audio.readyState < 1) return;
    audio.currentTime = Math.max(0, Math.min(duration(), Number(value)));
    updateTime();
  }

  rows.forEach((row,index) => row.addEventListener("click", () => {
    if (index === current && !finished) toggle();
    else { choose(index); start(); }
  }));
  player.querySelector(".mix-prev").addEventListener("click", () => skip(-1));
  player.querySelector(".mix-next").addEventListener("click", () => skip(1));
  playButton.addEventListener("click", toggle);
  repeatButton.addEventListener("click", () => {
    repeat = !repeat;
    repeatButton.setAttribute("aria-pressed", String(repeat));
    repeatButton.textContent = repeat ? "전체 반복 켬" : "전체 반복";
  });
  seek.addEventListener("input", () => setTime(seek.value));
  audio.addEventListener("loadedmetadata", updateTime);
  audio.addEventListener("timeupdate", updateTime);
  audio.addEventListener("play", updateState);
  audio.addEventListener("playing", () => {
    error.textContent = "";
    if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "playing";
  });
  audio.addEventListener("pause", () => {
    updateState();
    if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "paused";
  });
  audio.addEventListener("error", () => {
    error.textContent = "음원을 불러오지 못했습니다. 연결 후 다시 재생해 주세요.";
    updateState();
  });
  audio.addEventListener("ended", () => {
    if (current < rows.length - 1 || repeat) skip(1);
    else { finished = true; updateState(); updateTime(); }
  });
  if ("mediaSession" in navigator) {
    const actions = {play:start,pause:()=>audio.pause(),previoustrack:()=>skip(-1),nexttrack:()=>skip(1),seekto:details=>setTime(details.seekTime)};
    for (const [action,handler] of Object.entries(actions)) {
      try { navigator.mediaSession.setActionHandler(action,handler); } catch {}
    }
  }
  // Reuse the gesture on the camera button to authorize this audio element on mobile.
  function finishPrimer() {
    if (!primer) return;
    const {muted, time} = primer;
    primer = null;
    audio.pause();
    if (audio.readyState && !audio.ended) audio.currentTime = time;
    audio.muted = muted;
  }
  function prepareForScan() {
    if (!audio.paused || primer || finished) return;
    const pending = {muted:audio.muted, time:audio.currentTime || 0};
    primer = pending;
    audio.muted = true;
    audio.play().catch(() => {}).finally(() => {
      if (primer === pending) finishPrimer();
    });
  }
  window.YakgwaMusic = {
    prepareForScan,
    async playPackageTrack(id) {
      const index = rows.findIndex(row => row.dataset.track === id);
      if (index < 0) return false;
      finishPrimer();
      if (current !== index || finished) choose(index);
      if (audio.paused) await start();
      return !audio.paused;
    }
  };
  const firstTempleTrack = rows.findIndex(row => row.dataset.edition === "templestay");
  function openLinkedPlaylist() {
    if (location.hash !== "#playlist" && location.hash !== "#templestay") return;
    player.querySelector(".songbook").open = true;
    if (location.hash === "#templestay" && firstTempleTrack >= 0 && current !== firstTempleTrack) {
      choose(firstTempleTrack);
    }
  }
  choose(0);
  openLinkedPlaylist();
  window.addEventListener("hashchange", openLinkedPlaylist);
})();
