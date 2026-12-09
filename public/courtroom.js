
(() => {
  const style = document.createElement("style");
  style.textContent = `
  #le-court {
    position:fixed; inset:0; z-index:99999;
    background:#080d18; color:#f5f0e7;
    font-family:Georgia,serif; display:flex;
    flex-direction:column; overflow:hidden;
  }
  #le-court * { box-sizing:border-box; }
  .le-hidden { display:none!important; }

  .le-loading {
    position:absolute; inset:0; z-index:20;
    display:flex; flex-direction:column;
    justify-content:center; align-items:center;
    background:radial-gradient(ellipse,#26354a,#080d18 72%);
    animation:le-fadein .5s;
  }
  .le-loading h1 {
    font-size:clamp(28px,6vw,65px);
    letter-spacing:5px; text-align:center;
    color:#e7c77e; text-shadow:0 4px 25px #000;
  }
  .le-loading p {letter-spacing:4px;color:#c5c8d0}
  .le-spinner {
    width:55px;height:55px;border:4px solid #ffffff22;
    border-top-color:#e7c77e;border-radius:50%;
    animation:le-spin .8s linear infinite;margin:25px;
  }
  .le-progress {width:min(360px,75vw);height:4px;background:#ffffff22}
  .le-progress span {display:block;height:100%;width:0;background:#e7c77e;
    animation:le-progress 2.8s ease forwards}

  .le-header {
    height:54px;background:#111b2b;border-bottom:2px solid #b99a5c;
    display:flex;align-items:center;justify-content:space-between;
    padding:0 22px;letter-spacing:2px;font: bold 12px Arial;
  }
  .le-header span:last-child {color:#d9bd7d}
  .le-scene {
    position:relative;flex:1;min-height:300px;overflow:hidden;
    background:linear-gradient(#273b52 0%,#17283b 48%,#594b3d 49%,#30271f 100%);
  }
  .le-wood {
    position:absolute;left:0;right:0;bottom:0;height:24%;
    background:repeating-linear-gradient(90deg,#65442d 0 70px,#765438 72px 76px);
    border-top:9px solid #b28a52;
  }
  .le-wall {
    position:absolute;inset:0 0 25%;
    background:
    linear-gradient(90deg,transparent 4%,#b28b54 4.5%,transparent 5%,transparent 95%,#b28b54 95.5%,transparent 96%),
    repeating-linear-gradient(90deg,#26394f 0 22%,#354b62 22.5% 23%,#26394f 23.5% 45%);
    opacity:.8;
  }
  .le-emblem {
    position:absolute;top:7%;left:50%;transform:translateX(-50%);
    font: bold 12px Arial;letter-spacing:5px;color:#e3c88f;
    border:2px solid #b99a5c;padding:12px 25px;
  }
  .le-character {
    position:absolute;bottom:13%;width:24%;height:72%;
    display:flex;align-items:center;justify-content:center;
    transition:transform .35s,filter .35s;
    filter:drop-shadow(0 15px 10px #0008);
  }
  .le-character.left {left:4%}
  .le-character.center {left:38%}
  .le-character.right {right:4%}
  .le-body {
    position:relative;width:100%;height:100%;
    display:flex;align-items:center;flex-direction:column;
    animation:le-breathe 3s ease-in-out infinite;
  }
  .le-head {
    width:36%;height:29%;border-radius:48% 48% 44% 44%;
    background:var(--skin,#c58c69);position:relative;
    border:3px solid #171717;z-index:2;
  }
  .le-hair {
    position:absolute;top:-7%;left:-4%;width:108%;height:34%;
    background:var(--hair,#30251e);border-radius:55% 55% 15% 15%;
  }
  .le-eyes {
    position:absolute;top:48%;left:20%;width:60%;height:5%;
    background:linear-gradient(90deg,#211b18 0 18%,transparent 18% 72%,#211b18 72%);
  }
  .le-beard {
    position:absolute;bottom:-3%;left:12%;width:76%;height:32%;
    background:var(--hair,#30251e);border-radius:10% 10% 48% 48%;
  }
  .le-suit {
    margin-top:-2%;width:82%;height:65%;
    background:var(--suit,#263b55);
    clip-path:polygon(25% 0,75% 0,100% 100%,0 100%);
    position:relative;border-top:5px solid #111;
  }
  .le-shirt {
    position:absolute;top:0;left:39%;width:22%;height:70%;
    background:#eee8db;clip-path:polygon(0 0,100% 0,70% 100%,30% 100%);
  }
  .le-tie {
    position:absolute;top:0;left:46%;width:10%;height:48%;
    background:#9a3434;clip-path:polygon(50% 0,100% 15%,65% 100%,35% 100%,0 15%);
  }
  .le-player .le-head,.le-player .le-hair,.le-player .le-eyes,
  .le-player .le-beard {background:#050505;border-color:#050505}
  .le-player .le-suit {background:#050505}
  .le-player .le-shirt,.le-player .le-tie {display:none}
  .le-player .le-head {border-radius:45% 45% 30% 30%}
  .le-player .le-body {filter:brightness(.08)}
  .le-name {
    position:absolute;bottom:-24px;left:50%;transform:translateX(-50%);
    white-space:nowrap;background:#101b2a;padding:6px 12px;
    border:1px solid #b99a5c;font: bold 11px Arial;letter-spacing:1px;
  }
  .le-dialogue {
    position:relative;z-index:5;min-height:145px;
    background:linear-gradient(110deg,#101b2c,#202d40);
    border-top:3px solid #c5a567;padding:18px 24px 15px;
    box-shadow:0 -12px 35px #0008;
  }
  .le-speaker {font:bold 14px Arial;letter-spacing:2px;color:#e8c77e}
  .le-text {font:17px/1.5 Arial;margin-top:12px;min-height:48px}
  .le-actions {display:flex;justify-content:flex-end;gap:10px;margin-top:12px;flex-wrap:wrap}
  .le-actions button {
    border:1px solid #c5a567;background:#263a53;color:white;
    padding:11px 17px;cursor:pointer;font-weight:bold;
  }
  .le-actions button:hover {background:#8c302d}
  .le-objection {
    position:absolute;z-index:15;top:25%;left:50%;
    transform:translate(-50%,-50%) scale(2.5) rotate(-8deg);
    color:#ed1717;font:bold italic clamp(45px,11vw,120px) Arial;
    -webkit-text-stroke:3px #fff;text-shadow:7px 8px #111;
    white-space:nowrap;pointer-events:none;
    animation:le-objection .85s cubic-bezier(.1,.8,.2,1) forwards;
  }
  .le-shake {animation:le-shake .35s linear}
  .le-focus {transform:scale(1.13) translateY(-4%);filter:brightness(1.2)}
  .le-evidence {
    position:absolute;z-index:10;inset:10% 15%;
    background:#e9e2d1;color:#171717;border:8px double #9d7744;
    display:flex;flex-direction:column;align-items:center;justify-content:center;
    text-align:center;box-shadow:0 0 0 100vmax #000b;
    animation:le-fadein .3s;
  }
  .le-evidence h2 {font: bold 28px Arial;color:#8e2929}
  .le-evidence p {font:17px Arial}
  @keyframes le-spin {to{transform:rotate(360deg)}}
  @keyframes le-progress {to{width:100%}}
  @keyframes le-fadein {from{opacity:0}to{opacity:1}}
  @keyframes le-breathe {50%{transform:translateY(-5px)}}
  @keyframes le-objection {
    0%{opacity:0;transform:translate(-50%,-50%) scale(3) rotate(-12deg)}
    25%{opacity:1;transform:translate(-50%,-50%) scale(.9) rotate(-5deg)}
    80%{opacity:1;transform:translate(-50%,-50%) scale(1) rotate(-5deg)}
    100%{opacity:0;transform:translate(-50%,-50%) scale(1.2)}
  }
  @keyframes le-shake {
    0%,100%{transform:translateX(0)}
    20%,60%{transform:translateX(-12px)}
    40%,80%{transform:translateX(12px)}
  }
  @media(max-width:650px){
    .le-character{width:31%;height:60%}
    .le-character.left{left:-2%}.le-character.center{left:34%}.le-character.right{right:-2%}
    .le-dialogue{padding:14px;min-height:175px}
    .le-text{font-size:15px}
  }`;
  document.head.appendChild(style);

  const names = [
    {name:"JUEZ",skin:"#bd8867",hair:"#77716b",suit:"#4c3b35",beard:true},
    {name:"FISCAL",skin:"#d5a17e",hair:"#211d20",suit:"#282c39",beard:false},
    {name:"TESTIGO",skin:"#c38d69",hair:"#49352b",suit:"#536052",beard:true}
  ];

  function character(person, position, player=false) {
    return `<div class="le-character ${position} ${player?'le-player':''}">
      <div class="le-body">
        <div class="le-head"><div class="le-hair"></div><div class="le-eyes"></div>${person.beard?'<div class="le-beard"></div>':''}</div>
        <div class="le-suit"><div class="le-shirt"></div><div class="le-tie"></div></div>
      </div><div class="le-name">${player?'ABOGADO':person.name}</div>
    </div>`;
  }

  let root, currentCase, onResolve, finished=false;

  function mount() {
    if(root) root.remove();
    root=document.createElement("div");
    root.id="le-court";
    root.innerHTML=`
      <div class="le-loading" id="le-loading">
        <p>LAW EMPIRE · DEPARTAMENTO JUDICIAL</p>
        <h1>RUMBO AL<br>JUZGADO</h1>
        <div class="le-spinner"></div>
        <p id="le-load-text">PREPARANDO LA SALA...</p>
        <div class="le-progress"><span></span></div>
      </div>
      <div class="le-header"><span>⚖ LAW EMPIRE</span><span>SESIÓN JUDICIAL</span><span id="le-case-name"></span></div>
      <div class="le-scene" id="le-scene">
        <div class="le-wall"></div><div class="le-emblem">TRIBUNAL DE JUSTICIA</div>
        <div class="le-wood"></div>
        ${character(names[0],"center")}
        ${character(names[1],"right")}
        ${character({name:"ABOGADO",beard:false},"left",true)}
      </div>
      <div class="le-dialogue">
        <div class="le-speaker" id="le-speaker">JUEZ</div>
        <div class="le-text" id="le-text"></div>
        <div class="le-actions" id="le-actions"></div>
      </div>`;
    document.body.appendChild(root);
    document.getElementById("le-case-name").textContent=currentCase.title;
    setTimeout(()=>{
      document.getElementById("le-loading").classList.add("le-hidden");
      showOpening();
    },3100);
  }

  function say(speaker,text,buttons=[]) {
    document.getElementById("le-speaker").textContent=speaker;
    document.getElementById("le-text").textContent=text;
    const actions=document.getElementById("le-actions");
    actions.innerHTML="";
    buttons.forEach(b=>{
      const button=document.createElement("button");
      button.textContent=b.label;
      button.onclick=b.run;
      actions.appendChild(button);
    });
  }

  function showOpening() {
    say("JUEZ",`Se abre la sesión. Estamos aquí para tratar el caso: ${currentCase.title}. Abogado, puede comenzar.`,[
      {label:"Continuar",run:showWitness}
    ]);
  }

  function showWitness() {
    const scene=document.getElementById("le-scene");
    scene.classList.add("le-shake");
    setTimeout(()=>scene.classList.remove("le-shake"),400);
    say("TESTIGO","Me llamo Daniel. Voy a contar lo que vi aquel día. No tengo nada que ocultar.",[
      {label:"Escuchar declaración",run:showStatement},
      {label:"¡PROTESTO!",run:objection}
    ]);
  }

  function showStatement() {
    say("TESTIGO","Recuerdo perfectamente lo ocurrido. Todo sucedió tal como lo he contado.",[
      {label:"Presentar pruebas",run:showEvidence},
      {label:"¡PROTESTO!",run:objection}
    ]);
  }

  function objection() {
    const scene=document.getElementById("le-scene");
    scene.classList.add("le-shake");
    const word=document.createElement("div");
    word.className="le-objection";
    word.textContent="¡PROTESTO!";
    root.appendChild(word);
    setTimeout(()=>{word.remove();scene.classList.remove("le-shake");},900);
    say("ABOGADO","¡PROTESTO! Hay algo en esa declaración que no encaja.",[
      {label:"Presentar pruebas",run:showEvidence},
      {label:"Continuar",run:showStatement}
    ]);
  }

  function showEvidence() {
    const found=currentCase.evidence.filter(e=>e.found);
    if(!found.length){
      say("JUEZ","No se han presentado pruebas. La defensa tendrá que continuar con los argumentos.",[
        {label:"Defender con argumentos",run:()=>resolve("argument")}
      ]);
      return;
    }
    say("ABOGADO","La defensa desea presentar una prueba.",[]);
    const actions=document.getElementById("le-actions");
    found.forEach(e=>{
      const button=document.createElement("button");
      button.textContent="📄 "+e.name;
      button.onclick=()=>presentEvidence(e);
      actions.appendChild(button);
    });
    const back=document.createElement("button");
    back.textContent="Volver";
    back.onclick=showStatement;
    actions.appendChild(back);
  }

  function presentEvidence(e) {
    const card=document.createElement("div");
    card.className="le-evidence";
    card.innerHTML=`<h2>PRUEBA PRESENTADA</h2><p>${safe(e.name)}</p><p>Documento incorporado al expediente</p>`;
    root.appendChild(card);
    setTimeout(()=>card.remove(),1700);
    say("JUEZ",`Se admite la presentación de «${e.name}». La prueba será valorada en la resolución.`,[
      {label:"Finalizar vista",run:()=>resolve("evidence")}
    ]);
  }

  function safe(s) {
    return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  }

  function resolve(argument) {
    if(finished)return;
    finished=true;
    say("JUEZ","El tribunal se retira para valorar los argumentos y las pruebas presentadas...",[]);
    setTimeout(()=>{
      root.remove();
      onResolve(argument);
    },1800);
  }

  window.startLawCourt = function(file, callbacks) {
    currentCase=file;
    onResolve=callbacks.resolve;
    finished=false;
    mount();
  };
})();
