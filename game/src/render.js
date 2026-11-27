// Everything the eye sees: sky, sea, city, hills, mountains, runways, rings, the aeroplane
// and the instruments. The camera chases the plane and never fights it; the HUD keeps
// altitude, speed, heading, throttle, fuel and damage lit at all times.
import { FIELD, PALETTE, FONT, WORLD } from './config.js';
import { AIRFIELD_A, AIRFIELD_B } from './terrain.js';
import { MISSION_INFO } from './missions.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_DONE = 'done';

/** Feet of world shown vertically; the horizontal span follows the canvas aspect. */
const VIEW_HEIGHT_FT = 2600;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let cameraX = 0;
  let cameraY = 0;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.floor(canvas.clientWidth * ratio);
    canvas.height = Math.floor(canvas.clientHeight * ratio);
    ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  function updateCamera(plane) {
    const viewWidth = VIEW_HEIGHT_FT * (FIELD.width / FIELD.height);
    const targetX = plane.x - viewWidth * 0.34;
    // The plane sits 62% up the frame, so the terrain below it stays in view.
    const targetY = plane.y - VIEW_HEIGHT_FT * 0.62;
    cameraX += (targetX - cameraX) * 0.08;
    cameraY += (Math.max(-150, targetY) - cameraY) * 0.08;
  }

  /** Put the camera exactly on the plane at once (screenshot staging, not live play). */
  function snapCamera(plane) {
    const viewWidth = VIEW_HEIGHT_FT * (FIELD.width / FIELD.height);
    cameraX = plane.x - viewWidth * 0.34;
    cameraY = Math.max(-150, plane.y - VIEW_HEIGHT_FT * 0.62);
  }

  function toScreenX(wx) {
    return ((wx - cameraX) / VIEW_HEIGHT_FT) * FIELD.height;
  }
  function toScreenY(wy) {
    return FIELD.height - ((wy - cameraY) / VIEW_HEIGHT_FT) * FIELD.height;
  }
  function scale() {
    return FIELD.height / VIEW_HEIGHT_FT;
  }

  function drawSky(time) {
    const gradient = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(0.55, PALETTE.skyMid);
    gradient.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun with a soft glow, clear of the HUD panels.
    const sunX = 880;
    const sunY = 150;
    const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 130);
    glow.addColorStop(0, PALETTE.sunGlow);
    glow.addColorStop(1, 'rgba(255, 214, 110, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 140, sunY - 140, 280, 280);
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();
    void time;
  }

  function drawClouds(terrain, time) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (const cloud of terrain.clouds) {
      const drift = ((cloud.x + time * cloud.speed) % WORLD.width + WORLD.width) % WORLD.width;
      const sx = toScreenX(drift);
      const sy = toScreenY(cloud.y);
      const s = scale() * cloud.scale;
      if (sx < -200 || sx > FIELD.width + 200) continue;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 120 * s, 26 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(sx - 70 * s, sy + 8 * s, 70 * s, 20 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(sx + 75 * s, sy + 6 * s, 80 * s, 22 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTerrain(terrain) {
    const s = scale();
    const viewWidth = VIEW_HEIGHT_FT * (FIELD.width / FIELD.height);
    const x0 = Math.max(0, cameraX - 100);
    const x1 = Math.min(WORLD.width, cameraX + viewWidth + 100);
    // Ground body, coloured by zone as the profile rolls by.
    ctx.beginPath();
    ctx.moveTo(toScreenX(x0), FIELD.height);
    for (let wx = x0; wx <= x1; wx += 40) {
      ctx.lineTo(toScreenX(wx), toScreenY(terrain.groundHeight(wx)));
    }
    ctx.lineTo(toScreenX(x1), FIELD.height);
    ctx.closePath();
    ctx.fillStyle = PALETTE.grass;
    ctx.fill();
    // Zone tints: sea, sand, city ground, hills, rock.
    for (let wx = x0; wx <= x1; wx += 40) {
      const zone = terrain.zoneAt(wx);
      if (zone === 'sea') ctx.fillStyle = PALETTE.sea;
      else if (zone === 'sand') ctx.fillStyle = PALETTE.sand;
      else if (zone === 'city') ctx.fillStyle = '#7d8894';
      else if (zone === 'hills') ctx.fillStyle = PALETTE.hill;
      else if (zone === 'mountains') ctx.fillStyle = PALETTE.rock;
      else if (zone === 'airfield') ctx.fillStyle = '#6fa055';
      else ctx.fillStyle = PALETTE.grass;
      const gy = terrain.groundHeight(wx);
      ctx.fillRect(toScreenX(wx), toScreenY(gy), 40 * s + 1, FIELD.height - toScreenY(gy));
    }
    // Sea surface with a moving wave line where the water meets the sky.
    const seaY = toScreenY(0);
    ctx.fillStyle = PALETTE.sea;
    ctx.fillRect(0, seaY, FIELD.width, FIELD.height - seaY);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let sx = 0; sx <= FIELD.width; sx += 24) {
      const wave = Math.sin(sx * 0.03 + performance.now() / 700) * 3;
      if (sx === 0) ctx.moveTo(sx, seaY + wave);
      else ctx.lineTo(sx, seaY + wave);
    }
    ctx.stroke();
    // City buildings with lit windows.
    for (const building of terrain.buildings) {
      const bx = toScreenX(building.x);
      if (bx < -260 || bx > FIELD.width + 60) continue;
      const by = toScreenY(terrain.groundHeight(building.x) + building.height);
      const bw = building.width * s;
      const bh = building.height * s;
      ctx.fillStyle = PALETTE.city;
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#4a5563';
      ctx.fillRect(bx, by, bw, 6);
      if (building.lit) {
        ctx.fillStyle = PALETTE.cityWindow;
        for (let row = 0; row < 3; row += 1) {
          for (let col = 0; col < 4; col += 1) {
            if ((building.x + row * 7 + col * 3) % 5 === 0) {
              ctx.fillRect(bx + 8 + col * (bw / 4.4), by + 14 + row * (bh / 3.4), 7, 9);
            }
          }
        }
      }
    }
  }

  function drawRunway(field, terrain) {
    const s = scale();
    const x = toScreenX(field.x);
    const y = toScreenY(terrain.groundHeight(field.x + field.width / 2));
    const w = field.width * s;
    ctx.fillStyle = PALETTE.runway;
    ctx.fillRect(x, y - 7, w, 14);
    ctx.fillStyle = PALETTE.runwayMark;
    for (let i = 0; i < 10; i += 1) {
      ctx.fillRect(x + (w / 10) * i + w / 20 - 12, y - 2, 24, 4);
    }
    // Threshold bars and edge lights.
    ctx.fillRect(x + 8, y - 6, 26, 12);
    ctx.fillRect(x + w - 34, y - 6, 26, 12);
    const blink = Math.floor(performance.now() / 500) % 2 === 0;
    ctx.fillStyle = blink ? '#7be495' : '#2f9e57';
    for (let i = 0; i <= 8; i += 1) {
      ctx.beginPath();
      ctx.arc(x + (w / 8) * i, y - 10, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(field.name.toUpperCase(), x + w / 2, y - 18);
  }

  function drawRing(ring, active, time) {
    const sx = toScreenX(ring.x);
    const sy = toScreenY(ring.y);
    if (sx < -220 || sx > FIELD.width + 220) return;
    const r = ring.radius * scale();
    const pulse = 1 + Math.sin(time * 3 + ring.index) * 0.04;
    ctx.save();
    ctx.strokeStyle = active ? PALETTE.ring : 'rgba(255,255,255,0.55)';
    ctx.lineWidth = active ? 10 : 6;
    ctx.shadowColor = active ? PALETTE.ringGlow : 'transparent';
    ctx.shadowBlur = active ? 26 : 0;
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * pulse, r * pulse * 1.05, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = active ? PALETTE.ring : 'rgba(255,255,255,0.8)';
    ctx.font = `bold 20px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(String(ring.index + 1), sx, sy - r - 12);
  }

  function drawPlane(plane, time) {
    const sx = toScreenX(plane.x);
    const sy = toScreenY(plane.y);
    // The aeroplane flies close to the camera, so it is drawn at a fixed screen size
    // rather than at world scale: it must read at a glance even on a shrunk contact sheet.
    const s = 0.72;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-plane.pitch);
    const L = 46 * s * 1.6;
    // Tail, fuselage, wing, canopy.
    ctx.fillStyle = PALETTE.planeTrim;
    ctx.beginPath();
    ctx.moveTo(-L * 0.55, -4);
    ctx.lineTo(-L * 0.95, -26 * s);
    ctx.lineTo(-L * 0.8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.planeBody;
    ctx.beginPath();
    ctx.ellipse(0, 0, L * 0.62, 11 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.planeWing;
    ctx.beginPath();
    ctx.ellipse(-L * 0.05, 8 * s, L * 0.34, 7 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#bfe6ff';
    ctx.beginPath();
    ctx.ellipse(L * 0.18, -7 * s, 13 * s, 7 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    // Spinning propeller: a translucent disc and two blurred blades.
    ctx.fillStyle = 'rgba(200, 210, 220, 0.35)';
    ctx.beginPath();
    ctx.ellipse(L * 0.64, 0, 5 * s, 30 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40, 50, 60, 0.7)';
    ctx.lineWidth = 3 * s;
    const blade = (time * 40) % Math.PI;
    ctx.beginPath();
    ctx.moveTo(L * 0.64 - Math.sin(blade) * 28 * s, -Math.cos(blade) * 28 * s);
    ctx.lineTo(L * 0.64 + Math.sin(blade) * 28 * s, Math.cos(blade) * 28 * s);
    ctx.stroke();
    // Navigation lights, blinking.
    const blink = Math.floor(time * 2) % 2 === 0;
    ctx.fillStyle = '#ff5b4d';
    ctx.beginPath();
    ctx.arc(-L * 0.55, -2, blink ? 4 : 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7be495';
    ctx.beginPath();
    ctx.arc(L * 0.5, 2, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawTargetMarker(mission, plane) {
    const target = mission.nextTarget;
    if (!target) return;
    const sx = toScreenX(target.x);
    const sy = toScreenY(target.y);
    if (sx > 60 && sx < FIELD.width - 60 && sy > 80 && sy < FIELD.height - 80) return;
    // Off-screen: an arrow at the frame edge pointing at the target.
    const cx = Math.max(50, Math.min(FIELD.width - 50, sx));
    const cy = Math.max(90, Math.min(FIELD.height - 90, sy));
    const angle = Math.atan2(sy - FIELD.height / 2, sx - FIELD.width * 0.34);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = PALETTE.hudAmber;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-12, -11);
    ctx.lineTo(-12, 11);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    const dist = Math.round(Math.hypot(target.x - plane.x, target.y - plane.y) / 5280 * 10) / 10;
    ctx.fillStyle = PALETTE.hudAmber;
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${dist} mi`, cx, cy + 30);
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawHud(state) {
    const { plane, mission, best } = state;
    const agl = Math.max(0, Math.round(plane.y - state.terrain.groundHeight(plane.x)));
    // Top-left: the primary instruments, lit.
    panel(16, 14, 300, 108);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText('ALT', 30, 38);
    ctx.fillText('SPD', 130, 38);
    ctx.fillText('HDG', 225, 38);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText(`${Math.round(plane.y)}`, 30, 72);
    ctx.fillText(`${Math.round(plane.speedKt)}`, 130, 72);
    ctx.fillText(`${String(Math.round(plane.headingDeg)).padStart(3, '0')}°`, 225, 72);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.fillText('ft', 30, 92);
    ctx.fillText('kt', 130, 92);
    ctx.fillText('V/S', 225, 92);
    ctx.fillStyle = plane.verticalSpeedFps >= 0 ? PALETTE.hudGreen : PALETTE.hudAmber;
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText(`${plane.verticalSpeedFps >= 0 ? '+' : ''}${Math.round(plane.verticalSpeedFps)} ft/s`, 225, 112);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.fillText(`AGL ${agl} ft`, 30, 112);

    // Compass strip across the top centre.
    ctx.save();
    ctx.textAlign = 'center';
    const centreHdg = plane.headingDeg;
    for (let offset = -60; offset <= 60; offset += 15) {
      const hdg = (Math.round((centreHdg + offset) / 15) * 15 + 360) % 360;
      const dx = 640 + ((hdg - centreHdg + 540) % 360 - 180) * 3.2;
      if (dx < 420 || dx > 860) continue;
      ctx.fillStyle = hdg % 90 === 0 ? PALETTE.hudAmber : PALETTE.muted;
      ctx.font = `bold ${hdg % 90 === 0 ? 16 : 13}px ${FONT}`;
      const label = hdg === 0 ? 'N' : hdg === 90 ? 'E' : hdg === 180 ? 'S' : hdg === 270 ? 'W' : String(hdg).padStart(3, '0');
      ctx.fillText(label, dx, 34);
      ctx.fillRect(dx - 1, 42, 2, hdg % 90 === 0 ? 10 : 6);
    }
    ctx.fillStyle = PALETTE.hudAmber;
    ctx.beginPath();
    ctx.moveTo(640, 56);
    ctx.lineTo(634, 46);
    ctx.lineTo(646, 46);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Top-right: mission, objective, score, time.
    panel(964, 14, 300, 108);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.hudAmber;
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText(MISSION_INFO[mission.kind].name.toUpperCase(), 980, 38);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `15px ${FONT}`;
    wrapText(mission.objective, 980, 60, 272, 18);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText('SCORE', 980, 100);
    ctx.fillText('TIME', 1130, 100);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText(String(mission.score), 980, 118);
    ctx.fillText(`${Math.floor(mission.time / 60)}:${String(Math.floor(mission.time % 60)).padStart(2, '0')}`, 1130, 118);
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `13px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText(`BEST ${best}`, 1250, 134);
      ctx.textAlign = 'left';
    }

    // Bottom-left: throttle, fuel, damage bars.
    panel(16, 598, 300, 108);
    bar(30, 618, 272, 14, plane.throttle, PALETTE.hudGreen, 'THR');
    bar(30, 648, 272, 14, plane.fuel / 100, plane.fuel < 25 ? PALETTE.hudRed : PALETTE.hudAmber, 'FUEL');
    bar(30, 678, 272, 14, 1 - plane.damage / 100, plane.damage > 60 ? PALETTE.hudRed : PALETTE.hudGreen, 'HULL');
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText(`${Math.round(plane.throttle * 100)}%`, 292, 631);
    ctx.fillText(`${Math.round(plane.fuel)}%`, 292, 661);
    ctx.fillText(`${Math.round(100 - plane.damage)}%`, 292, 691);

    // Bottom-right: artificial horizon, lit.
    drawArtificialHorizon(plane, 1180, 628, 48);

    // Event line under the compass.
    if (state.eventLine && state.eventAge < 3.5) {
      ctx.fillStyle = PALETTE.hudPanel;
      const w = ctx.measureText(state.eventLine).width + 36;
      ctx.beginPath();
      ctx.roundRect(640 - w / 2, 62, w, 34, 8);
      ctx.fill();
      ctx.fillStyle = PALETTE.hudAmber;
      ctx.font = `bold 17px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(state.eventLine, 640, 85);
      ctx.textAlign = 'left';
    }
  }

  function wrapText(text, x, y, maxWidth, lineHeight) {
    const words = text.split(' ');
    let line = '';
    let cy = y;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, cy);
        line = word;
        cy += lineHeight;
      } else {
        line = test;
      }
    }
    ctx.fillText(line, x, cy);
  }

  function bar(x, y, w, h, fraction, colour, label) {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 6);
    ctx.fill();
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(4, w * Math.max(0, Math.min(1, fraction))), h, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(label, x, y - 4);
  }

  function drawArtificialHorizon(plane, cx, cy, r) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(cx, cy);
    ctx.rotate(-plane.pitch * 0.6);
    ctx.fillStyle = '#3f8fd2';
    ctx.fillRect(-r, -r * 2, r * 2, r * 2);
    ctx.fillStyle = '#7a5a34';
    ctx.fillRect(-r, 0, r * 2, r * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    // Fixed wings marker.
    ctx.fillStyle = PALETTE.hudAmber;
    ctx.fillRect(cx - 16, cy - 2, 12, 4);
    ctx.fillRect(cx + 4, cy - 2, 12, 4);
    ctx.beginPath();
    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('ATTITUDE', cx, cy + r + 16);
    ctx.textAlign = 'left';
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(8, 18, 32, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText('SKYLINE COURIER', 640, 170);
    ctx.fillStyle = PALETTE.hudAmber;
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText('One aeroplane. One island. Three jobs to fly.', 640, 210);
    const kinds = ['ring', 'courier', 'landing'];
    kinds.forEach((kind, index) => {
      const y = 300 + index * 92;
      const selected = state.missionKind === kind;
      ctx.fillStyle = selected ? 'rgba(255, 207, 61, 0.16)' : PALETTE.hudPanel;
      ctx.beginPath();
      ctx.roundRect(340, y - 34, 600, 76, 12);
      ctx.fill();
      if (selected) {
        ctx.strokeStyle = PALETTE.hudAmber;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.fillStyle = PALETTE.hudAmber;
      ctx.font = `bold 20px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(`${index + 1} — ${MISSION_INFO[kind].name}`, 366, y - 6);
      ctx.fillStyle = PALETTE.hudText;
      ctx.font = `15px ${FONT}`;
      ctx.fillText(MISSION_INFO[kind].blurb, 366, y + 20);
    });
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Press 1 / 2 / 3 or M to pick a sortie, then SPACE or click to fly.', 640, 600);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('W / S or ↑ / ↓ pitch  ·  A / D or ← / → throttle  ·  mouse steers, wheel throttles  ·  P pause', 640, 632);
    if (state.best > 0) {
      ctx.fillStyle = PALETTE.hudAmber;
      ctx.font = `bold 16px ${FONT}`;
      ctx.fillText(`BEST SCORE ${state.best}`, 640, 664);
    }
    ctx.textAlign = 'left';
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8, 18, 32, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 44px ${FONT}`;
    ctx.fillText('PAUSED', 640, 330);
    ctx.font = `18px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Press P or Space to keep flying.', 640, 372);
    ctx.textAlign = 'left';
  }

  function drawEnd(state) {
    const { plane, mission } = state;
    ctx.fillStyle = 'rgba(8, 18, 32, 0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    const crashed = plane.crashed;
    ctx.fillStyle = crashed ? PALETTE.hudRed : PALETTE.hudGreen;
    ctx.font = `bold 52px ${FONT}`;
    ctx.fillText(crashed ? 'CRASHED' : 'SORTIE COMPLETE', 640, 240);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `20px ${FONT}`;
    if (crashed) {
      ctx.fillText(plane.crashCause || 'The sortie ended in the ground.', 640, 290);
    } else {
      ctx.fillText(mission.message || 'Well flown.', 640, 290);
    }
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillStyle = PALETTE.hudAmber;
    ctx.fillText(`SCORE ${mission.score}   ·   TIME ${Math.floor(mission.time / 60)}:${String(Math.floor(mission.time % 60)).padStart(2, '0')}   ·   FUEL ${Math.round(plane.fuel)}%`, 640, 350);
    if (mission.landingQuality !== null) {
      ctx.fillStyle = PALETTE.hudText;
      ctx.font = `20px ${FONT}`;
      ctx.fillText(`Landing quality ${mission.landingQuality}%`, 640, 392);
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `17px ${FONT}`;
    ctx.fillText('Press SPACE to fly again, or M to pick another sortie.', 640, 450);
    ctx.textAlign = 'left';
  }

  /** Paint one frame. `state` carries plane, mission, terrain, time and the screen to show. */
  function draw(state, screen) {
    const { plane, terrain, time } = state;
    updateCamera(plane);
    drawSky(time);
    drawClouds(terrain, time);
    drawTerrain(terrain);
    drawRunway(AIRFIELD_A, terrain);
    drawRunway(AIRFIELD_B, terrain);
    if (state.mission.kind === 'ring') {
      terrain.rings.forEach((ring) => {
        if (!ring.passed) drawRing(ring, ring.index === state.mission.ringsPassed, time);
      });
    }
    if (state.mission.kind === 'courier') {
      const target = state.mission.hasParcel ? terrain.delivery : terrain.pickup;
      drawRing(target, true, time);
      ctx.fillStyle = PALETTE.hudText;
      ctx.font = `bold 16px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(state.mission.hasParcel ? 'DELIVER' : 'PICK UP', toScreenX(target.x), toScreenY(target.y) - target.radius * scale() - 34);
      ctx.textAlign = 'left';
    }
    if (state.mission.kind === 'landing') {
      const target = state.mission.nextTarget;
      if (target && !state.mission.done) {
        ctx.save();
        ctx.strokeStyle = PALETTE.ring;
        ctx.setLineDash([10, 8]);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(toScreenX(target.x), toScreenY(target.y), target.radius * scale(), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
    drawPlane(plane, time);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED || screen === SCREEN_OVER || screen === SCREEN_DONE) {
      drawTargetMarker(state.mission, plane);
      drawHud(state);
    }
    if (screen === SCREEN_TITLE) drawTitle(state);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_OVER || screen === SCREEN_DONE) drawEnd(state);
  }

  return { draw, snapCamera };
}
