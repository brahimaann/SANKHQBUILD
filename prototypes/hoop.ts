// The athlete's mini-hoop: 24 seconds on the clock, a power meter on the wall scoreboard that sweeps
// back and forth, and a ball on an analytical parabola (no physics engine). Streak and best by code name.
import * as THREE from 'three';

const KEY = 'hqp-hoop-best';
const BOARD = [['KAYO', 31], ['DRE', 27], ['NIA', 24], ['B.A.', 22], ['SOL', 19]] as [string, number][];

let ac: AudioContext | null = null;
function tone(freq: number, len: number, type: OscillatorType = 'square', gain = 0.12) {
  try {
    ac ??= new AudioContext();
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + len);
    o.connect(g).connect(ac.destination);
    o.start();
    o.stop(ac.currentTime + len + 0.02);
  } catch {
    /* no audio */
  }
}

export function hoopGame(scene: THREE.Scene) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 288;
  const g = c.getContext('2d')!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  let best = Number(localStorage.getItem(KEY) || 0);
  let clock = 0, score = 0, streak = 0, active = false, meter = 0, last = '', flash = 0;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), new THREE.MeshStandardMaterial({ color: '#b5532a', roughness: 0.7 }));
  ball.visible = false;
  ball.castShadow = true;
  scene.add(ball);
  let flight: { a: THREE.Vector3; b: THREE.Vector3; t: number; dur: number; h: number; make: boolean; drop?: boolean } | null = null;
  let rim = new THREE.Vector3();

  function draw() {
    g.fillStyle = '#0a0705';
    g.fillRect(0, 0, 512, 288);
    g.fillStyle = '#ff7a2f';
    g.font = 'bold 26px "Courier New", monospace';
    if (!active) {
      g.fillText('HIGH-SCORES', 24, 40);
      g.font = 'bold 23px "Courier New", monospace';
      const rows = [...BOARD, ['YOU', best] as [string, number]].sort((a, b) => b[1] - a[1]).slice(0, 6);
      rows.forEach(([n, v], i) => {
        g.fillStyle = n === 'YOU' ? '#ffd27a' : '#ff7a2f';
        g.fillText(`${i + 1}. ${n.padEnd(6, ' ')} ${String(v).padStart(2, ' ')}`, 24, 80 + i * 32);
      });
      g.fillStyle = '#ff7a2f';
      g.font = 'bold 60px "Courier New", monospace';
      g.fillText('0:24', 320, 130);
      g.font = 'bold 18px "Courier New", monospace';
      g.fillText('CLICK THE HOOP', 318, 190);
      g.fillText('TO PLAY', 318, 214);
    } else {
      const s = Math.max(0, Math.ceil(clock));
      g.font = 'bold 64px "Courier New", monospace';
      g.fillText(`0:${String(s).padStart(2, '0')}`, 24, 76);
      g.font = 'bold 30px "Courier New", monospace';
      g.fillText(`PTS ${String(score).padStart(2, '0')}`, 300, 50);
      g.fillText(`STK ${String(streak).padStart(2, '0')}`, 300, 90);
      // the power meter: click when the bar is in the green
      g.strokeStyle = '#ff7a2f';
      g.lineWidth = 3;
      g.strokeRect(24, 130, 464, 44);
      g.fillStyle = 'rgba(75,149,96,.9)';
      g.fillRect(24 + 464 * 0.42, 132, 464 * 0.16, 40);
      g.fillStyle = '#ff7a2f';
      g.fillRect(24 + 464 * meter - 4, 124, 8, 56);
      g.font = 'bold 20px "Courier New", monospace';
      g.fillText('CLICK THE HOOP IN THE GREEN', 24, 214);
      if (flash > 0) {
        g.fillStyle = last === 'SWISH' ? '#7df59b' : '#ff7a2f';
        g.font = 'bold 40px "Courier New", monospace';
        g.fillText(last, 24, 262);
      }
    }
    tex.needsUpdate = true;
  }
  draw();
  return {
    tex,
    get active() {
      return active;
    },
    setRim(v: THREE.Vector3) {
      rim = v.clone();
    },
    start() {
      active = true;
      clock = 24;
      score = 0;
      streak = 0;
      tone(880, 0.25);
      draw();
    },
    // shoot from just in front of the camera; the meter decides how close to the rim it lands
    shoot(from: THREE.Vector3) {
      if (!active || flight) return;
      const err = Math.abs(meter - 0.5);
      const make = err < 0.08;
      const miss = new THREE.Vector3((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2).normalize().multiplyScalar(0.25 + err * 0.9);
      const b = rim.clone().add(make ? new THREE.Vector3() : miss);
      flight = { a: from.clone(), b, t: 0, dur: 0.95, h: Math.max(rim.y, from.y) + 1.1, make };
      ball.visible = true;
      tone(180, 0.08, 'sine', 0.3);
    },
    tick(dt: number, t: number) {
      if (active) {
        clock -= dt;
        meter = 0.5 + 0.5 * Math.sin(t * 3.4);
        if (clock <= 0) {
          active = false;
          if (score > best) {
            best = score;
            localStorage.setItem(KEY, String(best));
          }
          tone(220, 0.6, 'sawtooth', 0.1);
        }
      }
      flash = Math.max(0, flash - dt);
      if (flight) {
        flight.t += dt / flight.dur;
        const k = Math.min(1, flight.t);
        // parabola through start, apex and the rim
        const p = new THREE.Vector3().lerpVectors(flight.a, flight.b, k);
        const base = flight.a.y + (flight.b.y - flight.a.y) * k;
        p.y = base + 4 * (flight.h - Math.max(flight.a.y, flight.b.y)) * k * (1 - k);
        ball.position.copy(p);
        ball.rotation.x -= dt * 8;
        if (k >= 1 && flight.drop) {
          flight = null;
          ball.visible = false;
        } else if (k >= 1) {
          if (flight.make) {
            score += streak >= 2 ? 3 : 2;
            streak++;
            last = streak >= 3 ? 'ON FIRE' : 'SWISH';
            tone(660, 0.12);
            setTimeout(() => tone(990, 0.15), 110);
          } else {
            streak = 0;
            last = 'BRICK';
            tone(120, 0.2, 'triangle', 0.3);
          }
          flash = 0.9;
          // drop through (or off the rim) to the floor
          flight = { a: ball.position.clone(), b: ball.position.clone().setY(0.12).add(new THREE.Vector3(flight.make ? 0 : -0.6, 0, 0)), t: 0, dur: 0.6, h: ball.position.y, make: false, drop: true };
        }
      }
      if (active || flash > 0 || flight) draw();
    },
  };
}
