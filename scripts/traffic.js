// Civilian traffic vehicles that yield when the ambulance siren is active
window.TrafficManager = (() => {
  const cars = [];

  function spawnInitial(speedMultiplier = 1, extraCars = 0) {
    cars.length = 0;
    const hRoads = window.CityMap.H_ROADS;
    const vRoads = window.CityMap.V_ROADS;

    // Horizontal traffic
    hRoads.forEach((ry, idx) => {
      const dir = idx % 2 === 0 ? 1 : -1;
      const laneOffset = dir * 19;
      const count = 1 + (extraCars > idx ? 1 : 0);
      for (let c = 0; c < count; c++) {
        cars.push({
          x: (idx * 280 + c * 420 + 120) % window.CityMap.WIDTH,
          y: ry + laneOffset,
          vx: dir * (95 + idx * 15) * speedMultiplier,
          vy: 0,
          angle: dir === 1 ? Math.PI / 2 : -Math.PI / 2,
          type: (idx + c) % 2 === 0 ? 'sedan' : 'taxi',
          w: 28,
          h: 48,
        });
      }
    });

    // Vertical traffic
    vRoads.forEach((rx, idx) => {
      const dir = idx % 2 === 0 ? 1 : -1;
      const laneOffset = -dir * 19;
      cars.push({
        x: rx + laneOffset,
        y: (idx * 170 + 80) % window.CityMap.HEIGHT,
        vx: 0,
        vy: dir * (90 + (idx % 2) * 20) * speedMultiplier,
        angle: dir === 1 ? Math.PI : 0,
        type: idx % 2 === 0 ? 'taxi' : 'sedan',
        w: 28,
        h: 48,
      });
    });
  }

  function update(dt, ambulance, sirenOn) {
    const W = window.CityMap.WIDTH;
    const H = window.CityMap.HEIGHT;

    for (const car of cars) {
      const dist = Math.hypot(car.x - ambulance.x, car.y - ambulance.y);
      const speedFactor = sirenOn && dist < 170 ? 0.25 : 1;

      car.x += car.vx * speedFactor * dt;
      car.y += car.vy * speedFactor * dt;

      if (car.x > W + 40) car.x = -40;
      if (car.x < -40) car.x = W + 40;
      if (car.y > H + 40) car.y = -40;
      if (car.y < -40) car.y = H + 40;
    }
  }

  function draw(ctx, sedanSprite, taxiSprite) {
    for (const car of cars) {
      const sprite = car.type === 'taxi' ? taxiSprite : sedanSprite;
      ctx.save();
      ctx.translate(car.x, car.y);
      ctx.rotate(car.angle);
      if (sprite.complete) {
        ctx.drawImage(sprite, -car.w / 2, -car.h / 2, car.w, car.h);
      } else {
        ctx.fillStyle = car.type === 'taxi' ? '#eab308' : '#3b82f6';
        ctx.fillRect(-car.w / 2, -car.h / 2, car.w, car.h);
      }
      ctx.restore();
    }
  }

  function checkCollision(ambulance) {
    for (const car of cars) {
      const dist = Math.hypot(car.x - ambulance.x, car.y - ambulance.y);
      if (dist < 28) {
        return car;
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
