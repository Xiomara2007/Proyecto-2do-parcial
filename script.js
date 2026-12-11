const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];

const worlds = [
  { id:"colors", icon:"🎨", title:"Bosque de los Colores", subtitle:"Pinta tu camino", color:"#ff789e",
    games:[["Atrapa el amarillo","Atrapa estrellas amarillas","⭐","catch"],["Frutas a su cesta","Arrastra frutas a su cesta","🍓","drag"],["Busca el azul","Encuentra objetos azules","🔵","find"],["Mezcla colores","Descubre el color nuevo","🎨","mix"]] },
  { id:"numbers", icon:"🔢", title:"Reino de los Números", subtitle:"Cuenta y descubre", color:"#6b91ed",
    games:[["Cuenta animalitos","Cuenta cuántos animales aparecen","🐸","count"],["Alimenta al monstruo","Dale exactamente 5 frutas","🍎","countTarget"],["Completa la secuencia","Elige el número que sigue","🔢","sequence"],["Globos mágicos","Revienta el número indicado","🎈","targetNumber"]] },
  { id:"animals", icon:"🐮", title:"Granja de los Animales", subtitle:"Amigos del campo", color:"#55b98a",
    games:[["Escucha y adivina","Elige el animal correcto","🐄","animal"],["Animal a su hogar","Lleva cada animal a su casa","🏠","animalDrag"],["Hora de comer","Alimenta al animal correcto","🥕","food"],["Parejas animales","Encuentra las parejas iguales","🐖","memory"]] },
  { id:"shapes", icon:"🔺", title:"Isla de las Figuras", subtitle:"Construye formas", color:"#a978df",
    games:[["Atrapa el círculo","Atrapa las figuras indicadas","⭕","shapeCatch"],["Construye con figuras","Completa la casa con formas","🏠","build"],["Grande y pequeño","Clasifica por tamaño","🔷","size"],["Rompecabezas","Arma las piezas ordenadas","🧩","puzzle"]] },
  { id:"vowels", icon:"🔤", title:"Castillo de las Vocales", subtitle:"Juega con las letras", color:"#ef6a83",
    games:[["Atrapa la vocal","Atrapa la vocal indicada","A","vowelCatch"],["Vocal e imagen","Relaciona vocal con imagen","🅰️","vowelImage"],["Escucha la vocal","Selecciona lo que escuchas","👂","listenVowel"],["Palabras sencillas","Completa la palabra","✏️","word"]] },
  { id:"genius", icon:"🧠", title:"Laboratorio de los Genios", subtitle:"Piensa y sorpréndete", color:"#4db6c9",
    games:[["Memoria mágica","Encuentra las cartas iguales","🃏","memory"],["Encuentra diferencias","Elige el detalle diferente","🔍","findDifference"],["Rompecabezas","Arma el patrón completo","🧩","puzzle"],["Patrones","Descubre qué figura sigue","✨","pattern"]] }
];

const defaultProgress = { stars:0, games:[], worlds:[], missions:{yellow:false,animals:false,shapes:false,vowel:false,puzzle:false} };
let progress;
try { progress = {...defaultProgress, ...JSON.parse(localStorage.getItem("playlandProgress"))}; }
catch { progress = {...defaultProgress}; }
progress.games ||= []; progress.worlds ||= []; progress.missions ||= {...defaultProgress.missions};

let currentWorld = null, currentGame = null, gameScore = 0, gameInstruction = "", gamePaused = false;
let musicEnabled = false, effectsEnabled = true, audioContext = null, musicTimer = null, currentMelodyIndex = 0;

function saveProgress(){ localStorage.setItem("playlandProgress", JSON.stringify(progress)); updateStats(); }
function updateStats(){
  $("#starCount").textContent = progress.stars;
  $("#medalCount").textContent = Math.floor(progress.games.length / 4);
  $("#progressStars").textContent = progress.stars;
  $("#progressGames").textContent = progress.games.length;
  $("#progressWorlds").textContent = progress.worlds.length;
  renderMissions();
}

function showScreen(id){
  $$(".screen").forEach(s => s.classList.toggle("active", s.id === id));
  $$(".nav-button").forEach(n => n.classList.toggle("active", n.dataset.screen === id));
  if(id === "creativeScreen") resizeCanvas();
}

function renderWorlds(){
  $("#worldGrid").innerHTML = worlds.map((world,index) => {
    const done = progress.games.filter(id => id.startsWith(world.id)).length;
    return `<div class="world-card" data-world="${world.id}" role="button" tabindex="0" style="background:linear-gradient(135deg,${world.color},${index%2 ? "#ef9b72":"#735bc8"})">
      <span class="world-progress-mini">⭐ ${done}/4</span><span class="world-icon">${world.icon}</span>
      <h3>${world.title}</h3><p>${world.subtitle}</p><span style="opacity:.8">${done ? "Continúa la aventura" : "¡Comienza aquí!"}</span>
      <button tabindex="-1" aria-hidden="true">➜</button></div>`;
  }).join("");
  $$(".world-card").forEach(card => {
    card.addEventListener("click", () => openWorld(card.dataset.world));
    card.addEventListener("keydown", event => {
      if(event.key === "Enter" || event.key === " "){ event.preventDefault(); openWorld(card.dataset.world); }
    });
  });
}

function openWorld(worldId){
  currentWorld = worlds.find(w => w.id === worldId);
  if(!progress.worlds.includes(worldId)){ progress.worlds.push(worldId); saveProgress(); }
  $("#worldTitle").textContent = currentWorld.title;
  $("#worldEyebrow").textContent = currentWorld.subtitle;
  const done = progress.games.filter(id => id.startsWith(worldId)).length;
  $("#worldProgress").textContent = `${done}/4`;
  $("#gameGrid").innerHTML = currentWorld.games.map((game,i) => {
    const id = `${worldId}-${i}`;
    return `<button class="game-card ${progress.games.includes(id)?"done":""}" data-game="${i}">
      <span class="game-card-icon">${game[2]}</span><h3>${game[0]}</h3><p>${game[1]}</p>
    </button>`;
  }).join("");
  $$(".game-card").forEach(card => card.addEventListener("click", () => startGame(+card.dataset.game)));
  showScreen("worldScreen");
  speak(`Bienvenido al ${currentWorld.title}`);
}

function startGame(index){
  if(!currentWorld) return;
  currentGame = { index, id:`${currentWorld.id}-${index}`, data:currentWorld.games[index] };
  gameScore = 0; gamePaused = false;
  gameInstruction = currentGame.data[1];
  $("#gameWorldName").textContent = currentWorld.title;
  $("#gameTitle").textContent = currentGame.data[0];
  $("#gameInstruction").textContent = gameInstruction;
  $("#gameScore").textContent = "Reto: 0/3";
  $("#pauseGame").textContent = "Pausar";
  $("#gameModal").classList.add("open");
  $("#gameModal").setAttribute("aria-hidden","false");
  renderGame();
  speak(gameInstruction);
}

function renderGame(){
  const content = $("#gameContent");
  content.innerHTML = "";
  const type = currentGame.data[3];
  if(["catch","shapeCatch","vowelCatch","targetNumber","countTarget"].includes(type)) renderCatchGame(type);
  else if(["drag","animalDrag","food","size"].includes(type)) renderDragGame(type);
  else if(["find","findDifference","puzzle","pattern","build","mix","count","sequence","animal","vowelImage","listenVowel","word"].includes(type)) renderChoiceGame(type);
  else if(type === "memory") renderMemoryGame();
}

function updateGameScore(){
  gameScore++;
  $("#gameScore").textContent = `Reto: ${gameScore}/3`;
  playTone("correct");
  if(gameScore >= 3) setTimeout(completeGame,600);
  else speak(gameScore === 1 ? "Muy bien" : "¡Excelente!");
}

function completeGame(){
  const id = currentGame.id;
  if(!progress.games.includes(id)){
    progress.games.push(id); progress.stars += 3;
    const completedWorld = progress.games.filter(x => x.startsWith(currentWorld.id)).length;
    if(completedWorld >= 4 && !progress.worlds.includes(`${currentWorld.id}-done`)) progress.worlds.push(`${currentWorld.id}-done`);
  }
  saveProgress();
  celebrate();
  renderWorldGameStates();
  setTimeout(() => closeGame(),650);
}

function renderWorldGameStates(){
  if(currentWorld){ openWorld(currentWorld.id); }
  updateStats();
}

function closeGame(){
  $("#gameModal").classList.remove("open");
  $("#gameModal").setAttribute("aria-hidden","true");
  gamePaused = false;
}

function renderCatchGame(type){
  const content = $("#gameContent");
  content.innerHTML = "";
  const targets = type === "shapeCatch" ? ["⭕","🔺","⭐","◼️"] :
    type === "vowelCatch" ? ["A","E","I","O","U"] :
    type === "targetNumber" ? ["3","5","2","7","5","4"] :
    type === "countTarget" ? ["🍎","🍊","🍎","🍌","🍓"] : ["⭐","⭐","☁️","⭐","☀️"];
  const target = type === "shapeCatch" ? "⭕" : type === "vowelCatch" ? "A" : type === "targetNumber" ? "5" : type === "countTarget" ? "🍎" : "⭐";
  $("#gameInstruction").textContent = type === "countTarget" ? "Cuenta 3 manzanas y atrápalas" : `Atrapa ${target}`;
  targets.forEach((symbol,i) => {
    const button = document.createElement("button");
    button.className = "moving-target";
    button.textContent = symbol;
    button.style.left = `${8 + (i*15)%82}%`; button.style.top = `${18 + (i*19)%58}%`;
    button.style.animationDelay = `${i*.25}s`;
    button.addEventListener("click", () => {
      if(gamePaused) return;
      if(symbol === target){
        button.remove(); playTone("correct"); updateGameScore();
        if(gameScore < 3){ setTimeout(() => addCatchTarget(content, type, target),300); }
      }else{ playTone("wrong"); button.classList.add("wrong"); speak("Intenta otra vez"); }
    });
    content.appendChild(button);
  });
}
function addCatchTarget(content,type,target){
  if(!content.isConnected) return;
  const button=document.createElement("button"); button.className="moving-target";
  button.textContent=target; button.style.left=`${10+Math.random()*70}%`;button.style.top=`${15+Math.random()*60}%`;
  button.addEventListener("click",()=>{button.remove();updateGameScore();if(gameScore<3)setTimeout(()=>addCatchTarget(content,type,target),250)});
  content.appendChild(button);
}

function renderDragGame(type){
  const content=$("#gameContent");
  const items = type==="drag"?["🍓","🍌","🍇"]:
    type==="animalDrag"?["🐄","🐑","🐔"]:
    type==="food"?["🥕","🌾","🐟"]:["🐘","🐭","🐳"];
  const labels = type==="drag"?["Cesta roja","Cesta amarilla","Cesta morada"]:
    type==="animalDrag"?["Granero","Campo","Corral"]:
    type==="food"?["Conejo","Gallina","Gato"]:["Grande","Pequeño","Grande"];
  content.innerHTML=`<div class="drag-bank">${items.map((x,i)=>`<button class="drag-item" draggable="true" data-id="${i}">${x}</button>`).join("")}</div>
    <div style="display:flex;gap:12px">${labels.map((x,i)=>`<div class="drag-zone" data-drop="${i}"><span style="font-size:16px">${x}</span></div>`).join("")}</div>`;
  $$(".drag-item",content).forEach(item=>{
    item.addEventListener("dragstart",e=>e.dataTransfer.setData("text/plain",item.dataset.id));
    item.addEventListener("click",()=>{item.classList.toggle("picked");});
  });
  $$(".drag-zone",content).forEach((zone,i)=>{
    zone.addEventListener("dragover",e=>e.preventingDefault?e.preventingDefault():null);
    zone.addEventListener("drop",e=>{
      e.preventDefault();const id=e.dataTransfer.getData("text/plain");
      checkDrop(zone,i,+id,items);
    });
  });
  let picked=null;
  $$(".drag-item",content).forEach(item=>item.addEventListener("click",()=>{
    $$(".drag-item",content).forEach(x=>x.style.outline="");
    item.style.outline="4px solid #ff719a";picked=+item.dataset.id;
  }));
  $$(".drag-zone",content).forEach((zone,i)=>zone.addEventListener("click",()=>{
    if(picked!==null)checkDrop(zone,i,picked,items);
  }));
}
function checkDrop(zone,i,id,items){
  const valid = i===id;
  if(valid){zone.innerHTML=items[id];zone.style.background="#cff4dc";$(`.drag-item[data-id="${id}"]`,$("#gameContent"))?.remove();updateGameScore();}
  else{zone.classList.add("wrong");setTimeout(()=>zone.classList.remove("wrong"),400);playTone("wrong");speak("Prueba otro lugar");}
}

function renderChoiceGame(type){
  const content=$("#gameContent");
  let options=[], prompt="", target="";
  const worldsOptions={
    find:["🔵","🍎","🔵","☀️","🔵"], findDifference:["🐸","🐸","🐸","🐸","🐝"],
    puzzle:["🟦","🟨","🟩","🟦","🟨"], pattern:["🔴","🔵","🔴","🔵","❓"],
    build:["🏠","🚗","🌳","🏠","☁️"], mix:["🟠","🟢","🟣","🟡","❓"],
    count:["🐸","🐸","🐸","🐸","🐸"], sequence:["2","3","4","5","6"],
    animal:["🐄","🐈","🐕","🐑","🐄"], vowelImage:["🍎","🦆","🐘","🍎","🦆"],
    listenVowel:["A","E","I","O","A"], word:["M-_-S","C-S-","S-_-","M-A-S","C-A-S"]
  };
  options=worldsOptions[type]||["⭐","⭐","🌙","⭐","☁️"];
  target=type==="count"?"🐸":type==="sequence"?"6":type==="animal"||type==="findDifference"?"different":options.find((x,i)=>i<3 && (type==="find"||type==="mix"))||options[0];
  if(type==="sequence"){prompt="¿Qué número sigue después de 5?";options=["4","6","7","8","9"];}
  if(type==="count"){prompt="¿Cuántos sapitos ves?";options=["3","4","5","6","2"];target="5";}
  if(type==="findDifference"){prompt="Encuentra la imagen diferente";options=["🐸","🐸","🐸","🐸","🐝"];target="🐝";}
  if(type==="animal"){prompt="¿Cuál es la vaca?";target="🐄";}
  if(type==="vowelImage"){prompt="Elige la imagen que empieza con A";target="🍎";}
  if(type==="listenVowel"){prompt="¿Qué vocal escuchaste?";target="A";setTimeout(()=>speak("La vocal A"),300);}
  if(type==="word"){prompt="Completa la palabra usando S";options=["M-A-S","C-A-S","S-A-L","P-A-S","A-S"];target="M-A-S";}
  if(type==="mix"){prompt="¿Qué color sale al mezclar rojo y amarillo?";target="🟠";}
  if(type==="build"||type==="puzzle"){prompt="Elige la pieza que completa la figura";target=options[0];}
  if(type==="pattern"){prompt="¿Qué figura sigue en el patrón?";options=["🔴","🔵","🟡","🟢","🔴"];target="🔴";}
  $("#gameInstruction").textContent=prompt||$("#gameInstruction").textContent;
  content.innerHTML=`<div class="activity-options">${options.map((text,i)=>`<button class="activity-card" data-answer="${text}" data-index="${i}">${text}</button>`).join("")}</div>`;
  $$(".activity-card",content).forEach(card=>card.addEventListener("click",()=>{
    if(gamePaused)return;
    const answer=card.dataset.answer;
    let correct=answer===target;
    if(type==="find")correct=answer==="🔵";
    if(type==="build"||type==="puzzle")correct=card.dataset.index==="0";
    if(correct){card.classList.add("correct");updateGameScore();setTimeout(()=>{if(gameScore<3)renderChoiceGame(type)},500);}
    else{card.classList.add("wrong");playTone("wrong");speak("Casi, inténtalo otra vez");}
  }));
}

function renderMemoryGame(){
  const content=$("#gameContent");
  const symbols=["🐰","🐸","🦊","🐼","🐰","🐸","🦊","🐼"];
  content.innerHTML=`<div class="memory-grid">${symbols.map((x,i)=>`<button class="activity-card hidden-card" data-symbol="${x}" data-index="${i}">❔</button>`).join("")}</div>`;
  let open=[];
  $$(".hidden-card",content).forEach(card=>card.addEventListener("click",()=>{
    if(gamePaused||open.length>=2||card.classList.contains("flipped"))return;
    card.textContent=card.dataset.symbol;card.classList.add("flipped");open.push(card);
    if(open.length===2){
      if(open[0].dataset.symbol===open[1].dataset.symbol){
        open.forEach(x=>x.classList.add("correct"));open=[];updateGameScore();
        setTimeout(()=>{if(gameScore<3){}},400);
      }else{
        const pair=[...open];open=[];setTimeout(()=>pair.forEach(x=>{x.textContent="❔";x.classList.remove("flipped")}),700);playTone("wrong");
      }
    }
  }));
}

function celebrate(){
  const celebration=$("#celebration");celebration.classList.add("show");
  createConfetti();playTone("win");speak("¡Wow, lo lograste! Eres un gran explorador");
  setTimeout(()=>celebration.classList.remove("show"),2200);
  updateMissionRewards();
}
function createConfetti(){
  const colors=["#ff6ea8","#ffd84d","#55bdf5","#48c98b","#7755df"];
  const box=$("#confetti");box.innerHTML="";
  for(let i=0;i<70;i++){const p=document.createElement("i");p.style.left=`${Math.random()*100}%`;p.style.top=`${-20-Math.random()*40}%`;p.style.background=colors[i%colors.length];p.style.animationDelay=`${Math.random()*1}s`;box.appendChild(p);}
  setTimeout(()=>box.innerHTML="",3000);
}

function initAudio(){
  if(!audioContext) audioContext=new (window.AudioContext||window.webkitAudioContext)();
  if(audioContext.state==="suspended") audioContext.resume();
}
function playTone(kind){
  if(!effectsEnabled)return;
  initAudio();
  const notes=kind==="win"?[523,659,784,1047]:kind==="wrong"?[180,150]:[523,659];
  notes.forEach((freq,i)=>setTimeout(()=>{
    const osc=audioContext.createOscillator(),gain=audioContext.createGain();
    osc.frequency.value=freq;osc.type=kind==="wrong"?"sawtooth":"sine";
    gain.gain.setValueAtTime(.07,audioContext.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audioContext.currentTime+.18);
    osc.connect(gain);gain.connect(audioContext.destination);osc.start();osc.stop(audioContext.currentTime+.18);
  },i*110));
}
function toggleMusic(){
  initAudio();musicEnabled=!musicEnabled;
  $("#musicButton").textContent=musicEnabled?"🔇 Pausar música":"🎵 Activar música";
  $("#soundToggle").textContent=musicEnabled?"🔊":"🔇";
  if(musicEnabled) startMusic(); else stopMusic();
}
function startMusic(){
  stopMusic();
  const melody=[523,587,659,587,523,659,784,659];
  const tick=()=>{if(!musicEnabled)return;playBackgroundNote(melody[currentMelodyIndex++%melody.length]);};
  tick();musicTimer=setInterval(tick,650);
}
function stopMusic(){if(musicTimer){clearInterval(musicTimer);musicTimer=null}}
function playBackgroundNote(freq){
  if(!audioContext)return;
  const osc=audioContext.createOscillator(),gain=audioContext.createGain();
  osc.frequency.value=freq;osc.type="triangle";gain.gain.setValueAtTime(.018,audioContext.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audioContext.currentTime+.55);
  osc.connect(gain);gain.connect(audioContext.destination);osc.start();osc.stop(audioContext.currentTime+.55);
}
function speak(text){
  if(!("speechSynthesis" in window))return;
  speechSynthesis.cancel();
  const utterance=new SpeechSynthesisUtterance(text);utterance.lang="es-ES";utterance.rate=.92;utterance.pitch=1.15;
  speechSynthesis.speak(utterance);
}

function surprise(){
  const world=worlds[Math.floor(Math.random()*worlds.length)],index=Math.floor(Math.random()*4);
  const box=$("#surpriseButton");box.innerHTML="<span>🎰</span> Girando...";
  box.disabled=true;
  let rolls=0;const interval=setInterval(()=>{rolls++;box.querySelector("span").textContent=["🎁","🎈","⭐","🎉"][rolls%4];},120);
  setTimeout(()=>{
    clearInterval(interval);box.disabled=false;box.innerHTML="<span>🎁</span> ¿Qué descubriremos hoy?";
    playTone("win");openWorld(world.id);setTimeout(()=>startGame(index),500);
  },1600);
}

function renderMissions(){
  const missions=[
    ["yellow","Encuentra tres objetos amarillos",progress.missions?.yellow],
    ["animals","Cuenta cinco animalitos",progress.missions?.animals],
    ["shapes","Descubre dos figuras",progress.missions?.shapes],
    ["vowel","Encuentra la vocal A",progress.missions?.vowel],
    ["puzzle","Completa un rompecabezas",progress.missions?.puzzle]
  ];
  $("#missionsList").innerHTML=missions.map(([id,title,done])=>`<div class="mission-item ${done?"done":""}"><span>${done?"✅":"⭕"}</span><span>${title}</span></div>`).join("");
}
function updateMissionRewards(){
  if(!currentGame)return;
  const id=currentGame.id;
  if(id.startsWith("colors"))progress.missions.yellow=true;
  if(id.startsWith("numbers"))progress.missions.animals=true;
  if(id.startsWith("shapes"))progress.missions.shapes=true;
  if(id.startsWith("vowels"))progress.missions.vowel=true;
  if(id.startsWith("shapes")&&id.endsWith("2"))progress.missions.puzzle=true;
  saveProgress();
}

function initCreative(){
  const canvas=$("#drawingCanvas"),ctx=canvas.getContext("2d");
  ctx.lineCap="round";ctx.lineJoin="round";
  let drawing=false,last=null;
  const palette=["#ff5a8a","#ff9a48","#ffd84d","#48c98b","#55bdf5","#7755df","#34245c","#ffffff"];
  $("#palette").innerHTML=palette.map(c=>`<button class="color-dot" style="background:${c}" data-color="${c}" aria-label="Elegir color ${c}"></button>`).join("");
  $$(".color-dot").forEach(dot=>dot.addEventListener("click",()=>{ctx.strokeStyle=dot.dataset.color;$("#brushColor").value=dot.dataset.color}));
  $("#brushColor").addEventListener("input",e=>ctx.strokeStyle=e.target.value);
  $("#brushSize").addEventListener("input",e=>ctx.lineWidth=e.target.value);
  $("#eraserButton").addEventListener("click",()=>ctx.strokeStyle="#ffffff");
  $("#clearCanvas").addEventListener("click",()=>ctx.clearRect(0,0,canvas.width,canvas.height));
  $("#downloadCanvas").addEventListener("click",()=>{
    const link=document.createElement("a");link.download="mi-dibujo-playland.png";link.href=canvas.toDataURL("image/png");link.click();
  });
  function point(e){const rect=canvas.getBoundingClientRect();const source=e.touches?e.touches[0]:e;return{x:(source.clientX-rect.left)*(canvas.width/rect.width),y:(source.clientY-rect.top)*(canvas.height/rect.height)}}
  function start(e){e.preventingDefault?e.preventingDefault():null;drawing=true;last=point(e)}
  function move(e){if(!drawing)return;e.preventingDefault?e.preventingDefault():null;const p=point(e);ctx.beginPath();ctx.moveTo(last.x,last.y);ctx.lineTo(p.x,p.y);ctx.stroke();last=p}
  function stop(){drawing=false}
  canvas.addEventListener("pointerdown",start);canvas.addEventListener("pointermove",move);canvas.addEventListener("pointerup",stop);canvas.addEventListener("pointerleave",stop);
  ctx.strokeStyle=$("#brushColor").value;ctx.lineWidth=$("#brushSize").value;
}
function resizeCanvas(){
  const canvas=$("#drawingCanvas");if(canvas.width<900){canvas.width=900;canvas.height=560}
}

$("#startButton").addEventListener("click",()=>{playTone("correct");showScreen("mapScreen");speak("Hola, pequeño explorador. Elige tu primera aventura")});
$("#homeButton").addEventListener("click",()=>showScreen("welcomeScreen"));
$("#backToMap").addEventListener("click",()=>showScreen("mapScreen"));
$("#backFromCreative").addEventListener("click",()=>showScreen("mapScreen"));
$("#musicButton").addEventListener("click",toggleMusic);
$("#soundToggle").addEventListener("click",()=>{effectsEnabled=!effectsEnabled;if(!effectsEnabled)stopMusic();$("#soundToggle").textContent=effectsEnabled?"🔊":"🔇"});
$("#luluWelcome").addEventListener("click",()=>{
  const message="¡Holaaaa, pequeño explorador! Soy Lulú y hoy vamos a vivir una aventura increíble";
  $("#welcomeSpeech").textContent="¡Hola! Estoy lista para explorar contigo.";
  speak(message);
});
$("#surpriseButton").addEventListener("click", surprise);
$("#closeGame").addEventListener("click", closeGame);
$("#repeatInstruction").addEventListener("click", ()=>speak(gameInstruction));
$("#pauseGame").addEventListener("click",()=>{
  gamePaused=!gamePaused;
  $("#pauseGame").textContent=gamePaused?"Continuar":"Pausar";
  if(gamePaused)speak("Juego en pausa");
});
$("#printDiploma").addEventListener("click",()=>window.print());
$$(".nav-button").forEach(button=>button.addEventListener("click",()=>{
  showScreen(button.dataset.screen);
  if(button.dataset.screen==="creativeScreen") initCreative();
  if(button.dataset.screen==="progressScreen") updateStats();
}));

window.addEventListener("beforeunload", saveProgress);
renderWorlds();
initCreative();
updateStats();
