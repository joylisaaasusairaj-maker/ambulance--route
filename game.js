(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  // Cached headlight gradient for Night Shift
  const headlightGrad = ctx.createLinearGradient(0, -25, 0, -180);
  headlightGrad.addColorStop(0, 'rgba(254, 240, 138, 0.35)');
  headlightGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');

  const levelEl = document.getElementById('levelValue');
  const scoreEl = document.getElementById('scoreValue');
  const savedEl = document.getElementById('savedValue');
  const timerEl = document.getElementById('timerValue');
  const hullEl = document.getElementById('hullValue');
  const speedEl = document.getElementById('speedValue');
  const distEl = document.getElementById('distValue');
  const bannerEl = document.getElementById('statusBanner');

  const sirenBtn = document.getElementById('sirenBtn');
  const muteBtn = document.getElementById('muteBtn');
  const playBtn = document.getElementById('playBtn');
  const levelSelectBtn = document.getElementById('levelSelectBtn');
  const instructionsBtn = document.getElementById('instructionsBtn');
  const menuSoundBtn = document.getElementById('menuSoundBtn');
  const backFromLevelsBtn = document.getElementById('backFromLevelsBtn');
  const backFromInstructionsBtn = document.getElementById('backFromInstructionsBtn');
  const mainMenuPanel = document.getElementById('mainMenuPanel');
  const levelSelectPanel = document.getElementById('levelSelectPanel');
  const instructionsPanel = document.getElementById('instructionsPanel');
  const nextLevelBtn = document.getElementById('nextLevelBtn');
  const restartBtn = document.getElementById('restartBtn');
  const gameOverMenuBtn = document.getElementById('gameOverMenuBtn');
  const pauseOverlay = document.getElementById('pauseOverlay');
  const resumeBtn = document.getElementById('resumeBtn');
  const pauseRestartBtn = document.getElementById('pauseRestartBtn');
  const pauseMenuBtn = document.getElementById('pauseMenuBtn');
  const startOverlay = document.getElementById('startOverlay');
  const gameOverOverlay = document.getElementById('gameOverOverlay');
  const gameOverTitle = document.getElementById('gameOverTitle');
  const gameOverSummary = document.getElementById('gameOverSummary');

  const STORAGE_KEY = 'ambulanceRouteProgress';
  let progress = { unlockedLevel: 0, completed: [false, false, false, false] };

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.unlockedLevel === 'number' && Array.isArray(parsed.completed)) {
          progress = parsed;
        }
      }
    } catch (_) {}
  }

  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch (_) {}
  }

  function renderLevelSelect() {
    document.querySelectorAll('.btn-level').forEach((btn) => {
      const idx = Number(btn.dataset.level) || 0;
      const unlocked = idx <= progress.unlockedLevel;
      const done = Boolean(progress.completed[idx]);
      btn.disabled = !unlocked;
      const badge = btn.querySelector('.level-status');
      if (badge) {
        badge.textContent = done ? 'Completed' : unlocked ? 'Unlocked' : 'Locked';
        badge.className = `level-status ${done ? 'completed' : unlocked ? '' : 'locked'}`;
      }
    });
  }

  const LEVELS = [
    { name: 'Training Mission', mission: 'Rescue 1 injured pedestrian and deliver to City Hospital.', target: 1, time: 120, trafficSpeed: 0.55, extraCars: 0, night: false },
    { name: 'Rush Hour', mission: 'Respond to 3 rush-hour emergencies and reach City Hospital.', target: 3, time: 65, trafficSpeed: 1.3, extraCars: 3, night: false },
    { name: 'Night Shift', mission: 'Complete 4 night-shift rescues using your headlights.', target: 4, time: 80, trafficSpeed: 1.45, extraCars: 3, night: true },
    { name: 'Code Red', mission: 'Clear 5 critical Code Red emergencies before time expires.', target: 5, time: 85, trafficSpeed: 1.65, extraCars: 4, night: false },
  ];

  // Load sprites from assets/sprites/
  function loadSprite(src) {
    const img = new Image();
    img.src = src;
    return img;
  }

  const sprites = {
    ambulance: loadSprite('assets/sprites/ambulance.svg'),
    sedan: loadSprite('assets/sprites/car-sedan.svg'),
    taxi: loadSprite('assets/sprites/car-taxi.svg'),
    bus: loadSprite('assets/sprites/bus.svg'),
    truck: loadSprite('assets/sprites/truck.svg'),
    hospital: loadSprite('assets/sprites/hospital.svg'),
    patient: loadSprite('assets/sprites/patient.svg'),
  };

  const keys = new Set();
  let gameState = 'MAIN_MENU'; // MAIN_MENU | PLAYING | PAUSED | LEVEL_COMPLETE | GAME_OVER | VICTORY
  let lastTime = 0;
  let elapsed = 0;

  let currentLevel = 0;
  let score = 0;
  let saved = 0;
  let timeLeft = LEVELS[0].time;
  let levelElapsed = 0;
  let hull = 100;
  let sirenOn = false;
  let hasPatient = false;
  let patient = null;
  let hitCooldown = 0;
  let arrivalRing = 0;

  const ambulance = {
    x: 130,
    y: 490,
    angle: 0,
    speed: 0,
    maxSpeed: 250,
    accel: 430,
    friction: 260,
    turnSpeed: 3.5,
  };

  function startLevel(levelIndex, keepScore = false) {
    currentLevel = levelIndex;
    const cfg = LEVELS[currentLevel];

    if (!keepScore) {
      score = 0;
    }
    saved = 0;
    timeLeft = cfg.time;
    levelElapsed = 0;
    hull = 100;
    hasPatient = false;
    hitCooldown = 0;
    sirenOn = false;
    window.SoundFX.stopSiren();
    sirenBtn.classList.remove('active');
    sirenBtn.textContent = 'Siren: OFF';

    ambulance.x = 130;
    ambulance.y = 490;
    ambulance.angle = 0;
    ambulance.speed = 0;

    patient = window.CityMap.randomPickupZone(ambulance.x, ambulance.y);
    window.TrafficManager.spawnInitial(cfg.trafficSpeed, cfg.extraCars, ambulance);
    updateHUD();
    bannerEl.textContent = `Level ${currentLevel + 1}: ${cfg.name} — ${cfg.mission}`;
  }

  function updateHUD() {
    const cfg = LEVELS[currentLevel];
    const target = hasPatient ? window.CityMap.HOSPITAL : patient;
    const distMeters = target
      ? Math.max(0, Math.round(Math.hypot(target.x - ambulance.x, target.y - ambulance.y) * 0.6))
      : 0;
    const kmh = Math.round(Math.abs(ambulance.speed) * 0.45);

    levelEl.textContent = `${currentLevel + 1}/${LEVELS.length}`;
    scoreEl.textContent = String(score);
    savedEl.textContent = `${saved}/${cfg.target}`;
    timerEl.textContent = `${Math.max(0, Math.ceil(timeLeft))}s`;
    hullEl.textContent = `${Math.max(0, Math.round(hull))}%`;
    speedEl.textContent = `${kmh} km/h`;
    distEl.textContent = `${distMeters}m`;
  }

  function toggleSiren() {
    if (gameState !== 'PLAYING') return;
    sirenOn = !sirenOn;
    sirenBtn.classList.toggle('active', sirenOn);
    sirenBtn.textContent = sirenOn ? 'Siren: ON' : 'Siren: OFF';
    if (sirenOn) {
      window.SoundFX.startSiren();
    } else {
      window.SoundFX.stopSiren();
    }
  }

  function toggleMute() {
    const next = !window.SoundFX.isMuted();
    window.SoundFX.setMuted(next);
    muteBtn.textContent = next ? 'Audio: OFF' : 'Audio: ON';
    menuSoundBtn.textContent = next ? 'Sound: OFF' : 'Sound: ON';
    if (next && sirenOn) {
      sirenOn = false;
      sirenBtn.classList.remove('active');
      sirenBtn.textContent = 'Siren: OFF';
    }
  }

  function endGame(reason) {
    window.SoundFX.stopSiren();
    window.SoundFX.stopMusic();
    window.SoundFX.stopEngine();
    nextLevelBtn.classList.add('hidden');

    const timeStr = `${levelElapsed.toFixed(1)}s`;
    if (reason === 'level_complete') {
      progress.completed[currentLevel] = true;
      if (currentLevel + 1 < LEVELS.length && progress.unlockedLevel < currentLevel + 1) {
        progress.unlockedLevel = currentLevel + 1;
      }
      saveProgress();
      renderLevelSelect();

      const isFinal = currentLevel >= LEVELS.length - 1;
      if (isFinal) {
        gameState = 'VICTORY';
        gameOverTitle.textContent = 'Code Red Complete — City Hero!';
        gameOverSummary.textContent = `All 4 Missions Cleared! Final Score: ${score} pts | Level 4 Time: ${timeStr}`;
        restartBtn.textContent = 'Play Again';
      } else {
        gameState = 'LEVEL_COMPLETE';
        gameOverTitle.textContent = `Level ${currentLevel + 1} Complete!`;
        gameOverSummary.textContent = `Result: Success | Score: ${score} pts | Time: ${timeStr} | Next: ${LEVELS[currentLevel + 1].name}`;
        nextLevelBtn.classList.remove('hidden');
        restartBtn.textContent = 'Replay Level';
      }
    } else {
      gameState = 'GAME_OVER';
      gameOverTitle.textContent = reason === 'hull' ? 'Mission Failed — Ambulance Disabled' : 'Mission Failed — Time Expired';
      gameOverSummary.textContent = `Result: Failed on Level ${currentLevel + 1} | Final Score: ${score} pts | Time: ${timeStr}`;
      restartBtn.textContent = 'Retry Level';
    }
    gameOverOverlay.classList.remove('hidden');
  }

  function update(dt) {
    if (gameState !== 'PLAYING') return;

    const cfg = LEVELS[currentLevel];
    elapsed += dt;
    levelElapsed += dt;
    timeLeft -= dt;
    if (timeLeft <= 0) {
      timeLeft = 0;
      updateHUD();
      endGame('time');
      return;
    }

    if (hitCooldown > 0) {
      hitCooldown -= dt;
    }
    if (arrivalRing > 0) {
      arrivalRing = Math.max(0, arrivalRing - dt * 1.8);
    }

    // Driving physics
    const forward = keys.has('ArrowUp') || keys.has('KeyW');
    const backward = keys.has('ArrowDown') || keys.has('KeyS');
    const left = keys.has('ArrowLeft') || keys.has('KeyA');
    const right = keys.has('ArrowRight') || keys.has('KeyD');

    if (forward) {
      ambulance.speed += ambulance.accel * dt;
    } else if (backward) {
      ambulance.speed -= ambulance.accel * 0.8 * dt;
    } else {
      if (ambulance.speed > 0) {
        ambulance.speed = Math.max(0, ambulance.speed - ambulance.friction * dt);
      } else if (ambulance.speed < 0) {
        ambulance.speed = Math.min(0, ambulance.speed + ambulance.friction * dt);
      }
    }

    const effectiveMax = ambulance.maxSpeed;
    ambulance.speed = Math.max(-effectiveMax * 0.45, Math.min(effectiveMax, ambulance.speed));
    window.SoundFX.updateEngine(Math.abs(ambulance.speed) / effectiveMax);

    if (Math.abs(ambulance.speed) > 10) {
      const dir = ambulance.speed >= 0 ? 1 : -1;
      if (left) ambulance.angle -= ambulance.turnSpeed * dir * dt;
      if (right) ambulance.angle += ambulance.turnSpeed * dir * dt;
    }

    const vx = Math.sin(ambulance.angle) * ambulance.speed * dt;
    const vy = -Math.cos(ambulance.angle) * ambulance.speed * dt;

    // Keep ambulance strictly within playable road boundaries (slide along curbs)
    const nextX = Math.max(24, Math.min(window.CityMap.WIDTH - 24, ambulance.x + vx));
    const nextY = Math.max(24, Math.min(window.CityMap.HEIGHT - 24, ambulance.y + vy));

    if (window.CityMap.isOnRoad(nextX, ambulance.y, 16)) {
      ambulance.x = nextX;
    } else {
      ambulance.speed *= 0.85;
    }

    if (window.CityMap.isOnRoad(ambulance.x, nextY, 16)) {
      ambulance.y = nextY;
    } else {
      ambulance.speed *= 0.85;
    }

    window.TrafficManager.update(dt, ambulance, sirenOn);

    // Collision check (traffic + road obstacles)
    if (hitCooldown <= 0) {
      const hitCar =
        window.TrafficManager.checkCollision(ambulance) ||
        window.CityMap.checkObstacleCollision(ambulance, currentLevel);
      if (hitCar) {
        hitCooldown = 0.8;
        hull -= 20;
        score = Math.max(0, score - 25);
        ambulance.speed *= -0.35;
        window.SoundFX.playCrash();
        if (hull <= 0) {
          hull = 0;
          updateHUD();
          endGame('hull');
          return;
        }
      }
    }

    // Patient pickup
    if (!hasPatient && patient) {
      const dist = Math.hypot(ambulance.x - patient.x, ambulance.y - patient.y);
      if (dist < 38) {
        hasPatient = true;
        patient = null;
        score += 50;
        window.SoundFX.playPickup();
        bannerEl.textContent =
          currentLevel === 0
            ? 'Great! Follow the green arrow to the Hospital (Space for Siren)!'
            : 'Patient aboard! Rush to the Hospital!';
      }
    }

    // Hospital delivery
    if (hasPatient) {
      const h = window.CityMap.HOSPITAL;
      const dist = Math.hypot(ambulance.x - h.x, ambulance.y - h.y);
      if (dist < 46) {
        hasPatient = false;
        saved += 1;
        score += 150 + Math.round(timeLeft * 2);
        timeLeft = Math.min(120, timeLeft + 12);
        hull = Math.min(100, hull + 10);
        arrivalRing = 1;
        window.SoundFX.playDeliver();

        if (saved >= cfg.target) {
          updateHUD();
          endGame('level_complete');
          return;
        }

        patient = window.CityMap.randomPickupZone(ambulance.x, ambulance.y);
        bannerEl.textContent = `Delivered (${saved}/${cfg.target})! +12s! Next pickup!`;
      }
    }

    updateHUD();
  }

  function drawDirectionArrow() {
    const target = hasPatient ? window.CityMap.HOSPITAL : patient;
    if (!target) return;

    const dx = target.x - ambulance.x;
    const dy = target.y - ambulance.y;
    const dist = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);

    // On-ambulance directional arrow
    if (dist >= 60) {
      ctx.save();
      ctx.translate(ambulance.x, ambulance.y);
      ctx.rotate(angle);
      ctx.fillStyle = hasPatient ? '#22c55e' : '#ef4444';
      ctx.beginPath();
      ctx.moveTo(42, 0);
      ctx.lineTo(30, -7);
      ctx.lineTo(30, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Live Navigation Indicator (Target + Remaining Distance)
    const meters = Math.max(0, Math.round(dist * 0.6));
    const label = hasPatient ? 'HOSPITAL' : 'EMERGENCY';
    const color = hasPatient ? '#22c55e' : '#ef4444';

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(14, 14, 168, 36, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(label, 26, 30);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillText(`${meters}m away`, 26, 44);
    ctx.restore();
  }

  function render() {
    const isNight = LEVELS[currentLevel].night;
    window.CityMap.draw(
      ctx,
      sprites.hospital,
      sprites.patient,
      patient,
      hasPatient,
      elapsed,
      isNight,
      currentLevel
    );

    window.TrafficManager.draw(ctx, sprites);

    // Draw ambulance
    ctx.save();
    ctx.translate(ambulance.x, ambulance.y);
    ctx.rotate(ambulance.angle);

    // Headlight cone during Night Shift
    if (isNight) {
      ctx.fillStyle = headlightGrad;
      ctx.beginPath();
      ctx.moveTo(-12, -25);
      ctx.lineTo(-55, -180);
      ctx.lineTo(55, -180);
      ctx.lineTo(12, -25);
      ctx.closePath();
      ctx.fill();
    }

    // Speed motion trail when driving fast
    if (Math.abs(ambulance.speed) > 160) {
      ctx.fillStyle = 'rgba(248, 250, 252, 0.22)';
      ctx.fillRect(-10, 32, 4, 10);
      ctx.fillRect(6, 32, 4, 10);
    }

    if (hitCooldown > 0 && Math.floor(elapsed * 16) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }
    if (sprites.ambulance.complete) {
      ctx.drawImage(sprites.ambulance, -18, -31, 36, 62);
    } else {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-16, -28, 32, 56);
    }

    if (sirenOn) {
      const flash = Math.floor(elapsed * 10) % 2 === 0;
      ctx.fillStyle = flash ? 'rgba(59, 130, 246, 0.55)' : 'rgba(239, 68, 68, 0.55)';
      ctx.beginPath();
      ctx.arc(0, -4, 24, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    drawDirectionArrow();

    // Destination arrival celebration ring
    if (arrivalRing > 0) {
      const h = window.CityMap.HOSPITAL;
      ctx.save();
      ctx.beginPath();
      ctx.arc(h.x, h.y, 40 + (1 - arrivalRing) * 45, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(34, 197, 94, ${arrivalRing})`;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
    }

    // Red impact flash feedback on collision
    if (hitCooldown > 0.55) {
      ctx.fillStyle = `rgba(239, 68, 68, ${(hitCooldown - 0.55) * 1.1})`;
      ctx.fillRect(0, 0, window.CityMap.WIDTH, window.CityMap.HEIGHT);
    }
  }

  function loop(timestamp) {
    const dt = Math.min(0.05, (timestamp - lastTime) / 1000 || 0);
    lastTime = timestamp;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Event listeners
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    keys.add(e.code);

    if (e.code === 'Space' && !e.repeat) {
      toggleSiren();
    } else if (e.code === 'KeyM' && !e.repeat) {
      toggleMute();
    } else if (e.code === 'KeyP' && !e.repeat && (gameState === 'PLAYING' || gameState === 'PAUSED')) {
      if (gameState === 'PLAYING') {
        gameState = 'PAUSED';
        window.SoundFX.stopSiren();
        window.SoundFX.stopMusic();
        window.SoundFX.stopEngine();
        pauseOverlay.classList.remove('hidden');
        bannerEl.textContent = 'PAUSED — Press P to resume';
      } else {
        resumeGame();
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  // Touch driving controls for mobile/tablet
  document.querySelectorAll('.touch-btn').forEach((btn) => {
    const code = btn.dataset.key;
    if (!code) return;
    const press = (e) => {
      e.preventDefault();
      keys.add(code);
    };
    const release = (e) => {
      e.preventDefault();
      keys.delete(code);
    };
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('pointerleave', release);
  });

  sirenBtn.addEventListener('click', toggleSiren);
  muteBtn.addEventListener('click', toggleMute);
  menuSoundBtn.addEventListener('click', toggleMute);

  function showMenuPanel(panel) {
    mainMenuPanel.classList.add('hidden');
    levelSelectPanel.classList.add('hidden');
    instructionsPanel.classList.add('hidden');
    panel.classList.remove('hidden');
  }

  playBtn.addEventListener('click', () => {
    window.SoundFX.ensureContext();
    window.SoundFX.playClick();
    startOverlay.classList.add('hidden');
    startLevel(0, false);
    window.SoundFX.startMusic();
    gameState = 'PLAYING';
  });

  levelSelectBtn.addEventListener('click', () => {
    window.SoundFX.playClick();
    renderLevelSelect();
    showMenuPanel(levelSelectPanel);
  });
  instructionsBtn.addEventListener('click', () => {
    window.SoundFX.playClick();
    showMenuPanel(instructionsPanel);
  });
  backFromLevelsBtn.addEventListener('click', () => {
    window.SoundFX.playClick();
    showMenuPanel(mainMenuPanel);
  });
  backFromInstructionsBtn.addEventListener('click', () => {
    window.SoundFX.playClick();
    showMenuPanel(mainMenuPanel);
  });

  document.querySelectorAll('.btn-level').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.level) || 0;
      window.SoundFX.ensureContext();
      window.SoundFX.playClick();
      startOverlay.classList.add('hidden');
      showMenuPanel(mainMenuPanel);
      startLevel(idx, false);
      window.SoundFX.startMusic();
      gameState = 'PLAYING';
    });
  });

  function resumeGame() {
    if (gameState !== 'PAUSED') return;
    pauseOverlay.classList.add('hidden');
    gameState = 'PLAYING';
    window.SoundFX.startMusic();
    if (sirenOn) window.SoundFX.startSiren();
    bannerEl.textContent = hasPatient
      ? 'Patient aboard! Rush to the Hospital!'
      : `Level ${currentLevel + 1}: ${LEVELS[currentLevel].name} — ${LEVELS[currentLevel].mission}`;
  }

  resumeBtn.addEventListener('click', () => {
    window.SoundFX.playClick();
    resumeGame();
  });

  pauseRestartBtn.addEventListener('click', () => {
    window.SoundFX.ensureContext();
    window.SoundFX.playClick();
    pauseOverlay.classList.add('hidden');
    startLevel(currentLevel, false);
    window.SoundFX.startMusic();
    gameState = 'PLAYING';
  });

  pauseMenuBtn.addEventListener('click', () => {
    window.SoundFX.playClick();
    window.SoundFX.stopSiren();
    window.SoundFX.stopMusic();
    window.SoundFX.stopEngine();
    pauseOverlay.classList.add('hidden');
    gameState = 'MAIN_MENU';
    showMenuPanel(mainMenuPanel);
    startOverlay.classList.remove('hidden');
  });

  nextLevelBtn.addEventListener('click', () => {
    window.SoundFX.ensureContext();
    window.SoundFX.playClick();
    gameOverOverlay.classList.add('hidden');
    startLevel(currentLevel + 1, true);
    window.SoundFX.startMusic();
    gameState = 'PLAYING';
  });

  restartBtn.addEventListener('click', () => {
    window.SoundFX.ensureContext();
    window.SoundFX.playClick();
    gameOverOverlay.classList.add('hidden');
    const targetLevel = gameState === 'VICTORY' ? 0 : currentLevel;
    startLevel(targetLevel, false);
    window.SoundFX.startMusic();
    gameState = 'PLAYING';
  });

  gameOverMenuBtn.addEventListener('click', () => {
    window.SoundFX.playClick();
    gameOverOverlay.classList.add('hidden');
    gameState = 'MAIN_MENU';
    showMenuPanel(mainMenuPanel);
    startOverlay.classList.remove('hidden');
  });

  // Initial render
  loadProgress();
  renderLevelSelect();
  startLevel(0, false);
  requestAnimationFrame(loop);
})();
