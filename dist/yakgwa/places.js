(() => {
  const places = [
    {id:"honey-gate", color:"red", label:"빨강", ink:"#bb4b3d", name:"광화문", friend:"hechi",
      lines:["경복궁의 남쪽 정문이에요.", "세 개의 아치 위로 두 층의 누각이 솟아 있어요."],
      url:"https://royal.khs.go.kr/ROYAL/contents/R404000000.do?schBdcode=gbg"},
    {id:"bukchon", color:"yellow", label:"노랑", ink:"#dca52a", name:"북촌한옥마을", friend:"joo",
      lines:["경복궁과 창덕궁 사이에 자리한 한옥 마을이에요.", "골목을 따라 이웃집의 기와지붕과 처마가 이어져요."],
      url:"https://hanok.seoul.go.kr/front/kor/town/town01.do"},
    {id:"namsan", color:"green", label:"초록", ink:"#398059", name:"남산 하늘숲길", friend:"moo",
      lines:["남산도서관에서 숲으로 이어지는 나무 데크길이에요.", "노을전망대에 서면 나무 너머로 서울이 펼쳐져요."],
      url:"https://mediahub.seoul.go.kr/archives/2015960"},
    {id:"dawn-bell", color:"blue", label:"파랑", ink:"#427eb3", name:"여의도 서울달", friend:"young",
      lines:["여의도공원에서 보름달 모양의 가스기구가 떠올라요.", "하늘에서 한강의 물길과 여의도 빌딩 숲을 함께 볼 수 있어요."],
      url:"https://sto.or.kr/press/14792_/14792"},
    {id:"moonlit-eaves", color:"purple", label:"보라", ink:"#9259a4", name:"동대문디자인플라자", friend:"hou",
      lines:["동대문에 자리한 디자인 문화 공간 DDP예요.", "은빛 곡면 안에서는 전시와 패션쇼가 열려요."],
      url:"https://english.seoul.go.kr/seoul-policy-archive/dongdaemun-design-plaza/"}
  ];
  const root = new URL("./", document.currentScript.src);
  const byId = new Map(places.map(p => [p.id, p]));
  const byColor = new Map(places.map(p => [p.color, p]));
  const cards = Array.from(document.querySelectorAll("[data-place-card]"));
  const pickers = Array.from(document.querySelectorAll(".color-picker"));
  function render(card, place) {
    if (card.dataset.current === place.id) return;
    card.dataset.current = place.id;
    card.style.setProperty("--swatch", place.ink);
    card.querySelector("small").textContent = place.label + " · 포장 속 서울";
    card.querySelector("h3").textContent = place.name;
    card.querySelector("p").textContent = place.lines.join(" ");
    card.querySelector("a").href = place.url;
    const pack=card.querySelector("img");
    pack.src = new URL("packages/" + place.id + ".webp",root);
    pack.alt = place.name + " 그림의 서울약과 포장";
  }
  for(const card of cards) {
    card.innerHTML = '<img width="208" height="288" alt=""><div><small></small><h3></h3><p></p><a target="_blank" rel="noopener noreferrer">장소 안내</a></div>';
  }
  for(const picker of pickers) {
    for(const place of places) {
      const button=document.createElement("button");
      button.type="button"; button.dataset.choice=place.id;
      button.style.setProperty("--swatch",place.ink);
      button.textContent=place.label;
      button.setAttribute("aria-label",place.label+" · "+place.name+" 음악 듣기");
      button.addEventListener("click",()=>window.YakgwaMusic.playPackageTrack(place.id));
      picker.append(button);
    }
  }
  function show(id) {
    const place=byId.get(id);
    if (!place) return;
    document.documentElement.style.setProperty("--place-ink",place.ink);
    for(const picker of pickers) for(const button of picker.children) {
      button.setAttribute("aria-pressed",String(button.dataset.choice===id));
    }
    for(const card of cards) if(card.dataset.placeCard!=="scan") render(card,place);
    window.dispatchEvent(new CustomEvent("seoul-place",{detail:place}));
  }
  function showScan(id) {
    const place=byId.get(id);
    for(const card of cards) if(card.dataset.placeCard==="scan") {
      render(card,place); card.hidden=false;
    }
    const sample=document.querySelector(".camera-box > img");
    if(sample){sample.src=new URL("packages/"+id+".webp",root);sample.alt=place.name+" 패키지";}
  }
  function clearScan() {
    for(const card of cards) if(card.dataset.placeCard==="scan") card.hidden=true;
  }
  window.SeoulPlaces={byId,byColor,show,showScan,clearScan};
  show(places[0].id);
})();
