(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  const scoreEl = document.getElementById('scoreValue');
  const savedEl = document.getElementById('savedValue');
  const timerEl = document.getElementById('timerValue');
  const hullEl = document.getElementById('hullValue');
  const bannerEl = document.getElementById('statusBanner');

  const sirenBtn = document.getElementById('sirenBtn');
  const muteBtn = document.getElementById('muteBtn');
  const startBtn = document.getElementById('startBtn');
  const restartBtn = document.getElementById('restartBtn');
  const startOverlay = document.getElementById('startOverlay');
  const gameOverOverlay = document.getElementById('gameOverOverlay');
  const gameOverTitle = document.getElementById('gameOverTitle');
  const gameOverSummary = document.getElementById('gameOverSummary');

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
    hospital: loadSprite('assets/sprites/hospital.svg'),
    patient: loadSprite('assets/sprites/patient.svg'),
  };

  const keys = new Set();
  let running = false;
  let paused = false;
  let lastTime = 0;
  let elapsed = 0;

  let score = 0;
  let saved = 0;
  let timeLeft = 90;
  let hull = 100;
  let sirenOn = false;
  let hasPatient = false;
  let patient = null;
  let hitCooldown = 0;

  const ambulance = {
    x: 130,
    y: 490,
    angle: 0,
    speed: 0,
    maxSpeed: 245,
    accel: 420,
    friction: 260,
    turnSpeed: 3.4,
  };

  function resetGame() {
    score = 0;
    saved = 0;
    timeLeft = 90;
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
    window.TrafficManager.spawnInitial();
    updateHUD();
    bannerEl.textContent = 'Objective: Pick up the patient!';
  }

  function updateHUD() {
    scoreEl.textContent = String(score);
    savedEl.textContent = String(saved);
    timerEl.textContent = `${Math.max(0, Math.ceil(timeLeft))}s`;
    hullEl.textContent = `${Math.max(0, Math.round(hull))}%`;
  }

  function toggleSiren() {
    if (!running || paused) return;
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
    if (next && sirenOn) {
      sirenOn = false;
      sirenBtn.classList.remove('active');
      sirenBtn.textContent = 'Siren: OFF';
    }
  }

  function endGame(reason) {
    running = false;
    window.SoundFX.stopSiren();
    gameOverTitle.textContent = reason === 'hull' ? 'Ambulance Disabled' : 'Shift Complete';
    gameOverSummary.textContent = `You saved ${saved} patient${saved === 1 ? '' : 's'} and scored ${score} points.`;
    gameOverOverlay.classList.remove('hidden');
  }

  function update(dt) {
    if (!running || paused) return;

    elapsed += dt;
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

    const onRoad = window.CityMap.isOnRoad(ambulance.x, ambulance.y);
    const effectiveMax = onRoad ? ambulance.maxSpeed : ambulance.maxSpeed * 0.55;
    ambulance.speed = Math.max(-effectiveMax * 0.5, Math.min(effectiveMax, ambulance.speed));

    if (Math.abs(ambulance.speed) > 12) {
      const dir = ambulance.speed >= 0 ? 1 : -1;
      if (left) ambulance.angle -= ambulance.turnSpeed * dir * dt;
      if (right) ambulance.angle += ambulance.turnSpeed * dir * dt;
    }

    // Angle 0 points UP (-y)
    ambulance.x += Math.sin(ambulance.angle) * ambulance.speed * dt;
    ambulance.y -= Math.cos(ambulance.angle) * ambulance.speed * dt;

    // Keep inside canvas
    ambulance.x = Math.max(24, Math.min(window.CityMap.WIDTH - 24, ambulance.x));
    ambulance.y = Math.max(24, Math.min(window.CityMap.HEIGHT - 24, ambulance.y));

    window.TrafficManager.update(dt, ambulance, sirenOn);

    // Collision check
    if (hitCooldown <= 0) {
      const hitCar = window.TrafficManager.checkCollision(ambulance);
      if (hitCar) {
        hitCooldown = 0.8;
        hull -= 20;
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
        bannerEl.textContent = 'Patient aboard! Rush to the Hospital!';
      }
    }

    // Hospital delivery
    if (hasPatient) {
      const h = window.CityMap.HOSPITAL;
      const dist = Math.hypot(ambulance.x - h.x, ambulance.y - h.y);
      if (dist < 46) {
        hasPatient = false;
        saved += 1;
        score += 150;
        timeLeft = Math.min(120, timeLeft + 15);
        hull = Math.min(100, hull + 10);
        patient = window.CityMap.randomPickupZone(ambulance.x, ambulance.y);
        window.SoundFX.playDeliver();
        bannerEl.textContent = 'Patient delivered! +15s! Next pickup!';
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
    if (dist < 60) return;

    const angle = Math.atan2(dy, dx);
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

  function render() {
    window.CityMap.draw(
      ctx,
      sprites.hospital,
      sprites.patient,
      patient,
      hasPatient,
      elapsed
    );

    window.TrafficManager.draw(ctx, sprites.sedan, sprites.taxi);

    // Draw ambulance
    ctx.save();
    ctx.translate(ambulance.x, ambulance.y);
    ctx.rotate(ambulance.angle);
    if (hitCooldown > 0 && Math.floor(elapsed * 16) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }
    if (sprites.ambulance.complete) {
      ctx.drawImage(sprites.ambulance, -18, -31, 36, 62);
    } else {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-16, -28, 32, 56);
    }

    // Flashing siren glow
    if (sirenOn) {
      const flash = Math.floor(elapsed * 10) % 2 === 0;
      ctx.fillStyle = flash ? 'rgba(59, 130, 246, 0.55)' : 'rgba(239, 68, 68, 0.55)';
      ctx.beginPath();
      ctx.arc(0, -4, 24, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    drawDirectionArrow();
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
    } else if (e.code === 'KeyP' && !e.repeat && running) {
      paused = !paused;
      bannerEl.textContent = paused
        ? 'PAUSED — Press P to resume'
        : hasPatient
          ? 'Patient aboard! Rush to the Hospital!'
          : 'Objective: Pick up the patient!';
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  sirenBtn.addEventListener('click', toggleSiren);
  muteBtn.addEventListener('click', toggleMute);

  startBtn.addEventListener('click', () => {
    window.SoundFX.ensureContext();
    startOverlay.classList.add('hidden');
    resetGame();
    running = true;
  });

  restartBtn.addEventListener('click', () => {
    window.SoundFX.ensureContext();
    gameOverOverlay.classList.add('hidden');
    resetGame();
    running = true;
  });

  // Initial render
  resetGame();
  requestAnimationFrame(loop);
})();
