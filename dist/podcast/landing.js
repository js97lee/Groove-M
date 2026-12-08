(() => {
  const audio = document.querySelector("#landing-audio");
  const play = document.querySelector("#landing-play");
  const seek = document.querySelector("#landing-seek");
  const speed = document.querySelector("#landing-speed");
  const status = document.querySelector("#landing-status");
  let episode = null;

  const formatTime = value => {
    if (!Number.isFinite(value)) return "–:––";
    const minutes = Math.floor(value / 60);
    return `${minutes}:${String(Math.floor(value % 60)).padStart(2, "0")}`;
  };

  const cachedEpisodes = () => fetch("./catalog.json").then(response => {
    if (!response.ok) throw new Error("회차를 가져올 수 없습니다.");
    return response.json();
  });
  window.GrooveCatalog.latest().catch(cachedEpisodes).then(episodes => {
    episode = episodes.find(item => item.audio) || null;
    if (!episode) throw new Error("재생할 회차가 없습니다.");
    audio.src = episode.audio;
    audio.playbackRate = Number(speed.value);
    document.querySelector("#landing-title").textContent = episode.title;
    document.querySelector("#landing-date").textContent = `${new Intl.DateTimeFormat("ko-KR", {timeZone:"Asia/Seoul", year:"numeric", month:"long", day:"numeric"}).format(new Date(episode.date))} 발행`;
    document.querySelector("#landing-duration").textContent = formatTime(episode.seconds);
    play.disabled = false;
    seek.disabled = false;
    document.querySelectorAll("[data-skip]").forEach(button => { button.disabled = false; });
  }).catch(error => {
    document.querySelector("#landing-title").textContent = "회차를 불러오지 못했습니다.";
    status.textContent = `${error.message} 전체 회차 페이지에서 다시 시도해 주세요.`;
  });

  play.addEventListener("click", async () => {
    if (!episode) return;
    if (audio.paused) {
      try { await audio.play(); status.textContent = ""; }
      catch { status.textContent = "오디오를 재생할 수 없습니다. 전체 회차에서 다시 시도해 주세요."; }
    } else audio.pause();
  });
  audio.addEventListener("play", () => { play.innerHTML = "Ⅱ <span>일시정지</span>"; });
  audio.addEventListener("pause", () => { play.innerHTML = "▶ <span>재생</span>"; });
  audio.addEventListener("timeupdate", () => {
    const duration = Number.isFinite(audio.duration) ? audio.duration : episode?.seconds;
    if (duration) {
      seek.value = String(Math.round(audio.currentTime / duration * 1000));
      document.querySelector("#landing-elapsed").textContent = formatTime(audio.currentTime);
    }
  });
  audio.addEventListener("loadedmetadata", () => {
    document.querySelector("#landing-duration").textContent = formatTime(audio.duration);
  });
  audio.addEventListener("error", () => { status.textContent = "오디오 연결에 실패했습니다. 전체 회차에서 다시 시도해 주세요."; });
  seek.addEventListener("input", () => {
    const duration = Number.isFinite(audio.duration) ? audio.duration : episode?.seconds;
    if (duration) audio.currentTime = Number(seek.value) / 1000 * duration;
  });
  speed.addEventListener("change", () => { audio.playbackRate = Number(speed.value); });
  document.querySelectorAll("[data-skip]").forEach(button => {
    button.addEventListener("click", () => {
      const duration = Number.isFinite(audio.duration) ? audio.duration : episode?.seconds || 0;
      audio.currentTime = Math.min(Math.max(0, audio.currentTime + Number(button.dataset.skip)), duration);
    });
  });

  const reportText = () => {
    if (!episode) return null;
    const date = new Intl.DateTimeFormat("ko-KR", {timeZone:"Asia/Seoul", dateStyle:"long"}).format(new Date(episode.date));
    const stories = (episode.stories || []).slice(0, 3);
    return [
      "GROOVE DAILY / 오늘의 기술 리포트",
      `발행일: ${date}`,
      `오늘의 회차: ${episode.title}`,
      "",
      "이번 회차의 주요 기사",
      ...stories.map((story, index) => `${String(index + 1).padStart(2, "0")}. ${story.title}\n    ${story.url}`),
      "",
      "생각해 볼 질문",
      "이 변화는 내 일상이나 프로젝트에 어떤 영향을 줄까요?",
      "",
      `전체 회차: ${new URL("./listen/", location.href).href}`,
      "기사 제목과 링크는 출처 기반입니다. 맞춤형 에이전트 분석은 추후 제공됩니다."
    ].join("\n");
  };
  document.querySelector("#download-report").addEventListener("click", () => {
    const content = reportText();
    const message = document.querySelector("#report-status");
    if (!content) { message.textContent = "회차 데이터를 불러온 뒤 다시 시도해 주세요."; return; }
    const url = URL.createObjectURL(new Blob(["\uFEFF", content], {type:"text/plain;charset=utf-8"}));
    const link = document.createElement("a");
    link.href = url; link.download = "Groove-Daily-report.txt";
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    message.textContent = "현재 회차의 기사 목록을 내려받았습니다.";
  });
  document.querySelector("#copy-agent").addEventListener("click", async () => {
    const message = document.querySelector("#agent-status");
    const report = reportText();
    if (!report) { message.textContent = "회차 데이터를 불러온 뒤 다시 시도해 주세요."; return; }
    const prompt = `내 프로젝트와 연결되는 시사점을 살펴봐 줘. 다음은 Groove Daily의 기사 목록이야. 기사 원문을 확인하고 사실을 검증한 다음 요약해 줘.\n\n${report}`;
    try {
      await navigator.clipboard.writeText(prompt);
      message.textContent = "에이전트에 붙여넣을 내용을 복사했습니다.";
    } catch {
      message.textContent = "복사 권한을 확인해 주세요. HTTPS 환경에서 다시 시도할 수 있습니다.";
    }
  });
})();
