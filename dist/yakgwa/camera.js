(() => {
  const workerURL = new URL("./scan-worker.js", document.currentScript.src);
  const view = document.querySelector("#camera-view");
  const guide = document.querySelector("#scan-guide");
  const startButton = document.querySelector("#scan-start");
  const stopButton = document.querySelector("#scan-stop");
  const playButton = document.querySelector("#scan-play");
  const photoPick = document.querySelector("#photo-pick");
  const photoInput = document.querySelector("#scan-photo");
  const status = document.querySelector("#scan-status");
  const packages = new Map(Array.from(document.querySelectorAll("[data-package]"), item =>
    [item.dataset.package, {design:item.querySelector("b").textContent, title:item.querySelector("span").textContent}]));
  const canvas = document.createElement("canvas");
  canvas.width = 520;
  canvas.height = 390;
  const context = canvas.getContext("2d", {willReadFrequently:true});
  let active = null;
  let matched = null;
  let matchMessage = "";
  const explore = document.querySelector("#scan-explore");
  const story = document.querySelector("#scan-story");
  explore.addEventListener("click", () => {
    const dialog = explore.closest("dialog");
    if (dialog?.open) dialog.close();
  });

  function release(session) {
    if (active !== session) return;
    active = null;
    clearTimeout(session.nextFrame);
    clearTimeout(session.deadline);
    clearTimeout(session.hint);
    session.worker?.terminate();
    session.stream?.getTracks().forEach(track => track.stop());
    view.pause();
    view.srcObject = null;
    view.hidden = guide.hidden = true;
    stopButton.hidden = true;
    startButton.hidden = false;
    photoPick.hidden = false;
  }

  function stopWith(message) {
    if (active) release(active);
    status.textContent = message;
  }

  function capture(session) {
    if (active !== session) return;
    try { readFrame(session); } catch {
      stopWith("이 화면을 읽을 수 없어요. 다시 스캔하거나 패키지 사진을 선택해 주세요.");
    }
  }

  function readFrame(session) {
    if (!session.photo && (view.readyState < 2 || !view.videoWidth)) {
      session.nextFrame = setTimeout(() => capture(session), 150);
      return;
    }
    // Sample the same centered 4:3 field of view that the visitor sees.
    if (session.photo) {
      const image=session.photo, scale=Math.min(canvas.width/image.naturalWidth,canvas.height/image.naturalHeight);
      const w=image.naturalWidth*scale, h=image.naturalHeight*scale;
      context.fillStyle="#37332b";
      context.fillRect(0,0,canvas.width,canvas.height);
      context.drawImage(image,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
    } else {
      const width = Math.min(view.videoWidth, view.videoHeight * 4/3);
      const height = width * 3/4;
      context.drawImage(view, (view.videoWidth-width)/2, (view.videoHeight-height)/2,
        width, height, 0, 0, canvas.width, canvas.height);
    }
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    session.worker.postMessage({type:"frame",width:canvas.width,height:canvas.height,buffer:pixels.data.buffer},[pixels.data.buffer]);
  }

  async function playMatch(id) {
    const pack = packages.get(id);
    const playing = await window.YakgwaMusic.playPackageTrack(id);
    if (matched !== id || active) return;
    status.textContent = matchMessage + (playing ? " 〈" + pack.title + "〉 재생 중입니다." : " 버튼을 눌러 〈" + pack.title + "〉을 들어보세요.");
    playButton.hidden = playing;
  }

  function beginRecognition(session) {
    const worker = new Worker(workerURL);
    session.worker = worker;
    const problem = () => {
      if (active === session) stopWith("인식기를 불러오지 못했어요. 다시 스캔하거나 수록곡을 선택해 주세요.");
    };
    worker.onerror = problem;
    worker.onmessage = ({data}) => {
      if (active !== session) return;
      if (data.type === "error") { problem(); return; }
      if (data.type === "ready") {
        status.textContent = session.photo ? "사진 속 포장 그림과 가운데 색을 확인하고 있어요." : "포장 정면을 비추거나 작은 점선 안에 한 색을 채우고 잠시 멈춰 주세요.";
        capture(session);
        return;
      }
      if (data.type !== "result") return;
      const place = data.id ? window.SeoulPlaces.byId.get(data.id) : window.SeoulPlaces.byColor.get(data.color);
      const id = place?.id;
      session.streak = id && id === session.lastId ? session.streak + 1 : id ? 1 : 0;
      session.lastId = id;
      if (session.photo && !id) {
        stopWith("포장이나 뚜렷한 한 색을 찾지 못했어요. 사진 가운데에 한 가지 색이나 포장 앞면을 담아 주세요.");
        return;
      }
      if ((session.photo && id) || session.streak >= 3) {
        matched = id;
        matchMessage = data.id ? place.name+" 패키지를 인식했어요. 연결 색은 "+place.label+"입니다." : place.label+" 계열 색을 인식했어요. "+place.name+"의 음악을 연결합니다.";
        window.SeoulPlaces.showScan(id);
        explore.textContent = place.name+" 소개와 3D 친구 보기";
        explore.hidden = false;
        if (story) { story.textContent=place.lines.join(" "); story.hidden=false; }
        release(session);
        startButton.querySelector("span:last-child").textContent = "다른 패키지 스캔";
        status.textContent = packages.get(id).design + " 패키지를 인식했어요. 음악을 연결합니다.";
        playMatch(id);
        return;
      }
      session.nextFrame = setTimeout(() => capture(session), 170);
    };
    worker.postMessage({type:"init"});
  }

  function startSession() {
    matched = null;
    playButton.hidden = true;
    window.SeoulPlaces.clearScan();
    explore.hidden=true;
    if(story) story.hidden=true;
    const session = {lastId:null,streak:0};
    active = session;
    startButton.hidden = photoPick.hidden = true;
    stopButton.hidden = false;
    return session;
  }

  async function inspectPhoto(file) {
    if (!file || active) return;
    if (!context || !window.Worker) {
      status.textContent = "이 브라우저에서는 사진 인식을 사용할 수 없어요. 아래 수록곡을 직접 선택해 주세요.";
      return;
    }
    const session = startSession();
    status.textContent = "사진을 여는 중입니다.";
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (active !== session) return;
      session.photo = image;
      beginRecognition(session);
    } catch {
      if (active === session) stopWith("이 사진을 읽을 수 없어요. 다른 사진으로 다시 시도해 주세요.");
    } finally { URL.revokeObjectURL(url); }
  }

  async function begin() {
    if (active) return;
    matched = null;
    playButton.hidden = true;
    if (!navigator.mediaDevices?.getUserMedia || !context || !window.Worker) {
      status.textContent = "이 브라우저에서는 카메라 인식을 사용할 수 없어요. 사진으로 인식하거나 수록곡을 직접 선택해 주세요.";
      return;
    }
    const session = startSession();
    status.textContent = "카메라 사용을 허용해 주세요.";
    window.YakgwaMusic.prepareForScan();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video:{facingMode:{ideal:"environment"},width:{ideal:1280},height:{ideal:960}},audio:false
      });
      if (active !== session) { stream.getTracks().forEach(t => t.stop()); return; }
      session.stream = stream;
      const track = stream.getVideoTracks()[0];
      if (!track) throw new Error("camera");
      track.addEventListener("ended", () => {
        if (active === session) stopWith("카메라 연결이 끊겼어요. 다시 스캔해 주세요.");
      },{once:true});
      view.srcObject = stream;
      view.hidden = guide.hidden = false;
      status.textContent = "포장 그림을 확인할 준비를 하고 있어요.";
      await view.play();
      if (active !== session) return;
      beginRecognition(session);
      session.hint = setTimeout(() => {
        if (active === session) status.textContent = "포장 정면이나 다섯 색 중 한 색을 밝은 곳에서 비춰 보세요.";
      },11000);
      session.deadline = setTimeout(() => {
        if (active === session) stopWith("포장이나 뚜렷한 색을 찾지 못해 카메라를 껐어요. 패키지 예시를 확인하고 다시 스캔해 주세요.");
      },55000);
    } catch (error) {
      if (active !== session) return;
      const messages = {
        NotAllowedError:"카메라 권한이 필요해요. 브라우저 설정에서 허용하거나 사진으로 인식해 주세요.",
        NotFoundError:"사용할 수 있는 카메라가 없어요. 아래 수록곡을 직접 선택해 주세요.",
        NotReadableError:"카메라를 열 수 없어요. 사용 중인 다른 앱을 닫고 다시 시도해 주세요."
      };
      stopWith(messages[error.name] || "카메라를 시작하지 못했어요. 다시 시도하거나 수록곡을 선택해 주세요.");
    }
  }
  photoPick.addEventListener("click", () => {
    window.YakgwaMusic.prepareForScan();
    photoInput.click();
  });
  photoInput.addEventListener("change", () => {
    const file = photoInput.files[0];
    photoInput.value = "";
    inspectPhoto(file);
  });
  startButton.addEventListener("click", begin);
  stopButton.addEventListener("click", () => stopWith("스캔을 중지했습니다."));
  playButton.addEventListener("click", () => { if (matched) playMatch(matched); });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && active) stopWith("화면을 벗어나 카메라를 껐어요.");
  });
  window.addEventListener("pagehide", () => { if (active) release(active); });
})();
