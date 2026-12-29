// Lane-based traffic system with cars, buses, and trucks
window.TrafficManager = (() => {
  const vehicles = [];

  const VEHICLE_TYPES = [
    { type: 'sedan', w: 28, h: 48, speedFactor: 1.1 },
    { type: 'taxi', w: 28, h: 48, speedFactor: 1.15 },
    { type: 'bus', w: 30, h: 66, speedFactor: 0.85 },
    { type: 'truck', w: 32, h: 72, speedFactor: 0.72 },
  ];

  function pickVehicleSpec() {
    const r = Math.random();
    if (r < 0.35) return VEHICLE_TYPES[0];
    if (r < 0.65) return VEHICLE_TYPES[1];
    if (r < 0.85) return VEHICLE_TYPES[2];
    return VEHICLE_TYPES[3];
  }

  function spawnInitial(speedMultiplier = 1, extraCars = 0) {
    vehicles.length = 0;
    const hRoads = window.CityMap.H_ROADS;
    const vRoads = window.CityMap.V_ROADS;

    // Horizontal lanes
    hRoads.forEach((ry, idx) => {
      const dir = idx % 2 === 0 ? 1 : -1;
      const laneOffset = dir * 19;
      const count = 1 + (extraCars > idx ? 1 : 0);
      for (let c = 0; c < count; c++) {
        const spec = pickVehicleSpec();
        vehicles.push({
          x: (idx * 280 + c * 420 + 120) % window.CityMap.WIDTH,
          y: ry + laneOffset,
          vx: dir * (95 + idx * 12) * spec.speedFactor * speedMultiplier,
          vy: 0,
          angle: dir === 1 ? Math.PI / 2 : -Math.PI / 2,
          type: spec.type,
          w: spec.w,
          h: spec.h,
        });
      }
    });

    // Vertical lanes
    vRoads.forEach((rx, idx) => {
      const dir = idx % 2 === 0 ? 1 : -1;
      const laneOffset = -dir * 19;
      const spec = pickVehicleSpec();
      vehicles.push({
        x: rx + laneOffset,
        y: (idx * 170 + 80) % window.CityMap.HEIGHT,
        vx: 0,
        vy: dir * (90 + (idx % 2) * 18) * spec.speedFactor * speedMultiplier,
        angle: dir === 1 ? Math.PI : 0,
        type: spec.type,
        w: spec.w,
        h: spec.h,
      });
    });
  }

  function update(dt, ambulance, sirenOn) {
    const W = window.CityMap.WIDTH;
    const H = window.CityMap.HEIGHT;

    for (const v of vehicles) {
      const dist = Math.hypot(v.x - ambulance.x, v.y - ambulance.y);
      const yieldFactor = sirenOn && dist < 170 ? 0.25 : 1;

      v.x += v.vx * yieldFactor * dt;
      v.y += v.vy * yieldFactor * dt;

      if (v.x > W + 50) v.x = -50;
      if (v.x < -50) v.x = W + 50;
      if (v.y > H + 50) v.y = -50;
      if (v.y < -50) v.y = H + 50;
    }
  }

  function draw(ctx, sprites) {
    for (const v of vehicles) {
      const sprite = sprites[v.type];
      ctx.save();
      ctx.translate(v.x, v.y);
      ctx.rotate(v.angle);
      if (sprite && sprite.complete) {
        ctx.drawImage(sprite, -v.w / 2, -v.h / 2, v.w, v.h);
      } else {
        ctx.fillStyle = v.type === 'bus' ? '#f97316' : v.type === 'truck' ? '#94a3b8' : '#3b82f6';
        ctx.fillRect(-v.w / 2, -v.h / 2, v.w, v.h);
      }
      ctx.restore();
    }
  }

  function checkCollision(ambulance) {
    for (const v of vehicles) {
      const hitRadius = v.type === 'bus' || v.type === 'truck' ? 34 : 28;
      const dist = Math.hypot(v.x - ambulance.x, v.y - ambulance.y);
      if (dist < hitRadius) {
        return v;
      }
    }
    return null;
  }

  return {
    spawnInitial,
    update,
    draw,
    checkCollision,
  };
})();
