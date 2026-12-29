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

  function spawnInitial(speedMultiplier = 1, extraCars = 0, ambulance = { x: 130, y: 490 }) {
    vehicles.length = 0;
    const hRoads = window.CityMap.H_ROADS;
    const vRoads = window.CityMap.V_ROADS;

    function isSafeFromAmbulance(x, y) {
      return Math.hypot(x - ambulance.x, y - ambulance.y) > 120;
    }

    // Horizontal lanes
    hRoads.forEach((ry, idx) => {
      const dir = idx % 2 === 0 ? 1 : -1;
      const laneOffset = dir * 19;
      const count = 1 + (extraCars > idx ? 1 : 0);
      for (let c = 0; c < count; c++) {
        const spec = pickVehicleSpec();
        let x = (idx * 280 + c * 420 + 120) % window.CityMap.WIDTH;
        const y = ry + laneOffset;
        if (!isSafeFromAmbulance(x, y)) {
          x = (x + 260) % window.CityMap.WIDTH;
        }
        vehicles.push({
          x,
          y,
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
      const x = rx + laneOffset;
      let y = (idx * 170 + 80) % window.CityMap.HEIGHT;
      if (!isSafeFromAmbulance(x, y)) {
        y = (y + 200) % window.CityMap.HEIGHT;
      }
      vehicles.push({
        x,
        y,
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

  // Pre-allocated corner buffers for zero-GC collision checks
  const ambBox = [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }];
  const vBox = [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }];

  function fillCorners(out, x, y, w, h, angle) {
    const hw = w / 2;
    const hh = h / 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    out[0].x = x + (-hw * cos + hh * sin);
    out[0].y = y + (-hw * sin - hh * cos);
    out[1].x = x + (hw * cos + hh * sin);
    out[1].y = y + (hw * sin - hh * cos);
    out[2].x = x + (hw * cos - hh * sin);
    out[2].y = y + (hw * sin + hh * cos);
    out[3].x = x + (-hw * cos - hh * sin);
    out[3].y = y + (-hw * sin + hh * cos);
  }

  function polygonsOverlap(a, b) {
    for (const poly of [a, b]) {
      for (let i = 0; i < poly.length; i++) {
        const p1 = poly[i];
        const p2 = poly[(i + 1) % poly.length];
        const axisX = -(p2.y - p1.y);
        const axisY = p2.x - p1.x;

        let minA = Infinity, maxA = -Infinity;
        for (const p of a) {
          const proj = p.x * axisX + p.y * axisY;
          if (proj < minA) minA = proj;
          if (proj > maxA) maxA = proj;
        }

        let minB = Infinity, maxB = -Infinity;
        for (const p of b) {
          const proj = p.x * axisX + p.y * axisY;
          if (proj < minB) minB = proj;
          if (proj > maxB) maxB = proj;
        }

        if (maxA < minB || maxB < minA) return false;
      }
    }
    return true;
  }

  function checkCollision(ambulance) {
    fillCorners(ambBox, ambulance.x, ambulance.y, 30, 56, ambulance.angle);
    for (const v of vehicles) {
      // Quick broad-phase check before exact OBB SAT test
      if (Math.hypot(v.x - ambulance.x, v.y - ambulance.y) > 75) continue;
      fillCorners(vBox, v.x, v.y, v.w - 4, v.h - 4, v.angle);
      if (polygonsOverlap(ambBox, vBox)) {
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
