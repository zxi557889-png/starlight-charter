// Starlight Charter — the renderer: everything the player sees, drawn in
// code. Layered parallax starfields, nebula glows, stars with coronas,
// planets that read as places (bands, craters, ice caps, rings), a ship you
// know at a glance, and an interface that fits the fiction: a top bar for
// fuel, hull, ore, credits and the clock, a side panel for the charter log.

import { DOCK_RANGE, MISSION_SECONDS, ORE_GOAL, SCAN_RANGE, STATION, SYSTEMS, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { createRandom, range, rangeInt } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Planet palettes by kind: base, dark, light and accent, so each kind of
 *  world reads as a different place in one frame. */
const PALETTES = {
  ore: { base: '#b56a3c', dark: '#6e3d20', light: '#e09a5f', accent: '#ffd76a' },
  ice: { base: '#9fd8f0', dark: '#5a93b8', light: '#e8f7ff', accent: '#ffffff' },
  salvage: { base: '#8a8f98', dark: '#4c5158', light: '#c7ccd4', accent: '#ff9d5c' },
  relic: { base: '#7a5fd0', dark: '#46348a', light: '#b39df5', accent: '#ffe9a8' },
};

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let width = 0;
  let height = 0;
  let scale = 1;
  // The background starfield is fixed to the chart, built once per seed.
  const starfield = buildStarfield(createRandom(20261204));

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    width = Math.max(320, Math.floor(rect.width));
    height = Math.max(240, Math.floor(rect.height));
    canvas.width = Math.floor(width * ratio);
    canvas.height = Math.floor(height * ratio);
    scale = ratio;
  }

  function buildStarfield(random) {
    const layers = [];
    for (const layer of [
      { count: 260, size: 1.1 },
      { count: 170, size: 1.7 },
      { count: 90, size: 2.4 },
    ]) {
      const stars = [];
      for (let index = 0; index < layer.count; index += 1) {
        stars.push({
          x: random() * WORLD_WIDTH,
          y: random() * WORLD_HEIGHT,
          size: range(random, 0.5, layer.size),
          twinkle: range(random, 0, Math.PI * 2),
          tint: rangeInt(random, 0, 2),
        });
      }
      layers.push(stars);
    }
    return layers;
  }

  /** Camera: follows the ship, clamped to the chart's edges. */
  function cameraFor(state) {
    const viewW = width;
    const viewH = height;
    let x = state.ship.x - viewW / 2;
    let y = state.ship.y - viewH / 2;
    x = Math.max(0, Math.min(WORLD_WIDTH - viewW, x));
    y = Math.max(0, Math.min(WORLD_HEIGHT - viewH, y));
    return { x, y };
  }

  /** Draw one planet: a disc with bands, craters and a lit edge, so each
   *  world looks like a place, not a coloured circle. */
  function drawPlanet(world, camX, camY, time) {
    const palette = PALETTES[world.kind];
    const x = world.x - camX;
    const y = world.y - camY;
    const radius = world.radius;
    const rng = createRandom(world.surfaceSeed);

    // Atmosphere glow.
    const glow = ctx.createRadialGradient(x, y, radius * 0.7, x, y, radius * 1.9);
    glow.addColorStop(0, palette.base + '44');
    glow.addColorStop(1, palette.base + '00');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, radius * 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Body.
    const body = ctx.createRadialGradient(x - radius * 0.35, y - radius * 0.35, radius * 0.1, x, y, radius);
    body.addColorStop(0, palette.light);
    body.addColorStop(0.55, palette.base);
    body.addColorStop(1, palette.dark);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();

    // Surface bands and craters, seeded per world so each one differs.
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.clip();
    for (let index = 0; index < 4; index += 1) {
      const bandY = y - radius + ((index + 0.5) * radius * 2) / 4 + (rng() - 0.5) * 8;
      ctx.strokeStyle = index % 2 === 0 ? palette.dark + '88' : palette.light + '66';
      ctx.lineWidth = 4 + rng() * 7;
      ctx.beginPath();
      ctx.moveTo(x - radius, bandY);
      ctx.bezierCurveTo(x - radius * 0.3, bandY + (rng() - 0.5) * 14, x + radius * 0.3, bandY + (rng() - 0.5) * 14, x + radius, bandY);
      ctx.stroke();
    }
    for (let index = 0; index < 5; index += 1) {
      const craterX = x + (rng() - 0.5) * radius * 1.4;
      const craterY = y + (rng() - 0.5) * radius * 1.4;
      ctx.fillStyle = palette.dark + '55';
      ctx.beginPath();
      ctx.arc(craterX, craterY, 2 + rng() * 5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (world.kind === 'ice') {
      // Ice caps, top and bottom.
      ctx.fillStyle = '#ffffffcc';
      ctx.beginPath();
      ctx.ellipse(x, y - radius * 0.82, radius * 0.55, radius * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x, y + radius * 0.82, radius * 0.45, radius * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (world.kind === 'relic') {
      // A slow, glowing rune ring around a relic world.
      ctx.strokeStyle = '#ffe9a8aa';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(x, y, radius * 1.35, radius * 0.4, Math.sin(time * 0.3) * 0.2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Terminator: the night side.
    ctx.fillStyle = '#00000030';
    ctx.beginPath();
    ctx.arc(x, y, radius, Math.PI * 0.15, Math.PI * 1.15);
    ctx.fill();

    // Name and yield, when scanned; a question mark before that.
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    if (world.scanned) {
      ctx.fillStyle = '#dfe9f5';
      ctx.fillText(world.name, x, y - radius - 26);
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillStyle = world.remaining > 0 ? '#9fd8a8' : '#8a94a6';
      const left = world.kind === 'relic' ? 'relic claimed' : `${Math.ceil(world.remaining)} left`;
      ctx.fillText(left, x, y - radius - 12);
    } else {
      ctx.fillStyle = '#7c8aa0';
      ctx.fillText('? uncharted world', x, y - radius - 12);
    }
  }

  /** Draw one star: a bright core, a corona, and a slow pulse. */
  function drawStar(system, camX, camY, time) {
    const x = system.x - camX;
    const y = system.y - camY;
    const radius = system.starRadius;
    const pulse = 1 + Math.sin(time * 1.4 + system.x * 0.01) * 0.04;
    const corona = ctx.createRadialGradient(x, y, radius * 0.4, x, y, radius * 3.2);
    corona.addColorStop(0, system.starColor + 'cc');
    corona.addColorStop(0.35, system.starColor + '44');
    corona.addColorStop(1, system.starColor + '00');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(x, y, radius * 3.2, 0, Math.PI * 2);
    ctx.fill();
    const core = ctx.createRadialGradient(x - radius * 0.2, y - radius * 0.2, radius * 0.1, x, y, radius * pulse);
    core.addColorStop(0, '#ffffff');
    core.addColorStop(0.5, system.starColor);
    core.addColorStop(1, system.starColor + '88');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(x, y, radius * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = system.charted ? '#ffd76a' : '#cfd8e6';
    ctx.fillText(system.name, x, y - radius - 34);
    if (!system.charted) {
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillStyle = '#8a94a6';
      ctx.fillText('scan the star to chart this system', x, y - radius - 18);
    } else {
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillStyle = '#ffd76a';
      ctx.fillText('✓ CHARTED', x, y - radius - 18);
    }
  }

  /** Draw one asteroid: a tumbling grey polygon with a crater or two. */
  function drawAsteroid(rock, camX, camY) {
    const x = rock.x - camX;
    const y = rock.y - camY;
    const rng = createRandom(rock.seed);
    const points = 8;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rock.angle);
    ctx.beginPath();
    for (let index = 0; index < points; index += 1) {
      const angle = (index / points) * Math.PI * 2;
      const r = rock.radius * (0.72 + rng() * 0.5);
      if (index === 0) ctx.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
      else ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    ctx.closePath();
    ctx.fillStyle = '#6f7680';
    ctx.fill();
    ctx.strokeStyle = '#9aa1ab';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#565d66';
    ctx.beginPath();
    ctx.arc(-rock.radius * 0.25, rock.radius * 0.2, rock.radius * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /** The ship: a dart silhouette with a cockpit, fins and a thrust flame. */
  function drawShip(state, camX, camY, time) {
    const ship = state.ship;
    const x = ship.x - camX;
    const y = ship.y - camY;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ship.angle);
    // Engine flame while thrusting, flickering with the clock (never
    // Math.random: the same moment must always paint the same flame, so the
    // screenshot scenes are reproducible).
    if (ship.thrusting) {
      const flame = 16 + Math.sin(time * 42) * 5 + Math.sin(time * 97) * 3;
      const gradient = ctx.createLinearGradient(-12, 0, -12 - flame, 0);
      gradient.addColorStop(0, '#fff3b0');
      gradient.addColorStop(0.5, '#ff9d3c');
      gradient.addColorStop(1, '#ff5a3c00');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(-12, -6);
      ctx.lineTo(-12 - flame, 0);
      ctx.lineTo(-12, 6);
      ctx.closePath();
      ctx.fill();
    }
    // Hull: a dart with swept fins.
    ctx.fillStyle = '#e8eef7';
    ctx.strokeStyle = '#2c6fb8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-8, -11);
    ctx.lineTo(-14, -17);
    ctx.lineTo(-10, -4);
    ctx.lineTo(-12, 0);
    ctx.lineTo(-10, 4);
    ctx.lineTo(-14, 17);
    ctx.lineTo(-8, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Cockpit.
    ctx.fillStyle = '#57c8ff';
    ctx.beginPath();
    ctx.arc(8, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Waypoint marker.
    if (state.waypoint) {
      const wx = state.waypoint.x - camX;
      const wy = state.waypoint.y - camY;
      ctx.strokeStyle = '#57c8ff';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(wx, wy, 10 + Math.sin(time * 4) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(wx - 14, wy);
      ctx.lineTo(wx + 14, wy);
      ctx.moveTo(wx, wy - 14);
      ctx.lineTo(wx, wy + 14);
      ctx.stroke();
    }
  }

  /** The top bar: fuel, hull, ore, credits, systems charted, mission clock. */
  function drawTopBar(state) {
    const pad = 14;
    const barH = 12;
    ctx.fillStyle = '#0b1220d9';
    ctx.fillRect(0, 0, width, 58);
    ctx.strokeStyle = '#24344d';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 58.5);
    ctx.lineTo(width, 58.5);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText('STARLIGHT CHARTER', pad, 20);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#8a94a6';
    ctx.fillText('chart 5 systems · deliver 40 ore', pad, 40);

    let x = 300;
    const gauge = (label, value, color, text) => {
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.fillStyle = '#8a94a6';
      ctx.fillText(label, x, 16);
      ctx.fillStyle = '#1b2637';
      ctx.fillRect(x, 26, 120, barH);
      ctx.fillStyle = color;
      ctx.fillRect(x, 26, Math.max(0, Math.min(120, (120 * value) / 100)), barH);
      ctx.strokeStyle = '#2c3a52';
      ctx.strokeRect(x + 0.5, 26.5, 120, barH);
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.fillStyle = '#e8eef7';
      ctx.fillText(text, x + 128, 32);
      x += 218;
    };
    gauge('FUEL', state.fuel, state.fuel < 25 ? '#ff5a4e' : '#57c8ff', `${Math.ceil(state.fuel)}`);
    gauge('HULL', state.hull, state.hull < 30 ? '#ff5a4e' : '#7dff9a', `${Math.ceil(state.hull)}`);

    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillStyle = '#e8eef7';
    ctx.fillText(`ORE  ${Math.floor(state.ore)} / ${ORE_GOAL}`, x, 32);
    x += 110;
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(`◈ ${Math.floor(state.credits)} CR`, x, 32);
    x += 110;
    ctx.fillStyle = state.chartedCount >= SYSTEMS.length ? '#7dff9a' : '#e8eef7';
    ctx.fillText(`SYSTEMS  ${state.chartedCount} / ${SYSTEMS.length}`, x, 32);

    const remain = Math.max(0, MISSION_SECONDS - state.time);
    const minutes = Math.floor(remain / 60);
    const seconds = Math.floor(remain % 60);
    ctx.textAlign = 'right';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillStyle = remain < 60 ? '#ff5a4e' : '#e8eef7';
    ctx.fillText(`${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`, width - pad, 32);
    ctx.textAlign = 'left';
  }

  /** The right-hand panel: the charter's objectives and the discovery log. */
  function drawSidePanel(state) {
    const panelW = 268;
    const x = width - panelW - 12;
    const y = 70;
    const panelH = height - y - 12;
    ctx.fillStyle = '#0b1220cc';
    ctx.fillRect(x, y, panelW, panelH);
    ctx.strokeStyle = '#24344d';
    ctx.strokeRect(x + 0.5, y + 0.5, panelW, panelH);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText('CHARTER OBJECTIVES', x + 12, y + 12);
    const objectives = [
      [`Chart all five systems`, state.chartedCount >= SYSTEMS.length],
      [`Deliver ${ORE_GOAL} ore to Meridian`, state.delivered >= ORE_GOAL],
      [`Keep the ship alive`, state.hull > 0],
    ];
    let lineY = y + 34;
    ctx.font = '12px system-ui, sans-serif';
    for (const [text, done] of objectives) {
      ctx.fillStyle = done ? '#7dff9a' : '#dfe9f5';
      ctx.fillText(done ? '✓ ' : '○ ', x + 12, lineY);
      ctx.fillText(text, x + 30, lineY);
      lineY += 20;
    }

    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText('SHIP’S LOG — WHAT WAS FOUND', x + 12, lineY + 8);
    lineY += 30;
    ctx.font = '11.5px system-ui, sans-serif';
    const entries = state.log.slice(-9);
    for (const entry of entries) {
      const wrapped = wrapText(entry, panelW - 24);
      for (const line of wrapped) {
        if (lineY > y + panelH - 18) break;
        ctx.fillStyle = line.startsWith('T+') ? '#c7d3e4' : '#8a94a6';
        ctx.fillText(line, x + 12, lineY);
        lineY += 15;
      }
    }

    // Controls, at the panel's foot.
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#8a94a6';
    const hints = ['W A S D / ←↑→↓ — thrust', 'Click — set course', 'E — scan · F — refuel · C — sell ore', 'P — pause · R — restart'];
    let hintY = y + panelH - 72;
    for (const hint of hints) {
      ctx.fillText(hint, x + 12, hintY);
      hintY += 15;
    }
  }

  /** Word-wrap `text` to `maxWidth` pixels at the current font. */
  function wrapText(text, maxWidth) {
    const words = text.split(' ');
    const lines = [];
    let current = '';
    for (const word of words) {
      const test = current === '' ? word : `${current} ${word}`;
      if (ctx.measureText(test).width > maxWidth && current !== '') {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current !== '') lines.push(current);
    return lines;
  }

  /** The star chart in miniature, bottom-left: systems, station, ship. */
  function drawMinimap(state) {
    const mapW = 190;
    const mapH = 132;
    const x = 14;
    const y = height - mapH - 14;
    const scaleX = mapW / WORLD_WIDTH;
    const scaleY = mapH / WORLD_HEIGHT;
    ctx.fillStyle = '#0b1220cc';
    ctx.fillRect(x, y, mapW, mapH);
    ctx.strokeStyle = '#24344d';
    ctx.strokeRect(x + 0.5, y + 0.5, mapW, mapH);
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.fillStyle = '#8a94a6';
    ctx.fillText('STAR CHART', x + 8, y + 8);
    for (const system of state.systems) {
      ctx.fillStyle = system.charted ? '#ffd76a' : system.starColor;
      ctx.beginPath();
      ctx.arc(x + system.x * scaleX, y + system.y * scaleY, system.charted ? 4 : 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#e8eef7';
    ctx.fillRect(x + STATION.x * scaleX - 3, y + STATION.y * scaleY - 3, 6, 6);
    // Viewport rectangle.
    const cam = cameraFor(state);
    ctx.strokeStyle = '#57c8ff88';
    ctx.strokeRect(x + cam.x * scaleX, y + cam.y * scaleY, width * scaleX, height * scaleY);
    // The ship.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x + state.ship.x * scaleX, y + state.ship.y * scaleY, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  /** A centred overlay screen: title, pause, or the charter's end. */
  function drawOverlay(state, screen, best) {
    const cx = width / 2;
    const cy = height / 2;
    // The overlay dims the world but never hides it: the title and end
    // screens should still read as the game behind the words.
    const dim = screen === SCREEN_TITLE ? 0.62 : screen === SCREEN_PAUSED ? 0.6 : 0.72;
    ctx.fillStyle = `rgba(5, 8, 15, ${dim})`;
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (screen === SCREEN_TITLE) {
      ctx.font = '700 44px system-ui, sans-serif';
      ctx.fillStyle = '#ffd76a';
      ctx.fillText('STARLIGHT CHARTER', cx, cy - 110);
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillStyle = '#dfe9f5';
      ctx.fillText('Five systems. One ship. A hold full of ore to bring home.', cx, cy - 66);
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillStyle = '#9fb0c8';
      const lines = [
        'Fly with W A S D or the arrow keys — or click the chart to set a course.',
        'Press E to scan a star and chart its system; fly close to a world to harvest it.',
        'Ore sells at Meridian Station. Ice refines into fuel. Relics pay a bounty.',
        'Chart all five systems and deliver 40 ore before the clock — or the tank — runs out.',
      ];
      let lineY = cy - 26;
      for (const line of lines) {
        ctx.fillText(line, cx, lineY);
        lineY += 24;
      }
      ctx.font = '700 18px system-ui, sans-serif';
      ctx.fillStyle = '#7dff9a';
      ctx.fillText('Press SPACE or click to launch', cx, cy + 96);
      if (best > 0) {
        ctx.font = '13px system-ui, sans-serif';
        ctx.fillStyle = '#8a94a6';
        ctx.fillText(`Best charter so far: ${best}`, cx, cy + 126);
      }
    } else if (screen === SCREEN_PAUSED) {
      ctx.font = '700 36px system-ui, sans-serif';
      ctx.fillStyle = '#e8eef7';
      ctx.fillText('PAUSED', cx, cy - 20);
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillStyle = '#9fb0c8';
      ctx.fillText('Press P or SPACE to keep flying', cx, cy + 18);
    } else if (screen === SCREEN_OVER) {
      const won = state.won;
      ctx.font = '700 40px system-ui, sans-serif';
      ctx.fillStyle = won ? '#7dff9a' : '#ff5a4e';
      ctx.fillText(won ? 'CHARTER COMPLETE' : 'CHARTER LOST', cx, cy - 96);
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillStyle = '#dfe9f5';
      const reason = state.overReason === 'win'
        ? 'All five systems charted. Forty ore delivered. The chart is yours.'
        : state.overReason === 'fuel'
          ? 'Out of fuel, adrift between the stars.'
          : state.overReason === 'hull'
            ? 'The hull gave out in the belt.'
            : 'The mission clock ran out with work undone.';
      ctx.fillText(reason, cx, cy - 56);
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillStyle = '#9fb0c8';
      ctx.fillText(`Systems charted: ${state.chartedCount} / 5   ·   Ore delivered: ${state.delivered} / 40   ·   Credits: ${Math.floor(state.credits)}`, cx, cy - 18);
      ctx.fillText(`Time flown: ${Math.floor(state.time / 60)}:${String(Math.floor(state.time % 60)).padStart(2, '0')}`, cx, cy + 12);
      ctx.font = '700 18px system-ui, sans-serif';
      ctx.fillStyle = '#7dff9a';
      ctx.fillText('Press SPACE or click to fly again', cx, cy + 62);
      if (best > 0) {
        ctx.font = '13px system-ui, sans-serif';
        ctx.fillStyle = '#8a94a6';
        ctx.fillText(`Best charter so far: ${best}`, cx, cy + 92);
      }
    }
    ctx.textAlign = 'left';
  }

  /** Paint one frame: the world through the camera, then the interface. */
  function draw(state, screen, best, time) {
    resize();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = '#05080f';
    ctx.fillRect(0, 0, width, height);
    const cam = cameraFor(state);

    // Nebulae, far behind everything.
    for (const nebula of state.nebulae) {
      const x = nebula.x - cam.x;
      const y = nebula.y - cam.y;
      if (x < -nebula.radius || x > width + nebula.radius || y < -nebula.radius || y > height + nebula.radius) continue;
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, nebula.radius);
      gradient.addColorStop(0, `hsla(${nebula.hue}, 70%, 45%, 0.10)`);
      gradient.addColorStop(1, `hsla(${nebula.hue}, 70%, 45%, 0)`);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(x, y, nebula.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Parallax starfield.
    const tints = ['#ffffff', '#cfe4ff', '#ffe9c4'];
    starfield.forEach((layer, layerIndex) => {
      const parallax = [0.15, 0.35, 0.6][layerIndex];
      for (const star of layer) {
        const x = star.x - cam.x * parallax;
        const y = star.y - cam.y * parallax;
        if (x < -4 || x > width + 4 || y < -4 || y > height + 4) continue;
        const twinkle = 0.55 + 0.45 * Math.sin(time * 1.8 + star.twinkle);
        ctx.globalAlpha = twinkle;
        ctx.fillStyle = tints[star.tint];
        ctx.beginPath();
        ctx.arc(x, y, star.size, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.globalAlpha = 1;

    // Scan rings, expanding from the ship.
    for (const ring of state.scanRings) {
      ctx.strokeStyle = `rgba(87, 200, 255, ${Math.max(0, ring.alpha)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ring.x - cam.x, ring.y - cam.y, ring.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(87, 200, 255, ${Math.max(0, ring.alpha * 0.5)})`;
      ctx.beginPath();
      ctx.arc(ring.x - cam.x, ring.y - cam.y, ring.radius * 0.7, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Meridian Station: a ring dock with spokes and a beacon.
    const stationX = STATION.x - cam.x;
    const stationY = STATION.y - cam.y;
    ctx.save();
    ctx.translate(stationX, stationY);
    ctx.strokeStyle = '#c7ccd4';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, STATION.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#57c8ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, STATION.radius - 12, 0, Math.PI * 2);
    ctx.stroke();
    for (let index = 0; index < 4; index += 1) {
      const angle = (index / 4) * Math.PI * 2 + time * 0.08;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * (STATION.radius - 12), Math.sin(angle) * (STATION.radius - 12));
      ctx.lineTo(Math.cos(angle) * STATION.radius, Math.sin(angle) * STATION.radius);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(0, 0, 5 + Math.sin(time * 3) * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#dfe9f5';
    ctx.fillText('Meridian Station', stationX, stationY - STATION.radius - 26);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#8a94a6';
    ctx.fillText('dock: C sell ore · F refuel', stationX, stationY - STATION.radius - 12);
    // Dock radius hint when the ship is near.
    const stationDistance = Math.hypot(state.ship.x - STATION.x, state.ship.y - STATION.y);
    if (stationDistance < DOCK_RANGE + 120) {
      ctx.strokeStyle = '#57c8ff44';
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(stationX, stationY, DOCK_RANGE, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Systems: stars, then their worlds.
    for (const system of state.systems) {
      drawStar(system, cam.x, cam.y, time);
      for (const world of system.worlds) drawPlanet(world, cam.x, cam.y, time);
    }

    // Asteroids.
    for (const rock of state.asteroids) {
      if (rock.x - cam.x < -40 || rock.x - cam.x > width + 40 || rock.y - cam.y < -40 || rock.y - cam.y > height + 40) continue;
      drawAsteroid(rock, cam.x, cam.y);
    }

    // Discovery flashes.
    for (const flash of state.flashes) {
      const gradient = ctx.createRadialGradient(flash.x - cam.x, flash.y - cam.y, 0, flash.x - cam.x, flash.y - cam.y, flash.radius);
      gradient.addColorStop(0, flash.color + Math.round(flash.alpha * 255).toString(16).padStart(2, '0'));
      gradient.addColorStop(1, flash.color + '00');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(flash.x - cam.x, flash.y - cam.y, flash.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Harvest beam: a tether from the ship to the world it is working.
    if (state.harvestTarget) {
      const target = state.harvestTarget;
      ctx.strokeStyle = '#7dff9a88';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(state.ship.x - cam.x, state.ship.y - cam.y);
      ctx.lineTo(target.x - cam.x, target.y - cam.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7dff9a';
      ctx.fillText('HARVESTING…', (state.ship.x + target.x) / 2 - cam.x, (state.ship.y + target.y) / 2 - cam.y - 8);
    }

    // Scan range hint, faint, around the ship.
    ctx.strokeStyle = '#57c8ff14';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(state.ship.x - cam.x, state.ship.y - cam.y, SCAN_RANGE, 0, Math.PI * 2);
    ctx.stroke();

    drawShip(state, cam.x, cam.y, time);

    // Popups: +credits, CHARTED, DEPLETED.
    ctx.textAlign = 'center';
    for (const popup of state.popups) {
      ctx.globalAlpha = Math.max(0, Math.min(1, popup.life));
      ctx.font = '700 14px system-ui, sans-serif';
      ctx.fillStyle = popup.color;
      ctx.fillText(popup.text, popup.x - cam.x, popup.y - cam.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';

    // Interface, on top of the world.
    drawTopBar(state);
    drawSidePanel(state);
    drawMinimap(state);

    // Low-fuel warning, flashing.
    if (state.fuel < 25 && !state.over && Math.sin(time * 6) > 0) {
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff5a4e';
      ctx.fillText('⚠ LOW FUEL — harvest ice or dock at Meridian', width / 2, 82);
      ctx.textAlign = 'left';
    }

    if (screen !== SCREEN_PLAY) drawOverlay(state, screen, best);
  }

  return { draw, resize };
}
