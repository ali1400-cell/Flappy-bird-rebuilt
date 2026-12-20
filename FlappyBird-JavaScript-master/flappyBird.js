<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Retro Flappy Bird</title>
<style>
  body {
    margin: 0;
    background: #111;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 100vh;
    font-family: 'Courier New', Courier, monospace;
    color: #fff;
    overflow: hidden;
  }
  canvas {
    background: #6fb3f0;
    image-rendering: pixelated;
    border: 4px solid #fff;
    box-shadow: 0 0 25px rgba(0,0,0,0.6);
    cursor: pointer;
    display: block;
  }
  .overlay {
    position: absolute;
    inset: 0;
    background: rgba(0,0,0,0.55);
    display: none;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    z-index: 10;
  }
  .overlay.visible { display: flex; }
  h1 { font-size: 48px; margin: 0 0 10px; text-shadow: 4px 4px #000; }
  p { font-size: 18px; margin: 6px 0; }
  button {
    padding: 10px 22px;
    font-size: 20px;
    font-family: inherit;
    background: #ffcc00;
    border: 4px solid #000;
    cursor: pointer;
  }
  button:active { transform: translateY(2px); }
</style>
</head>
<body>

<canvas id="canvas" width="320" height="480"></canvas>

<div id="startScreen" class="overlay visible">
  <h1>RETRO BIRD</h1>
  <p>Press SPACE or Click to Flap</p>
  <button onclick="startGame()">START GAME</button>
</div>

<div id="gameOverScreen" class="overlay">
  <h1 style="color:#ff4444;">GAME OVER</h1>
  <p id="finalScore">Score: 0</p>
  <button onclick="startGame()">TRY AGAIN</button>
</div>

<script>
/* =========================
   SETUP & CONSTANTS
   ========================= */
var cvs = document.getElementById("canvas");
var ctx = cvs.getContext("2d");

// Crisp retro pixel rendering
ctx.imageSmoothingEnabled = false;

var GAP = 100;
var PIPE_SPEED = 1.4;
var PIPE_SPAWN_DIST = 170;
var GRAVITY = 0.25;
var FLAP_STRENGTH = -4.8;
var BIRD_X = 60;
var GROUND_HEIGHT = 96;

/* =========================
   ASSETS
   ========================= */
var birdImg = new Image();
var bgImg = new Image();
var fgImg = new Image();
var pipeNorthImg = new Image();
var pipeSouthImg = new Image();

birdImg.src = "images/bird.png";
bgImg.src = "images/bg.png";
fgImg.src = "images/fg.png";
pipeNorthImg.src = "images/pipeNorth.png";
pipeSouthImg.src = "images/pipeSouth.png";

var flySnd = new Audio("sounds/fly.mp3");
var scoreSnd = new Audio("sounds/score.mp3");

function playSound(sound) {
  try {
    var clone = sound.cloneNode();
    clone.play().catch(function(){});
  } catch(e) {}
}

/* =========================
   GAME STATE
   ========================= */
var state = "START"; // START | PLAYING | GAMEOVER
var score = 0;
var pipes = [];
var bird = {
  x: BIRD_X,
  y: cvs.height / 2,
  vy: 0,
  width: 34,
  height: 24,
  angle: 0
};

var lastTime = 0;

/* =========================
   INPUT
   ========================= */
function flap() {
  if (state !== "PLAYING") return;
  bird.vy = FLAP_STRENGTH;
  bird.angle = -25;
  playSound(flySnd);
}

document.addEventListener("keydown", function(e) {
  if (e.code === "Space" || e.code === "ArrowUp") {
    e.preventDefault();
    if (state === "START") startGame();
    else flap();
  }
});

cvs.addEventListener("mousedown", function() {
  if (state === "START") startGame();
  else flap();
});

function startGame() {
  state = "PLAYING";
  score = 0;
  pipes = [];
  bird.x = BIRD_X;
  bird.y = cvs.height / 2;
  bird.vy = 0;
  bird.angle = 0;

  document.getElementById("startScreen").classList.remove("visible");
  document.getElementById("gameOverScreen").classList.remove("visible");

  pipes.push(spawnPipe(cvs.width));
  lastTime = performance.now();
  requestAnimationFrame(loop);
}

function spawnPipe(x) {
  var minH = 40;
  var maxH = cvs.height - GROUND_HEIGHT - GAP - minH;
  var pipeH = pipeNorthImg.naturalHeight || 320;
  var y = Math.floor(Math.random() * (maxH - minH)) + minH;
  // y is negative so the top pipe can extend above the screen
  return {
    x: x,
    y: y - pipeH,
    passed: false
  };
}

function gameOver() {
  state = "GAMEOVER";
  document.getElementById("finalScore").innerText = "Score: " + score;
  document.getElementById("gameOverScreen").classList.add("visible");
}

/* =========================
   UPDATE
   ========================= */
function update(dt) {
  if (state !== "PLAYING") return;

  // --- Bird physics ---
  bird.vy += GRAVITY * dt;
  bird.y += bird.vy * dt;

  // Smooth rotation: tilt up on flap, dive down when falling
  var targetAngle = bird.vy > 0 ? Math.min(bird.vy * 3, 60) : -25;
  bird.angle += (targetAngle - bird.angle) * 0.15 * dt;

  // Ceiling / floor collision
  if (bird.y < 0 || bird.y + bird.height > cvs.height - GROUND_HEIGHT) {
    gameOver();
    return;
  }

  // --- Pipes ---
  for (var i = pipes.length - 1; i >= 0; i--) {
    var p = pipes[i];
    p.x -= PIPE_SPEED * dt;

    var pipeW = pipeNorthImg.naturalWidth || 52;
    var pipeH = pipeNorthImg.naturalHeight || 320;
    var constant = pipeH + GAP;
    var topBottom = p.y + pipeH;
    var bottomTop = p.y + constant;

    // Collision (AABB)
    if (
      bird.x + bird.width > p.x &&
      bird.x < p.x + pipeW &&
      (bird.y < topBottom || bird.y + bird.height > bottomTop)
    ) {
      gameOver();
      return;
    }

    // Score once per pipe when it passes the bird
    if (!p.passed && p.x + pipeW < bird.x) {
      p.passed = true;
      score++;
      playSound(scoreSnd);
    }

    // Remove off-screen pipes
    if (p.x + pipeW < 0) pipes.splice(i, 1);
  }

  // Spawn new pipes at a fixed distance instead of checking exact x equality
  if (pipes.length === 0 || pipes[pipes.length - 1].x < cvs.width - PIPE_SPAWN_DIST) {
    pipes.push(spawnPipe(cvs.width));
  }
}

/* =========================
   DRAW
   ========================= */
function draw() {
  ctx.clearRect(0, 0, cvs.width, cvs.height);

  // --- Background ---
  if (bgImg.complete && bgImg.naturalHeight !== 0) {
    ctx.drawImage(bgImg, 0, 0, cvs.width, cvs.height);
  } else {
    var grad = ctx.createLinearGradient(0, 0, 0, cvs.height);
    grad.addColorStop(0, "#6fb3f0");
    grad.addColorStop(1, "#a8d0e6");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cvs.width, cvs.height);
  }

  // --- Pipes ---
  for (var i = 0; i < pipes.length; i++) {
    var p = pipes[i];
    var pipeW = pipeNorthImg.naturalWidth || 52;
    var pipeH = pipeNorthImg.naturalHeight || 320;
    var constant = pipeH + GAP;

    if (pipeNorthImg.complete && pipeNorthImg.naturalHeight !== 0) {
      ctx.drawImage(pipeNorthImg, p.x, p.y);
      ctx.drawImage(pipeSouthImg, p.x, p.y + constant);
    } else {
      // Retro fallback pipes
      ctx.fillStyle = "#5a9";
      ctx.fillRect(p.x, p.y, pipeW, pipeH);
      ctx.fillRect(p.x, p.y + constant, pipeW, pipeH);
      ctx.fillStyle = "#2a3";
      ctx.fillRect(p.x, p.y, pipeW, 8);
      ctx.fillRect(p.x, p.y + constant, pipeW, 8);
    }
  }

  // --- Bird ---
  ctx.save();
  ctx.translate(bird.x + bird.width / 2, bird.y + bird.height / 2);
  ctx.rotate((bird.angle * Math.PI) / 180);

  if (birdImg.complete && birdImg.naturalHeight !== 0) {
    ctx.drawImage(birdImg, -bird.width / 2, -bird.height / 2, bird.width, bird.height);
  } else {
    // Retro fallback bird
    ctx.fillStyle = "#fc3";
    ctx.fillRect(-bird.width / 2, -bird.height / 2, bird.width, bird.height);
    ctx.fillStyle = "#000";
    ctx.fillRect(bird.width / 2 - 6, -4, 4, 4); // eye
  }
  ctx.restore();

  // --- Ground ---
  if (fgImg.complete && fgImg.naturalHeight !== 0) {
    ctx.drawImage(fgImg, 0, cvs.height - GROUND_HEIGHT, cvs.width, GROUND_HEIGHT);
  } else {
    ctx.fillStyle = "#c20";
    ctx.fillRect(0, cvs.height - GROUND_HEIGHT, cvs.width, GROUND_HEIGHT);
    ctx.fillStyle = "#900";
    ctx.fillRect(0, cvs.height - GROUND_HEIGHT, cvs.width, 8);
  }

  // --- Score (pixel-style with stroke) ---
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 3;
  ctx.font = "bold 24px 'Courier New', monospace";
  ctx.textAlign = "left";
  ctx.strokeText("SCORE: " + score, 10, 32);
  ctx.fillText("SCORE: " + score, 10, 32);

  // --- Retro CRT overlay (scanlines + vignette) ---
  drawCRT();
}

function drawCRT() {
  // Scanlines
  ctx.strokeStyle = "rgba(0,0,0,0.12)";
  ctx.lineWidth = 1;
  for (var y = 0; y < cvs.height; y += 4) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(cvs.width, y + 0.5);
    ctx.stroke();
  }

  // Vignette
  var grad = ctx.createRadialGradient(
    cvs.width / 2, cvs.height / 2, cvs.width / 4,
    cvs.width / 2, cvs.height / 2, cvs.width / 2
  );
  grad.addColorStop(0, "rgba(0,0,0,0)");
  grad.addColorStop(1, "rgba(0,0,0,0.35)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, cvs.width, cvs.height);
}

/* =========================
   MAIN LOOP
   ========================= */
function loop(now) {
  var dt = (now - lastTime) / 16.67; // normalize to ~60 fps
  lastTime = now;
  if (dt > 5) dt = 5; // prevent spiral of death on tab switch

  update(dt);
  draw();

  if (state === "PLAYING") {
    requestAnimationFrame(loop);
  }
}

/* =========================
   LOADING
   ========================= */
var assetsLoaded = 0;
var totalAssets = 5;

function assetReady() {
  assetsLoaded++;
  if (assetsLoaded >= totalAssets) {
    // Everything ready; start the render loop (will sit on START screen)
    lastTime = performance.now();
    requestAnimationFrame(loop);
  }
}

[birdImg, bgImg, fgImg, pipeNorthImg, pipeSouthImg].forEach(function(img) {
  img.onload = assetReady;
  img.onerror = assetReady; // still continue if an image is missing
});
</script>
</body>
</html>
