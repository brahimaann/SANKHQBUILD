import * as THREE from 'three';
import type { Motion } from './listen';
export const names = ['Levitated Star', 'Twin Merge', 'Ferro Bloom'];
const vertexShader = `
uniform float spring[10],uAngle,uPitch,uBeat,uEnergy,uHit,uLight,uRipple,uOrder,uOld,uBlend,uCalm,uSide;
uniform vec3 weights;
varying vec3 vN,vP;
varying float tint;
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float lobe(vec3 n,float k){
 float a=atan(n.y,n.x+.00001);
 return cos(k*a+.6*n.z)*pow(length(n.xy),k);
}
vec3 deform(vec2 coord){
 float angle=coord.x*6.2831853;
 float theta=coord.y*1.570796;
 vec2 axis=vec2(cos(angle),sin(angle));
 vec3 n=vec3(uSide*sin(theta),axis*cos(theta));
 if(uCalm>0.)return n*uCalm;
 float b=spring[0],s=spring[1],h=spring[2],e=uEnergy;
 vec3 p=n;
 float ripple=sin(19.*n.y-24.*uRipple)*exp(-4.*uRipple)*.063;
 float bend=.15*spring[3]*(n.x*n.y*2.)+.16*spring[4]*n.z*n.x+.11*spring[5]*(n.x*n.x-n.y*n.y);
 float wave=.03*h*sin(13.*n.x+9.*n.z+uPitch)+ripple;
 float swell=1.+.075*b+.068*uHit+.025*e*sin(uBeat*6.283);
 vec3 combined=vec3(0.);if(weights.x>0.){
 vec3 a=n;
 a.xy=turn(uPitch*.4+.24*spring[6])*a.xy;
 float lobes=mix(lobe(a,uOld),lobe(a,uOrder),uBlend);
 float r=.78+(.13+.27*e+.18*s+.1*b)*lobes+.1*e*cos(2.*atan(n.y,n.x+.0001)+uPitch)*(1.-n.z*n.z);
 p*=r+wave+bend+.13*spring[7]*lobe(n,3.);
 p.xy=turn(.52*n.z*(e+s)+.22*spring[8])*p.xy;
 p.x*=1.+.24*b+.09*uHit;p.y*=1.-.32*b-.12*uHit;
 p.z*=.77+.19*s;
 p.xz=turn(.32*sin(uPitch)+spring[4]*.4)*p.xz;
 combined+=p*weights.x;
 }if(weights.y>0.){
 // Two caps share a continuously narrowing neck at x=0.
 float gap=clamp(.57+.22*sin(uAngle*2.6)+.075*e*sin(3.14159*uBeat)-.51*b-.14*uHit+.13*s,.12,.91);
 float rad=.54+.065*e+.06*spring[4];
 float neck=max(0.,rad*rad-gap*gap);
 float start=gap>rad?gap-rad:0.;
 float x=mix(start,gap+rad,mix(sin(theta),pow(sin(theta),2.),smoothstep(rad-.1,rad,gap)));
 float v=rad*rad-(x-gap)*(x-gap);
 float yz=sqrt(max(0.,v));
 if(gap<=rad&&x<.1)yz=mix(sqrt(neck),yz,smoothstep(0.,.1,x));
 p=vec3(x*uSide,axis*yz);
 p.yz*=1.+wave+.16*s*n.y+.11*spring[8]*n.z;
 p.y+=.15*sin(x*3.+uPitch)*x*spring[6];
 p.xz=turn(.42*sin(uAngle)+.22*spring[3])*p.xz;
 p.xy=turn(.23*spring[9])*p.xy;
 combined+=weights.y*p;
 }if(weights.z>0.){
 p=n;
 vec3 a=n;
 a.xz=turn(uAngle+.26*spring[3])*a.xz;
 a.xy=turn(.4*uPitch)*a.xy;
 // Staggered latitude rows of rounded magnetic peaks.
 float lat=asin(clamp(a.y,-1.,1.))*3.18;
 float row=floor(lat+.5);
 float count=max(1.,floor(18.*cos(row/3.18)+.5));
 vec2 d=vec2(fract(atan(a.z,a.x+.00001)*count/6.283+row*.5+.5)-.5,lat-row);
 float cone=pow(max(0.,1.-smoothstep(.0,.50,length(d))),2.);
 vec3 pole=normalize(vec3(cos(uPitch),.7*sin(uAngle),sin(uPitch)));
 float field=.22+.78*pow(abs(dot(n,pole)),2.);
 float spikes=clamp(.04+.55*e+.7*b+.22*h+.2*uLight,0.,1.12);
 p*=.77+bend+wave+.1*s*lobe(n,4.)+field*spikes*(.68*cone-.04);
 p.y*=1.+.21*b+.16*spring[7];
 p.xy=turn(.36*spring[5])*p.xy;combined+=p*weights.z;
 }
 combined.xy=turn(uAngle)*combined.xy;
 return combined*swell;
}
void main(){
 vec3 p=deform(uv);
 vec3 dx=deform(uv+vec2(.00045,0.))-p;
 vec3 dy=deform(uv+vec2(0.,.0015))-p;
 vN=normalize(cross(dx,dy)*uSide+p*.000000001);
 vP=p;
 tint=uSide;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;
const fragmentShader = `
varying vec3 vN,vP;
varying float tint;
uniform float violet,uPitch,uEnergy;
uniform vec3 weights;
vec3 studio(vec3 r){
 float y=r.y+.16*sin(4.*r.x+1.6*r.z);
 vec3 c=mix(vec3(.012,.024,.11),vec3(.39,.65,1.),smoothstep(.03,.85,y));
 c+=vec3(.56,.78,1.)*exp(-9.*abs(y+.5));
 c+=vec3(.92,1.,1.)*(smoothstep(.36,.39,y)-smoothstep(.52,.57,y));
 c+=vec3(.45,.7,1.)*exp(-90.*abs(y+.29));
 c+=vec3(.9,1.,1.)*pow(max(0.,dot(r,normalize(vec3(-.5,.7,.42)))),32.);
 c+=vec3(.9,.92,1.)*exp(-62.*abs(r.x+.74))*(.5+.5*r.y);
 return c;
}
void main(){
 vec3 n=normalize(vN);if(n.z<0.)n=-n;
 vec3 eye=normalize(vec3(0.,0.,5.)-vP);
 float f=pow(max(0.,1.-abs(dot(n,eye))),2.3);
 vec3 refl=reflect(-eye,n),inside=refract(-eye,n,.752);
 vec3 base=studio(refl);
 float k=clamp(violet*.76+.19*sin(uPitch)+.18,0.,1.);
 vec3 dye=mix(vec3(.045,.32,.92),vec3(.38,.095,.89),k);
 vec3 trans=studio(-inside+vP*.38)*(.21+dye*.78);
 float metal=dot(weights,vec3(.65,.44,.93));
 vec3 col=mix(trans+dye*.13,base,metal)+f*vec3(.5,.77,1.);
 col+=dye*pow(max(0.,-refl.y),3.)*.48;
 col+=vec3(.95)*pow(max(0.,dot(n,normalize(vec3(-.35,.61,.7)))),85.);
 col=mix(col,col.bgr,vec3(.15*k,0.,.025*k));
 gl_FragColor=vec4(col,1.);
}`;
export class Liquid {
  scene = new THREE.Scene();
  camera = new THREE.OrthographicCamera(-1.75, 1.75, 1.75, -1.75, 0.1, 20);
  sides: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];
  constructor(detail = 128) {
    this.camera.position.z = 5;
    const geo = new THREE.PlaneGeometry(2, 2, detail * 2, Math.ceil(detail * 0.65));

    for (const sign of [-1, 1]) {
      const material = new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        side: THREE.DoubleSide,
        uniforms: { uSide: { value: sign } },
      });
      const mesh = new THREE.Mesh(geo, material);
      this.scene.add(mesh);
      this.sides.push(mesh);
    }
  }
  pose(m: Motion, mode: number, violet: boolean, calm = false) {
    const weights = mode < 0 ? m.weights : [+(mode === 0), +(mode === 1), +(mode === 2)];
    const values = {
      weights,
      spring: m.x,
      uAngle: m.angle,
      uPitch: m.pitch,
      uBeat: m.phase,
      uEnergy: m.energy,
      uLight: m.light,
      uHit: m.hit,
      uRipple: m.ripple,
      uOrder: m.order,
      uOld: m.oldOrder,
      uBlend: Math.min(1, (m.time - m.lastNote) / 0.52),
      uCalm: calm ? 0.84 + 0.032 * Math.sin(m.time * 0.942) : 0,
      mode,
      violet: +violet,
    };
    for (const mesh of this.sides) {
      mesh.visible = true;
      for (const [name, value] of Object.entries(values)) {
        const uniforms = mesh.material.uniforms;
        if (!uniforms[name]) uniforms[name] = { value };
        else uniforms[name].value = value;
      }
    }
  }
}
