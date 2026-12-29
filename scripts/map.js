// City grid map: multi-lane roads, road markings, intersections, buildings, trees, and roadside objects
window.CityMap = (() => {
  const WIDTH = 960;
  const HEIGHT = 600;

  // Road centerlines (3 horizontal, 4 vertical)
  const H_ROADS = [110, 300, 490];
  const V_ROADS = [130, 360, 600, 830];
  const ROAD_WIDTH = 80;

  const HOSPITAL = { x: 830, y: 110, radius: 40 };

  const BUILDINGS = [
    { x: 185, y: 165, w: 120, h: 80, color: '#334155', roof: '#475569' },
    { x: 415, y: 165, w: 130, h: 80, color: '#1e3a5f', roof: '#2b4c7e' },
    { x: 655, y: 165, w: 120, h: 80, color: '#334155', roof: '#475569' },
    { x: 185, y: 355, w: 120, h: 80, color: '#3b2f4a', roof: '#524266' },
    { x: 415, y: 355, w: 130, h: 80, color: '#334155', roof: '#475569' },
    { x: 655, y: 355, w: 120, h: 80, color: '#1e3a5f', roof: '#2b4c7e' },
  ];

  const TREES = [
    { x: 55, y: 180, r: 16 },
    { x: 55, y: 235, r: 14 },
    { x: 55, y: 380, r: 16 },
    { x: 55, y: 425, r: 13 },
    { x: 905, y: 205, r: 15 },
    { x: 905, y: 395, r: 16 },
    { x: 245, y: 38, r: 14 },
    { x: 480, y: 38, r: 15 },
    { x: 715, y: 38, r: 14 },
    { x: 245, y: 562, r: 15 },
    { x: 480, y: 562, r: 14 },
    { x: 715, y: 562, r: 15 },
  ];

  const PICKUP_ZONES = [
    { x: 130, y: 110 },
    { x: 360, y: 110 },
    { x: 600, y: 110 },
    { x: 130, y: 300 },
    { x: 360, y: 300 },
    { x: 600, y: 300 },
    { x: 830, y: 300 },
    { x: 130, y: 490 },
    { x: 360, y: 490 },
    { x: 600, y: 490 },
    { x: 830, y: 490 },
  ];

  const ROAD_OBSTACLES = [
    { x: 245, y: 110, w: 34, h: 18, minLevel: 1 },
    { x: 480, y: 300, w: 34, h: 18, minLevel: 1 },
    { x: 600, y: 395, w: 18, h: 34, minLevel: 1 },
    // Level 3+ narrow road section & unexpected intersection obstacles
    { x: 360, y: 205, w: 22, h: 36, minLevel: 2 },
    { x: 715, y: 490, w: 36, h: 20, minLevel: 2 },
    { x: 130, y: 395, w: 22, h: 36, minLevel: 2 },
  ];

  function checkObstacleCollision(ambulance, levelIndex) {
    if (levelIndex < 1) return null;
    for (const obs of ROAD_OBSTACLES) {
      if (levelIndex < obs.minLevel) continue;
      if (
        Math.abs(ambulance.x - obs.x) < obs.w / 2 + 14 &&
        Math.abs(ambulance.y - obs.y) < obs.h / 2 + 14
      ) {
        return obs;
      }
    }
    return null;
  }

  function isOnRoad(x, y, margin = 14) {
    const half = ROAD_WIDTH / 2 - margin;
    for (const ry of H_ROADS) {
      if (Math.abs(y - ry) <= half) return true;
    }
    for (const rx of V_ROADS) {
      if (Math.abs(x - rx) <= half) return true;
    }
    return false;
  }

  function randomPickupZone(excludeX, excludeY) {
    const candidates = PICKUP_ZONES.filter(
      (z) => Math.hypot(z.x - excludeX, z.y - excludeY) > 160
    );
    return candidates[Math.floor(Math.random() * candidates.length)] || PICKUP_ZONES[0];
  }

  function drawCrosswalks(ctx) {
    ctx.fillStyle = 'rgba(248, 250, 252, 0.42)';
    const half = ROAD_WIDTH / 2;
    for (const rx of V_ROADS) {
      for (const ry of H_ROADS) {
        for (let i = -24; i <= 24; i += 12) {
          ctx.fillRect(rx + i - 3, ry - half - 8, 6, 6);
          ctx.fillRect(rx + i - 3, ry + half + 2, 6, 6);
          ctx.fillRect(rx - half - 8, ry + i - 3, 6, 6);
          ctx.fillRect(rx + half + 2, ry + i - 3, 6, 6);
        }
      }
    }
  }

  function drawScrollingRoadside(ctx, pulseTime, isNight) {
    // Subtle scrolling streetlamp / bollard markers along road edges for speed sensation
    const offset = (pulseTime * 45) % 80;
    ctx.fillStyle = isNight ? 'rgba(250, 204, 21, 0.55)' : 'rgba(148, 163, 184, 0.45)';
    for (const ry of H_ROADS) {
      for (let x = -offset; x < WIDTH; x += 80) {
        ctx.fillRect(x, ry - ROAD_WIDTH / 2 - 4, 6, 3);
        ctx.fillRect(x + 40, ry + ROAD_WIDTH / 2 + 1, 6, 3);
      }
    }
  }

  function draw(ctx, hospitalSprite, patientSprite, patient, hasPatient, pulseTime, isNight, levelIndex = 0) {
    // City grass / park base
    ctx.fillStyle = isNight ? '#0a1612' : '#14261c';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Sidewalks / curbs around roads
    ctx.fillStyle = isNight ? '#1e293b' : '#334155';
    for (const ry of H_ROADS) {
      ctx.fillRect(0, ry - ROAD_WIDTH / 2 - 6, WIDTH, ROAD_WIDTH + 12);
    }
    for (const rx of V_ROADS) {
      ctx.fillRect(rx - ROAD_WIDTH / 2 - 6, 0, ROAD_WIDTH + 12, HEIGHT);
    }

    // Asphalt roads
    ctx.fillStyle = '#1f2937';
    for (const ry of H_ROADS) {
      ctx.fillRect(0, ry - ROAD_WIDTH / 2, WIDTH, ROAD_WIDTH);
    }
    for (const rx of V_ROADS) {
      ctx.fillRect(rx - ROAD_WIDTH / 2, 0, ROAD_WIDTH, HEIGHT);
    }

    // Crosswalks at intersections
    drawCrosswalks(ctx);

    // Scrolling roadside markers
    drawScrollingRoadside(ctx, pulseTime, isNight);

    // Roadwork barriers / obstacles (Level 2+)
    if (levelIndex >= 1) {
      for (const obs of ROAD_OBSTACLES) {
        if (levelIndex < obs.minLevel) continue;
        ctx.fillStyle = '#ea580c';
        ctx.fillRect(obs.x - obs.w / 2, obs.y - obs.h / 2, obs.w, obs.h);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(obs.x - obs.w / 2 + 4, obs.y - obs.h / 2 + 3, obs.w - 8, 4);
      }
    }

    // Dashed yellow centerlines
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.setLineDash([16, 16]);
    for (const ry of H_ROADS) {
      ctx.beginPath();
      ctx.moveTo(0, ry);
      ctx.lineTo(WIDTH, ry);
      ctx.stroke();
    }
    for (const rx of V_ROADS) {
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx, HEIGHT);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // City blocks / buildings with rooftops & vents
    for (const b of BUILDINGS) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(b.x + 6, b.y + 6, b.w, b.h);
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = b.roof;
      ctx.fillRect(b.x + 10, b.y + 10, b.w - 20, b.h - 20);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(b.x + 20, b.y + 20, 18, 12);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
    }

    // Trees
    for (const t of TREES) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.arc(t.x + 3, t.y + 3, t.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isNight ? '#14532d' : '#166534';
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isNight ? '#166534' : '#22c55e';
      ctx.beginPath();
      ctx.arc(t.x - 3, t.y - 3, t.r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hospital drop-off zone
    const pulse = 0.5 + 0.5 * Math.sin(pulseTime * 5);
    if (hasPatient) {
      ctx.beginPath();
      ctx.arc(HOSPITAL.x, HOSPITAL.y, 44 + pulse * 8, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(34, 197, 94, ${0.45 + pulse * 0.5})`;
      ctx.lineWidth = 4;
      ctx.stroke();
    }

    if (hospitalSprite.complete) {
      ctx.drawImage(hospitalSprite, HOSPITAL.x - 28, HOSPITAL.y - 28, 56, 56);
    }

    // Patient pickup marker
    if (!hasPatient && patient) {
      ctx.beginPath();
      ctx.arc(patient.x, patient.y, 26 + pulse * 7, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(239, 68, 68, ${0.45 + pulse * 0.5})`;
      ctx.lineWidth = 3;
      ctx.stroke();

      if (patientSprite.complete) {
        ctx.drawImage(patientSprite, patient.x - 18, patient.y - 18, 36, 36);
      }
    }
  }

  return {
    WIDTH,
    HEIGHT,
    H_ROADS,
    V_ROADS,
    ROAD_WIDTH,
    HOSPITAL,
    isOnRoad,
    checkObstacleCollision,
    randomPickupZone,
    draw,
  };
})();
