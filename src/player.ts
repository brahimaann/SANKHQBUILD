import * as THREE from 'three';
import { PHOSPHOR } from './data';
import { markTexture } from './textures';
import type { Box } from './world';
import { ROOM } from './world';

// A chunky low-poly operative and a thin kinematic controller (no physics engine):
// circle-vs-box pushout on the floor plan, third-person orbit camera that stays inside the walls.

export type Look = { skin: string; top: string; bottom: string; hat: 'beanie' | 'fitted' | 'none' };
export const DEFAULT_LOOK: Look = { skin: '#6b4430', top: '#161616', bottom: '#3b3f33', hat: 'beanie' };

export class Player {
  root = new THREE.Group();
  pos = new THREE.Vector3(0, 0, 10.5);
  heading = Math.PI; // facing -z (north, toward the war room)
  yaw = 0; // camera orbit: camera sits at pos + (sin yaw, cos yaw) * dist
  pitch = 0.32;
  dist = 4.4;
  carrying: THREE.Object3D | null = null;
  input = { x: 0, z: 0, sprint: false };
  target: THREE.Vector3 | null = null; // click-to-walk
  onArrive: (() => void) | null = null;
  private legs: THREE.Mesh[] = [];
  private arms: THREE.Mesh[] = [];
  private torso: THREE.Mesh;
  private walk = 0;
  private mats: Record<string, THREE.MeshStandardMaterial> = {};
  private hatMeshes: Record<string, THREE.Object3D> = {};
  private r = 0.35;

  constructor(scene: THREE.Scene, look: Look) {
    const m = (c: string) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 });
    this.mats = { skin: m(look.skin), top: m(look.top), bottom: m(look.bottom), shoe: m('#e8e4da'), hat: m('#1d3a26') };
    const part = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = this.root) => {
      const g = new THREE.BoxGeometry(w, h, d);
      g.translate(0, -h / 2, 0); // pivot at the top, so limbs swing from the joint
      const mesh = new THREE.Mesh(g, mat);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    };
    for (const x of [-0.13, 0.13]) {
      const leg = part(0.22, 0.78, 0.26, this.mats.bottom, x, 0.86, 0);
      part(0.24, 0.12, 0.34, this.mats.shoe, 0, -0.7, 0.04, leg);
      this.legs.push(leg);
    }
    this.torso = part(0.62, 0.68, 0.36, this.mats.top, 0, 1.56, 0);
    // pixel S on the chest
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), new THREE.MeshBasicMaterial({ map: markTexture(PHOSPHOR, 'transparent', 4), transparent: true, toneMapped: false }));
    logo.position.set(0, -0.26, 0.185);
    this.torso.add(logo);
    // hood bunched at the neck
    part(0.5, 0.12, 0.38, this.mats.top, 0, 1.62, -0.02);
    for (const x of [-0.39, 0.39]) this.arms.push(part(0.17, 0.66, 0.2, this.mats.top, x, 1.54, 0));
    for (const a of this.arms) part(0.14, 0.12, 0.16, this.mats.skin, 0, -0.66, 0, a);
    const head = part(0.4, 0.42, 0.4, this.mats.skin, 0, 2.06, 0);
    const eye = new THREE.MeshBasicMaterial({ color: '#111' });
    for (const x of [-0.09, 0.09]) part(0.06, 0.06, 0.02, eye, x, -0.17, 0.205, head);
    const beanie = part(0.44, 0.2, 0.44, this.mats.hat, 0, 0.06, 0, head);
    const fitted = new THREE.Group();
    part(0.44, 0.16, 0.44, this.mats.hat, 0, 0.04, 0, fitted);
    part(0.36, 0.03, 0.22, this.mats.hat, 0, -0.08, 0.3, fitted);
    head.add(fitted);
    this.hatMeshes = { beanie, fitted };
    this.root.traverse((o) => (o.castShadow = false));
    scene.add(this.root);
    this.setLook(look);
  }

  setLook(l: Look) {
    this.mats.skin.color.set(l.skin);
    this.mats.top.color.set(l.top);
    this.mats.bottom.color.set(l.bottom);
    this.hatMeshes.beanie.visible = l.hat === 'beanie';
    this.hatMeshes.fitted.visible = l.hat === 'fitted';
  }

  /** Move, collide, animate. Returns true while moving. */
  update(dt: number, colliders: Box[], locked: boolean) {
    let mx = 0, mz = 0;
    if (!locked) {
      // input is camera-relative
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
      // input.z +1 = away from the camera (W), input.x +1 = camera right (D)
      mx = fx * this.input.z - fz * this.input.x;
      mz = fz * this.input.z + fx * this.input.x;
      if (this.target && !this.input.x && !this.input.z) {
        const d = this.target.clone().sub(this.pos).setY(0);
        if (d.length() < 0.25) {
          this.target = null;
          const cb = this.onArrive;
          this.onArrive = null;
          cb?.();
        } else {
          d.normalize();
          mx = d.x;
          mz = d.z;
        }
      } else if (this.input.x || this.input.z) {
        this.target = null;
        this.onArrive = null;
      }
    }
    const len = Math.hypot(mx, mz);
    const moving = len > 0.01;
    if (moving) {
      const speed = (this.input.sprint ? 6.2 : 3.6) * Math.min(1, len);
      this.pos.x += (mx / len) * speed * dt;
      this.pos.z += (mz / len) * speed * dt;
      const want = Math.atan2(mx, mz);
      let d = want - this.heading;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.heading += d * Math.min(1, dt * 12);
    }
    this.collide(colliders);
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.heading;
    // walk cycle
    this.walk += moving ? dt * (this.input.sprint ? 13 : 9) : 0;
    const swing = moving ? Math.sin(this.walk) * 0.6 : 0;
    this.legs[0].rotation.x = swing;
    this.legs[1].rotation.x = -swing;
    if (!this.carrying) {
      this.arms[0].rotation.x = -swing * 0.8;
      this.arms[1].rotation.x = swing * 0.8;
    } else {
      this.arms[0].rotation.x = this.arms[1].rotation.x = -1.3;
    }
    this.torso.position.y = 1.56 + (moving ? Math.abs(Math.sin(this.walk)) * 0.04 : Math.sin(performance.now() / 600) * 0.008);
    if (this.carrying) {
      this.carrying.position.copy(this.pos).add(new THREE.Vector3(Math.sin(this.heading) * 0.55, 1.15, Math.cos(this.heading) * 0.55));
      this.carrying.rotation.set(0, this.heading, 0);
    }
    return moving;
  }

  punch(t: number) {
    // quick jab on the right arm, driven by time since the hit
    const k = Math.max(0, 1 - t * 6);
    this.arms[1].rotation.x = -1.5 * k;
  }

  private collide(colliders: Box[]) {
    const p = this.pos, r = this.r;
    for (const b of colliders) {
      const cx = Math.max(b.minX, Math.min(p.x, b.maxX));
      const cz = Math.max(b.minZ, Math.min(p.z, b.maxZ));
      const dx = p.x - cx, dz = p.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2);
          p.x = cx + (dx / d) * r;
          p.z = cz + (dz / d) * r;
        } else {
          // centre inside the box: push out the shortest way
          const pushes = [p.x - b.minX + r, b.maxX - p.x + r, p.z - b.minZ + r, b.maxZ - p.z + r];
          const i = pushes.indexOf(Math.min(...pushes));
          if (i === 0) p.x = b.minX - r;
          else if (i === 1) p.x = b.maxX + r;
          else if (i === 2) p.z = b.minZ - r;
          else p.z = b.maxZ + r;
        }
      }
    }
    p.x = Math.max(-ROOM.x + r, Math.min(ROOM.x - r, p.x));
    p.z = Math.max(-ROOM.z + r, Math.min(ROOM.z - r, p.z));
  }

  /** Where the follow camera wants to be. */
  cameraGoal(out: THREE.Vector3, look: THREE.Vector3) {
    look.set(this.pos.x, 1.65, this.pos.z);
    const cp = Math.cos(this.pitch);
    out.set(look.x + Math.sin(this.yaw) * cp * this.dist, look.y + Math.sin(this.pitch) * this.dist, look.z + Math.cos(this.yaw) * cp * this.dist);
    // stay inside the room and under the trusses
    out.x = Math.max(-ROOM.x + 0.4, Math.min(ROOM.x - 0.4, out.x));
    out.z = Math.max(-ROOM.z + 0.4, Math.min(ROOM.z - 0.4, out.z));
    out.y = Math.max(0.6, Math.min(ROOM.h - 2, out.y));
  }
}
