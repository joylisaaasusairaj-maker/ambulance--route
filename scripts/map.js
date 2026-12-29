// City grid map, roads, buildings, hospital, and patient spawn points
window.CityMap = (() => {
  const WIDTH = 960;
  const HEIGHT = 600;

  // Road centerlines (3 horizontal, 4 vertical)
  const H_ROADS = [110, 300, 490];
  const V_ROADS = [130, 360, 600, 830];
  const ROAD_WIDTH = 76;

  const HOSPITAL = { x: 830, y: 110, radius: 40 };

  const BUILDINGS = [
    { x: 185, y: 165, w: 120, h: 80, color: '#334155' },
    { x: 415, y: 165, w: 130, h: 80, color: '#475569' },
    { x: 655, y: 165, w: 120, h: 80, color: '#334155' },
    { x: 185, y: 355, w: 120, h: 80, color: '#1e3a5f' },
    { x: 415, y: 355, w: 130, h: 80, color: '#334155' },
    { x: 655, y: 355, w: 120, h: 80, color: '#475569' },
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

  function draw(ctx, hospitalSprite, patientSprite, patient, hasPatient, pulseTime) {
    // Grass / city base
    ctx.fillStyle = '#14261c';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Roads
    ctx.fillStyle = '#1f2937';
    for (const ry of H_ROADS) {
      ctx.fillRect(0, ry - ROAD_WIDTH / 2, WIDTH, ROAD_WIDTH);
    }
    for (const rx of V_ROADS) {
      ctx.fillRect(rx - ROAD_WIDTH / 2, 0, ROAD_WIDTH, HEIGHT);
    }

    // Dashed lane dividers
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

    // City blocks / buildings
    for (const b of BUILDINGS) {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(b.x + 6, b.y + 6, b.w, b.h);
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
    }

    // Hospital drop-off zone
    const pulse = 0.5 + 0.5 * Math.sin(pulseTime * 5);
    if (hasPatient) {
      ctx.beginPath();
      ctx.arc(HOSPITAL.x, HOSPITAL.y, 44 + pulse * 8, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(34, 197, 94, ${0.4 + pulse * 0.5})`;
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
    randomPickupZone,
    draw,
  };
})();
