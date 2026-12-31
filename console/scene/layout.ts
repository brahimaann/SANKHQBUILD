import { tokens } from '../design/runtime';
import * as THREE from 'three';
import { spkMat } from './background';
import { bootCam } from './boot';
import { camera, renderer } from './sky';
import { track, wheel } from './wheel';
import { layoutBeads } from './beads';
// ------------------------------------------------------------------ layout
let W = 1,
  H = 1,
  wheelY = 0,
  rowX = -3,
  R = 3.2,
  iconScale = 1;
function layout() {
  W = innerWidth;
  H = innerHeight;
  renderer.setSize(W, H, false);
  camera.aspect = bootCam.aspect = W / H;
  camera.updateProjectionMatrix();
  bootCam.updateProjectionMatrix();
  const vh = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z,
    vw = vh * camera.aspect;
  const portrait = W < H;
  iconScale = THREE.MathUtils.clamp(vw / 7, 0.7, 1);
  R = portrait
    ? Math.min(vh * tokens.layout.phoneRadius, 2.3)
    : Math.min(vh * tokens.layout.laptopRadius, 3.2);
  wheelY = portrait ? vh * 0.14 : 0;
  rowX = portrait ? -vw * 0.265 - R * Math.sin(0.22) : -vw * 0.36 + 0.2;
  track.scale.setScalar(R);
  wheel.position.set(rowX, wheelY, -R);
  wheel.rotation.y = portrait ? 0.22 : 0.5;
  // beaded loop: smaller, just left of the menu loop and a little behind it
  layoutBeads(
    rowX - R * (portrait ? 0.35 : 0.8),
    wheelY,
    -R * 1.5,
    R * (portrait ? 0.49 : 0.6),
    wheel.rotation.y + 0.75,
  );
  spkMat.uniforms.px.value = renderer.getPixelRatio() * Math.min(1, H / 800) * 1.2;
}
let timer = 0;
addEventListener('resize', () => {
  clearTimeout(timer);
  timer = window.setTimeout(layout, tokens.motion.resize);
});
layout();
export { H, iconScale, layout, R, W };
