import * as THREE from 'three';

// The HQ is a set of focus points. At each one you stand still and look around a
// 360-degree view rendered in Blender (blender/build_real.py + render_cubes.py).
// Live things (screens, the ball) are real 3D planes drawn on top at the same
// coordinates as the render, so they line up. Coordinates: x east, y up, z south.

export const OVERSCAN = 1.0625; // render_cubes.py renders each face this much wider than 90 degrees

export const FACES: Record<string, [THREE.Vector3Tuple, THREE.Vector3Tuple]> = {
  px: [[1, 0, 0], [0, 1, 0]],
  nx: [[-1, 0, 0], [0, 1, 0]],
  py: [[0, 1, 0], [0, 0, 1]],
  ny: [[0, -1, 0], [0, 0, -1]],
  pz: [[0, 0, 1], [0, 1, 0]],
  nz: [[0, 0, -1], [0, 1, 0]],
};

export type FocusId = 'entrance' | 'warroom' | 'studio' | 'wall' | 'rec' | 'dock';
export type Focus = { id: FocusId; label: string; pos: THREE.Vector3; yaw: number; pitch: number; spots: string[] };

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
// yaw 0 looks north (-z); positive yaw turns left (toward -x)
const yawTo = (from: THREE.Vector3, x: number, z: number) => Math.atan2(-(x - from.x), -(z - from.z));

const P = {
  entrance: v(0, 1.65, 11),
  warroom: v(0, 1.65, -3.6),
  studio: v(-14.6, 1.6, -2.5),
  wall: v(15.6, 1.6, -7),
  rec: v(12.4, 1.6, 5.6),
  dock: v(-10.5, 1.6, 7.5),
};

export const FOCUS: Record<FocusId, Focus> = {
  entrance: { id: 'entrance', label: 'ENTRANCE', pos: P.entrance, yaw: 0, pitch: 0.05, spots: ['mural', 'tag-0', 'tag-3'] },
  warroom: { id: 'warroom', label: 'WAR ROOM', pos: P.warroom, yaw: 0, pitch: 0.12, spots: ['crt', 'map', 'efforts', 'tag-4'] },
  studio: { id: 'studio', label: 'STUDIO', pos: P.studio, yaw: yawTo(P.studio, -20, -2.5), pitch: -0.1, spots: ['headphones', 'computer', 'mic'] },
  wall: { id: 'wall', label: 'THE WALL', pos: P.wall, yaw: yawTo(P.wall, 20, -7.5), pitch: 0.05, spots: ['poster-0', 'poster-1', 'poster-2', 'poster-3', 'poster-4', 'poster-5', 'tag-7', 'tag-6'] },
  rec: { id: 'rec', label: 'REC CORNER', pos: P.rec, yaw: yawTo(P.rec, 19, 7.5), pitch: 0.05, spots: ['hoop', 'bag', 'tv'] },
  dock: { id: 'dock', label: 'THE DOCK', pos: P.dock, yaw: yawTo(P.dock, -18, 10), pitch: -0.1, spots: ['crate', 'dispatch', 'shop', 'tag-1', 'tag-2', 'tag-5'] },
};
export const ORDER: FocusId[] = ['entrance', 'warroom', 'studio', 'wall', 'rec', 'dock'];

// Hotspots, at the same places as in build_real.py
const RX = 20, RZ = 14;
export type Spot = { id: string; label: string; at: THREE.Vector3 };
const posters = [0, 1, 2, 3, 4, 5].map((i) => ({ id: `poster-${i}`, label: 'Read', at: v(RX - 0.05, 2.3 + (i % 2) * 0.5, -12 + i * 1.75 + (i % 2) * 0.15) }));
const tagAt: [number, number, number][] = [[12, 3.2, RZ], [-12, 4.6, RZ], [-RX, 4.6, 8], [7.5, 2.0, 2.25], [-7.5, 2.3, -5.75], [-7.25, 1.8, 8.5], [7.25, 2.2, -6], [RX, 7, -4]];
export const SPOTS: Record<string, Spot> = Object.fromEntries(
  [
    { id: 'crt', label: 'Sit at the terminal', at: v(0, 1.25, -5.7) },
    { id: 'map', label: 'Station map', at: v(0, 6.2, -RZ + 0.55) },
    { id: 'efforts', label: 'Active operations', at: v(-14.5, 3.4, -RZ + 0.15) },
    { id: 'headphones', label: 'Put on the headphones', at: v(-17.3, 1.16, -2.15) },
    { id: 'computer', label: 'Next track', at: v(-17.9, 1.35, -2.5) },
    { id: 'mic', label: 'The booth', at: v(-16, 1.72, -3.8) },
    ...posters,
    { id: 'hoop', label: 'Shoot around', at: v(RX - 0.95, 3.05, 5) },
    { id: 'bag', label: 'Hit the bag', at: v(12, 1.7, 10.5) },
    { id: 'tv', label: 'Play SIGNAL RUN', at: v(16.5, 1.15, RZ - 0.8) },
    { id: 'crate', label: 'Dispatch a crate', at: v(-17.5, 0.7, 10.5) },
    { id: 'dispatch', label: 'Manifest', at: v(-8.3, 2.4, RZ - 0.05) },
    { id: 'shop', label: 'The rack (Shop)', at: v(-13, 1.2, 6) },
    { id: 'mural', label: 'The S', at: v(3, 6.5, RZ - 0.05) },
    ...tagAt.map(([x, y, z], i) => ({ id: `tag-${i}`, label: 'Who did this?', at: v(x, y, z) })),
  ].map((s) => [s.id, s]),
);
