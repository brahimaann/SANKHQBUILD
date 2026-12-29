import * as THREE from 'three';
import { spkMat } from './background';
import { bootCam } from './boot';
import { camera, renderer } from './sky';
import { track, track2, wheel } from './wheel';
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
  R = portrait ? Math.min(vh * 0.28, 2.3) : Math.min(vh * 0.36, 3.2);
  wheelY = portrait ? vh * 0.14 : 0;
  rowX = portrait ? -vw * 0.265 - R * Math.sin(0.22) : -vw * 0.36 + 0.2;
  track.scale.setScalar(R);
  track2.scale.setScalar(R * 1.07);
  wheel.position.set(rowX, wheelY, -R);
  wheel.rotation.y = portrait ? 0.22 : 0.5;
  spkMat.uniforms.px.value = renderer.getPixelRatio() * Math.min(1, H / 800) * 1.2;
}
addEventListener('resize', layout);
layout();
export { H, iconScale, layout, R, W };
