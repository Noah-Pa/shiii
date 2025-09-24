/* =================== PATH MAP =================== */
const PATH = {
  // Act 1 (room)
  room  : 'assets/bg/room_back.png',
  table : 'assets/bg/table_front.png',
  pot   : 'assets/char/pot_small.png',
  soil  : 'assets/char/soil_top.png',

  char_idle   : 'assets/char/char_idle_01.png',
  char_smile  : 'assets/char/char_smile_01.png',
  char_shock1 : 'assets/char/char_shocked_01.png',

  stage1 : 'assets/tree_phases/tree_stage_01_sprout.png',
  stage2 : 'assets/tree_phases/tree_stage_02_sapling.png',
  stage3 : 'assets/tree_phases/tree_stage_03_young.png',
  stage4 : 'assets/tree_phases/tree_stage_04_near_breach.png',
  stage5 : 'assets/tree_phases/tree_stage_05_sky.png',

  // UI
  arrowUp : 'assets/ui/arrow_up.png',

  // Act 2 (canopy)
  floor2  : 'assets/bg/leaf_floor_persp.png',
  leaf    : 'assets/items/leaf_item.png',
  worm01  : 'assets/worm/worm_stage_01_small.png',
  worm02  : 'assets/worm/worm_stage_02_angry.png',
  worm03  : 'assets/worm/worm_stage_03_bigger.png',
  worm04  : 'assets/worm/worm_stage_04_monster.png',

  // The End
  theEnd  : 'assets/bg/the_end.png',
};

/* =================== Intro =================== */
let showIntro = true, introOut = false, introAlpha = 1, introDots = [];

/* =================== Scenes =================== */
const SCENE = { GARDEN:0, CANOPY:1 };
let scene = SCENE.GARDEN;

/* =================== Virtual world (logic space) =================== */
const W = 1600, H = 900;      // world design size
// >>> FIT mode: 'contain' (no crop) or 'cover' (fill, may crop)
const FIT_MODE = 'contain';

let S = 1, offX = 0, offY = 0; // screen transform
let mWX = 0, mWY = 0;          // mouse in world space

/* =================== Layout =================== */
let layout = {
  potPos:{x:750, y:700}, potW:380,
  mouth:{ widthRatio:.85, heightRatio:.60, yOffset:-0.21, xOffset:0 },

  charFoot:{x:1290, y:720}, charScale:.78,

  tableX:650, tableY:900, tableW:2700, tableScaleY:1.0,

  moundAnchor:.55,

  clipReveal:30, stageReveal:{1:4, 2:10, 3:20, 4:40, 5:120},

  stageCrop:{
    1:{top:0,right:0,bottom:0,left:0},
    2:{top:0,right:0,bottom:.05,left:0},
    3:{top:0,right:0,bottom:0,left:0},
    4:{top:0,right:0,bottom:0,left:0},
    5:{top:0,right:0,bottom:0,left:0},
  },

  treeOffset:{x:0,y:0},
  stageOffset:{
    1:{x:0, y:90},
    2:{x:0, y:110},
    3:{x:7, y:130},
    4:{x:0, y:110},
    5:{x:0, y:450}
  },

  useRimOverlayForStage5:true,
};
loadLayout();

/* =================== Assets =================== */
let imgRoom, imgTable, potSmall, soilTop;
let charIdle, charSmile, charShock1;
let ST=[], imgArrowUp, imgTheEnd;

// Act 2
let floor2, leafSprite, wormImg=[null,null,null,null];

/* ====== SOUND (globals) ====== */
let sClick, sWater, sAmb, sGrowl;
let sNom, sShock;
let wateringPrev = false;
let didShock = false;

/* =================== End sequence =================== */
let endSeq = { active:false, phase:0, t:0 }; // 1=fade black, 2=fade-in THE END

/* =================== State – Act 1 =================== */
const A1 = { AWAIT_SEED:0, GROWING:1, SHAKING:2, FINAL_SKY:3 };
let a1State=A1.AWAIT_SEED;
let stage=0, prevStage=0, nextStage=0, fading=false, fadeT=0;
const FADE_DUR=0.35;

let holdTimer=0, HOLD_NEED=1.4;

let potAlpha=255, soilAlpha=255, breakT=0, finalTreeScale=1, finalMouthY=0;
const droplets=[], dust=[];
let seeds=[]; let layoutMode=false, dragging=null;
let arrowHit=null;

/* =================== State – Act 2 =================== */
let toCanopy=false, transT=0; // fade-out Garden
let canopyFade=0;             // fade-in Canopy (0..1)
let arrowPulse=0;

let leaves=[], LEAF_TARGET=10, eaten=0;
// Base facing for each phase sprite (keep phase 2 correct)
const WORM_BASE_FACE = [-1, +1, -1, -1]; // index=phase-1
let worm={
  x:W/2, y:-120, vx:0, vy:0, speed:240,
  target:null,
  phase:1,       // 1..4
  scale:1.0,
  facing:1,      // 1=right, -1=left (movement)
  dropping:true,
  stop:false
};

/* =================== Helpers =================== */
const missing=[];
const loadSafe=(p,assign)=>loadImage(p, img=>assign(img), ()=>{missing.push(p); assign(null);});
function easeInOutCubic(t){return t<.5?4*t*t*t:1-(-2*t+2)**3/2;}
function clamp(v,a,b){return Math.max(a, Math.min(b,v));}

/* ---------- Screen <-> World transform ---------- */
function updateTransform(){
  if (FIT_MODE === 'cover') {
    // fill (may crop)
    S = Math.max(width / W, height / H);
  } else {
    // contain (no crop)  <<< default
    S = Math.min(width / W, height / H);
  }
  offX = (width  - W*S) * 0.5;
  offY = (height - H*S) * 0.5;
}
function applyWorld(){ translate(offX, offY); scale(S); }
function screenToWorld(px,py){ return { x:(px-offX)/S, y:(py-offY)/S }; }

/* =================== preload/setup =================== */
function preload(){
  
  // Act 1
  loadSafe(PATH.room,  v=>imgRoom=v);
  loadSafe(PATH.table, v=>imgTable=v);
  loadSafe(PATH.pot,   v=>potSmall=v);
  loadSafe(PATH.soil,  v=>soilTop=v);

  loadSafe(PATH.char_idle,   v=>charIdle=v);
  loadSafe(PATH.char_smile,  v=>charSmile=v);
  loadSafe(PATH.char_shock1, v=>charShock1=v);

  ST[1]=ST[2]=ST[3]=ST[4]=ST[5]=null;
  loadSafe(PATH.stage1, v=>ST[1]=v);
  loadSafe(PATH.stage2, v=>ST[2]=v);
  loadSafe(PATH.stage3, v=>ST[3]=v);
  loadSafe(PATH.stage4, v=>ST[4]=v);
  loadSafe(PATH.stage5, v=>ST[5]=v);

  loadSafe(PATH.arrowUp, v=>imgArrowUp=v);

  // Act 2
  loadSafe(PATH.floor2, v=>floor2=v);
  loadSafe(PATH.leaf,   v=>leafSprite=v);
  loadSafe(PATH.worm01, v=>wormImg[0]=v);
  loadSafe(PATH.worm02, v=>wormImg[1]=v);
  loadSafe(PATH.worm03, v=>wormImg[2]=v);
  loadSafe(PATH.worm04, v=>wormImg[3]=v);

  // End
  loadSafe(PATH.theEnd, v=>imgTheEnd=v);

  // ====== SOUND files ======
  soundFormats('wav');
  sClick = loadSound('assets/sounds/click_pick.wav');
  sWater = loadSound('assets/sounds/water.wav');
  sAmb   = loadSound('assets/sounds/ambiant.wav');
  sGrowl = loadSound('assets/sounds/monster_growl.wav');
  sNom   = loadSound('assets/sounds/nom.wav');     // ăn lá
  sShock = loadSound('assets/sounds/shock.wav');   // nhân vật giật mình
}

function setup(){
  const c=createCanvas(windowWidth, windowHeight); c.parent('app');
  imageMode(CENTER); pixelDensity(1);
  updateTransform();
  buildIntroDots(140);
  spawnFirstSeed();

  if(missing.length){
    const e=document.getElementById('error');
    if(e) e.textContent='Missing: ' + missing.join(', ');
  }
}

function windowResized(){
  resizeCanvas(windowWidth, windowHeight);
  updateTransform();
  if(showIntro || introOut) buildIntroDots(140);
}

/* =================== Intro =================== */
function buildIntroDots(n=120){
  introDots.length = 0;
  // dùng WORLD để bố cục hạt intro không méo theo viewport
  for (let i=0;i<n;i++){
    introDots.push({
      x: random(0, W), y: random(0, H),
      r: random(3,9),
      a: 0, target: 0, t: random(1000), wob: random(1.5,4)
    });
  }
}
function drawIntro(dt){
  // full-screen black (screen space)
  noStroke(); fill(0, 255*introAlpha); rect(0,0,width,height);

  // title (screen space)
  const ell=".".repeat((floor(millis()/350)%4));
  push(); resetMatrix(); textAlign(CENTER, CENTER);
  fill(245,237,227, 230*introAlpha); textSize(64); text("Seed"+ell, width/2, height*0.42);
  fill(245,237,227, 170*introAlpha); textSize(17); text("hover to wake • click to begin", width/2, height*0.62);
  pop();

  // dots (world space for đẹp tỉ lệ)
  push(); applyWorld();
  const M = screenToWorld(mouseX, mouseY);
  for(const p of introDots){
    const d = dist(M.x,M.y,p.x,p.y);
    p.target = d<140 ? 1 : 0.08;
    p.a = lerp(p.a, p.target, 0.12);
    p.t += dt*2.2;
    const ox = sin(p.t*2.7)*p.wob, oy = cos(p.t*3.1)*(p.wob*0.7);
    push(); translate(p.x+ox, p.y+oy); noStroke();
    fill(120,80,50, 255*p.a*introAlpha); ellipse(0,0, p.r*2.1, p.r*1.3);
    fill(190,220,200, 230*p.a*introAlpha); ellipse(p.r*0.6, -p.r*0.7, p.r*0.9, p.r*0.55);
    pop();
  }
  pop();

  if(introOut){
    introAlpha -= dt/0.6;
    if(introAlpha<=0){ introAlpha=0; showIntro=false; introOut=false; }
  }
}

/* =================== DRAW =================== */
function draw(){
  const dt = deltaTime/1000;

  // world mouse
  const mw = screenToWorld(mouseX, mouseY);
  mWX = mw.x; mWY = mw.y;

  // hint opacity
  const hintEl = document.querySelector('.hint');
  if (hintEl) hintEl.style.opacity = (showIntro||introOut) ? 0 : 1;

  if(showIntro || introOut){ drawIntro(dt); return; }

  // draw world
  push(); applyWorld();
  if(scene===SCENE.GARDEN){
    drawGarden(dt);
  }else{
    drawCanopyWorld(dt);
  }
  pop();

  // Screen-space overlays (full viewport)
  if(scene===SCENE.GARDEN && toCanopy){
    transT += dt;
    const t = Math.min(1, transT/0.6);
    noStroke(); fill(0, 255*t); rect(0,0,width,height);
    if (t>=1){
      scene = SCENE.CANOPY;
      toCanopy = false;
      transT = 0;
      canopyFade = 1;
    }
  }

  if(scene===SCENE.CANOPY){
    if(endSeq.active && endSeq.phase===2){
      const a = clamp(endSeq.t/1.2, 0, 1);
      drawImageCover(imgTheEnd, a);
      endSeq.t += dt;
    } else {
      if (canopyFade > 0){
        canopyFade = Math.max(0, canopyFade - dt/0.6);
        noStroke(); fill(0, 255*canopyFade); rect(0,0,width,height);
      }
      if(endSeq.active && endSeq.phase===1){
        const a = clamp(endSeq.t/1.0, 0, 1);
        noStroke(); fill(0, 255*a); rect(0,0,width,height);
        endSeq.t += dt;
        if(endSeq.t>=1.0){ endSeq.phase=2; endSeq.t=0; }
      }
    }
  }
}

/* =================== Garden (Act 1) =================== */
function shouldClipTree(){
  if (a1State >= A1.SHAKING) return false;
  if (stage  >= 5)           return false;
  if (fading && nextStage===5) return false;
  return true;
}

function drawGarden(dt){
  // BG (world size, no crop in contain mode)
  noStroke(); fill(245,237,227); rect(0,0,W,H);
  if(imgRoom) image(imgRoom, W/2, H/2, W, H);

  // Character
  drawCharacter();

  // Table
  if(imgTable){
    const w=layout.tableW, h=imgTable.height*(w/imgTable.width)*layout.tableScaleY;
    image(imgTable, layout.tableX, layout.tableY, w, h);
  }

  // Pot + Soil
  drawPot(potSmall, layout.potPos.x, layout.potPos.y, layout.potW, potAlpha);
  drawSoil(layout.potPos.x, layout.potPos.y, layout.potW, soilAlpha);

  // Seeds / Tree
  if(a1State===A1.AWAIT_SEED) drawSeedIcons();
  else{
    updateWaterHold(dt);

    if(a1State===A1.SHAKING){
      breakT += dt;
      potAlpha  = map(breakT, 0, 0.6, 255, 0, true);
      soilAlpha = potAlpha;
      finalTreeScale = map(breakT, 0, 1.0, 1, 1.8, true);
      if(breakT>=1.0){ a1State=A1.FINAL_SKY; potAlpha=0; soilAlpha=0; finalTreeScale=1.8; }
    }

    const mouthY = (a1State>=A1.SHAKING)
      ? finalMouthY
      : (layout.potPos.y + layout.mouth.yOffset*layout.potW - 2);

    if(shouldClipTree()){
      drawingContext.save();
      drawingContext.beginPath();
      const base=layout.clipReveal||0;
      const extra=(layout.stageReveal&&layout.stageReveal[stage])?layout.stageReveal[stage]:0;
      drawingContext.rect(0,0,W, mouthY+base+extra);
      drawingContext.clip();
      drawTreeDiscrete(layout.potPos.x, mouthY);
      drawingContext.restore();
    }else{
      drawTreeDiscrete(layout.potPos.x, mouthY);
      if((layout.useRimOverlayForStage5??true) && potAlpha>0){
        drawPotRimOverlay(potSmall, layout.potPos.x, layout.potPos.y, layout.potW, potAlpha);
      }
    }

    if(stage>=5 || a1State>=A1.SHAKING) updateDust(dt);
    updateDroplets(dt);
  }

  // Arrow to go up (when FINAL_SKY)
  arrowHit = null;
  if(a1State===A1.FINAL_SKY && imgArrowUp){
    arrowPulse += dt;
    const bob = Math.sin(arrowPulse*3)*8;
    const x = W/2, y = 90 + bob, s = 96;
    image(imgArrowUp, x, y, s, s);
    const hover = dist(mWX,mWY,x,y) < 60;
    if(hover){
      noFill(); stroke(255,255,255,160); strokeWeight(3); circle(x,y, s*1.1);
      arrowHit = {x,y,r:60};
    }
  }

  if(layoutMode) drawLayoutGizmos();
}

function drawCharacter(){
  let spr=charIdle;
  if(stage>=2 && stage<=4) spr=charSmile;
  if(stage>=5) spr=charShock1;
  push(); translate(layout.charFoot.x, layout.charFoot.y); scale(layout.charScale);
  if(spr) image(spr,0,0); pop();
}

function drawPot(img,x,y,w,alpha=255){
  if(!img || alpha<=0) return;
  push(); tint(255,alpha); image(img,x,y, w, img.height*(w/img.width)); pop();
}
function drawSoil(x,y,w,alpha=255){
  if(!soilTop || alpha<=0) return;
  const sw=layout.mouth.widthRatio*w;
  const sh=layout.mouth.heightRatio*sw;
  const oy=layout.mouth.yOffset*w;
  const ox=(layout.mouth.xOffset||0)*w;
  push(); tint(255,alpha); image(soilTop, x+ox, y+oy, sw, sh); pop();
}
function drawPotRimOverlay(img,x,y,w,alpha=255){
  if(!img || alpha<=0) return;
  const h = img.height*(w/img.width);
  const sw=layout.mouth.widthRatio*w;
  const sh=layout.mouth.heightRatio*sw;
  const oy=layout.mouth.yOffset*w;
  const bandH= sh*0.55;
  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.rect(x - sw, y + oy - bandH, sw*2, bandH*2);
  drawingContext.clip();
  push(); tint(255,alpha); image(img, x, y, w, h); pop();
  drawingContext.restore();
}

const ST_W = {1:320, 2:340, 3:500, 4:520, 5:900};
function drawTreeDiscrete(x, mouthY){
  if(stage===0) return;
  const drawOne=(st, alpha=255, scaleMul=1)=>{
    const img=ST[st]; if(!img) return;

    const cr=(layout.stageCrop&&layout.stageCrop[st])?layout.stageCrop[st]:{top:0,right:0,bottom:0,left:0};
    const sx=img.width*(cr.left||0),  sy=img.height*(cr.top||0);
    const sw=img.width*(1-(cr.left||0)-(cr.right||0));
    const sh=img.height*(1-(cr.top||0)-(cr.bottom||0));

    const dw=ST_W[st]*scaleMul, dh=dw*(sh/sw);

    const offG=layout.treeOffset||{x:0,y:0};
    const offS=(layout.stageOffset&&layout.stageOffset[st])?layout.stageOffset[st]:{x:0,y:0};

    const xDraw=x+offG.x+offS.x;
    const yDraw=(mouthY+offG.y+offS.y) - dh*layout.moundAnchor;

    push(); tint(255,alpha);
    image(img, xDraw, yDraw, dw, dh, sx, sy, sw, sh);
    pop();
  };

  if(fading){
    const t=clamp(fadeT/FADE_DUR,0,1), aPrev=255*(1-t), aNext=255*t;
    drawOne(prevStage, aPrev, (a1State>=A1.SHAKING?finalTreeScale:1));
    drawOne(nextStage, aNext, (a1State>=A1.SHAKING?finalTreeScale:1));
    fadeT += deltaTime/1000;
    if(fadeT>=FADE_DUR){ fading=false; stage=nextStage; }
  }else{
    drawOne(stage,255,(a1State>=A1.SHAKING?finalTreeScale:1));
  }
}

/* Seeds + FX */
function spawnFirstSeed(){ seeds=[{x:750, y:620, r:30, k:1}]; }
function drawSeedIcons(){
  for(const s of seeds){
    fill(120,80,50,230); ellipse(s.x,s.y, s.r*2.2*s.k, s.r*1.4*s.k);
    fill(156,193,160,240); ellipse(s.x+10, s.y - s.r*0.8, s.r*0.9, s.r*0.55);
    if(dist(mWX,mWY,s.x,s.y)<=s.r){
      noFill(); stroke(255,220,140,160); strokeWeight(2); circle(s.x,s.y, s.r*2.6);
    }
  }
}
function isOnPot(mx,my){ return (abs(mx-layout.potPos.x)<140 && abs(my-layout.potPos.y)<120); }
function updateWaterHold(dt){
  if(a1State===A1.FINAL_SKY) return;
  const watering=isOnPot(mWX,mWY)&&mouseIsPressed;

  // ====== SOUND: water loop on hold ======
  if (watering !== wateringPrev) {
    if (watering) {
      if (sWater && !sWater.isPlaying()) { sWater.setLoop(true); sWater.setVolume(0.35); sWater.play(); }
    } else {
      if (sWater && sWater.isPlaying()) sWater.stop();
    }
    wateringPrev = watering;
  }

  if(stage<5){
    if(watering){
      holdTimer += dt;
      spawnDroplet(layout.potPos.x, layout.potPos.y-50-random(0,40));
      if(holdTimer>=HOLD_NEED && !fading){
        holdTimer=0; prevStage=stage; nextStage=clamp(stage+1,1,5);

        // ====== SOUND: shock khi lần đầu lên stage 5 ======
        if (nextStage === 5 && !didShock) {
          if (sShock) { sShock.stop(); sShock.setVolume(0.6); sShock.play(); }
          didShock = true;
        }

        if(nextStage!==prevStage){ fading=true; fadeT=0; }
      }
    }else holdTimer=Math.max(0, holdTimer-dt*0.7);
  }else{
    if(watering && a1State===A1.GROWING){
      a1State=A1.SHAKING; breakT=0; potAlpha=255; soilAlpha=255; finalTreeScale=1;
    }
  }
}
function spawnDroplet(x,y){ droplets.push({x,y,vx:random(-20,20),vy:random(-20,-60),life:0.6,a:255}); }
function updateDroplets(dt){
  for(let i=droplets.length-1;i>=0;i--){
    const p=droplets[i]; p.vy+=220*dt; p.x+=p.vx*dt; p.y+=p.vy*dt; p.life-=dt; p.a=255*Math.max(0,p.life/0.6);
    noStroke(); fill(120,180,220,p.a); ellipse(p.x,p.y,6,6);
    if(p.life<=0) droplets.splice(i,1);
  }
}
function updateDust(dt){
  const rate=(a1State>=A1.SHAKING)?10:6;
  for(let k=0;k<rate;k++){
    dust.push({x:layout.potPos.x+random(-220,220), y:random(-10,40), vy:30+random(20,50), a:160+random(50), s:random(1,3)});
  }
  for(let i=dust.length-1;i>=0;i--){
    const p=dust[i]; p.y+=p.vy*dt; p.a-=22*dt*60;
    noStroke(); fill(180,140,100,p.a); ellipse(p.x,p.y,p.s,p.s);
    if(p.y>H+20||p.a<=0) dust.splice(i,1);
  }
}

/* =================== Canopy (Act 2) – world part =================== */
function startToCanopy(){
  toCanopy=true; transT=0;
  // reset act2 state
  leaves.length=0; eaten=0;
  worm.x=W*0.55; worm.y=-120; worm.vx=0; worm.vy=0; worm.dropping=true; worm.stop=false;
  worm.phase=1; worm.scale=1.0; worm.speed=240; worm.target=null; worm.facing=1;
  endSeq = {active:false, phase:0, t:0};
  spawnLeaves(LEAF_TARGET);
}
function spawnLeaves(n){
  for(let i=0;i<n;i++){
    leaves.push({
      x: random(140, W-140),
      y: random(120, H-160),
      r: random(26, 36),
      t: random(1000),
      driftX: random(-18,18),
      driftY: random(-10,10),
      a: random(0.7,1.0)
    });
  }
}

function drawCanopyWorld(dt){
  // BG (world)
  noStroke(); fill(0); rect(0,0,W,H);
  if(floor2) image(floor2, W/2, H/2, W, H);

  // Leaves
  for(let i=0;i<leaves.length;i++){
    const L = leaves[i];
    L.t += dt;
    L.x += L.driftX*dt; L.y += L.driftY*dt;
    L.x += Math.sin(L.t*1.7)*10*dt;
    L.y += Math.cos(L.t*1.3)*12*dt;

    // soft wrap
    if(L.x < 80) L.x=W-80; if(L.x>W-80) L.x=80;
    if(L.y < 80) L.y=H-120; if(L.y>H-120) L.y=80;

    push(); tint(255, 255*L.a);
    if(leafSprite) image(leafSprite, L.x, L.y, L.r*3.2, L.r*3.2);
    pop();
  }

  // Worm drop / move
  if(worm.dropping){
    worm.vy += 1200*dt;
    worm.y  += worm.vy*dt;
    if(worm.y > H*0.68){ worm.y = H*0.68; worm.dropping=false; worm.vy=0; }
  }else if(!worm.stop){
    if(worm.target){
      const dx=worm.target.x-worm.x, dy=worm.target.y-worm.y, d=Math.hypot(dx,dy);
      if(d>4){
        worm.vx = (dx/d)*worm.speed;
        worm.vy = (dy/d)*worm.speed;
        worm.x += worm.vx*dt; worm.y += worm.vy*dt;
        if(worm.vx > 20) worm.facing = 1;
        else if(worm.vx < -20) worm.facing = -1;
      }
    }
  }

  // Worm draw with baseFacing per phase
  let idx = clamp(worm.phase-1, 0, 3);
  const img = wormImg[idx];
  if(img){
    const w = img.width*(0.35*worm.scale);
    const h = img.height*(0.35*worm.scale);
    const base = WORM_BASE_FACE[idx]; // 1 or -1
    push();
    translate(worm.x, worm.y);
    scale(worm.facing * base, 1);
    image(img, 0, 0, w, h);
    pop();
  }

  // Eat check
  if(!worm.dropping && !worm.stop){
    for(let i=leaves.length-1;i>=0;i--){
      const L=leaves[i];
      const hit = dist(worm.x, worm.y, L.x, L.y) < (L.r*1.6 + 26*worm.scale);
      if(hit){
        leaves.splice(i,1);
        eaten++;

        // ====== SOUND: nom khi ăn lá ======
        if (sNom) { sNom.stop(); sNom.play(); }

        // growth script
        if(eaten===1) worm.scale*=1.18;
        if(eaten===2){ worm.phase=2; worm.scale*=1.06; worm.speed=260; }
        if(eaten===3) worm.scale*=1.18;
        if(eaten===4){ worm.phase=3; worm.scale*=1.12; worm.speed=300; }
        if(eaten===5) worm.scale*=1.20;
        if(eaten>=6){
          worm.phase=4; worm.scale*=1.35; worm.speed=0; worm.stop=true;
          if(!endSeq.active) startEndSeq();
        }
      }
    }
  }

  // HUD (world UI)
  noStroke(); fill(0,140); rect(18,18, 176,34, 8);
  fill(255); textAlign(LEFT, CENTER); textSize(16);
  text(`Leaves: ${eaten}/6`, 28, 35);

  if(!worm.dropping && !worm.stop){
    fill(0,120); rect(W-300,18,280,34,8);
    fill(255); textAlign(CENTER,CENTER);
    text("Click anywhere to move the worm", W-160, 35);
  }
}

function startEndSeq(){
  endSeq.active = true;
  endSeq.phase  = 1; // start fade to black (screen-space ở draw())
  endSeq.t      = 0;
}

/* =================== Input =================== */
function mousePressed(){
  // bật ambiant lần đầu khi user click (tránh autoplay chặn)
  if (sAmb && !sAmb.isPlaying()) {
    sAmb.setLoop(true);
    sAmb.setVolume(0.25);
    sAmb.play();
  }
  // click sound
  if (sClick) { sClick.stop(); sClick.play(); }

  // Intro -> out
  if(showIntro && !introOut){ introOut=true; return; }

  if(scene===SCENE.CANOPY){
    if(!worm.dropping && !worm.stop) worm.target={x:mWX,y:mWY};
    return;
  }

  // Garden: click arrow
  if(a1State===A1.FINAL_SKY && arrowHit){
    const {x,y,r} = arrowHit;
    if(dist(mWX,mWY,x,y)<r){ startToCanopy(); return; }
  }

  // Layout mode handles
  if(layoutMode){
    if(dist(mWX,mWY,layout.potPos.x,layout.potPos.y)<18) dragging='pot';
    else if(dist(mWX,mWY,layout.charFoot.x,layout.charFoot.y)<18) dragging='char';
    else if(dist(mWX,mWY,layout.tableX,layout.tableY)<30) dragging='table';
    else dragging=null; return;
  }

  if(a1State===A1.AWAIT_SEED){
    for(const s of seeds){
      if(dist(mWX,mWY,s.x,s.y)<=s.r){
        seeds.length=0; a1State=A1.GROWING; stage=1; prevStage=0; nextStage=1;
        finalMouthY = layout.potPos.y + layout.mouth.yOffset*layout.potW - 2;
        break;
      }
    }
  }
}
function mouseDragged(){
  if(scene!==SCENE.GARDEN) return;
  if(!layoutMode || !dragging) return;
  if(dragging==='pot'){ layout.potPos.x=mWX; layout.potPos.y=mWY; }
  if(dragging==='char'){ layout.charFoot.x=mWX; layout.charFoot.y=mWY; }
  if(dragging==='table'){ layout.tableX=mWX; layout.tableY=mWY; }
  saveLayout();
}
function mouseReleased(){ dragging=null; }

function keyPressed(){
  // quick stage debug (garden)
  if(scene===SCENE.GARDEN){
    if(key==='1'){stage=1; a1State=A1.GROWING; fading=false;}
    if(key==='2'){stage=2; a1State=A1.GROWING; fading=false;}
    if(key==='3'){stage=3; a1State=A1.GROWING; fading=false;}
    if(key==='4'){stage=4; a1State=A1.GROWING; fading=false;}
    if(key==='5'){stage=5; a1State=A1.GROWING; fading=false; if (!didShock && sShock) { sShock.stop(); sShock.setVolume(0.6); sShock.play(); } didShock = true; }
    if(key==='S'||key==='s') saveCanvas('seed_room','png');

    if(key==='L'||key==='l'){ layoutMode=!layoutMode; }

    const step = keyIsDown(SHIFT)? 12:3;
    if(keyCode===LEFT_ARROW){ layout.tableX-=step; saveLayout(); }
    if(keyCode===RIGHT_ARROW){ layout.tableX+=step; saveLayout(); }
    if(keyCode===UP_ARROW){ layout.tableY-=step; saveLayout(); }
    if(keyCode===DOWN_ARROW){ layout.tableY+=step; saveLayout(); }
    if(key===';'){ layout.tableW = Math.max(1200, layout.tableW-20); saveLayout(); }
    if(key==="'" ){ layout.tableW = Math.min(2600, layout.tableW+20); saveLayout(); }
    if(key==='['){ layout.moundAnchor=Math.max(0,layout.moundAnchor-0.01); saveLayout(); }
    if(key===']'){ layout.moundAnchor=Math.min(1,layout.moundAnchor+0.01); saveLayout(); }
  }

  // jump to canopy (debug)
  if(key==='C' || key==='c'){ a1State=A1.FINAL_SKY; startToCanopy(); }
}

/* === save/load layout === */
function saveLayout(){ localStorage.setItem('seed_layout_discrete_v2', JSON.stringify(layout)); }
function loadLayout(){
  try{ const j=localStorage.getItem('seed_layout_discrete_v2'); if(j){ Object.assign(layout, JSON.parse(j)); } }catch(e){}
}

/* =================== Utils =================== */
function drawImageCover(img, alpha=1){
  if(!img) return;
  const iw = img.width, ih = img.height;
  const r = Math.max(width/iw, height/ih);
  const dw = iw*r, dh = ih*r;
  push();
  tint(255, 255*alpha);
  image(img, width/2, height/2, dw, dh);
  pop();
}
