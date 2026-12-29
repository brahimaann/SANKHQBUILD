import * as THREE from 'three';

export const boot = new THREE.Scene();
export const bootCam = new THREE.PerspectiveCamera(58, 1, 0.12, 240);
const time = { value: 0 };
const atmosphere = `
  uniform float time;
  varying vec3 world;
  float hash(vec2 p) {
    vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
    q += dot(q, q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  vec3 haze(vec3 d) {
    float horizon = exp(-5.*abs(d.y-.02));
    float glow = exp(-6.*length(d.xy-vec2(0.,.04)));
    return vec3(.008,.012,.075) + horizon*vec3(.25,.13,.58)
           + glow*vec3(.58,.85,1.);
  }
`;
const vertexShader = `
  varying vec3 world;
  void main(){
    world = (modelMatrix*vec4(position,1.)).xyz;
    gl_Position = projectionMatrix*viewMatrix*vec4(world,1.);
  }`;

// A ringed satellite above the avenue, rendered as part of the sky.
boot.add(
  new THREE.Mesh(
    new THREE.SphereGeometry(155, 40, 24),
    new THREE.ShaderMaterial({
      uniforms: { time },
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader,
      fragmentShader:
        atmosphere +
        `
    void main(){
      vec3 d = normalize(world-cameraPosition);
      vec3 c = haze(d);
      vec2 p = d.xy - vec2(.015,.23);
      float r = length(p);
      vec2 stars = floor(d.xy*430.);
      c += step(.997,hash(stars)) * (.35+.25*sin(time*2.+stars.x));
      c += vec3(.2,.37,.8)*exp(-22.*abs(r-.105));
      if(r<.105){
        vec3 n = vec3(p/.105,sqrt(max(0.,1.-r*r/.011025)));
        float rim = pow(1.-n.z,1.7);
        c = vec3(.035,.045,.23)+vec3(.36,.57,.95)*pow(max(0.,dot(n,normalize(vec3(-.6,.8,.1)))),2.)
            +rim*vec3(.62,.8,1.);
      }
      float v = p.y-.24*p.x;
      float orbit = length(vec2(p.x,v*5.5));
      if(v<0.||r>.105) c += vec3(.7,.85,1.)*(exp(-280.*abs(orbit-.19))+.55*exp(-320.*abs(orbit-.21)));
      gl_FragColor=vec4(c,1.);
    }`,
    }),
  ),
);

// Stable street plan across devices. All setbacks and spires share one draw call.
let seed = 4927;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const blocks: THREE.Matrix4[] = [];
function block(x: number, y: number, z: number, w: number, h: number, d: number) {
  blocks.push(new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y + h / 2, z));
}
for (const side of [-1, 1]) {
  for (let row = 0; row < 21; row++) {
    for (let lot = 0; lot < 6; lot++) {
      const x = side * (6.5 + lot * 5.5 + random());
      const z = 13 - row * 5.7 + random();
      const width = 2.6 + random() * 2.3;
      const height = 3 + Math.pow(random(), 1.6) * (lot === 0 ? 10 : 24);
      block(x, 0, z, width, height, 4.2);
      if (random() > 0.34) {
        block(x, height, z, width * 0.72, 1.4, 3.3);
        block(x, height + 1.4, z, width * 0.43, 0.65, 2.4);
        if (random() > 0.4) block(x, height + 2.05, z, 0.07, 2 + random() * 4, 0.07);
      }
    }
  }
}
const towers = new THREE.InstancedMesh(
  new THREE.BoxGeometry(),
  new THREE.ShaderMaterial({
    uniforms: { time },
    vertexShader: `
    varying vec3 world, local, size, face;
    void main(){
      local=position; face=normal;
      size=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
      world=(instanceMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
    fragmentShader:
      atmosphere +
      `
    varying vec3 local, size, face;
    void main(){
      vec3 delta=world-cameraPosition;
      vec3 ray=normalize(delta);
      float id=hash(floor((world-local*size).xz+.5));
      float u=abs(face.x)>.5?local.z:local.x;
      float width=abs(face.x)>.5?size.z:size.x;
      vec2 grid=vec2(u*width*3.,world.y*2.65);
      vec2 cell=fract(grid);
      float column=hash(vec2(floor(grid.x),id));
      float pulse=fract(world.y*.065+time*(.23+column*.3)+column*7.);
      vec3 neon=mix(vec3(.14,.86,1.),vec3(.73,.3,1.),step(.63,id));
      vec3 c=vec3(.018,.028,.095)+vec3(.045,.08,.17)*abs(face.x);
      c+=neon*(.09+.13*column)*pow(1.-abs(dot(ray,face)),2.);
      float windowLight=step(.63,hash(floor(grid)+id*100.));
      float stripe=step(.86,column)*pow(pulse,5.);
      float mask=step(.22,cell.x)*step(.34,cell.y);
      c+=neon*mask*(windowLight*(.28+.46*column)+stripe);
      float trim=min((.5-abs(u))*width,(.5-local.y)*size.y);
      c+=neon*exp(-36.*max(trim,0.))*(.32+id*.66);
      if(face.y>.5)c=vec3(.14,.18,.37)+neon*.45*step(.47,max(abs(local.x),abs(local.z)));
      if(size.x<.1)c=neon*(.5+.5*step(.44,local.y));
      float fog=1.-exp(-.021*length(delta));
      gl_FragColor=vec4(mix(c,haze(ray),fog),1.);
    }`,
  }),
  blocks.length,
);
blocks.forEach((matrix, index) => towers.setMatrixAt(index, matrix));
boot.add(towers);

const street = new THREE.Mesh(
  new THREE.PlaneGeometry(95, 145),
  new THREE.ShaderMaterial({
    uniforms: { time },
    vertexShader,
    fragmentShader:
      atmosphere +
      `
    void main(){
      vec3 delta=world-cameraPosition;
      float x=abs(world.x);
      float lane=abs(fract(x*.7)-.5);
      float light=exp(-32.*abs(x-3.75))+exp(-45.*abs(x-3.5));
      float streak=fract((world.z+sign(world.x)*time*17.)*.067+floor(x*.7)*.31);
      vec3 c=vec3(.022,.038,.13)+vec3(.16,.28,.52)*exp(-.9*x);
      c+=vec3(.22,.69,1.)*(light+exp(-3.*abs(x-3.7))*.48);
      c+=mix(vec3(.28,.85,1.),vec3(.87,.29,1.),step(0.,world.x))*exp(-41.*lane)*pow(streak,3.)*2.;
      gl_FragColor=vec4(mix(c,haze(normalize(delta)),1.-exp(-.022*length(delta))),1.);
    }`,
  }),
);
street.rotation.x = -Math.PI / 2;
street.position.z = -40;
boot.add(street);

export function bootFrame(t: number) {
  time.value = t;
  const u = Math.min(t / 3.25, 1);
  const lift = THREE.MathUtils.smoothstep(u, 0.29, 1);
  bootCam.position.set(-1.25 * Math.cos(u * Math.PI), 3.3 + lift * 12, 17 - 31 * u - 9 * u * u);
  bootCam.lookAt(0, 4.3 + lift * 8, bootCam.position.z - 22);
  bootCam.rotateZ(0.045 * Math.sin(u * Math.PI * 2));
}
