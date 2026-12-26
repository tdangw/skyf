/**
 * @module runtime/legacyEngine
 * @purpose Runtime 3D đầy đủ được tách nguyên vẹn từ reference/index.html (Strangler Fig baseline).
 * @source reference/index.html:435-6450
 *
 * @invariants
 * - Dùng `three@0.160.0` từ npm (được truyền vào qua tham số `THREE`), KHÔNG dùng bản inline cũ.
 * - Dùng `cloudTextureUrl` từ Vite asset import (`src/assets/textures/clouds.webp`).
 * - Mọi tính năng mới (RPG, Shop, Forge, Skills, Boss 3 cấp) phải xây trong `src/systems/` & `src/ui/`,
 *   KHÔNG nhồi chắp vá vào file này; từng phần của file này sẽ được tách dần sang `src/rendering/`,
 *   `src/gameplay/`, `src/audio/` và `src/ui/`.
 */
import { setLocale, t } from '../i18n';
import { AudioEngine } from '../audio/AudioEngine';
import { LootSystem } from '../systems/LootSystem';
import { ObstacleSystem } from '../systems/ObstacleSystem';
import { CORRIDOR_FLIGHT, corridorSpawnPosition, getCorridorProgress, isCorridorEnemyAhead, moveCorridorAxes, selectCorridorApproachers } from '../systems/CorridorFlight';

export async function mountSkyRaidersRuntime({ THREE, cloudTextureUrl, thirdPartyLicenses, locale: initialLocale, onLocaleChange, onLootCollected }) {
await document.fonts.load('32px Russo');
'use strict';
let locale=initialLocale;
const PREFERENCES_KEY='skyfire-settings-v1';
const preferences={locale:initialLocale,audio:{master:.826,music:1,sfx:1,ambience:1},quality:'high',reduceEffects:false};
try{
  const saved=JSON.parse(localStorage.getItem(PREFERENCES_KEY)||'null');
  if(saved&&typeof saved==='object'){
    if(saved.locale==='vi'||saved.locale==='en')preferences.locale=saved.locale;
    if(saved.audio&&typeof saved.audio==='object')for(const key of ['master','music','sfx','ambience']){
      const value=Number(saved.audio[key]);if(Number.isFinite(value))preferences.audio[key]=Math.max(0,Math.min(1,value));
    }
    if(['low','balanced','high'].includes(saved.quality))preferences.quality=saved.quality;
    preferences.reduceEffects=saved.reduceEffects===true;
  }
}catch{}
locale=preferences.locale;
function savePreferences(){try{localStorage.setItem(PREFERENCES_KEY,JSON.stringify(preferences))}catch{}}
const QUALITY_CAPS={low:.94,balanced:1.24,high:1.53};
const qualityCap=()=>QUALITY_CAPS[preferences.quality]??QUALITY_CAPS.high;
setLocale(locale);
if(locale!==initialLocale)onLocaleChange(locale);
const tr=key=>t(key);
function applyLocale(){
  $('startLabel').textContent=tr('takeOff');$('missionLabel').textContent=tr('missions');
  $('difficultyLabel').textContent=tr('difficulty');$('kitLabel').textContent=tr('flightKit');
  $('opsBack').textContent=tr('backToHangar');$('opsGoLabel').textContent=tr('takeOff');
  $('localeToggle').textContent=locale==='vi'?'VI | EN':'EN | VI';
  $('localeToggle').setAttribute('aria-label',tr('languageToggleLabel'));
  $('touchPause').setAttribute('aria-label',tr('paused'));
  $('creditsButton').setAttribute('aria-label',tr('credits'));
  $('creditsHeading').textContent=tr('creditsTitle');
  $('creditOrigin').textContent=tr('creditOrigin');
  $('creditOriginalBy').textContent=tr('creditOriginalBy');
  $('creditDevelopment').textContent=tr('creditDevelopment');
  $('creditDeveloperBy').textContent=tr('creditDeveloperBy');
  $('creditLibraries').textContent=tr('creditLibraries');
  $('creditSourceLink').textContent=tr('viewSourcePost');
  $('creditsClose').setAttribute('aria-label',tr('close'));
  $('licensesOpen').textContent=tr('viewFullLicenses');
  $('licensesHeading').textContent=tr('licensesTitle');$('licensesClose').setAttribute('aria-label',tr('close'));
  $('settingsButton').setAttribute('aria-label',tr('settings'));
  $('settingsHeading').textContent=tr('settingsTitle');
  $('settingsControlsHeading').textContent=tr('settingsControls');
  $('settingsAudioHeading').textContent=tr('audio');
  $('masterLabel').textContent=tr('masterVolume');$('musicLabel').textContent=tr('musicVolume');
  $('sfxLabel').textContent=tr('sfxVolume');$('ambienceLabel').textContent=tr('ambienceVolume');
  $('settingsLanguageLabel').textContent=tr('settingsLanguage');$('qualityLabel').textContent=tr('graphicsQuality');
  $('settingsSensitivityLabel').textContent=tr('settingsSensitivity');$('reduceEffectsLabel').textContent=tr('reduceEffects');
  document.querySelector('[data-setting-sensitivity="0"]').textContent=tr('sensitivitySoft');
  document.querySelector('[data-setting-sensitivity="1"]').textContent=tr('sensitivityBalanced');
  document.querySelector('[data-setting-sensitivity="2"]').textContent=tr('sensitivityQuick');
  $('settingsClose').setAttribute('aria-label',tr('close'));
}
const T = THREE, PI = Math.PI, TAU = PI * 2;
const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const Y = V(0,1), clamp = (x,l=0,h=1) => Math.min(h, Math.max(l,x));
const mix = (a,b,t) => a+(b-a)*t;
const smooth = (a,b,x) => { const t = clamp((x-a)/(b-a)); return t*t*(3-2*t) };
const mod = (n,m) => ((n%m)+m)%m;
const damp = (rate,dt) => 1-Math.exp(-rate*dt);
const nearest = (n,m) => mod(n+m/2,m)-m/2;
function seeded(seed) {
  return () => ((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}
const rand = seeded(613);
const range = (a,b)=>mix(a,b,rand());
const basis = (right,up,forward)=>new T.Quaternion().setFromRotationMatrix(
  new T.Matrix4().makeBasis(right,up,forward.clone().negate()));
const offset = (frame,x=0,y=0,z=0)=>frame.p.clone()
  .addScaledVector(frame.r,x).addScaledVector(frame.u,y).addScaledVector(frame.f,z);
const localFrame = (p,r,u,f) => ({p,r,u,f});
const world = (x,y,z) => localFrame(V(x,y,z),V(1),V(0,1),V(0,0,-1));


const canvas=document.getElementById('view');
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
renderer.autoClear=true;
const scene=new T.Scene(), camera=new T.PerspectiveCamera(62,1,.32,4700);
const arena=new T.Group(), poster=new T.Group();
scene.add(arena,poster);
const lootSystem=new LootSystem(T,arena);
const obstacleSystem=new ObstacleSystem(T,arena);
const wingmanDrone=new T.Group();
const droneCore=new T.Mesh(new T.SphereGeometry(1.7,12,8),new T.MeshStandardMaterial({color:0x72ffc3,emissive:0x227b70,emissiveIntensity:.72,roughness:.32}));
const droneWingMaterial=new T.MeshStandardMaterial({color:0x254b59,metalness:.7,roughness:.3,emissive:0x12343d,emissiveIntensity:.5});
wingmanDrone.add(droneCore);
for(const side of [-1,1]){const wing=new T.Mesh(new T.BoxGeometry(3.2,.32,1.1),droneWingMaterial);wing.position.set(side*2.1,0,.15);wingmanDrone.add(wing)}
wingmanDrone.visible=false;arena.add(wingmanDrone);
const screenSize={value:new T.Vector2(1,1)}, clockUniform={value:0}, inkScale={value:1};
const climate={value:new T.Vector4()},flashDir={value:new T.Vector3(-.52,.16,-1)};
const ink=0x201a25, steel=0x47404b, snow=0xffebbf, coral=0xf3411c;
const sea=0x10c6bf, lemon=0xffbe19, glass=0x19355a, ice=0x97fff8;
function rgb(c) {return [(c>>16)/255,((c>>8)&255)/255,(c&255)/255]}
const rgbV=c=>V(...rgb(c));
const vertexCommon=`
  attribute vec3 paint;
  attribute float kind;
  varying vec3 pigment;
  varying vec3 ns;
  varying float type;
  varying float dist;
  varying vec3 facing;
  varying vec3 partPos;
  void main(){
    vec4 view=modelViewMatrix*vec4(position,1.);
    pigment=paint;
    type=kind;
    ns=normalize(mat3(modelMatrix)*normal);
    facing=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
    partPos=position;
    dist=length(view.xyz);
    gl_Position=projectionMatrix*view;
  }`;
const fogShader=`
  uniform vec4 wx;
  vec3 haze(vec3 c,float z){
    float density=1.-exp(-max(z-65.,0.)*.00112);
    vec3 valley=mix(vec3(.37,.361,.58),vec3(1.,.624,.435),smoothstep(618.,1970.,z));
    valley=mix(valley,mix(vec3(.44,.247,.492),vec3(1.,.414,.29),smoothstep(513.,1800.,z)),wx.x);
    vec3 fog=mix(vec3(.112,.192,.393),vec3(.193,.431,.578),smoothstep(275.,1680.,z));
    valley=mix(valley,fog,wx.y);
    valley=mix(valley,vec3(.261,.315,.464)+wx.w*vec3(.21,.28,.45),wx.z);
    return mix(c,valley,density);
  }
  float dots(float size){
    vec2 cell=fract(mat2(.866,.5,-.5,.866)*gl_FragCoord.xy/size)-.5;
    return 1.-smoothstep(.16,.29,length(cell));
  }`;
const celMaterial=new T.ShaderMaterial({
  vertexShader:vertexCommon,side:T.DoubleSide,
  uniforms:{inkScale,wx:climate},
  fragmentShader:`
  uniform float inkScale;
  varying vec3 pigment;
  varying vec3 ns;
  varying float type;
  varying float dist;
  varying vec3 facing;
  varying vec3 partPos;
  ${fogShader}
  void main(){
    vec3 n=normalize(ns+vec3(.000001));
    float v=dot(n,normalize(mix(vec3(-.58,.81,.55),vec3(-.648,.73,-.42),smoothstep(43.,142.,dist))));
    vec3 base=pigment;
    float halfTone=dots(4.6*inkScale)*(1.-smoothstep(35.,440.,dist));
    vec3 shade=base*vec3(.463,.346,.49)+vec3(.045,.052,.131);
    vec3 warm=base*vec3(1.11,.973,.83)+vec3(.092,.056,.012);
    vec3 color=v<-.195 ? shade*(1.-.24*halfTone) : v<.39 ? mix(shade,base,.62) : warm;
    if(type<.5){
      vec3 eye=normalize(facing);
      float rim=1.-abs(dot(n,eye));
      float light=smoothstep(.55,.97,dot(n,normalize(vec3(-.28,.81,-.67))));
      float gloss=dot(n,normalize(eye+vec3(-.41,.77,-.48)));
      float spec=(smoothstep(.947,.958,gloss)+.74*smoothstep(.985,.993,gloss))*(1.-smoothstep(54.,270.,dist));
      float steelPart=1.-smoothstep(.09,.245,max(base.r,base.g)-base.b);
      float dust=sin(partPos.x*53.1-partPos.z*21.5+partPos.y*41.9);
      float wear=fract(sin(dot(floor(partPos*29.),vec3(12.78,3.4,1.2)))*4279.);
      float closeUp=1.-smoothstep(14.,74.,dist);
      float m=step(.782,n.y);
      color+=vec3(.068,.046,.023)*smoothstep(.89,.96,wear)*closeUp;
      color+=vec3(.182,.218,.314)*steelPart*(.50*m+.25)*closeUp;
      color=mix(color,vec3(.093,.089,.19),.13*smoothstep(.07,.85,-n.y));
      color+=vec3(.53,.83,.98)*smoothstep(.85,.97,rim)*(.074+.108*steelPart);
      color+=vec3(1.,.83,.463)*(smoothstep(.53,.95,rim)*light*.728+spec*(.093+.168*steelPart));
      color+=vec3(.24,.55,.86)*.112*steelPart*max(n.y,0.);
      float edgeLight=smoothstep(.82,.985,rim)*(.54+.32*light);
      color=mix(color,vec3(1.,.78,.427),edgeLight*closeUp);
      float reflected=smoothstep(.77,.823,abs(n.y))*(.4+max(0.,n.x)*.6);
      color+=vec3(.136,.112,.09)*reflected*steelPart*closeUp;
      color-=smoothstep(.955,1.,dust)*.025*(1.-smoothstep(12.,62.,dist));
    }
    if(type>.5 && type<1.5) color=base;
    if(type>1.5 && type<2.5){
      color= v<-.315 ? vec3(.427,.352,.522)-.045*halfTone :
             v<-.09?vec3(.79,.473,.496):v<.248 ? vec3(.996,.648,.428) : v<.57 ? vec3(1.,.866,.643) : vec3(1.,.983,.872);
      color=mix(color,vec3(1.,.93,.706),smoothstep(.77,.992,1.-abs(dot(n,normalize(facing))))*.433);
    }
    if(type>2.5 && type<3.5){
      float shine=dot(n,normalize(vec3(-.27,.82,-.5)));
      color=v<-.13?base*.60: v<.47?base:mix(base,vec3(.21,.69,.86),.55);
      if(shine>.89 || (n.y>.69 && n.y<.76)) color=vec3(.59,.94,1.);
    }
    if(type>3.5) color=base+vec3(.03);
    float z=type>1.5&&type<2.5 ? dist*.32 : type>3.5 ? dist*.43 : dist;
    if(type<3.5){
      float hero=1.-smoothstep(30.,126.,dist);
      float q=max(0.,dot(n,normalize(vec3(-.56,.51,-.67))));
      float glint=(.48+.52*q)*pow(1.-abs(dot(n,normalize(facing))),2.);
      color=mix(color,color*vec3(1.09,.753,.727)+vec3(.031,.008,.041)+vec3(.35,.172,.078)*(q*.38+glint),wx.x);
      vec3 dark=color*mix(vec3(.293,.396,.639),vec3(.761,.806,.969),hero);
      dark+=vec3(.089,.339,.563)*(q*.39+glint*.93)+vec3(.013,.018,.062);
      float windowLight=step(.85,base.r)*step(.52,base.g)*(1.-step(.405,base.b));
      dark=mix(dark,color*.85,windowLight*.39);
      color=mix(color,dark,wx.y);
      color+=wx.w*vec3(.269,.397,.534)*(.239+.76*max(n.y,0.));
    }
    gl_FragColor=vec4(haze(color,z),1.);
  }`
});
function makeInk(color,weight){
  return new T.ShaderMaterial({
    uniforms:{screenSize,inkScale,wx:climate,weight:{value:weight},inkColor:{value:rgbV(color)}},
    side:T.BackSide,
    vertexShader:`
      attribute vec3 rim;
      varying float dist;
      uniform vec2 screenSize;
      uniform float inkScale,weight;
      void main(){
        vec4 view=modelViewMatrix*vec4(position,1.);
        dist=length(view.xyz);
        vec4 v=projectionMatrix*view;
        vec3 direction=normalMatrix*rim;
        vec2 dir=direction.xy-direction.z*view.xy/min(-.1,view.z);
        vec2 n=dir/max(length(dir),.001);
        float width=weight*inkScale*clamp(1.11-0.16*log2(1.+dist*.026),.32,1.);
        v.xy+=2.*n*width*v.w/screenSize;
        v.z+=.000016*v.w;
        gl_Position=v;
      }`,
    fragmentShader:`
      varying float dist;
      uniform vec3 inkColor;
      ${fogShader}
      void main(){gl_FragColor=vec4(haze(inkColor,dist),1.);}`
  });
}
const lineArt=makeInk(0x19172b,2.18), fineArt=makeInk(0x302031,1.35), cloudArt=makeInk(0xd27658,1.21);
const airframeInk=makeInk(0x1a1429,2.77);
const xyz = p => p.isVector3 ? p : V(...p);
const geomCache=new Map();
function solid(name,create){
  if(!geomCache.has(name)) {
    const g=create();
    geomCache.set(name,g.index?g.toNonIndexed():g);
  }
  return geomCache.get(name);
}
// Batching the independent pieces allows a ship, a rock formation or a stretch
// of track, including all the paint on it, to render in one fill and one ink pass.
class Art {
  constructor() {this.pos=[];this.paint=[];this.norm=[];this.rim=[];this.kind=[]}
  vertex(p,n,e,c,k){
    this.pos.push(p.x,p.y,p.z);this.norm.push(n.x,n.y,n.z);this.rim.push(e.x,e.y,e.z);
    this.paint.push(c>>16,(c>>8)&255,c&255);this.kind.push(k);
  }
  face(points,color,k=0,center=null) {
    const ps=points.map(xyz);
    let n=ps[1].clone().sub(ps[0]).cross(ps[2].clone().sub(ps[0])).normalize();
    if(center && n.dot(ps[0].clone().sub(center))<0){n.negate();ps.reverse()}
    for(let i=2;i<ps.length;i++) for(const p of [ps[0],ps[i-1],ps[i]]){
      this.vertex(p,n,center?p.clone().sub(center).normalize():V(),color,k);
    }
  }
  shape(geo,pos,size,color,k,rot,round=false) {
    const p=xyz(pos), scale=xyz(size), q=rot?.isQuaternion ? rot : new T.Quaternion().setFromEuler(new T.Euler(...(rot||[0,0,0])));
    const {position,normal}=geo.attributes;
    const pt=V(),normalPt=V(),edge=V();
    for(let i=0;i<position.count;i++){
      pt.fromBufferAttribute(position,i);
      edge.copy(pt).normalize().applyQuaternion(q);
      normalPt.fromBufferAttribute(normal,i).divide(scale).normalize().applyQuaternion(q);
      pt.multiply(scale).applyQuaternion(q).add(p);
      this.vertex(pt,normalPt,round?normalPt:edge,color,k);
    }
  }
  box(pos,size,color,k=0,rot){this.shape(solid('box',()=>new T.BoxGeometry()),pos,size,color,k,rot)}
  orb(pos,size,color,k=0,rot,res=10){
    this.shape(solid('o'+res,()=>new T.SphereGeometry(1,res,Math.max(5,Math.round(res*.64)))),pos,size,color,k,rot,true);
  }
  rod(a,b,r,color,k=0,n=8,r2=r){
    a=xyz(a);b=xyz(b);
    const dir=b.clone().sub(a), length=dir.length();
    if(length<.0001)return;
    const ratio=Math.round(100*r2/r)/100;
    const geo=solid('c'+n+':'+ratio,()=>new T.CylinderGeometry(ratio,1,1,n,1,false));
    this.shape(geo,dir.clone().multiplyScalar(.5).add(a),[r,length,r],color,k,new T.Quaternion().setFromUnitVectors(Y,dir.normalize()));
  }
  ring(p,r,w,color,k=0,rot,n=32){
    const ratio=Math.max(.002,Math.round(w/r*1000)/1000);
    this.shape(solid('r'+ratio+':'+n,()=>new T.TorusGeometry(1,ratio,6,n)),p,[r,r,r],color,k,rot,true);
  }
  prism(polygon,thick,color,k=0) {
    const ps=polygon.map(xyz), bottom=ps.map(p=>p.clone().add(V(0,-thick,0)));
    const center=ps.reduce((s,p)=>s.add(p),V()).multiplyScalar(1/ps.length).add(V(0,-thick/2,0));
    this.face(ps,color,k,center);this.face(bottom,color,k,center);
    ps.forEach((p,i)=>{const j=(i+1)%ps.length;this.face([p,ps[j],bottom[j],bottom[i]],color,k,center)});
  }
  // Cross sections specified by longitudinal position, half-width, top and bottom.
  hull(sections,color,k=0) {
    const rows=sections.map(([z,w,t,b,x=0])=>{
      const bevel=(t-b)*.32;
      return [[-.58*w,t],[.58*w,t],[w,t-bevel],[.90*w,b+bevel*.55],[.55*w,b],[-.55*w,b],[-.90*w,b+bevel*.55],[-w,t-bevel]].map(([u,y])=>V(u+x,y,z));
    });
    const center=V();
    for(const row of rows) for(const p of row) center.add(p);
    center.multiplyScalar(1/(rows.length*8));
    this.face(rows[0],color,k,center);this.face(rows.at(-1),color,k,center);
    for(let j=1;j<rows.length;j++){
      const a=rows[j-1],b=rows[j];
      for(let i=0;i<8;i++){
        const next=(i+1)%8;
        this.face([a[i],a[next],b[next],b[i]],typeof color==='number'?color:color[i],k,center);
      }
    }
  }
  make(parent,line=lineArt) {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(this.norm,3));
    g.setAttribute('paint',new T.Uint8BufferAttribute(this.paint,3,true));
    g.setAttribute('rim',new T.Float32BufferAttribute(this.rim,3));
    g.setAttribute('kind',new T.Uint8BufferAttribute(this.kind,1));
    const group=new T.Group();
    if(line) group.add(new T.Mesh(g,line));
    group.add(new T.Mesh(g,celMaterial));
    if(parent)parent.add(group);
    return group;
  }
}
const cloudImage=new Image();
cloudImage.src=cloudTextureUrl;
await cloudImage.decode();
const panorama=new T.Texture(cloudImage);
panorama.wrapS=T.RepeatWrapping;
panorama.needsUpdate=true;
const sky=new T.Mesh(new T.SphereGeometry(3900,48,32),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{clock:clockUniform,wx:climate,flashDir,clouds:{value:panorama},sortie:{value:0}},
  vertexShader:`varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
    varying vec3 ray;
    uniform float clock,sortie;
    uniform sampler2D clouds;
    uniform vec4 wx;
    uniform vec3 flashDir;
    float starNoise(vec2 p){
      vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
      p3+=dot(p3,p3.yzx+33.33);
      return fract((p3.x+p3.y)*p3.z);
    }
    float stars(vec2 screen,float f){
      vec2 p=screen*f,cell=floor(p);
      float chance=starNoise(cell);
      vec2 shift=.27+.46*vec2(starNoise(cell+57.),starNoise(cell-32.));
      float radius=distance(fract(p),shift);
      return smoothstep(.895,.999,chance)*(1.-smoothstep(.01,.096,radius))*(.74+.26*cos(clock*1.7+chance*979.));
    }
    void main(){
      vec3 n=normalize(ray);
      float az=atan(n.x,-n.z),alt=asin(n.y);
      float turn=mix(.361,-.023,sortie);
      vec3 sun=normalize(vec3(mix(.031,-.49,sortie),mix(.112,.239,sortie)-wx.x*mix(.049,.137,sortie)+wx.y*mix(.012,.047,sortie),-1.));
      float d=length(n-sun);
      float a=atan(n.y-sun.y,n.x-sun.x);
      float spread=.63+.37*smoothstep(-.4,.89,.69*sin(a*23.+.219)+.35*sin(a*41.));
      float elev=alt+.113+(1.-sortie)*.204;
      vec3 col=mix(vec3(1.,.546,.332),vec3(1.,.81,.494),smoothstep(.025,.238,elev));
      col=mix(col,vec3(.193,.706,.861),smoothstep(.158,.451,elev));
      col=mix(col,vec3(.055,.278,.598),smoothstep(.297,.815,elev));
      col=mix(col,vec3(.04,.09,.256),smoothstep(.63,1.31,elev));
      float u=.5+(az-turn)*.15915494;
      vec2 coord=vec2(u-clock*.00038,.147+(alt+mix(.185,.135,sortie))*mix(1.062,.871,sortie));
      vec4 vapor=texture2D(clouds,coord);
      float cloud=vapor.a*smoothstep(-.095,.043,alt);
      vec3 sunset=mix(vec3(1.,.406,.237),vec3(1.,.706,.356),smoothstep(-.054,.072,alt));
      sunset=mix(sunset,vec3(.871,.284,.395),smoothstep(.058,.24,alt));
      sunset=mix(sunset,vec3(.356,.158,.494),smoothstep(.176,.55,alt));
      sunset=mix(sunset,vec3(.055,.069,.251),smoothstep(.427,1.16,alt));
      col=mix(col,sunset,wx.x);
      vec3 midnight=mix(vec3(.183,.388,.562),vec3(.021,.102,.284),smoothstep(-.056,.356,alt));
      midnight=mix(midnight,vec3(.011,.017,.112),smoothstep(.246,.903,alt));
      float neb=.5+.5*sin(3.*az+alt*4.+sin(az*9.7+alt*5.));
      midnight+=vec3(.101,.027,.148)*neb*smoothstep(.24,.69,alt);
      col=mix(col,midnight,wx.y);
      col=mix(col,vec3(.131,.164,.301)+vec3(.145,.188,.211)*(1.-smoothstep(0.,.53,alt)),wx.z*.76);
      if(wx.y>.005 && alt>-.1){
        float st=stars(vec2(az,alt),37.)+.52*stars(vec2(az,alt)+.73,69.);
        col+=vec3(.81,.978,1.)*st*wx.y*(1.-wx.z)*smoothstep(-.02,.12,alt);
      }
      float value=dot(vapor.rgb,vec3(.28,.53,.19));
      vec3 peach=mix(vec3(.235,.108,.338),vec3(.863,.235,.282),smoothstep(.211,.844,value));
      peach=mix(peach,vec3(1.,.716,.323),smoothstep(.751,.998,value));
      vec3 bank=mix(vapor.rgb,peach,wx.x);
      vec3 moonCloud=mix(vec3(.036,.061,.194),vec3(.194,.274,.538),smoothstep(.27,.911,value));
      moonCloud=mix(moonCloud,vec3(.356,.697,.82),smoothstep(.855,1.,value)*(.27+.66*exp(-1.8*d)));
      bank=mix(bank,moonCloud,wx.y);
      bank=mix(bank,mix(vec3(.114,.129,.235),vec3(.532,.583,.728),pow(value,2.84)),wx.z*.938);
      float r=.055+.018*sortie;
      float halo=exp(-max(d-r,0.)*9.);
      vec3 glow=mix(vec3(1.,.665,.245),vec3(1.,.415,.138),wx.x);
      vec3 sunlight=glow*(.372*halo+.116*exp(-d*3.)+.22*spread*exp(-d*2.67));
      float sunlit=(1.-wx.y)*(1.-wx.z);
      col=mix(col,bank,cloud*(1.-.845*wx.y*(1.-smoothstep(.03,.136,d))));
      col+=sunlight*sunlit;
      float disc=1.-smoothstep(r-.001,r+.001,d);
      col=mix(col,vec3(1.,.992,.811),disc*sunlit);
      if(wx.y>.001){
        vec2 v=vec2((n.x-sun.x)*1.076,n.y-sun.y)/r;
        float shadow=1.-smoothstep(.739,.764,length(v-vec2(.303,.218)));
        float craters=.16*(1.-smoothstep(.108,.129,length(v-vec2(-.56,.07))))+
                .24*(1.-smoothstep(.18,.202,length(v-vec2(-.172,-.56))))+
                .17*(1.-smoothstep(.06,.085,length(v-vec2(-.48,-.38))));
        vec3 moon=mix(vec3(.925,1.,1.)-craters*vec3(.69,.37,.214),vec3(.128,.327,.571),shadow);
        col+=vec3(.07,.418,.631)*(.56*halo+.066*spread)*(1.-wx.z*.74)*wx.y;
        col=mix(col,moon,disc*wx.y*(1.-.94*wx.z));
      }
      vec3 edge=mix(vec3(.963,.616,.411),vec3(.999,.399,.267),wx.x);
      edge=mix(edge,vec3(.183,.394,.556),wx.y);
      edge=mix(edge,vec3(.313,.363,.499),wx.z);
      col=mix(col,edge,1.-smoothstep(-.102,-.031,alt));
      float arc=max(0.,dot(n,flashDir));
      col+=wx.w*vec3(.417,.626,.89)*(.148+.884*pow(arc,21.));
      gl_FragColor=vec4(col,1.);
    }`
}));
sky.renderOrder=-30;scene.add(sky);

function place(obj,a) {
  obj.position.copy(a.p);
  obj.quaternion.copy(basis(a.r,a.u,a.f));
  return obj;
}
function softTexture() {
  const el=document.createElement('canvas'); el.width=el.height=128;
  const g=el.getContext('2d'),grad=g.createRadialGradient(64,64,0,64,64,64);
  for(const [p,a] of [[0,1],[.21,.8],[.43,.28],[.72,.077],[1,0]]) grad.addColorStop(p,'rgba(255,255,255,'+a+')');
  g.fillStyle=grad;g.fillRect(0,0,128,128);
  return new T.CanvasTexture(el);
}
const glowMap=softTexture();
function glow(parent,color,size,opacity=.75){
  const obj=new T.Sprite(new T.SpriteMaterial({map:glowMap,color,depthWrite:false,blending:T.AdditiveBlending,opacity}));
  obj.scale.setScalar(size);parent.add(obj);return obj;
}

const cream=snow,panel=0x908182;
const bloodRed=0xe52616,iron=0x39323c,rust=0x9f4129,brass=0xe99526,bone=0xffe8b3;
function spireSpike(b,a,end,r,c=bone){
  a=xyz(a);end=xyz(end);
  const joint=a.clone().lerp(end,.217);
  b.rod(a,joint,r*1.09,iron,0,7,r);
  b.rod(joint,end,r*.844,c,0,6,.009);
}
function checks(b,x,y,z,w,h,cols,rows,plane='front'){
  const cw=w/cols,ch=h/rows;
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const u=(i+.5)*cw-w*.5,v=(j+.5)*ch-h*.5,c=(i+j)%2?ink:bone;
    if(plane==='front')b.box([x+u,y+v,z],[cw,ch,.021],c,1);
    if(plane==='side')b.box([x,y+v,z+u],[.021,ch,cw],c,1);
    if(plane==='top')b.box([x+u,y,z+v],[cw,.021,ch],c,1);
  }
}
function bolt(b,x,y,z,r=.049){b.rod([x,y,z-r*.53],[x,y,z+r*.54],r,panel,0,6)}
function jaw(b,p,w,face=1){
  const pt=(x,y,z)=>V(p[0]+w*x,p[1]+w*y,p[2]+z*face*w);
  const plate=(x,y,z,h,k,c,rot=0)=>b.box(pt(x,y,z),[w*h,w*k,w*.052],c,1,[0,0,rot]);
  for(const s of [-1,1]){
    plate(s*.276,.076,0,.325,.336,bone,s*.06);
    plate(s*.193,-.093,.002,.348,.262,bone);
    plate(s*.198,.071,.04,.233,.096,ink,s*.315);
    plate(s*.044,.166,.021,.167,.204,bone);
    b.face([pt(.258*s,-.23,.051),pt(.48*s,-.076,.051),pt(.451*s,.118,.051)],bone,1);
    b.face([pt(.081*s,-.063,.033),pt(.002*s,.007,.033),pt(.002*s,-.083,.033)],ink,1);
    for(const i of [.052,.153,.255])plate(s*i,-.247,.002,.073,.141,bone);
  }
}
function warDriver(parent,id){
  const root=new T.Group();parent.add(root);
  const b=new Art(),head=new Art();
  const green=id%3===0?0x65b82c:id%3===1?0x7da736:0x89c43e;
  const lime=0x96d448,shade=0x316b28;
  const paint=hangar[id].paint;
  b.orb([0,1.933,.227],[.972,.728,.634],0x482a27,0,null,8);
  b.box([0,2.04,-.344],[1.161,.64,.284],iron);
  for(const s of [-1,1]){
    b.orb([s*.878,2.143,.171],[.461,.477,.456],green);
    b.orb([s*.901,2.388,.168],[.58,.452,.593],iron,0,null,8);
    b.orb([s*.925,2.445,.15],[.561,.457,.547],paint,0,null,8);
    for(let j=-1;j<=1;j++){
      const x=s*(.94+j*.259);
      spireSpike(b,[x,2.668,.17],[x+s*(.14+.089*j),3.056+.174*(j===0),.111],.117,j===1?panel:bone);
      bolt(b,x,2.47,-.344+Math.abs(j)*.057,.066);
    }
    b.rod([s*1.089,2.137,-.072],[s*.769,1.868,-.747],.307,green,0,8,.254);
    b.rod([s*.899,1.916,-.571],[s*.77,1.88,-.831],.281,iron);
    b.orb([s*.626,1.943,-.897],[.29,.237,.225],lime,0,null,8);
    for(let i=0;i<3;i++)b.box([s*(.47+i*.132),1.925,-1.061],[.111,.24,.12],green);
    b.box([s*.62,1.844,.791],[.159,.935,.15],0x7a4226,0,[0,0,s*.117]);
  }
  b.ring([0,1.918,-.847],.633,.074,ink,1,[-.451,0,0],16);
  b.make(root);
  // A jutting jaw, pointed ears, goggles and a welded steel cap give the driver a readable profile.
  head.orb([0,.106,0],[.66,.732,.619],green,0,null,11);
  head.box([0,-.174,-.327],[1.086,.502,.623],shade);
  head.hull([[-.858,.40,-.068,-.419],[-.683,.596,-.031,-.483],[-.291,.639,-.044,-.409]],green);
  head.box([0,-.028,-.759],[.923,.154,.141],ink,1);
  for(const s of [-1,1]){
    const tip=[s*1.016,.403,.172];
    head.face([[s*.519,.275,-.231],tip,[s*.596,-.066,-.094]],green,1);
    head.face([[s*.516,.286,.168],tip,[s*.613,-.059,.064]],shade,1);
    head.face([[s*.617,.151,-.206],[s*.919,.352,.062],[s*.681,-.006,-.095]],shade,1);
    head.rod([s*.531,.244,-.122],tip,.067,green,0,6,.006);
    head.rod([s*.599,-.041,-.04],tip,.055,green,0,6,.006);
    head.orb([s*.317,.276,-.487],[.263,.156,.14],0x28412a,0,[0,0,s*.264],8);
    head.orb([s*.302,.259,-.593],[.144,.078,.057],0xffc82c,1,[0,0,s*.243],8);
    head.orb([s*.271,.249,-.644],[.046,.057,.026],ink,1,null,7);
    head.box([s*.317,.398,-.564],[.523,.129,.192],shade,0,[.044,s*.227,s*.293]);
    head.orb([s*.483,.07,-.443],[.179,.16,.207],green,0,null,7);
    head.rod([s*.431,-.188,-.738],[s*.534,.019,-.892],.137,bone,0,7,.092);
    head.rod([s*.534,.019,-.892],[s*.509,.207,-.868],.092,bone,0,7,.007);
    for(const i of [.062,.198,.309])head.rod([s*i,-.104,-.833],[s*i,-.102+(.077+i*.144),-.847],.055,bone,0,5,.021);
    head.box([s*.629,.292,.083],[.094,.259,.62],iron,0,[-.157,0,0]);
    head.rod([s*.561,.34,.108],[s*.698,.34,.108],.194,steel);
    head.rod([s*.701,.34,.108],[s*.728,.34,.108],.119,brass);
  }
  head.orb([0,.139,-.636],[.246,.148,.191],lime,0,null,8);
  for(const s of [-1,1])head.orb([s*.105,.113,-.787],[.046,.037,.055],shade,1,null,6);
  head.orb([0,.613,.017],[.726,.452,.674],iron,0,null,10);
  head.rod([0,.454,0],[0,.586,0],.73,ink,1,12,.716);
  head.box([0,.978,0],[.232,.168,.71],paint,0,[.079,0,0]);
  head.box([0,.696,.642],[.226,.349,.088],paint);
  for(const s of [-1,1]){
    head.rod([s*.272,.722,-.471],[s*.272,.722,-.723],.245,ink,0,10);
    head.rod([s*.272,.722,-.723],[s*.272,.722,-.776],.184,brass,0,10);
    head.rod([s*.272,.722,-.78],[s*.272,.722,-.8],.14,0x52dcdd,1,10);
    head.orb([s*.272-.05,.775,-.805],[.046,.031,.018],cream,1,null,6);
    for(let j=0;j<3;j++)bolt(head,s*(.16+j*.154),.54,.723-.033*j*j,.048);
  }
  if(id===3||id===6){
    for(const s of [-1,1])spireSpike(head,[s*.414,.79,.025],[s*1.173,1.467,.174],.199,bone);
    checks(head,0,.641,.721,.649,.241,6,2);
  }else if(id===2||id===4){
    for(let j=-2;j<=2;j++)spireSpike(head,[0,.931,j*.212],[0,1.465,j*.26],.14,paint);
  }else spireSpike(head,[0,1.012,0],[0,1.438,.057],.155,panel);
  const skull=head.make(root);skull.position.set(0,2.847,-.037);
  skull.rotation.y=id?0:.38;
  return skull;
}

const moving=[];
function animateObject(parent,obj,fn) {moving.push({parent,obj,fn});return obj}
function clouds(parent,groups) {
  const b=new Art();
  for(const [x,y,z,s] of groups){
    b.orb([x,y,z],[s,s*.43,s*.73],snow,2,null,12);
    for(let j=0;j<8;j++){
      const a=j*2.4,r=s*range(.32,.66);
      b.orb([x+s*Math.sin(a)*.83,y+range(-.07,.27)*s,z+s*Math.cos(a)*.59],
        [r*1.25,r*range(.64,1.08),r],snow,2,null,10);
    }
    b.orb([x,y+.32*s,z],[.7*s,.63*s,.58*s],snow,2,null,12);
  }
  b.make(parent,cloudArt);
}
function cloudSea(parent) {
  for(let x=-1200;x<2750;x+=535){
    const rows=[];
    for(let z=-1640;z<1830;z+=440) rows.push([x+range(-100,100),range(-411,-340),z,range(276,344)]);
    clouds(parent,rows);
  }
  for(let i=0;i<16;i++){
    const a=i*TAU/16;
    clouds(parent,[[660+Math.cos(a)*1720,range(-230,15),-50+Math.sin(a)*1520,range(250,411)]]);
  }
}
function spire(parent,x,y,z,s,slim=1) {
  const b=new Art(), count=10;
  const edges=Array.from({length:count},(_,i)=>{
    const a=(i+range(-.22,.22))*TAU/count;
    return V(Math.sin(a)*range(.88,1.12),0,Math.cos(a)*range(.92,1.08));
  });
  const terraces=[
    [-3.34,.17,0x7e5573],[-2.38,.56,0xae6770],[-1.70,.81,0xd77e6c],
    [-1.48,.89,0x944862],[-1.43,.95,0xffad76],[-1.35,.99,iron],[-1.29,.98,0xffaf42],
    [-1.27,.77,0xa25155],[-.93,.71,0xe78058],[-.86,.82,0xffab71],[-.82,.8,0x672d31],
    [-.75,.82,0xffb345],[-.74,.56,0xb85451],[-.32,.53,0xf39261],[-.23,.60,0xc7574b],
    [-.16,.6,0xffc28a],[-.115,.65,iron],[-.048,.64,0xdf6432],[0,.61,0xf79e45]
  ];
  let prev;
  for(const [h,r,c] of terraces) {
    const row=edges.map(v=>V(v.x*r,h*slim,v.z*r));
    if(prev){
      for(let j=0;j<count;j++){
        const j2=(j+1)%count;
        b.face([prev[j],prev[j2],row[j2],row[j]],prev.color,0,V(0,h*slim-.035,0));
      }
    }
    prev=row;prev.color=c;
  }
  b.face(prev,0xe1813d,1);
  paintTowers(b);
  for(let i=0;i<13;i++){
    const phase=TAU*i/13,dist=i%2?.487:.331;
    const p=V(dist*Math.cos(phase),-.032,dist*Math.sin(phase));
    const h=.08+.044*(i%4);
    b.box(p.clone().add(V(0,h*.5,0)),[.151,h,.142],i%2?iron:rust);
    b.box(p.clone().add(V(0,h+.015,0)),[.166,.036,.151],steel);
    b.box(p.clone().add(V(0,h-.038,.073)),[.102,.026,.021],i%3?lemon:bloodRed,4);
  }
  for(const j of [-1,0,1]){
    const h=j===0?.427:.289;
    const at=y=>[j*.233-.062,y,-.19];
    b.rod(at(.01),at(h),.077,iron,0,9,.048);
    for(let k=0;k<3;k++)b.rod(at(h-.079*k),at(h-.079*k-.033),.058+.005*k,k%2?brass:bloodRed,0,9);
    for(let k=0;k<4;k++){
      const r=.036+.024*k;
      b.orb([j*.233-.067+.016*k*k,h+.047+.099*k,-.19-.041*k],[r*1.39,r,r],k>2?0x947367:0x695462,0,null,6);
    }
  }
  const obj=b.make(parent,fineArt);obj.scale.setScalar(s);obj.position.set(x,y,z);
  return obj;
}
function wheel(parent,x,y,z,r,rotation=0){
  const axis=new T.Group();parent.add(axis);axis.position.set(x,y,z);axis.rotation.y=rotation;
  const b=new Art(),blade=new Art();
  for(const s of [-1,1]){
    b.rod([s*.741,-1.526,-.191],[s*.139,0,-.196],.085,iron,0,6);
    b.rod([s*.084,0,-.201],[s*.75,-1.34,-.198],.048,brass,0,5);
    b.rod([s*.537,-.994,-.19],[-s*.213,-.21,-.19],.035,iron,0,5);
  }
  b.ring([0,0,0],.801,.076,iron,0,null,24);
  b.ring([0,0,0],.694,.032,brass,0,null,24);
  b.rod([0,0,-.264],[0,0,.17],.328,bloodRed,0,12);
  b.rod([0,0,.167],[0,0,.192],.282,ink,1,12);
  jaw(b,[0,0,.233],.483);
  for(let i=0;i<18;i++){
    const a=TAU*i/18,p=(phi,t,z=.02)=>[t*Math.cos(phi),t*Math.sin(phi),z];
    blade.face([p(a,.805),p(a+.203,1.095),p(a+.35,.811)],i%2?bone:panel,0);
    if(i%3===0){
      blade.face([p(a,.173),p(a+.349,.179),p(a+.846,.789),p(a+.233,.792)],i%2?bloodRed:lemon,1);
      blade.rod(p(a,.12,.035),p(a+.38,.79,.035),.034,iron);
    }
  }
  b.make(axis,fineArt);
  const rotor=blade.make(axis,fineArt);axis.scale.setScalar(r);
  animateObject(parent,rotor,(o,t)=>o.rotation.z=t*.63);
}

let muted=false;
// Short, original PCM layers. Build them once and vary the timing and pitch per event.
function forgeSounds(){
  const sr=24000,random=seeded(713921),samples={};
  const noise=()=>random()*2-1;
  function make(name,len,build,drive=1){
    const data=new Float32Array(Math.round(sr*len));
    function layer(start,dur,amp,fn,attack=.0007){
      const from=Math.floor(sr*start),end=Math.min(data.length,from+Math.ceil(sr*dur));
      for(let i=from;i<end;i++){
        const t=(i-from)/sr;
        data[i]+=amp*fn(t,t/dur)*Math.min(1,t/attack,(end-i)/145);
      }
    }
    // Resonant filters keep the noise layered with the lower mechanical thump.
    function grit(start,dur,amp,lo,hi,fall=5,attack=.0004){
      const lf=1-Math.exp(-TAU*lo/sr),hf=1-Math.exp(-TAU*hi/sr);
      let l=0,h=0;
      layer(start,dur,amp,(t,u)=>{
        h+=hf*(noise()-h);l+=lf*(h-l);
        return (h-l)*Math.exp(-u*fall);
      },attack);
    }
    function tone(start,dur,amp,hz,end,decay=5,attack=.0004,dist=0){
      let phase=random()*.23;
      layer(start,dur,amp,(t,u)=>{
        phase+=TAU*(end+(hz-end)*Math.exp(-u*6))/sr;
        return (Math.sin(phase)+dist*Math.sin(phase*2.012+.4))*Math.exp(-u*decay);
      },attack);
    }
    function thunk(at,scale,power){
      grit(at,.035,.71*power,1050,8540,7);
      grit(at+.001,.088,1.32*power,290,1690);
      for(const [f,a] of [[482,.231],[1108,.128],[1743,.101],[3031,.087],[4013,.038]])tone(at,.105,power*a,f*scale,f*.97*scale,5);
      tone(at,.079,.51*power,220*scale,78*scale,6,.0005,.31);
    }
    build({layer,grit,tone,thunk});
    let dc=0;
    for(let i=0;i<data.length;i++){
      const v=data[i];dc+=.007*(v-dc);data[i]=Math.tanh(drive*(v-dc))*.92;
    }
    samples[name]=data;
  }
  // Close gun reports. Pitch and mechanical timing vary independently by take.
  // The short pressure pulse leaves room for the next shot in a long burst.
  for(const hull of [0,3,5]){
    const fast=hull===3,twin=hull===5;
    const width=fast?.71:twin?1.48:1;
    for(let v=0;v<6;v++){
      const pitch=(1+.036*noise())*(fast?1.13:twin?.78:1);
      const breech=(fast?1.16:twin?.76:.91)*(1+.025*noise());
      make('shot'+hull+v,.265*width,({layer,grit,tone})=>{
        // A sharp front and rarefaction, followed by the much lower barrel report.
        const at=.0013;
        layer(at,.009,1.82,t=>{
          const z=t*1560*pitch;
          return (1-z)*Math.exp(-z*.79);
        },.000075);
        grit(at,.012,1.66,1580,9240,4.6,.00008);
        grit(at+.00025,.033*width,2.38,664,4510,5.85,.00014);
        grit(at+.00062,.083*width,3.42,174,1520,6.34,.0003);
        grit(at+.0012,.137*width,4.12,60,532,6.41,.0011);
        layer(at,.116*width,.96,(t,u)=>{
          const phase=TAU*(pitch*77*t+.34*(1-Math.exp(-t*420*pitch)));
          return (Math.sin(phase)+.53*Math.sin(2.02*phase+.33)+.19*Math.sin(3.1*phase))*Math.exp(-u*5.62);
        },.00028);
        tone(at+.001,.092*width,.81,239*pitch,143*pitch,4.41,.001,.21);
        grit(at+.004,.084*width,2.83,88,412,5.1,.002);
        tone(at+.002,.062*width,.29,364*pitch,227*pitch,5.16,.0006,.26);
        // Two short reflections from the cowling and opposite wing.
        const j=.0094+.0028*random();
        grit(j,.039*width,1.22,360,2630,5.7,.00055);
        grit(j+.008,.082*width,1.4,110,973,6,.0017);
        grit(j+.023,.188*width,1.58,58,446,5.1,.004);
        grit(j+.034,.176*width,.61,144,1054,5.4,.012);
        // Backstop, belt link and bolt slamming home.
        const metal=(time,strength,scale)=>{
          grit(time,.012,.97*strength,1300,7950,5,.00011);
          grit(time,.029,.98*strength,316,2611,6,.00024);
          for(const [freq,gain] of [[411,.18],[716,.153],[1398,.094],[2461,.069],[3895,.036]]){
            const f=freq*scale*breech;
            tone(time,.046,strength*gain,f,f*.982,6,.00024);
          }
        };
        const kick=width*(.0245+.004*random());
        metal(kick,.72,1);
        metal(kick*1.96,.54,1.37);
        tone(kick,.047*width,.23,229*pitch,119*pitch,5.58,.00062,.32);
        if(twin){
          grit(.014,.27,3.54,41,358,6.9,.004);
          tone(.024,.219,.55,96,45,5.32,.003,.29);
          metal(.122,.75,.82);
        }
      },1.29);
    }
  }
  // Distant hostile guns sit higher in the mix than the pilot's own weapons.
  make('shot10',.27,({thunk,grit,tone})=>{
    thunk(0,1.23,.79);grit(.002,.063,2.19,517,4770,6);
    grit(.004,.143,3.52,150,1860,6.3);
    tone(.003,.112,.68,246,113,6,.00042,.26);
    grit(.032,.185,1.74,197,1068,5.8,.006);
  },1.35);
  // The last shot alone leaves the sound of the bolt and the receding echo.
  make('runout',.68,({grit,tone})=>{
    grit(0,.069,.4,886,3392,4.4,.008);
    grit(.018,.023,.69,1572,7140,5.78);
    for(const [hz,g] of [[526,.15],[967,.137],[1836,.127],[3351,.085]]){
      tone(.018,.097,g,hz,hz*.988,6,.00018);
      tone(.047,.064,g*.53,hz*1.16,hz*1.14,5.1,.00025);
    }
    grit(.002,.301,1.53,95,765,4.8,.02);
    grit(.011,.554,2.59,54,422,4.61,.037);
    grit(.052,.385,.62,159,1720,4.39,.027);
    grit(.134,.51,1.27,83,769,5.17,.041);
  },1.18);
  // Layers that follow the fitted hardware.
  make('bore',.441,({grit,tone,thunk})=>{
    tone(.002,.208,.96,131,49,5.9,.0007,.49);
    grit(.003,.224,4.55,40,625,6);
    grit(.01,.226,2.81,155,956,6.42);
    thunk(.074,.69,.86);thunk(.098,.936,.57);grit(.086,.299,2.374,83,449,5);
  },1.55);
  make('belt',.126,({grit,tone,thunk})=>{
    thunk(0,1.66,.8);grit(.007,.044,1.27,865,5090,3);
    tone(.01,.072,.31,584,345,5,.0004,.38);
    thunk(.022,.975,.742);grit(.041,.061,1.21,376,3640,4);
  });
  make('scatter',.442,({grit,thunk,tone})=>{
    for(let j=0;j<3;j++){
      const at=.009*j;
      grit(at,.105,2.43,290+j*90,6378-j*1360,5);
      grit(at+.006,.218,3.15,103,1178,5.4);
      tone(at,.121,.421,167+17*j,71,5.421,.001,.357);
    }
    grit(.027,.333,1.614,283,3176,5.24,.012);
    thunk(.081,.85,.794);thunk(.121,1.396,.427);
  },1.345);
  make('coil',.205,({grit,layer,tone})=>{
    let p=0;
    layer(.001,.211,.743,(t,u)=>{
      p+=TAU*(168+1551*Math.exp(-15*u)+noise()*56)/sr;
      return Math.tanh(2.17*Math.sin(p+.69*Math.sin(p*3.11)))*Math.exp(-5.91*u);
    });
    tone(.011,.172,.574,866,145,4.6,.002,.45);grit(.017,.121,1.32,2102,7280,4);
  });
  make('zap',.324,({grit,tone,layer})=>{
    for(let i=0;i<7;i++)grit(.00072*i*i*3.24,.028,1.93-i*.16,616,7290);
    tone(0,.21,.784,894,90,4.7,.0005,.47);
    tone(.014,.186,.28,371,79,5.7,.001,.33);
    layer(0,.192,.262,(t,u)=>(noise()+Math.sign(Math.sin(TAU*(123*t+3*Math.sin(t*54)))))*Math.exp(-u*5.9));
    grit(.059,.226,1.56,111,1247);
    tone(.041,.141,.277,1230,282,4.9,.003,.23);
  },1.377);
  make('coolant',.318,({tone,grit,thunk})=>{
    grit(0,.249,1.55,1618,7516,5,.011);grit(.012,.25,1.134,396,3652,4.36,.016);
    for(const f of [986,1479,1980])tone(.013,.225,.172,f*.893,f,4.56,.001);
    tone(.009,.178,.25,432,737,4.3,.002,.146);
    thunk(.031,1.521,.529);
  });
  make('shiver',.531,({tone,grit})=>{
    grit(.002,.353,1.467,1092,7080,3,.038);
    for(const [i,f] of [739,1109,1480,2217].entries()){
      tone(.021*i,.352,.232,f*1.006,f,5,.002);
      tone(.021*i,.286,.169,f*1.012,f*1.022,5.86,.003);
    }
  });
  make('burst',.659,({tone,grit,thunk})=>{
    grit(.001,.059,2.491,601,5674,5);grit(.003,.21,4.16,206,1984,5);
    tone(.003,.316,1.074,183,43,5.2,.002,.575);
    tone(.037,.321,.764,102,39,5.44,.003,.292);
    grit(.027,.259,3.726,64,690,6);
    grit(.008,.57,4.8,41,464,5.74,.017);
    for(let j=0;j<4;j++)thunk(.041+.061*j,.782+random()*.78,.62-j*.123);
  },1.461);
  make('install',.83,({grit,tone,thunk})=>{
    thunk(0,.873,.915);grit(.016,.206,1.382,208,3121,3,.023);
    for(let j=0;j<5;j++)thunk(.011+.027*j,1.45-j*.112,.4);
    thunk(.17,.591,1.44);thunk(.206,.953,1.19);
    grit(.17,.319,2.92,44,650,6);
    for(const [i,f] of [277.18,415.3,554.36].entries()){
      tone(.19+i*.059,.425,.316,f*.932,f,4,.009,.394);
      tone(.19+i*.059,.341,.102,f*1.93,f*2,5,.011);
    }
  });

  make('shell',.387,({thunk,tone,grit})=>{
    for(const [time,v] of [[0,1],[.074,.52],[.122,.24]]){
      for(const hz of [1728,2761,4140])tone(time,.146,.274*v,hz,hz,4.7);
      grit(time,.019,.41*v,1694,7357);
    }
  });
  make('load',.646,({thunk,grit})=>{
    thunk(0,.766,1.08);grit(.024,.24,1.03,373,2635,3,.017);
    for(let j=0;j<6;j++)thunk(.077+.025*j,1.55+j*.038,.34);
    thunk(.256,1.47,.81);thunk(.347,.69,.954);grit(.354,.2,1.8,130,831,4);
  });
  make('ready',.248,({thunk,grit})=>{thunk(0,1.25,1);thunk(.062,.725,1);grit(.032,.079,1.4,509,3111)});
  make('hit',.512,({thunk,grit,tone})=>{
    thunk(0,.662,1.4);grit(.001,.177,1.912,297,3762);
    tone(.002,.213,.77,158,61,5,.001,.48);
    for(const hz of [211,384,862,1169])tone(0,.314,.193,hz,hz*.93,5,.001,.26);
    grit(.016,.36,2.87,55,535,6.4);
    thunk(.083,1.316,.521);thunk(.116,.859,.26);
  });
  for(let j=0;j<4;j++){
    const f=[1,.883,1.13,.779][j];
    make('ping'+j,.289,({thunk,grit,tone})=>{
      thunk(0,1.126*f,1.14);grit(.003,.118,2.338,871,5523);
      tone(.003,.168,.362,519*f,245*f,6.2,.0007,.241);
      for(const h of [1141,1851,2361])tone(.006,.137+.07*random(),.107,h*f*1.046,h*f,5.3,.001,.143);
      if(j===1)tone(.027,.161,.159,1920,641,4.6,.006,.236);
    },1.13);
  }
  make('boom',1.763,({grit,tone,thunk,layer})=>{
    thunk(0,.604,1.62);grit(.001,.166,1.681,782,6273);
    grit(.002,.593,3.797,163,2331,6.14);
    grit(.004,.435,4.05,51,786,5.21);
    tone(.003,.42,1.089,159,36,5.15,.001,.518);
    tone(.052,.726,.561,87,31,5.714,.014,.21);
    grit(.026,1.721,6.16,32,374,5.16,.058);
    grit(.175,1.11,1.927,127,1249,4,.066);
    for(let j=0;j<8;j++){
      const t=.038+j*.08+.042*random();
      grit(t,.396,2.81-j*.29,44,710,5.116,.002);
      thunk(t,.634+.83*random(),.71-j*.07);
    }
    for(let j=0;j<6;j++){
      const t=.115+random()*.83;
      grit(t,.13,.912,573,5516,6);
      tone(t,.156,.119,426+random()*761,157+random()*318,5,.001,.28);
    }
  },1.394);
  make('debris',1.241,({grit,thunk,tone})=>{
    for(let i=0;i<12;i++){
      const t=i*.0063*(i+1)+.023*random();
      thunk(t,.741+random()*1.39,.733-.039*i);
      grit(t,.31,1.2-i*.081,215,2625);
      if(i%4===1)tone(t,.215,.172,1727+noise()*628,584,6);
    }
    grit(.054,1.112,2.54,111,831,5,.183);
  });
  make('pass',.417,({layer,grit})=>{
    let p=0;
    layer(0,.391,.34,(t,u)=>{
      p+=TAU*(92+868/(1+Math.exp(28*(u-.312)))+noise()*61)/sr;
      return Math.sin(p+.28*Math.sin(p*2.131))*Math.exp(-97*(u-.31)**2);
    });
    grit(.029,.233,1.456,361,3011,2.831,.079);
    grit(.081,.309,4.613,86,841,5.12,.019);
  });

  make('wham',.742,({thunk,grit,tone})=>{
    thunk(0,.53,2.06);grit(0,.613,3.18,60,552);
    for(const hz of [81,124,236,599,1047,1896])tone(0,.556,.246,hz,hz*.912,5,.001,.251);
    thunk(.059,.67,.958);thunk(.188,.789,.33);
  });
  make('boost',1.02,({tone,grit,thunk})=>{
    thunk(0,.66,.93);tone(.018,.34,.631,161,45,5,.002,.28);
    grit(0,.897,2.74,44,579,3,.048);
    grit(.023,.899,.946,528,4068,3,.083);
    tone(.052,.901,.121,199,626,2.98,.063,.27);
    for(let i=0;i<4;i++)grit(.047+.052*i,.226,1.91,140,1000);
  });
  make('fly',.531,({tone,grit})=>{
    grit(.029,.493,2.417,80,1690,2.62,.178);
    tone(.038,.483,.263,536,91,3.2,.089,.61);
  });
  make('gust',1.29,({grit})=>{grit(0,1.22,2.37,57,816,1.68,.145);grit(.045,1.18,.59,614,3801,2.19,.171)});
  make('twist',1.318,({grit,tone})=>{
    grit(0,1.19,2.67,161,905,1.87,.12);tone(.027,1.131,.34,251,65,2.11,.19,.71);
  });

  // Three different throats, each with a moving rough pitch and resonant vowels.
  make('roar',1.372,({layer,grit})=>{
    for(let voice=0;voice<3;voice++){
      const f0=[87,108,69][voice],filters=[0,1,2].map(()=>({y:0,z:0}));
      let phase=0,jitter=0;
      layer(voice*.046,1.158-voice*.032,.42,(t,u)=>{
        const open=smooth(0,.24,u)*(1-smooth(.642,1,u)*.67);
        jitter=.928*jitter+.072*noise();
        phase+=TAU*f0*(.834+.422*open-.148*u+.052*Math.sin(36*t+voice)+jitter*.273)/sr;
        const excitation=(Math.tanh(2.54*Math.sin(phase))+.48*Math.sin(phase*.5)+.48*noise())*(1+.45*Math.sin(phase*.473));
        let sum=0;
        for(let i=0;i<3;i++){
          const f=(i===0?329+436*open:i===1?581+585*open:2020+232*open)*(1+.042*voice);
          const q=[.988,.978,.965][i],s=filters[i];
          const y=2*q*Math.cos(TAU*f/sr)*s.y-q*q*s.z+(1-q)*excitation;
          sum+=(y-s.z)*[1,.732,.31][i];s.z=s.y;s.y=y;
        }
        return Math.tanh(4.1*sum)*smooth(0,.127,u)*(1-smooth(.63,1,u));
      });
    }
    grit(.138,.952,.334,96,1407,2.25,.073);
  },1.224);
  for(const [name,hz,len] of [['count',129,.292],['go',184,.792],['alarm',275,.291],['win',228,.776]]){
    make(name,len,({layer,thunk,grit})=>{
      thunk(0,.88,.47);
      for(let i=0;i<2;i++){
        let p=0;
        layer(.003+i*.027,len-.038,.403,(t,u)=>{
          p+=TAU*hz*(i?1.493:1)*(.88+.12*smooth(0,.031,t)-.08*smooth(.714,1,u)+.006*Math.sin(t*33))/sr;
          return Math.tanh(1.72*Math.sin(p)+.412*Math.sin(p*3.012)+.274*Math.sin(p*2.07))*(1-smooth(.644,1,u));
        },.016);
      }
      grit(.008,len-.015,.545,240,1440,4);
    });
  }
  make('rocket',.921,({grit,thunk,tone})=>{
    thunk(0,.61,.919);grit(.017,.871,3.419,72,932,3.47,.035);
    grit(.027,.719,2.136,930,4227,3.847,.04);
    tone(.01,.461,.631,155,53,4);tone(.064,.741,.194,980,138,4.271,.011,.326);
  });
  make('cannon',.653,({grit,thunk,tone})=>{
    thunk(0,.826,1.1);grit(.005,.523,3.68,131,2017,4.53);tone(.002,.386,1.118,183,38,4,.001,.34);
  });
  make('spinup',.799,({grit,layer,thunk})=>{
    let phase=0;
    layer(0,.792,.268,(t,u)=>{
      phase+=TAU*(45+156*(1-Math.exp(-t*5)))/sr;
      return (Math.sin(phase)+.353*Math.sin(phase*4)+.416*noise())*(1-smooth(.56,1,u));
    },.024);
    grit(.027,.72,.75,367,1656,2.8,.172);
    for(let i=0;i<9;i++)thunk(.05+.103*i-.0057*i*i,1.07+i*.11,.302);
  });
  make('rack',.259,({grit,thunk})=>{
    grit(0,.096,.914,480,4094,4);
    thunk(0,1.774,.866);thunk(.068,.78,1.136);thunk(.103,1.338,.393);
  });
  make('salvo',.333,({grit,tone,thunk})=>{
    thunk(0,1.56,.89);grit(.009,.315,2.89,177,2617,3.6,.012);tone(.013,.273,.55,141,419,3.35,.017,.36);
  });
  make('storm',.623,({grit,tone,thunk})=>{
    tone(0,.178,.7,188,1407,1.51,.012,.43);thunk(.048,1,1);
    for(let i=0;i<6;i++){const t=i*.039+.043;grit(t,.132,1.54,724,7912,6);tone(t,.129,.5,1979-i*207,93,5.87,.001,.79)}
    tone(.081,.53,1.32,149,51,3.89);
  });
  make('harpoon',.401,({thunk,grit,tone})=>{
    thunk(0,.919,1.2);tone(.012,.264,.9,327,65,4.71);grit(.02,.36,2.41,392,3411,4.4);
    for(let i=0;i<8;i++)thunk(.035+i*.038,1.91+i*.085,.496);
  });
  make('latch',.959,({thunk,grit,tone})=>{
    thunk(0,.77,1.14);thunk(.037,1.7,.666);tone(.012,.861,.314,74,458,1.38,.127,.59);
    grit(0,.35,2.17,167,2151,5.34);
    for(let i=0;i<15;i++)thunk(.065+.081*i-.00192*i*i,1.37+i*.107,.447);
  });
  make('snap',.49,({thunk,grit,tone})=>{
    thunk(0,.87,1.06);grit(.012,.38,2.94,601,5883,4.74);tone(.008,.44,.882,329,69,4.3,.001,.37);
  });
  make('inferno',1.56,({thunk,grit,tone})=>{
    thunk(0,.785,.97);grit(.01,1.535,2.35,70,1051,.58,.096);
    for(let i=0;i<18;i++){grit(.076*i,.19,1.3,82,2504,3,.036);tone(.076*i,.24,.42,97+i%3*19,41,4.1,.031,.27)}
  });
  make('siren',.791,({tone})=>{
    for(let j=0;j<3;j++){tone(j*.244,.191,.39,445,788,1.2,.025,.296);tone(j*.244,.19,.26,326,597,1.4,.022)}
  });
  // 72 crank revolutions per loop. Nine cylinders fire in two turns.
  const n=sr*3,engine=new Float32Array(n),prop=new Float32Array(n),wind=new Float32Array(n);
  const strength=[1,.78,.97,.75,.81,1,.69,.84,.73],pulses=324;
  for(let j=0;j<pulses;j++){
    const start=mod(Math.round((j+.051*noise())*n/pulses),n),force=strength[j%9]*(.96+.13*noise());
    let rumble=0;
    for(let i=0;i<sr*.063;i++){
      const t=i/sr;
      rumble+=.183*(noise()-rumble);
      const pulse= Math.sin(TAU*(83*t+.385*(1-Math.exp(-586*t))))+
        .525*Math.sin(TAU*t*221)+.214*Math.sin(TAU*t*537)+rumble*1.54;
      engine[(start+i)%n]+=force*Math.exp(-124*t)*pulse*Math.min(1,3928*t);
    }
  }
  let w=0,h=0,air=0,low=0,dc=0;
  for(let i=0;i<n;i++){
    const theta=TAU*i/n,cycle=theta*72+.027*Math.sin(theta*6),blade=3*cycle;
    const flutter=1+.077*Math.sin(theta*13)+.041*Math.sin(theta*4);
    w+=.463*(noise()-w);h+=.084*(w-h);
    air+=.157*(noise()-air);low+=.021*(air-low);
    const motor=engine[i]*flutter+.271*Math.sin(cycle*2)+.187*Math.sin(cycle*4.5);
    dc+=.005*(motor-dc);engine[i]=Math.tanh((motor-dc)*1.27);
    const hiss=(air-low)*(.893+.516*Math.cos(blade)+.226*Math.cos(cycle));
    prop[i]=Math.tanh(.676*Math.sin(blade)+.274*Math.sin(blade*2+.13)+.217*Math.sin(2*cycle)+hiss*1.71);
    wind[i]=(w-h)*(.808+.172*Math.sin(theta*9))+(air-low)*1.145;
  }
  samples.engine=engine;samples.prop=prop;samples.wind=wind;

  return {sr,samples};
}

const audioRand=seeded(451);
const sound=(()=>{
  let ac,audioEngine,motor,wind,prop,echoBus,shotTime=-1,lastGun=-1,lastDrive=-1;
  let runout=null,releaseAt=-1,lastTake=-1;
  const bank={},playing=new Set(),recent={};
  const gaps={ping:.067,zap:.069,burst:.069,pass:.166,alarm:.148,boom:.058};
  const volumes={salvo:.55,storm:.72,inferno:.58,harpoon:.71,latch:.64,snap:.757,siren:.52,rocket:.77,cannon:.65,count:.42,go:.47,boom:.896,wham:.821,boost:.522,hit:.666,ping:.484,roar:.69,alarm:.524,fly:.506,
      gust:.415,twist:.388,spinup:.487,ready:.452,load:.559,win:.526,zap:.612,pass:.586,burst:.837,install:.644,rack:.514};
  // Prepare PCM on a local worker while the hangar is loading. No audio is played before input.
  let built=null,worker=null,src=null;
  function releaseWorker(){
    if(worker){worker.terminate();worker=null}
    if(src){URL.revokeObjectURL(src);src=null}
  }
  function preheat(){
    if(!window.Worker||!window.AudioContext||ac||worker||built)return;
    try{
      const code=['const PI=Math.PI,TAU=2*PI,clamp='+clamp+',mod='+mod+',smooth='+smooth+';',
        String(seeded),String(forgeSounds),'const data=forgeSounds();postMessage(data,Object.values(data.samples).map(a=>a.buffer));'].join('\n');
      src=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
      worker=new Worker(src);
      worker.onmessage=e=>{if(!ac)built=e.data;releaseWorker()};
      worker.onerror=releaseWorker;
    }catch{releaseWorker()}
  }
  function level(){
    if(audioEngine){audioEngine.setLevels(preferences.audio);audioEngine.setMuted(muted);audioEngine.setPaused(state==='paused')}
  }
  function loop(name,pan=0,bus='sfx'){
    const node=ac.createBufferSource(),gain=ac.createGain(),pos=ac.createStereoPanner();
    node.buffer=bank[name];node.loop=true;gain.gain.value=0;pos.pan.value=pan;
    node.connect(gain);gain.connect(pos);pos.connect(audioEngine.bus(bus));node.start();
    return {rate:node.playbackRate,gain:gain.gain,pan:pos.pan};
  }
  function unlock(){
    if(!window.AudioContext)return;
    if(!ac){
      ac=new AudioContext();
      audioEngine=new AudioEngine(ac);
      echoBus=ac.createGain();echoBus.gain.value=.157;
      for(const [ms,pan] of [[.089,-.727],[.148,.72]]){
        const delay=ac.createDelay(.32),tail=ac.createGain(),filter=ac.createBiquadFilter(),pos=ac.createStereoPanner();
        delay.delayTime.value=ms;filter.type='lowpass';filter.frequency.value=1810;tail.gain.value=.286;
        pos.pan.value=pan;
        echoBus.connect(delay);delay.connect(filter);filter.connect(pos);pos.connect(audioEngine.bus('sfx'));filter.connect(tail);tail.connect(delay);
      }
      releaseWorker();
      const {sr,samples}=built??forgeSounds();built=null;
      for(const [key,data] of Object.entries(samples)){
        bank[key]=ac.createBuffer(1,data.length,sr);bank[key].copyToChannel(data,0);
      }
      motor=loop('engine',-.073,'ambience');wind=loop('wind',0,'ambience');prop=loop('prop',.109,'ambience');
    }
    if(ac.state==='suspended')ac.resume().catch(()=>{});
    level();
  }
  function voice(name,vol=1,pan=0,pitch=1,delay=0,echo=false){
    if(!ac||muted||state==='paused'||vol<.013||!bank[name]||playing.size>110)return;
    const source=ac.createBufferSource(),gain=ac.createGain(),pos=ac.createStereoPanner();
    source.buffer=bank[name];source.playbackRate.value=pitch;gain.gain.value=vol;pos.pan.value=clamp(pan,-1,1);
    source.connect(gain);gain.connect(pos);pos.connect(audioEngine.bus('sfx'));
    if(echo)pos.connect(echoBus);
    playing.add(source);source.onended=()=>{playing.delete(source);source.disconnect();gain.disconnect();pos.disconnect()};
    source.start(ac.currentTime+delay);
    return source;
  }
  function clear(){
    for(const node of playing)node.stop();
    runout=null;releaseAt=lastTake=-1;
    playing.clear();shotTime=lastGun=lastDrive=-1;
    for(const id in recent)delete recent[id];
  }
  function play(name,vol=1,pan=0){
    if(!ac||muted||vol<.02)return;
    if(name==='fx_pickup_loot')name='latch';
    if(gaps[name]){
      if(ac.currentTime-(recent[name]??-1)<gaps[name])return;
      recent[name]=ac.currentTime;
    }
    const gain=volumes[name]??.42;
    const pitch=['count','go','alarm','win','install'].includes(name)?1:.928+.149*audioRand();
    if(name==='ping')name+=Math.floor(audioRand()*4);
    if(name==='pass'){
      voice(name,vol*gain,pan,pitch);voice('gust',.11*vol,pan*.51,pitch*1.79,.038);
      return;
    }
    voice(name,vol*gain,pan,pitch,0,['boom','roar','wham','burst','rocket','cannon'].includes(name));
    if(name==='boom'){
      voice('debris',.393*vol,pan*.48+.374,.78+.38*audioRand(),.107);
      voice('burst',.322*vol,pan*.417-.417,.614+.146*audioRand(),.155+.118*audioRand(),true);
    }
    if(name==='go')voice('roar',.473,0,.992,.154,true);
    if(name==='win'){
      voice('win',.484,.16,1.26,.286);voice('win',.5,-.17,1.5,.58);
      voice('roar',.751,0,1.071,.26,true);
    }
  }
  function fire(hull,side,local,volume,pan=0,echo=false,load=null,n=1){
    if(!ac||muted||state==='paused'||volume<.02)return;
    const gun=load?.gun??-1,ammo=load?.ammo??-1;
    const rotary=hull===3,twin=hull===5;
    let choice=Math.floor(audioRand()*6);
    if(choice===lastTake)choice=(choice+1+Math.floor(audioRand()*5))%6;
    lastTake=choice;
    const now=ac.currentTime,gap=load?.delay??hangar[picked].shot;
    const first=now-lastGun>gap*1.5+.04;
    // Smooth frame jitter without letting audio queue far ahead of the muzzle flashes.
    shotTime=first?now:clamp(shotTime+gap,now,now+Math.min(.052,gap*.82));
    const wait=shotTime-now;
    lastGun=now;
    const impact=(rotary?.727:twin?.905:.893)*volume*(gun===1?.89:gun===2?.92:1)*(first?1.12:1);
    const rate=(gun===0?.89:gun===1?1.04:gun===2?.956:1)*(.962+.058*audioRand());
    const p=pan+side*(local?.224:.076);
    voice('shot'+hull+choice,impact,p,rate,wait,first||echo||twin||gun===0);
    if(twin)voice('shot5'+((choice+3)%6),impact*.699,pan-side*.329,rate*.948,wait+.029,true);
    if(gun===0)voice('bore',impact*.505,-p*.37,.93+audioRand()*.107,wait+.004,true);
    if(gun===1)voice('belt',impact*.46,-p*1.32,.89+audioRand()*.132,wait+.005);
    if(gun===2)voice('scatter',impact*.55,-p*1.405,.902+audioRand()*.172,wait+.004,true);
    if(ammo===0)voice('coil',impact*.482,p*.678,.925+audioRand()*.171,wait+.003);
    if(ammo===1&&loadedBlast(load,n))voice('bore',impact*.85,-p,.714,wait+.011,true);
    if(ammo===2){
      voice('coolant',impact*.415,-p*1.16,1.041+audioRand()*.083,wait+.003);
      if(n%(rotary?7:3)===1)voice('shiver',impact*.454,p,.976+audioRand()*.064,wait+.015);
    }
    if(local&&audioRand()>(rotary?.68:.42))voice('shell',.178+audioRand()*.1,side*.715,.76+.256*audioRand(),wait+.082+.069*audioRand());
    // A new round cancels the pending release sound on the audio clock, even at low frame rates.
    if(runout&&now<releaseAt)runout.stop();
    releaseAt=shotTime+gap*1.06+.019;
    runout=voice('runout',volume*(twin?.36:.274),-p*.54,rate*(.91+audioRand()*.09),releaseAt-now,true);
  }
  function drive(speed,boost,dead){
    if(!ac)return;
    const t=ac.currentTime,v=clamp(speed/125),on=(state==='battle'||state==='launch')&&!dead;
    if(t-lastDrive<.012&&on)return;
    lastDrive=t;
    const bank=player?clamp(player.bank,-1,1):0,pitch=player?player.pitch:0;
    const load=boost?1:0,hull=[1,1.106,.857][picked];
    const rev=(.556+.747*v+.104*load+.048*pitch+.007*Math.sin(t*14.44))*hull;
    const underFire=t-lastGun<.173?.621:1;
    motor.rate.setTargetAtTime(rev,t,.132);
    prop.rate.setTargetAtTime(rev*.991+.012*Math.cos(t*2.31),t,.173);
    motor.gain.setTargetAtTime(on?(.121+.076*v+.026*load)*underFire:0,t,.069);
    prop.gain.setTargetAtTime(on?(.099+.041*v)*underFire:0,t,.068);
    prop.pan.setTargetAtTime(.102-.214*bank,t,.119);
    wind.rate.setTargetAtTime(.625+v*.508,t,.159);
    wind.pan.setTargetAtTime(.423*bank,t,.082);
    wind.gain.setTargetAtTime(on&&state==='battle'?(.031+v*v*.18+.039*Math.abs(bank))*underFire:0,t,.137);
  }
  function setLevels(levels){if(audioEngine)audioEngine.setLevels(levels)}
  return {unlock,level,play,drive,fire,clear,preheat,setLevels};
})();

const hangar=[
  {name:'Red Jackal',gun:'Twin rattlers',paint:0xf22c13,trim:0xffbf17,armor:110,v:66,turn:1.59,shot:.086,dmg:9,heat:4.35,kit:0},
  {name:'Yellowjacket',gun:'Six-barrel gatling',paint:0xffb908,trim:0xf13915,armor:84,v:79,turn:1.87,shot:.052,dmg:6,heat:2.77,kit:3},
  {name:'Iron Tusk',gun:'Twin cannons',paint:0x00b9b2,trim:0xff811a,armor:152,v:57,turn:1.38,shot:.294,dmg:19,heat:13,kit:5}
];
const graphite=0x2c2636, rubine=0xac191b,ivory=0xfff3d1;
const addGroup=(parent,x=0,y=0,z=0)=>{const ob=new T.Group();parent.add(ob);ob.position.set(x,y,z);return ob};
const tint=c=>'#'+c.toString(16).padStart(6,'0');
function screw(parent,x,y,z,r,reverse=false,count=3){
  const blade=new Art(),dir=reverse?1:-1;
  for(let j=0;j<count;j++){
    const a=j*TAU/count,pt=(d,w=0,h=0)=>[d*Math.cos(a)-w*Math.sin(a),d*Math.sin(a)+w*Math.cos(a),h*dir];
    blade.rod(pt(.08),pt(.952,.067),.056,ink,0,6,.035);
    blade.face([pt(.11,.027),pt(.67,.108,.012),pt(.982,.083),pt(.984,-.012),pt(.529,-.042),pt(.18,-.03)],iron,1);
    blade.face([pt(.83,.115,.029),pt(1.009,.084,.029),pt(.982,-.026,.029),pt(.83,-.036,.029)],lemon,1);
    blade.face([pt(.72,.113,.022),pt(.774,.102,.022),pt(.786,-.033,.022),pt(.71,-.041,.022)],bone,1);
  }
  blade.rod([0,0,0],[0,0,dir*.189],.153,iron,0,9,.091);
  blade.rod([0,0,dir*.147],[0,0,dir*.241],.102,brass,0,8,.01);
  const rotor=blade.make(parent,fineArt);rotor.position.set(x,y,z);rotor.scale.setScalar(r);
  const motion=new T.Mesh(new T.CircleGeometry(.998,64),new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:{blades:{value:count}},
    vertexShader:`varying vec2 at;void main(){at=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 at;uniform float blades;
      void main(){
        float radius=length(at),t=fract(-atan(at.y,at.x)*blades*.15915494);
        float v=(1.-smoothstep(.0,.616,t))*smoothstep(.095,.349,radius);
        float rim=smoothstep(.876,.966,radius)*v;
        float band=smoothstep(.725,.735,radius)*(1.-smoothstep(.781,.786,radius));
        vec3 tone=mix(vec3(.28,.247,.277),vec3(1.,.85,.53),band+.874*rim);
        float alpha=.062+v*.34+.25*rim;
        if(radius>.967&&t<.314){tone=vec3(1.,.953,.793);alpha=.904*(1.-smoothstep(.104,.32,t));}
        if(radius>.837&&radius<.847&&t<.163){tone=vec3(1.,.812,.41);alpha=.717;}
        gl_FragColor=vec4(tone,alpha);
      }`
  }));
  motion.position.z=.035*dir;rotor.add(motion);
  return rotor;
}
function rudder(b,x,y,z,s,c){
  const p=(v,w,u)=>[x+v*s,y+w*s,z+u*s],side=v=>[p(v,0,-1.38),p(v,1.552,-.35),p(v,1.751,.518),p(v,.04,.647)];
  b.face(side(.117),c);b.face(side(-.117),c);
  for(let i=1;i<4;i++)b.face([side(.117)[i-1],side(-.117)[i-1],side(-.117)[i],side(.117)[i]],i===1?ivory:ink);
  for(const u of [-1,1]){
    b.face([p(u*.12,1.177,-.578),p(u*.12,1.311,.538),p(u*.12,1.54,.527),p(u*.12,1.422,-.401)],bone,1);
    b.rod(p(u*.12,.795,-.02),p(u*.156,.795,-.02),.355,ink,1,9);
    b.rod(p(u*.158,.795,-.02),p(u*.164,.795,-.02),.222,lemon,1,8);
  }
}
function flashCone(parent,x,y,z,heavy){
  const b=new Art();
  for(let j=0;j<9;j++){
    const a=j*TAU/9,k=j%2?.687:1.105;
    b.rod([0,0,-.45],[Math.cos(a)*k,Math.sin(a)*k,-.938],.248,j%2?0xff5514:lemon,4,5,.01);
  }
  b.rod([0,0,0],[0,0,-2.56],.448,0xff6412,4,7,.01);
  b.orb([0,0,-.357],[.472,.472,.592],ivory,4,null,7);
  const node=b.make(parent,null);node.position.set(x,y,z);node.visible=false;
  glow(node,0xff9121,4.58,.924);node.userData.size=heavy?1.27:.952;
  return node;
}
function aircraft(id,parent){
  const kit=hangar[id],c=kit.paint,t=kit.trim,wing=id===1?5.93:id===2?6.67:6.42;
  const root=addGroup(parent),b=new Art(),rotors=[],muzzles=[],exhausts=[],cages=[];
  const twin=id===2,sweep=id===1;
  const size=twin?1.13:1;
  b.hull([[-3.316,.795,.636,-.739],[-2.703,1,.876,-.884],[-.716,1.041,.946,-.963],[.863,.928,.827,-.835],[3.162,.479,.57,-.325],[4.341,.252,.42,-.08]],[c,c,c,iron,iron,iron,c,c]);
  b.hull([[-1.114,.721,1.038,.722],[.227,1.035,1.076,.78],[1.396,.76,.928,.439],[2.013,.563,.766,.421]],ink);
  b.box([0,1.091,1.132],[1.264,.531,.25],steel,0,[-.167,0,0]);
  b.box([0,.154,4.445],[.466,.476,.198],ink);
  b.rod([0,.142,4.458],[0,.142,4.627],.164,t,1);
  if(!twin)rudder(b,0,.248,3.943,sweep?.888:1.012,c);
  b.prism([[-2.641,.308,4.004],[-.341,.308,2.884],[.341,.308,2.884],[2.641,.308,4.004],[2.498,.308,4.431],[-2.498,.308,4.431]],.178,c);
  checks(b,0,.331,3.861,3.499,.608,12,2,'top');
  for(const s of [-1,1]){
    // Broad, riveted wings with clipped tips and ailerons.
    const at=(x,z,y=.003)=>[s*x,y+Math.max(0,x-3)*.055,z];
    const front=sweep?1.873:-.514,back=sweep?3.125:1.078;
    b.prism([at(.612,-1.293),at(2.1,-1.556),at(wing-.172,front),at(wing,(front+back)*.5),at(wing-.383,back),at(.62,1.359)],.262,c);
    b.prism([at(wing-.996,front-(sweep?.688:.204),.016),at(wing-.172,front,.016),at(wing,(front+back)*.5,.016),at(wing-.383,back,.016),at(wing-1,back-(sweep?.237:-.026),.016)],.285,t);
    b.rod(at(1.9,-1.535,-.117),at(wing-.214,front,-.113),.131,steel);
    b.rod(at(wing-.178,front,.042),at(wing-.313,back,.047),.132,ink);
    b.orb(at(wing-.08,(front+back)*.5,.132),[.118,.121,.16],s>0?ice:0xff3713,4,null,6);
    if(!sweep){
      for(let j=0;j<3;j++)for(let k=0;k<6;k++){
        const x=4.01+j*.348,z=-.947+.348*k;
        b.face([at(x,z,.042),at(x+.349,z,.042),at(x+.349,z+.349,.042),at(x,z+.349,.042)],(j+k)%2?ivory:ink,1);
      }
    }else{
      for(let j=0;j<3;j++){
        let x=3.624+j*.656;
        b.face([at(x,.95*(x-3.73),.032),at(x+.322,.95*(x-3.408),.032),at(x+.276,1.837+.435*(x-3),.046),at(x-.116,1.661+.435*(x-3),.046)],ink,1);
      }
      rudder(b,s*4.762,.119,1.933,.68,c);
    }
    for(let j=0;j<6;j++)b.orb(at(2.798+.397*j,.875+(sweep?.439*j:0),.069),[.055,.051,.055],panel,0,null,5);
    const x=s*(twin?2.68:sweep?1.752:2.357);
    if(twin){
      b.hull([[-2.474,.583,.633,-.668,x],[.524,.611,.608,-.614,x],[4.041,.255,.286,-.192,x]],[c,c,steel,steel,ink,ink,c,c]);
      b.rod([x,0,-2.269],[x,0,-2.975],.813,ink,0,12,.731);
      b.rod([x,0,-2.672],[x,0,-2.934],.803,t,0,12);
      rotors.push(screw(root,x,0,-3.124,1.784,false,4));
      rudder(b,x,.179,3.684,.927,c);
    }
    const gx=twin?x+s*.994:x,gy=twin?.398:.333;
    b.box([gx,gy,-.632],[.617,.577,1.827],steel);
    b.box([gx,gy+.222,-.624],[.567,.251,1.168],t);
    if(sweep)cages.push(gatling(root,gx,gy,s));
    else {
    const rr=twin?.301:.201;
    b.rod([gx,gy,-1.511],[gx,gy,-3.35],rr,iron);
    for(let j=0;j<4;j++)b.rod([gx,gy,-1.617-j*.286],[gx,gy,-1.731-j*.286],rr*1.304,j===1?brass:panel);
    b.rod([gx,gy,-3],[gx,gy,-3.52],rr*1.373,steel);
    b.rod([gx,gy,-3.508],[gx,gy,-3.565],rr*1.147,ink,1);
    b.rod([gx,gy,-3.57],[gx,gy,-3.598],rr*.51,0xff6912,4);
    }
    muzzles.push(flashCone(root,gx,gy,sweep?-4.24:-3.598,twin));
    wingDetails(b,s,at,t,wing,sweep,twin);
    nozzleTrim(b,s,twin);
    // Jagged grin across the engine cowl.
    const p=(z,y,xx=0)=>[s*(1.052+(z+2.01)*.009+xx),y,z];
    b.face([p(-2.779,.262),p(-2.14,.148),p(-1.064,.241),p(-1.44,-.316),p(-2.694,-.47)],ink,1);
    for(let j=0;j<5;j++){
      const z=-2.693+j*.29;
      b.face([p(z,.173,.017),p(z+.267,.175,.017),p(z+.14,-.088-(j%2)*.123,.017)],bone,1);
      b.face([p(z,-.39+j*.028,.018),p(z+.148,-.123+j*.026,.018),p(z+.246,-.356+j*.028,.018)],bone,1);
    }
    b.box(p(-1.973,.465),[.073,.237,.943],ink,1,[.217,0,0]);
    b.orb(p(-2.117,.442,.038),[.052,.131,.229],lemon,1,[-.244,0,0],7);
    for(let j=0;j<3;j++){
      const z=.226+.379*j,pt=[s*1.359,1.294,z+.343];
      b.rod([s*.894,.426,z],pt,.165,iron);
      b.rod(pt,[s*1.378,1.389,z+.386],.182,panel);
      b.rod([s*1.379,1.384,z+.391],[s*1.389,1.416,z+.404],.121,ink,1);
    }
    const tx=s*(twin?1.561:1.305);
    b.rod([tx,.128,.264],[tx,.128,1.95],.463,steel,0,10,.552);
    b.rod([tx,.128,1.473],[tx,.128,1.739],.568,t,0,10);
    b.rod([tx,.128,1.951],[tx,.128,2.173],.574,ink,0,10,.491);
    b.rod([tx,.128,2.177],[tx,.128,2.2],.388,0xff7114,4);
    b.ring([tx,.128,2.212],.277,.07,lemon,4,null,12);
    const plume=new Art();
    plume.rod([0,0,0],[0,0,2.75],.343,0xff6211,4,7,.009);
    plume.rod([0,0,0],[0,0,1.655],.372,lemon,4,7,.036);
    plume.rod([0,0,0],[0,0,1.09],.304,ivory,4,7,.075);
    const flame=plume.make(root,null);flame.position.set(tx,.128,2.196);
    glow(flame,0xff6a12,3.671,.79);exhausts.push(flame);
  }
  b.rod([0,0,-2.813],[0,0,-3.566],size,iron,0,14,.93*size);
  b.rod([0,0,-2.842],[0,0,-3.115],1.006*size,t,0,14);
  b.rod([0,0,-3.536],[0,0,-3.659],size*.912,c,0,14);
  b.rod([0,0,-3.662],[0,0,-3.722],.755*size,ink,0,14);
  for(let i=0;i<12;i++){
    const a=i*TAU/12;
    b.rod([Math.sin(a)*.545,Math.cos(a)*.545,-3.704],[Math.sin(a)*.545,Math.cos(a)*.545,-3.753],.127,steel,0,6);
  }
  if(!twin)rotors.push(screw(root,0,0,-3.926,sweep?1.995:2.01,false,sweep?4:3));
  else jaw(b,[0,.067,-3.823],1.672,-1);
  for(const s of [-1,1]){
    spireSpike(b,[s*.83,-.513,-3.157],[s*1.306,.184,-4.025],.204);
    if(twin)spireSpike(b,[s*1.183,-.125,-1.77],[s*1.573,.497,-3.409],.286);
  }
  const pods=payloadRacks(root,id),trim=flightTrim(root,id,b,c,t,wing);
  for(const s of [-1,1]){
    for(let i=0;i<9;i++){
      const a=i*TAU/18;
      b.rod([Math.sin(a)*.876*s,Math.cos(a)*.876,-3.624],[Math.sin(a)*.876*s,Math.cos(a)*.876,-3.71],.047,bone,1,5);
    }
    b.box([s*.609,1.09,.926],[.197,.462,.595],c,0,[-.07,0,-s*.35]);
    for(let j=0;j<5;j++){
      const y=.236+Math.sin(.5*j)*.27;
      b.rod([.85*s,y,1.17+j*.227],[.82*s,y,1.258+j*.227],.076,brass,0,5);
    }
    b.rod([s*.388,.458,3.22],[s*1.755,.348,4.038],.043,ink);
    b.box([s*1.54,.359,4.307],[1.427,.048,.112],ink);
  }
  jaw(b,[0,1.142,1.34],.633);
  splitAircraft(b,root,airframeInk,wing,true);
  const cradle=addGroup(root,0,-.548,.255);cradle.scale.setScalar(.875);
  const head=warDriver(cradle,id);head.rotation.y=0;
  const scarfB=new Art();
  scarfB.box([0,0,0],[1.062,.224,.712],t);
  for(const s of [0,1])scarfB.face([[-.357,0,.18],[-.346,.157,.527],[-1.099-s*.331,.323,2.676-s*.313],[-.89,.166,1.981]],t,1);
  const scarf=scarfB.make(root,null);scarf.position.set(0,1.47,.424);
  const plane={root,head,scarf,kit,rotors,exhausts,muzzles,pods,cages,wing,id,trim};
  scarPlates(plane);return plane;
}
function posePlane(plane,t,boost=false,age=9,n=0,load=null){
  const {rotors,exhausts,muzzles,id,scarf}=plane;
  flyTrim(plane,t,boost);
  for(const [j,drum] of plane.cages.entries()){
    const dt=clamp(t-(drum.userData.last??t),0,.112);
    drum.userData.last=t;
    drum.rotation.z+=(j?1:-1)*dt*(1.27+28*(1-smooth(.06,.67,age)));
  }
  rotors.forEach((o,i)=>o.rotation.z=(i?-1:1)*t*22.145);
  exhausts.forEach((o,i)=>o.scale.z=(.83+.182*Math.sin(t*38+i*2))*(boost?1.03:.418));
  scarf.rotation.x=Math.sin(t*12)*.117;
  scarf.rotation.y=.109*Math.cos(t*9);
  if(plane.fittings)plane.fittings.position.z=(load.gun===0?.243:.12)*Math.max(0,1-age/.093);
  muzzles.forEach((m,i)=>{
    m.visible=age<.06&&(id===2||i===n%2);
    if(m.visible){m.scale.setScalar(m.userData.size*(1.162-.671*age/.06)*(load?.size||1)*(load&&loadedBlast(load,n)?1.29:1));m.rotation.z=42*t}
  });
}

// The enemy squadron, the floating batteries and the flagship use the same scale.
function banditModel(i){
  const root=new T.Group(),b=new Art(),heavy=i===1,ram=i===2,ace=i===3;
  const paint=[0x147794,0x4b465a,0xd8291e,0x672975][i],accent=[0x61ffdf,0xffb311,0xff682b,0xff6cb5][i];
  const span=heavy?10.6:ram?5.31:ace?8.45:7.45;
  b.hull([[-3.92,.704,.54,-.66],[-1.52,heavy?1.73:1.18,1.205,-1.05],
    [1.457,heavy?1.613:1.087,1.03,-.783],[4.48,.492,.54,-.159]],
    [paint,paint,iron,steel,graphite,iron,paint,paint]);
  b.orb([0,1.047,-.36],[.921,.85,1.647],glass,3,null,9);
  b.box([0,1.106,-1.771],[1.216,.138,.399],accent,4);
  b.rod([0,0,-3.109],[0,0,-4.231],.942,ink,0,10,.725);
  b.rod([0,0,-3.478],[0,0,-3.823],.931,accent);
  if(ram){
    spireSpike(b,[0,0,-4.1],[0,.4,-8.376],.96);
    for(const s of [-1,1])spireSpike(b,[s*.799,-.414,-2.1],[s*1.378,.277,-5.714],.518);
  }else jaw(b,[0,0,-4.293],1.432,-1);
  for(const s of [-1,1]){
    const pt=(x,z,y=.225)=>[s*x,y,z],front=heavy?-1.66:ram?-2.83:ace?3.05:.43;
    b.prism([pt(.77,-1.935),pt(2.568,-1.864),pt(span-.244,front,.927),
      pt(span,front+.81,1.05),pt(span-.539,front+(heavy?3.61:1.602),.974),pt(.75,1.731)],heavy?.62:.326,paint);
    b.prism([pt(span-1.27,front-.49,.872),pt(span,front+.38,1.075),pt(span-.513,front+(heavy?3.71:1.68),1.026),pt(span-1.514,front+1.34,.896)],.462,accent);
    if(ram){
      spireSpike(b,pt(4.645,-1.34,.89),pt(4.811,-5.112,1.747),.423);
      b.rod(pt(.62,1),pt(1.523,2.167),.552,lemon,4);
    }
    const engineX=heavy?4.207:ram?2.175:3.116;
    const at=(z,y=.305)=>pt(engineX,z,y);
    const r=heavy?1.158:ram?.792:.665;
    b.rod(at(-2.061),at(2.29),r,ink,0,10);
    b.rod(at(-1.33),at(1.202),r*1.036,heavy?brass:iron,0,10);
    for(const z of [-1.932,1.56])b.rod(at(z),at(z+.286),r*1.03,accent,0,10);
    b.rod(at(-2.026),at(-3.621),.209,steel);
    b.rod(at(2.32),at(2.69),r*.79,accent,4);
    b.rod(at(2.64),at(4.31),r*.62,accent,4,7,.028);
    b.rod(at(2.63),at(3.19),r*.44,ivory,4,7,.067);
    if(heavy){
      for(let j=0;j<3;j++){
        const x=6.342+j*.865;
        b.rod(pt(x,-1.841,-.557),pt(x,1.659,-.557),.392,ink);
        b.rod(pt(x,-1.869,-.557),pt(x,-2.526,-.557),.398,coral,0,7,.04);
      }
      b.box(pt(1.42,0,-.788),[1.055,1.127,4.147],iron);
      checks(b,1.941*s,-.742,-.588,2.527,.859,6,2,'side');
    }
    if(ace||heavy){
      b.prism([pt(.213,2.108),pt(4.17,4.21,.924),pt(4.176,5.211,1.192),pt(.267,4.222)],.294,accent);
      rudder(b,3.628*s,.861,4.137,1.18,paint);
    }else rudder(b,s*.532,.409,3.717,1.06,paint);
    if(ace){
      b.prism([pt(.537,-2.89,.07),pt(3.736,-2.451,-.22),pt(3.018,-1.781),pt(.62,-1.423)],.17,accent);
      spireSpike(b,pt(span-.331,3.931,1.057),pt(span+1.29,4.091,3.955),.462,ivory);
    }
  }
  if(heavy){
    const gun=new Art();
    gun.orb([0,0,0],[1.431,1.21,1.328],ink,0,null,8);
    for(const s of [-1,1]){
      gun.rod([.58*s,0,-.31],[.58*s,.36,-3.702],.347,steel);
      gun.rod([.58*s,.32,-3.312],[.58*s,.42,-3.831],.414,brass);
    }
    const turret=gun.make(root,fineArt);turret.name='turret';turret.position.set(0,1.403,1.83);
  }
  checks(b,0,.817,2.31,1.67,.789,5,2,'top');
  splitAircraft(b,root,lineArt,span);return root;
}
function mineModel(){
  const b=new Art();
  b.orb([0,0,0],[3.37,3.37,3.37],iron,0,null,9);
  for(const s of [-1,1]){
    b.ring([0,s*1.12,0],3.047,.314,coral,1,[PI/2,0,0],12);
    b.rod([0,0,s*3.12],[0,0,s*3.397],1.544,ink);
    b.rod([0,0,s*3.41],[0,0,s*3.522],1.12,0xff2613,4);
    spireSpike(b,[0,s*3,0],[0,s*6,0],.87);
    for(let j=0;j<5;j++){
      const a=j*TAU/5+.614*s,p=r=>[r*Math.cos(a),r*.45*s,r*Math.sin(a)];
      spireSpike(b,p(2.72),p(5.47),.814);
    }
  }
  return b.make(null);
}
function batteryModel(){
  const root=new T.Group(),b=new Art();
  b.rod([0,-32,0],[0,-5,0],7.72,iron,0,10,12.3);
  for(let i=0;i<5;i++)b.rod([0,-29+i*4.078,0],[0,-27+i*4.078,0],9.31+.67*i,i%2?brass:ink);
  b.box([0,0,0],[21.6,15.32,14.1],bloodRed);
  b.box([0,4.81,0],[22.35,4.637,15.016],iron);
  for(const s of [-1,1]){
    b.rod([s*7.65,2.81,2],[s*7.65,5.819,21],2.566,iron);
    b.rod([s*7.65,5.168,16],[s*7.65,6.263,24.7],2.938,brass);
    b.rod([s*7.65,6.268,24.81],[s*7.65,6.31,25.038],2.02,ink,1);
    for(let j=-2;j<=2;j++)spireSpike(b,[j*4.363,6.721,s*5],[j*4.969,12.56,s*6],1.449);
    checks(b,7.616*s,-3.99,7.126,5.96,3.879,4,2);
  }
  b.rod([0,0,6.352],[0,0,8.76],6.121,ink,0,12);
  b.ring([0,0,8.83],4.815,.665,coral,4);
  jaw(b,[0,.32,9],8.615);
  sections(b,root,lineArt,[['left',0,-1,5.48],['right',0,1,5.48],['mount',1,-1,8.61]]);
  glow(root,0xff3c14,16,.548).position.set(0,1,9.52);return root;
}
function flagship(parent){
  const root=addGroup(parent),b=new Art(),props=[],pods=[];
  const mountY=parent===arena?-43:-20;
  b.orb([0,0,0],[88,31,30],bloodRed,0,null,22);
  b.orb([.47,-2.51,0],[87.72,30.49,29.76],iron,0,null,22);
  for(let i=-3;i<=3;i++){
    const x=i*20,r=Math.sqrt(1-(x/88)**2)*30.292;
    b.ring([x,-.688,0],r,1.86,i%2?ink:brass,0,[0,PI/2,0],22);
    b.ring([x+3.541,-.688,0],r-.361,.724,iron,0,[0,PI/2,0],22);
    if(i!==0)spireSpike(b,[x,r-3,0],[x-4.85,r+9.963,0],3.42,bone);
  }
  b.box([0,-29,0],[99.2,11.45,21.22],iron);
  b.box([0,-26,0],[104.3,8.38,24.311],bloodRed);
  for(const s of [-1,1]){
    for(let j=-6;j<=6;j++)b.box([j*7.25,-26,s*12.23],[5.14,2.83,.845],j%3?lemon:coral,4);
    b.box([0,-.074,s*29.742],[34.021,21,1.78],ink);
    checks(b,0,-7.83,s*30.741,32.286,5.347,12,2);
    jaw(b,[0,3.97,s*31.415],19.77,s);
    for(let j=0;j<10;j++){
      const x=-69.2+j*5.66,y=-3.47+5.2*Math.sin(j*.54),z=s*(Math.sqrt(1-(x/88)**2)*30+.5);
      b.face([[x,y,z],[x+4.964,y+.723,z+1.377*s],[x+3.381,y-7.106,z+s*.42]],bone,1);
    }
    b.box([-64.214,6.914,s*20.922],[17.361,4.93,1.01],ink,1,[0,-s*.372,.277]);
    b.orb([-66.641,6.14,s*21.053],[3.311,2.04,1.859],lemon,4);
    spireSpike(b,[-68,-15,s*14],[-96,2.23,s*19.117],5.531);
    for(const k of [-1,1]){
      b.rod([k*32,-2,s*16],[k*39,mountY,s*39],3.122,ink);
      b.rod([k*39,-9,s*14],[k*39,mountY,s*39],2.75,brass);
      if(parent===arena){
        b.rod([k*57,-9,s*16],[k*39,mountY,s*39],1.927,iron);
        b.rod([k*39,-24,s*22],[k*39,-29,s*29],3.738,bloodRed);
        b.rod([k*24,-28,s*6],[k*39,mountY,s*39],1.821,panel);
      }
      const housing=addGroup(root,k*39,mountY,s*39);
      const engine=new Art();
      engine.rod([0,0,-9.6],[0,0,9.6],11.2,steel,0,12);
      for(const side of [-1,1]){
        engine.rod([0,0,7*side],[0,0,10.011*side],11.582,brass,0,12);
        engine.rod([0,0,10.13*side],[0,0,10.43*side],9.64,ink,1,12);
        engine.ring([0,0,10.46*side],7.083,1.39,coral,4,null,16);
        engine.rod([0,0,10.5*side],[0,0,10.73*side],4.5,lemon,4,12);
      }
      engine.make(housing);const rotor=screw(housing,0,0,11*s,13.453,s===1,4);
      glow(housing,0xff7132,21).position.z=11.967*s;
      pods.push(housing);props.push(rotor);
    }
    b.face([[53,0,0],[82,s*39,0],[100,s*39,0],[84,0,0]],bloodRed,1);
    b.box([86,s*33,0],[18,4.61,1.298],ink,1);
    b.rod([80,0,0],[94,0,0],3.6,steel);
  }
  for(let i=0;i<4;i++){
    const a=PI*i/2+.224;
    b.rod([92,0,0],[94,26*Math.sin(a),26*Math.cos(a)],2.245,lemon,0,7,1.2);
  }
  for(const x of [-19,-6,6,19]){
    b.rod([x,-29,0],[x*.36,parent===arena?-51:-42,0],1.751,steel);
  }
  if(parent===arena)sections(b,root,lineArt,[['rudders',0,1,55],['prow',0,-1,57],['aft',0,1,22],['bow',0,-1,22]]);
  else b.make(root);
  const core=addGroup(root,0,parent===arena?-52:-42.7,0),c=new Art();
  c.orb([0,0,0],[13.56,13.56,13.56],0xff480c,4,null,12);
  for(let j=-1;j<=1;j++)c.ring([0,j*6,0],j?12.05:14.49,1.38,ink,0,[PI/2,0,0],15);
  c.ring([0,0,0],13.635,1.762,lemon,4);
  c.make(core);glow(core,0xff862a,52,.92);
  return {root,props,pods,core};
}
function stronghold(parent,x,y,z,scale,style=0){
  const node=addGroup(parent,x,y,z);
  const b=new Art();
  const c=style?0xb4412a:0x8e4243;
  let prev;
  for(const [yy,r,k] of [[-2.22,.061,iron],[-1.26,.41,0x934858],[-.98,.85,0xc15543],[-.84,.95,0xfb8853],[-.72,.809,0xc05c48],[-.412,1.115,0xfa925d],[-.161,.91,0xcb624c],[0,.963,0xfdb065]]){
    const row=Array.from({length:11},(_,i)=>{const a=i*TAU/11,rr=r*(1+.076*Math.sin(i*39+z));return V(rr*Math.cos(a),yy+.055*Math.cos(a*5+x),rr*Math.sin(a))});
    if(prev)for(let i=0;i<11;i++){const j=(i+1)%11;b.face([prev[i],prev[j],row[j],row[i]],k,0,V(0,yy-.048,0))}
    prev=row;
  }
  fortressWorks(b,style,node,parent);
  b.rod([0,-.244,0],[0,.118,0],1.105,iron,0,12);
  b.rod([0,-.191,0],[0,-.091,0],1.137,brass,0,12);
  b.rod([0,.098,0],[0,.177,0],1.02,steel,0,12);
  for(let j=0;j<10;j++){
    const a=j*TAU/10,x=.795*Math.sin(a),z=.795*Math.cos(a);
    const y=.21+(j%3)*.053;
    b.box([x,y,z],[.402,.248,.412],j%2?iron:c);
    b.box([x,y+.118,z],[.436,.067,.436],ink);
    b.box([x,y+.006,z],[.418,.065,.419],lemon,4);
    if(j%2===0)spireSpike(b,[1.29*x,-.065,1.29*z],[1.64*x,.26,1.64*z],.062);
  }
  if(!style)for(let j=-1;j<=1;j++){
    const x=j*.225-.276,h=.905+(j%2)*.191;
    b.rod([x,.133,-.301],[x,h,-.301],.112,ink,0,8,.079);
    for(let l=0;l<3;l++)b.rod([x,h-.181*l,-.301],[x,h-.181*l-.081,-.301],.094,l?c:brass);
    for(let k=0;k<4;k++)b.orb([x+k*k*.033,h+.066+k*.132,-.307],[.064+k*.048,.082+k*.035,.081+k*.038],k>2?0x795663:steel,0,null,6);
  }
  if(style)for(const s of [-1,1]){
    b.rod([s*.712,.217,-.363],[s*.712,1.338,-.363],.024,iron);
    b.face([[s*.712,1.317,-.363],[s*1.342,1.245,-.384],[s*1.199,1.119,-.311],[s*1.33,.998,-.368],[s*.712,1.017,-.363]],bloodRed,1);
    checks(b,s*.845,1.157,-.334,.221,.235,3,3);
    b.ring([s*.712,1.372,-.363],.056,.029,lemon,4,null,8);
  }
  for(const s of [-1,1]){
    b.rod([s*.96,-.16,0],[s*1.54,-.341,0],.103,iron);
    b.rod([s*1.54,-.582,0],[s*1.54,-.178,0],.158,c);
    b.ring([s*1.54,-.118,0],.459,.043,steel,0,[PI/2,0,0],16);
    const fan=new Art();
    for(let j=0;j<3;j++)fan.box([0,0,0],[.878,.024,.068],bone,0,[0,j*PI/3,0]);
    const rotor=fan.make(node,null);rotor.position.set(s*1.54,-.116,0);animateObject(parent,rotor,(o,t)=>o.rotation.y=t*s*7);
  }
  b.make(node,fineArt);node.scale.setScalar(scale);return node;
}

const gunBases=[[-311,54,32],[304,111,-99],[4,49,-438]];
const dangers=[],cliffs=[];
let worldReady=false,sentry,mineShape;
function battlefield(){
  if(worldReady)return;
  worldReady=true;
  sentry=batteryModel();mineShape=mineModel();
  fleet=flagship(arena);fleet.root.visible=false;
  for(const [j,[x,y,z]] of gunBases.entries()){
    const p=V(x,y-35,z);
    const wall=stronghold(arena,p.x,p.y,p.z,48,1);
    wall.rotation.y=TAU*j/3;
    cliffs.push({x,y:y-13,z,r:50,height:113});
    column(x,z,y-55,y-15,51);
    column(x,z,y-88,y-55,43);
    column(x,z,y-119,y-88,28);
    for(let i=0;i<6;i++){
      const a=(i+j*.173)*TAU/6,r=86+15*(i%2);
      dangers.push(V(x+Math.cos(a)*r,y-15+19*(i%3),z+Math.sin(a)*r));
    }
  }
  for(let i=0;i<10;i++){
    const a=(i+.32)*TAU/10,r=733+range(72,294);
    const x=r*Math.cos(a),z=r*Math.sin(a),y=range(-146,113),s=range(54,123);
    if(i%3===1){stronghold(arena,x,y,z,s);wheel(arena,x,y+s*.55,z,s*.619,PI/2-a)}
    else spire(arena,x,y,z,s);
  }
  bayScene();
  for(let i=0;i<5;i++){
    const a=(i+.392)*TAU/5,h=range(-211,-164),r=i%3?622:457,s=range(27,53);
    const x=r*Math.cos(a),z=r*Math.sin(a);
    stronghold(arena,x,h,z,s);
    if(i%2)wheel(arena,x,h+.426*s,z,s*.735,PI*.5-a);
  }
  shipyard();havenDistricts();makeBanks();
  // Distant ribbons create motion parallax without obscuring the firing line.
  const wisps=new Art();
  for(let j=0;j<178;j++){
    const p=V(range(-1281,1281),range(-180,308),range(-1281,1281)),d=range(4,70);
    if(p.length()<673&&p.y>-111)continue;
    wisps.face([p,p.clone().add(V(d*.341,d*.033,0)),p.clone().add(V(d,0,0))],ivory,1);
  }
  wisps.make(arena,null);
}

function shine(p,size,c){
  oFX.position.copy(p);oFX.quaternion.copy(camera.quaternion);oFX.scale.setScalar(size);
  stamp(flashes,c);
}
function shaft(a,b,r,c){
  const d=b.clone().sub(a);
  if(d.lengthSq()<.0001)return;
  oFX.position.copy(a).lerp(b,.5);oFX.scale.set(r,d.length(),r);
  oFX.quaternion.setFromUnitVectors(Y,d.normalize());stamp(rods,c);
}
function boltFX(a,b,scale,seed){
  let prev=a;
  const count=clamp(Math.ceil(a.distanceTo(b)*.115),5,24),tick=Math.floor(clock*37);
  for(let j=1;j<=count;j++){
    const t=j/count,d=V(Math.sin(tick+j*79+seed),Math.cos(tick*1.19+j*14+seed),Math.cos(j*27)).multiplyScalar(Math.sin(PI*t)*4.11*scale);
    const next=a.clone().lerp(b,t).add(d);
    shaft(prev,next,.364*scale,0xdfffff);beam(prev,next,1.194*scale,0x298eff);
    if(j%5===2){
      const tip=next.clone().addScaledVector(d,2.69);beam(next,tip,1.39*scale,0x6cdeff);
      shine(next,14*scale,0x52ddff);
    }
    prev=next;
  }
  shine(b,29*scale,0x69eeff);
}
function specialFX(p){
  for(const jet of jets)jet.visible=false;
  if(cinema||p.recover||state==='win'||state==='lost')return;
  const armor=p.hp/p.kit.armor;
  if(armor<.42){
    const sign=p.hitSide||1;
    for(const s of armor<.235?[-1,1]:[sign]){
      for(let i=0;i<5;i++){
        const u=mod(clock*2.19+i*.2,1);
        const point=V(s*((p.plane.id===2?1.77:1.53)+u*.373),.376+u*(1.08+.21*Math.cos(clock*19)),2.01+u*2.13);
        point.applyQuaternion(p.plane.root.quaternion).add(p.plane.root.position);
        firePuff({p:point,r:.48,life:i*.383},.171+.686*u,(1.051-.41*u)*(.91+.148*Math.sin(i+clock*28)));
        if(i===2)shine(point,3.92,0xff5121);
      }
    }
  }
  if(p.podTime)shine(hardpoint(p,p.podSide),p.podTime*94,0xff832e);
  if(p.plasma){
    const hits=p.plasma.hits,scale=1.12-.63*(p.plasma.age/.322);
    for(const j of [-1,1])boltFX(hardpoint(p,j),hits[0].p,.657*scale,2*j);
    for(let i=1;i<hits.length;i++)boltFX(hits[i-1].p,hits[i].p,scale*1.53,i*3);
  }
  if(p.tether){
    const c=p.tether,from=hardpoint(p,1),to=from.clone().lerp(c.target.p,Math.min(1,c.age/c.flight)),dim=from.distanceTo(to);
    const vec=to.clone().sub(from).normalize(),r=.149+dim*.00075;
    shaft(from,to,r*1.56,0x262539);
    const count=Math.ceil(dim/4.15);
    for(let j=0;j<count;j++){
      const t=(j+mod(clock*(c.live?-12:24),1))/count;
      const a=from.clone().lerp(to,t),b=a.clone().addScaledVector(vec,-2.47);
      shaft(a,b,r*1.82,j%4?0xdca253:0x67ffe1);
      if(j%7===2)shine(a,6.6,0x55ffe9);
    }
    for(const d of [-1,1]){
      const barb=to.clone().addScaledVector(vec,-7.3).addScaledVector(p.r,d*3.32);
      beam(barb,to,2.15,0x6cffa5);
    }
    shine(to,26,0x66ffbb);
    if(c.live){oFX.position.copy(to);oFX.quaternion.copy(camera.quaternion);oFX.scale.setScalar(10+Math.cos(clock*18)*1.8);stamp(bursts,0x68ffd1)}
  }
  if(p.flameTime)for(const [j,s] of [-1,1].entries()){
    const root=hardpoint(p,s),len=128*Math.min(1,(1.41-p.flameTime)*5,.16+p.flameTime*4.92);
    const jet=jets[j],m=jet.material.uniforms;
    jet.visible=true;m.clock.value=clock;m.span.value=len;m.axis.value.copy(p.flameDir);
    m.right.value.copy(p.r);m.up.value.copy(p.up);jet.position.copy(root);
    shine(root,3.61,0xffc247);
    for(let k=0;k<28;k++){
      const f=mod(k*.618+clock*(1.41+.013*k),1);
      const d=len*f,phase=1.9*k+clock*5.71;
      const center=root.clone().addScaledVector(p.flameDir,d)
        .addScaledVector(p.r,(s*.061+Math.cos(phase)*.056)*d).addScaledVector(p.up,d*.062*Math.sin(phase)+4*f*f);
      const r=(.11+.016*d)*(1-.78*f*f);
      beam(center,center.clone().addScaledVector(p.flameDir,2.9+9.6*f),r*(k%3?1:.49),k%2?0xffef78:0xff680f);
      if(k%5===1)shine(center,5*r,0xff790d);
    }
  }
  for(const e of targets){
    if(!e.health)continue;
      if(e.jammer&&sortie.leader?.shielded){
        const center=sortie.leader.p;
        beam(center,e.p,.68,0x1cadff);
        const pos=e.p.clone().lerp(center,mod(clock*1.27+e.index*.37,1));
        shine(pos,16,0x82ffff);shine(e.p,12,0x35afff);
      }
      if(e.shielded){
        const r=e.r+8.2;
        for(let i=0;i<2;i++){
          const q=V(Math.cos(clock*.95+i*1.572),0,Math.sin(clock*.95+i*1.572));
          let a=e.p.clone().addScaledVector(q,r);
          for(let j=1;j<=18;j++){
            const t=j*TAU/18,b=e.p.clone().addScaledVector(q,r*Math.cos(t));
            b.y+=r*Math.sin(t);beam(a,b,.5,0x31dafa);a=b;
          }
        }
      }
    if(e.charge||e.run){
      const to=e.vector;
      shine(e.p,e.run?29:18+4*Math.sin(clock*31),0xff3516);
      for(let i=0;i<14;i++)shaft(e.p.clone().lerp(to,i/14),e.p.clone().lerp(to,(i+.62)/14),.58,0xff3817);
    }
    if(e.burn>0)shine(e.p,19,0xff7112);
    if(e.stun>0&&e!==p.tether?.target)boltFX(e.p.clone().addScaledVector(p.r,-8),e.p.clone().addScaledVector(p.r,8),.762,e.index);
  }
}
// Silhouette and hard-surface details are batched per weapon, including both wings.
function gatling(root,gx,gy,s){
  const drum=new Art();
  for(let i=0;i<6;i++){
    const a=TAU*i/6,x=Math.cos(a)*.294,y=Math.sin(a)*.294;
    drum.rod([x,y,-1.256],[x,y,-4.214],.113,i%2?panel:steel,0,7);
    drum.rod([x,y,-4.067],[x,y,-4.246],.13,iron,0,7);
    drum.rod([x,y,-4.25],[x,y,-4.262],.086,ink,1,7);
    drum.rod([x,y,-4.265],[x,y,-4.269],.044,coral,4,6);
  }
  for(const [i,z] of [-1.568,-2.036,-3.353,-3.763].entries()){
    drum.rod([0,0,z],[0,0,z-.186],.452,i%2?brass:iron,0,12);
    drum.rod([0,0,z-.046],[0,0,z-.107],.464,i===3?coral:panel,0,12);
    drum.box([.421,0,z-.061],[.08,.115,.21],ink);
  }
  const mesh=drum.make(root,fineArt);mesh.position.set(gx,gy,0);return mesh;
}
function nozzleTrim(b,s,twin){
  const x=(twin?1.561:1.305)*s;
  for(let j=0;j<10;j++){
    const a=j*PI/5,pt=(r,z)=>[x+Math.sin(a)*r,.128+Math.cos(a)*r,z];
    b.box(pt(.534,1.961),[.194,.101,.497],j%2?panel:steel,0,[-.138,0,-a]);
    b.rod(pt(.465,2.201),pt(.465,2.241),.043,j%2?brass:ivory,1,5);
  }
  b.rod([x,.128,2.21],[x,.128,2.257],.197,ivory,4);
}
function wingDetails(b,s,at,trim,wing,sweep,twin){
  const back=sweep?2.894:1.156;
  const strip=(x1,x2,z1,z2,h,w,col)=>{
    b.face([at(x1,z1,h),at(x2,z2,h),at(x2,z2+w,h),at(x1,z1+w,h)],col,1);
  };
  strip(2.16,wing-.445,sweep?1.418:1.028,back-.095,.064,.074,ink);
  strip(2.19,wing-.427,sweep?1.49:1.102,back-.02,.071,.033,ivory);
  for(let j=0;j<4;j++){
    const x=2.87+j*.257,z=sweep?.232+(x-2.7)*.93:-.88;
    b.face([at(x,z,.087),at(x+.115,z+.109,.087),at(x+.135,z+.747,.087),at(x+.052,z+.677,.087)],ink,1);
  }
  const tipZ=sweep?2.386:.205;
  b.rod([s*(wing-.319),.13,tipZ-.617],[s*(wing-.319),.168,tipZ+.917],.157,iron);
  b.rod([s*(wing-.319),.168,tipZ+.923],[s*(wing-.319),.168,tipZ+1.018],.135,s>0?ice:0xff3423,4);
  if(!sweep){
    for(let j=0;j<2;j++){
      const z=-.87+j*.625,x=wing-.896;
      b.face([at(x,z,.093),at(x+.61,z+.204,.093),at(x+.61,z+.47,.093),at(x,z+.272,.093)],bone,1);
    }
  }
  const xx=s*(sweep?2.7:twin?3.93:3.12);
  for(let j=0;j<4;j++){
    const z=(sweep?.51:-.42)+j*.234;
    b.box([xx+s*.045*j,.128,z],[.502,.117,.139],ink,0,[.05,0,.093*s]);
    b.box([xx+s*.045*j,.184,z+.032],[.425,.044,.075],trim,1);
  }
}
function payloadRacks(root,id){
  return specials.map((spec,i)=>{
    const b=new Art();
    for(const s of [-1,1]){
      const pos=(x,y,z)=>[s*(4.411+x),(id===1?-.198:-.414)+y,z+(id===1?1.32:-.075)];
      const tube=(z1,z2,r,c,k=0)=>b.rod(pos(0,0,z1),pos(0,0,z2),r,c,k,9);
      b.box(pos(0,.172,.011),[.597,.69,1.54],iron);
      b.box(pos(0,.538,.13),[.677,.326,1.236],ink);
      for(let j=0;j<3;j++)b.box(pos(0,.736,.437-j*.315),[.415,.083,.166],spec.tint,4);
      tube(.966,-.951,.453,steel);tube(.832,1.202,.489,ink);tube(1.213,1.25,.32,spec.tint,4);
      if(i===0){
        for(let j=0;j<3;j++){
          const a=TAU*j/3,x=Math.sin(a)*.27,y=Math.cos(a)*.27;
          b.rod(pos(x,y,-.87),pos(x,y,-1.36),.207,bone,0,7);
          b.rod(pos(x,y,-1.35),pos(x,y,-1.881),.21,coral,0,7,.016);
        }
        tube(-.69,-1.076,.536,brass);
      }else if(i===1){
        tube(-.916,-1.76,.291,ink);
        for(let j=0;j<4;j++)b.ring(pos(0,0,-.874-j*.247),.421-j*.038,.089,j%2?spec.tint:0x75b2f4,4,null,10);
        b.orb(pos(0,0,-1.894),[.31,.31,.33],ice,4,null,8);
      }else if(i===2){
        tube(-.793,-1.654,.359,ink);tube(-1.55,-2.01,.489,brass);tube(-2.019,-2.115,.412,ink);tube(-2.121,-2.138,.28,coral,4);
        b.rod(pos(.45,0,.65),pos(.45,0,-.67),.204,bloodRed);
      }else{
        tube(-.893,-1.483,.33,brass);tube(-1.212,-2.701,.158,panel);
        for(const dir of [-1,1])b.rod(pos(dir*.488,0,-1.737),pos(0,0,-2.92),.253,spec.tint,1,6,.011);
      }
    }
    const mesh=b.make(root,fineArt);mesh.visible=false;return mesh;
  });
}
function shipyard(){
  // The crane booms and haulers sit beyond the flight boundary. Silhouettes move against the cloud bank.
  const crane=new Art(),bridge=new Art();
  for(const s of [-1,1]){
    crane.rod([s*14,-8,2],[s*6,98,2],2.96,iron,0,5);
    crane.rod([s*7,94,2],[s*5,130,2],2.65,brass,0,5);
    for(let j=0;j<6;j++){
      const a=13-j*1.13;
      crane.rod([s*a,j*16,2],[-s*(a-1),j*16+16,2],1.304,steel,0,4);
    }
  }
  crane.box([0,96,0],[39,13,23],iron);
  crane.box([0,96,0],[39.5,4,23.5],lemon);
  crane.box([-26,104,0],[32,20,25],bloodRed);
  crane.box([-26,109,0],[33,5,26],ink);
  for(let j=0;j<12;j++){
    const x=j*15-60;
    crane.rod([x,113,0],[x+15,113,0],3.44,brass,0,5);
    crane.rod([x,102,0],[x+15,102,0],2.86,iron,0,5);
    crane.rod([x,j%2?113:102,0],[x+15,j%2?102:113,0],1.69,graphite,0,4);
  }
  crane.rod([-58,113,0],[0,146,0],1.13,steel,0,5);
  crane.rod([0,146,0],[117,113,0],1.13,steel,0,5);
  crane.rod([0,98,0],[0,152,0],3.44,iron,0,6);
  crane.orb([0,153.8,0],[4,4,4],coral,4,null,5);
  for(const s of [-1,1])crane.rod([89+s*5,103,0],[89+s*5,44,0],1.13,steel,0,4);
  crane.box([89,32,0],[42,23,23],rust);
  for(let j=0;j<7;j++)crane.box([72+j*5.7,32,0],[2,24,24],iron);
  const rig=crane.make(null,fineArt);
  for(let i=0;i<5;i++){
    const a=(i+.42)*TAU/5,r=969+Math.sin(i*34)*113,x=r*Math.sin(a),z=-r*Math.cos(a),y=54+Math.sin(3.9*i)*81;
    const platform=spire(arena,x,y,z,86+i*5);
    const crane=rig.clone();crane.position.copy(platform.position);crane.rotation.y=i%2?-a:-a+PI;arena.add(crane);
    const t=a+.356,px=(r+90)*Math.sin(t),pz=-(r+90)*Math.cos(t),peak=V(px,y+41,pz);
    const foot=V(x,y+82,z);
    spire(arena,px,y-15,pz,69);
    bridge.rod(V(px,y-19,pz),peak,4.72,steel);
    for(const k of [0,1]){
      let prev=foot;
      for(let j=1;j<14;j++){
        const u=j/13;
        const next=foot.clone().lerp(peak,u);next.y-=(48+k*41)*4*u*(1-u);
        bridge.rod(prev,next,1.17,ink,0,4);
        if(!k&&j%3===0)bridge.box(next.clone().add(V(0,-6,0)),[12,12,12],bloodRed);
        prev=next;
      }
    }
  }
  bridge.make(arena,null);
  const lift=new Art();
  lift.orb([0,0,0],[23,27,24],brass,0,null,12);
  for(let j=-2;j<=2;j++){
    const y=j*9;
    lift.ring([0,y,0],23.7*Math.sqrt(1-(y/27)**2),j%2?1.39:1.91,j?bloodRed:ink,0,[PI/2,0,0],14);
  }
  for(const s of [-1,1])for(const side of [-1,1])lift.rod([14*s,-11,14*side],[7*s,-38,7*side],.613,steel,0,4);
  lift.box([0,-42,0],[20,11,21],iron);lift.box([0,-40,0],[21,3,22],lemon,4);
  const balloon=lift.make(null,fineArt);
  for(const [i,a] of [1.014,2.56,4.715,5.628].entries()){
    const o=balloon.clone();arena.add(o);o.scale.setScalar(i%2?1.47:1);
    animateObject(arena,o,(obj,t)=>{
      const phi=a+t*.014;
      obj.position.set(888*Math.sin(phi),205+28*Math.sin(t*.35+i*1.15),888*Math.cos(phi));
      obj.rotation.z=.073*Math.sin(t*.61+i);
    });
  }
}
function fireRibbon(sign){
  // The two flame sheets are anchored at the actual wing rails.
  const jet=new T.Mesh(new T.PlaneGeometry(1,1,2,40),new T.ShaderMaterial({
    side:T.DoubleSide,depthWrite:false,transparent:true,
    uniforms:{clock:{value:0},span:{value:0},axis:{value:V()},right:{value:V()},up:{value:V()},signX:{value:sign}},
    vertexShader:`
      varying vec2 coord;
      uniform vec3 axis,right,up;
      uniform float span,clock,signX;
      void main(){
        coord=uv;
        float z=uv.y*span;
        vec3 center=axis*z+right*(signX*(.068+.018*sin(z*.213-clock*17.))*z)
          +up*(z*.018*sin(z*.241-clock*14.+signX)+uv.y*uv.y*3.);
        vec3 across=normalize(right+up*.55*signX);
        vec3 p=center+across*(uv.x-.5)*(.83+.204*z);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float clock,signX;
      varying vec2 coord;
      void main(){
        float x=2.*coord.x-1.,z=coord.y;
        float scroll=z*28.-clock*29.;
        float w=.65+.125*sin(scroll+sin(3.*x)+signX)+.095*sin(2.9*scroll+4.2*x);
        float ridge=abs(x+.09*sin(scroll*1.59+signX*1.8));
        float band=ridge/w+z*(.29+.34*z)+.091*sin(x*16.+scroll*1.7);
        if(band>1. || z>.92+.049*sin(x*8.+scroll))discard;
        vec3 c=band>.79?vec3(1.,.181,.049):band>.49?vec3(1.,.473,.023):band>.304?vec3(1.,.822,.105):vec3(1.,1.,.829);
        gl_FragColor=vec4(c,.96-.71*smoothstep(.43,.932,z));
      }`
  }));
  jet.frustumCulled=false;jet.visible=false;arena.add(jet);return jet;
}
const jets=[fireRibbon(-1),fireRibbon(1)];

// Cut the painted, non-indexed triangle soup in local space once per model.
// Keep normals, ink vectors, material IDs and liveries on the new triangles.
function cutSection(mesh,axis,sign,limit){
  const a=new Art(),b=new Art(),p=mesh.pos,n=mesh.norm,r=mesh.rim;
  const dist=i=>sign*p[i+axis]-limit;
  const vertex=i=>[V(p[i],p[i+1],p[i+2]),V(n[i],n[i+1],n[i+2]),V(r[i],r[i+1],r[i+2])];
  for(let i=0;i<p.length;i+=9){
    const d=[dist(i),dist(i+3),dist(i+6)];
    if(d.every(v=>v>=0)||d.every(v=>v<=0)){
      const dest=d.some(v=>v>0)?a:b;
      for(let k=i;k<i+9;k++){
        dest.pos.push(p[k]);dest.norm.push(n[k]);dest.rim.push(r[k]);dest.paint.push(mesh.paint[k]);
      }
      dest.kind.push(mesh.kind[i/3],mesh.kind[i/3+1],mesh.kind[i/3+2]);
      continue;
    }
    const src=[vertex(i),vertex(i+3),vertex(i+6)],out=[],keep=[];
    for(let j=0;j<3;j++){
      const h=(j+1)%3;
      if(d[j]>=0)out.push(src[j]);
      if(d[j]<=0)keep.push(src[j]);
      if(d[j]*d[h]<0){
        const t=d[j]/(d[j]-d[h]);
        const edge=src[j].map((v,k)=>v.clone().lerp(src[h][k],t));
        out.push(edge);keep.push(edge);
      }
    }
    const c=(mesh.paint[i]<<16)|(mesh.paint[i+1]<<8)|mesh.paint[i+2];
    function emit(poly,dest){
      for(let k=2;k<poly.length;k++)for(const v of [poly[0],poly[k-1],poly[k]])dest.vertex(v[0],v[1],v[2],c,mesh.kind[i/3]);
    }
    emit(out,a);emit(keep,b);
  }
  return [a,b];
}
function sections(src,root,line,cuts){
  let rest=src;
  function fit(part,name){
    if(!part.pos.length)return;
    if(cuts[0][0]==='rudders')bulkheads(part,name);
    const node=part.make(root,line),g=node.children[0].geometry;
    g.computeBoundingBox();g.boundingBox.getCenter(node.position);
    g.translate(-node.position.x,-node.position.y,-node.position.z);
    node.name=name;
  }
  for(const [name,axis,sign,d] of cuts){
    const pair=cutSection(rest,axis,sign,d);
    fit(pair[0],name);rest=pair[1];
  }
  fit(rest,'keel');
}
function splitAircraft(src,root,line,span,hero=false){
  const rim=hero?span-1.19:span*.662;
  sections(src,root,line,[['wingL',0,-1,rim],['wingR',0,1,rim],
    ['port',0,-1,1.87],['starboard',0,1,1.87],['tailfin',2,1,2.96],['cowling',2,-1,2.25]]);
  root.userData.span=span;root.userData.rim=rim;
}
const looseParts=[],fractureRng=seeded(1052),debrisRange=(a,b)=>mix(a,b,fractureRng());
function shed(node,velocity,life=1.8,spin=6,fire=false,large=false){
  if(!node?.visible)return;
  const g=node.clone();node.visible=false;
  node.updateWorldMatrix(true,false);
  node.matrixWorld.decompose(g.position,g.quaternion,g.scale);
  arena.add(g);g.visible=true;
  const axis=V(debrisRange(-1,1),debrisRange(-1,1),debrisRange(-1,1)).normalize();
  looseParts.push({g,v:velocity,axis,spin,life,age:0,next:0,fire,large});
  if(looseParts.length>68)arena.remove(looseParts.shift().g);
}
function fallApart(dt){
  for(let i=looseParts.length-1;i>=0;i--){
    const a=looseParts[i],p=a.g.position;
    a.age+=dt;
    a.v.y-=dt*(a.large?38:59);
    a.v.multiplyScalar(Math.exp(-dt*(a.large?.15:.51)));
    p.addScaledVector(a.v,dt);a.g.rotateOnAxis(a.axis,dt*a.spin);
    if(!a.large&&a.age<1.39){
      const wall=surfaceContact(p,.79);
      if(wall){
        const impulse=a.v.dot(wall.n);
        if(impulse<0){
          a.v.addScaledVector(wall.n,-impulse*1.55);
          a.spin*=-.74;
          if(impulse< -17)particle(p,a.v.clone().multiplyScalar(.54),.18,.28,lemon,'spark');
        }
        p.addScaledVector(wall.n,wall.depth+.081);
      }
    }
    if(a.fire&&a.age>=a.next){
      a.next=a.age+(a.large?.069:.052);
      smoke(p,a.large?5.52:1.1,a.age<.53);
      if(a.age<a.life*.69)particle(p,V(0,3,0),.247,a.large?3.8:.76,coral,'fire');
    }
    if(a.age>=a.life||p.y< -310){
      if(a.large&&a.fire)blast(p,2.1);
      arena.remove(a.g);looseParts.splice(i,1);
    }
  }
}
function syncHull(e){
  const hero=e===player,o=hero?e.plane.root:e.body;
  o.position.copy(e.p);
  if(hero){o.quaternion.copy(basis(e.r,e.up,e.f));o.rotateZ(e.bank+e.spin)}
  else o.rotation.set(e.pitch,-e.yaw,e.bank+e.roll,'YXZ');
  return o;
}
function detachSection(e,name,part,burst=false){
  const side=part.position.clone().normalize();
  if(name==='wingL'||name==='wingR')side.set(name==='wingL'?-1:1,.21,.17);
  const axis=side.applyQuaternion((e===player?e.plane.root:e.body).quaternion);
  const v=e.v.clone().multiplyScalar(burst?.56:.36).addScaledVector(axis,debrisRange(10,22));
  if(e.impactNormal&&burst)v.addScaledVector(e.impactNormal,Math.max(0,8-1.58*v.dot(e.impactNormal)));
  v.y+=debrisRange(1,13);
  shed(part,v,burst?2.32:1.72,name==='keel'?2.6:debrisRange(4.6,11.7),burst||name==='cowling');
}
function shatter(e){
  const o=syncHull(e);
  for(const name of ['wingL','wingR','port','starboard','tailfin','cowling','keel','turret']){
    const part=o.getObjectByName(name);
    if(part?.visible)detachSection(e,name,part,true);
  }
  o.visible=false;
}
function scarPlates(plane){
  const root=plane.root;
  for(const s of [-1,1]){
    const art=new Art(),side=s<0?'L':'R',swept=plane.id===1;
    const edge=root.userData.rim;
    // Blackened metal, bright torn edges and exposed ribs at the break.
    for(let j=0;j<4;j++){
      const x=plane.id===2?3.08+j*.55:2.908+j*.556;
      const z=(swept?.56+(x-3)*.745:.29)+Math.sin(j*43.43+s)*.49;
      const at=(angle,r,y)=>[s*(x+r*Math.cos(angle)),.114+(x-3)*.055+y,z+1.236*r*Math.sin(angle)];
      for(let i=0;i<11;i++){
        const a=i*TAU/11,b=(i+1)*TAU/11;
        art.face([at(a,.01,0),at(a,.257+.097*Math.cos(i*3),0),at(b,.21,.001)],0x602a26,1);
        art.face([at(a,.014,.009),at(a,.208,.011),at(b,.179,.011)],0xb28662,1);
        art.face([at(a,0,.025),at(a,.152,.027),at(b,.15,.027)],0x141421,1);
      }
    }
    const scars=art.make(root,null);scars.name='scars'+side;scars.visible=false;
    const ribs=new Art(),z=swept?1.22:-.671,y=(edge-3)*.055-.117;
    ribs.box([s*edge,y,z+.863],[.176,.272,1.56],iron);
    for(let i=0;i<5;i++){
      const h=z+.146+i*.349;
      ribs.rod([s*edge,y,h],[s*(edge+.15+.292*Math.abs(Math.cos(i*2))),y+.118*Math.sin(i*9),h+.114],.069,i%2?panel:brass,0,5,.032);
      ribs.face([[s*edge,y+.147,h-.142],[s*(edge+.35),y+.131*Math.sin(i*3),h+.03],[s*edge,y+.148,h+.187]],i%2?ink:plane.kit.paint);
    }
    const broken=ribs.make(root,fineArt);broken.name='ribs'+side;broken.visible=false;
  }
}
function repairPlane(plane,e){
  for(const obj of plane.root.children){
    if(['wingL','wingR','port','starboard','tailfin','cowling','keel'].includes(obj.name))obj.visible=true;
    if(/^(ribs|scars)/.test(obj.name))obj.visible=false;
  }
  for(const light of plane.trim.nav)light.visible=true;
  if(e){e.loss=0;e.smoulder=0;e.impact=0;e.escapeUntil=e.extendUntil=0;e.impactNormal=null;e.hitSide=0;e.tip0=e.tip1=null}
}
function damagePlane(e,where,graze=false){
  const hero=e===player,health=hero?e.hp/e.kit.armor:e.health/e.max;
  if(health<=0)return;
  const o=syncHull(e),point=where?where.clone().sub(e.p).applyQuaternion(o.quaternion.clone().invert()):V();
  const side=Math.abs(point.x)>.01?Math.sign(point.x):e.hitSide?-e.hitSide:1;
  e.hitSide=side;
  if(hero)o.getObjectByName(side<0?'scarsL':'scarsR').visible=true;
  const lost=e.loss||0;
  if(lost>=2||(!graze&&health>(lost===0?.63:.246)))return;
  let dir=side;
  if(!o.getObjectByName(dir<0?'wingL':'wingR').visible)dir*=-1;
  const suffix=dir<0?'L':'R',wing=o.getObjectByName('wing'+suffix);
  const at=wing.getWorldPosition(V());
  detachSection(e,'wing'+suffix,wing);
  e.loss=lost+1;e.hitSide=dir;
  for(let i=0;i<6;i++)particle(at,e.v.clone().multiplyScalar(.5).add(V(debrisRange(-6,6),debrisRange(0,9),debrisRange(-6,6))),.25,.153,lemon,'spark');
  if(hero){
    o.getObjectByName('ribs'+suffix).visible=true;
    e.plane.trim.nav[dir<0?0:1].visible=false;
    info((dir<0?'LEFT':'RIGHT')+' WING DAMAGED',1.25);sound.play('snap',.64,dir*.7);
  }
}
function leakFuel(e,dt){
  const hero=e===player,ratio=hero?e.hp/e.kit.armor:e.health/e.max;
  if(ratio>.56&&!(e.loss||e.burn))return;
  e.smoulder=(e.smoulder||0)-dt;
  if(e.smoulder>0)return;
  e.smoulder=ratio<.36?.029:.086;
  const f=hero?e.f:forward(e.yaw,e.pitch),s=e.hitSide||1,r=hero?e.r:V(Math.cos(e.yaw),0,Math.sin(e.yaw));
  const u=hero?e.up:r.clone().cross(f),tilt=e.bank+(hero?e.spin:e.roll);
  const d=hero?1.63:3.32,scale=hero?.64:1.212;
  const pt=e.p.clone().addScaledVector(r,d*s*Math.cos(tilt)).addScaledVector(u,.38+d*s*Math.sin(tilt)).addScaledVector(f,-2.3);
  const v=e.v.clone().multiplyScalar(.38);v.y+=3;
  particle(pt,v,.66,scale,0x51414a,'smoke');
  if(ratio<.42||e.burn){
    particle(pt,e.v.clone().multiplyScalar(.54),.181,scale*.86,coral,'fire');
    particle(pt,e.v.clone().multiplyScalar(.374),.189,scale*.213,lemon,'spark');
  }
}

const curtain=4.63;
function restoreFlagship(){
  if(!fleet)return;
  for(const o of fleet.root.children)o.visible=o!==fleet.core;
  fleet.root.rotation.set(0,0,0);
  fleet.root.visible=false;
}
function wreckBattery(e){
  if(e.type==='turret'){
    for(const part of e.body.children)if(part.name){
      const v=part.position.clone().normalize().multiplyScalar(16);
      v.y+=16;shed(part,v,2.461,debrisRange(1.06,3.16),true);
    }
    arena.remove(e.body);
  }else{
    const out=e.p.clone().sub(fleet.root.position).normalize().multiplyScalar(27);
    out.y+=18;
    shed(e.body,out,3.246,2.758,true,true);
  }
}
function beginFinale(){
  cinema=curtain;resetMouse();rounds.length=0;quake=.355;sound.play('roar',.662);
  fleet.fallFrom=fleet.root.position.clone();fleet.light=0;
  for(const e of targets)if(e.type==='fighter')e.body.visible=false;
}
function finaleTick(dt){
  const before=curtain-cinema;
  cinema=Math.max(0,cinema-dt);
  const age=curtain-cinema,fall=age*age,hold=fleet.root;
  hold.rotation.z=.108*age+.034*fall;
  hold.rotation.x=.18*Math.sin(age*.9);
  hold.position.copy(fleet.fallFrom);hold.position.y-=3.41*age+6.68*fall;
  const punches=[[.33,'rudders',1],[.947,'prow',-1],[1.67,'aft',1],[2.257,'bow',-1],[3.014,'keel',0]];
  for(const [t,k,sign] of punches)if(before<t&&age>=t){
    const chunk=hold.getObjectByName(k);
    if(!chunk?.visible)continue;
    const center=chunk.getWorldPosition(V());
    const v=V(26*sign,14-4*t,sign*14).applyAxisAngle(Y,fleet.yaw);
    shed(chunk,v,3.88,.66+.27*t,true,true);
    blast(center,sign?3.61:7.71);
    particle(center,V(),.756,sign?53:105,0xffe2a4,'ring');
    for(let j=0;j<12;j++){
      const a=TAU*j/12;
      particle(center,V(37*Math.cos(a),34*Math.sin(a),debrisRange(-15,15)),.873,5.21,j%2?coral:lemon,'flash');
    }
    quake=sign?.19:.47;
    fleet.light=sign?.194:.514;
    sound.play('boom',sign?.64:1,sign*.44);
  }
  fleet.light=Math.max(0,fleet.light-dt*1.45);
  if(Math.floor(age*4)!==Math.floor(before*4)&&age<3){
    const span=age<.8?59:age<1.59?39:17;
    const pt=hold.localToWorld(V(dice(-span,span),dice(-17,12),dice(8,28)));
    blast(pt,3.6);smoke(pt,7.4,true);
  }
  if(!cinema)end(true);
}
function finaleShot(){
  const t=curtain-cinema,k=t/curtain,c=fleet.fallFrom;
  const angle=fleet.yaw+mix(-.61,.69,smooth(0,curtain,t));
  const distance=(portrait?291:181)+mix(-16,109,smooth(.29,curtain,t));
  const height=mix(-36,66,smooth(0,curtain,t));
  const target=c.clone().add(V(0,-11-4.45*t*t,0));
  camera.near=2.1;
  camera.position.copy(target).addScaledVector(V(Math.sin(angle),0,Math.cos(angle)),distance);
  camera.position.y+=height+Math.sin(8*t)*quake*2;
  camera.up.copy(Y);camera.lookAt(target);camera.rotateZ(.036*Math.sin(t*1.43));
  camera.fov=(portrait?68:52)+8*k;
}
function wreckCamera(p){
  const age=1.898-p.recover;
  camera.near=1.86;
  const target=p.p.clone().addScaledVector(p.f,(p.impactNormal?-5:16)*age);
  target.y-=Math.min(53,17*age*age);
  camera.position.copy(p.p).addScaledVector(p.f,-24-age*12).addScaledVector(p.up,7+age*4).addScaledVector(p.r,age*14);
  camera.up.copy(Y);camera.lookAt(target);camera.fov=portrait?79:64;
}

// Terrain collision volumes are shared by bullets, planes and debris hits.
// A column is a capped cylinder, with an optional breakable superstructure.
const obstacles=[];
function column(x,z,bottom,top,r,model=null,armor=0,volatile=false){
  const obstacle={x,z,bottom,top,r,model,armor,hp:armor,volatile,active:true,center:V(x,(bottom+top)*.5,z)};
  obstacles.push(obstacle);return obstacle;
}
function restoreStructures(){
  for(const c of obstacles){
    c.hp=c.armor;c.active=true;
    if(c.model){
      c.model.visible=true;
      for(const a of c.model.children)a.visible=true;
    }
  }
}
function demolish(c,hit,point,byPlayer){
  if(!c.active||!c.model)return;
  c.hp-=hit;
  if(c.hp>0){
    if(byPlayer)impactTime=.096;
    particle(point,V(0,3,0),.287,1.86,0xff942b,'smoke');
    return;
  }
  c.active=false;
  const p=c.center;
  for(const node of c.model.children){
    const v=node.getWorldPosition(V()).sub(p).normalize().multiplyScalar(debrisRange(6,24));
    v.y+=debrisRange(7,23);
    shed(node,v,2.56,debrisRange(.92,4),true);
  }
  c.model.visible=false;
  blast(p,c.volatile?2.78:2.17);
  const dist=p.distanceTo(player.p);
  if(dist<438)sound.play('boom',.82-.48*dist/438,clamp(p.clone().sub(player.p).dot(player.r)/180,-.93,.93));
  if(byPlayer){
    score+=75;caption('+75',gold,1);impactTime=.123;
    if(!player.recover)info(c.volatile?'FUEL TANK DOWN':'OUTPOST WRECKED',.9);
  }
  if(c.volatile){
    particle(p,V(),.46,44,0xffb427,'ring');
    for(const e of targets){
      if(!e.health||e.type==='core'||e.type==='engine')continue;
      const d=e.p.distanceTo(p);
      if(d<67)wound(e,Math.ceil((1-d/67)*142),p,true);
    }
    if(dist<36)takeHit(23,p);
  }
}
function closestCover(a,b,pad=0){
  const vx=b.x-a.x,vy=b.y-a.y,vz=b.z-a.z,q=vx*vx+vz*vz;
  let best=1.001,found=null;
  for(const c of obstacles){
    if(!c.active||Math.max(a.y,b.y)<c.bottom-pad||Math.min(a.y,b.y)>c.top+pad)continue;
    const x=a.x-c.x,z=a.z-c.z,r=c.r+pad;
    if(Math.abs(x)>r+Math.abs(vx)||Math.abs(z)>r+Math.abs(vz))continue;
    const m=x*vx+z*vz,d=x*x+z*z-r*r;
    let enter=0,leave=1;
    if(q<1e-7){if(d>0)continue}
    else{
      const det=m*m-q*d;
      if(det<0)continue;
      const dr=Math.sqrt(det);
      enter=Math.max(enter,(-m-dr)/q);leave=Math.min(leave,(-m+dr)/q);
    }
    if(Math.abs(vy)>1e-7){
      const t0=(c.bottom-pad-a.y)/vy,t1=(c.top+pad-a.y)/vy;
      enter=Math.max(enter,Math.min(t0,t1));leave=Math.min(leave,Math.max(t0,t1));
    }
    if(enter<=leave&&enter<best){found=c;best=enter}
  }
  return found?{c:found,t:best}:null;
}
function stopAtCover(b,a){
  const cover=closestCover(a,b.p,b.rocket?.68:.06);
  if(!cover)return false;
  b.p.lerp(a,1-cover.t);
  const c=cover.c;
  if(c.model)demolish(c,b.rocket?63:b.damage*(b.explodes?2.6:1),b.p,!b.bad);
  blast(b.p,b.rocket?1.29:.57,!b.rocket);
  return true;
}
function avoidCover(p){
  const distance=clamp(p.speed*1.13+14,59,138);
  const end=p.p.clone().addScaledVector(p.f,distance);
  const cover=closestCover(p.p,end,4.6);
  let sign=0;
  if(p.focus&&marker?.dot>.08){
    if(marker.type==='turret'&&marker.dist<69)sign=1;
    if((marker.type==='engine'||marker.type==='core')&&marker.dist<56)sign=-1;
  }
  if(fleet.root.visible&&distanceLine(hullSpace(p.p),hullSpace(end),zero)<1.284){
    sign=p.p.y>fleet.root.position.y+11?1:-1;
  }
  if(cover)sign=cover.c.bottom>p.p.y-19&&p.p.y> -45?-1:1;
  if(sign){p.escapeUntil=clock+.42;p.escapeSign=sign}
  return clock<p.escapeUntil?p.escapeSign:0;
}
function surfaceContact(p,r){
  let depth=0,obstacle=null,normal=null;
  for(const c of obstacles){
    if(!c.active||p.y+r<c.bottom||p.y-r>c.top)continue;
    const dx=p.x-c.x,dz=p.z-c.z;
    if(dx*dx+dz*dz>(c.r+r)**2)continue;
    const d=Math.hypot(dx,dz),side=c.r+r-d,above=c.top+r-p.y,below=p.y-c.bottom+r;
    const h=Math.min(side,above,below);
    if(h<=depth)continue;
    depth=h;obstacle=c;
    normal=h===above?V(0,1,0):h===below?V(0,-1,0):d>.001?V(dx/d,0,dz/d):V(1,0,0);
  }
  if(fleet.root.visible){
    const local=p.clone().sub(fleet.root.position).applyAxisAngle(Y,-fleet.yaw);
    const rx=88+r,ry=32+r,rz=30.4+r;
    local.y+=1;
    const len=Math.hypot(local.x/rx,local.y/ry,local.z/rz);
    if(len<1){
      normal=local.clone().divide(V(rx*rx,ry*ry,rz*rz)).normalize();
      if(!normal.lengthSq())normal.set(0,1,0);
      depth=Math.max(1,(1-len)*ry);
      normal.applyAxisAngle(Y,fleet.yaw);obstacle=null;
    }
  }
  return depth?{depth,c:obstacle,n:normal,pos:p}:null;
}
function deflect(e,n,push){
  e.p.addScaledVector(n,push+1.2);
  const away=e.v.clone().normalize();
  away.addScaledVector(n,Math.max(.42,.54-1.41*away.dot(n))).normalize();
  e.yaw=bearing(away);e.pitch=clamp(incline(away),-.97,.97);
  e.speed*=.71;
  if(e===player){resetStick(e);orient(e)}
  else clearRun(e,1.37);
  e.v.copy(forward(e.yaw,e.pitch)).multiplyScalar(e.speed);
}
function hitScenery(e,hero){
  const pos=e.p;
  let near=fleet.root.visible&&pos.distanceToSquared(fleet.root.position)<121*121;
  if(!near)for(const c of obstacles){
    if(c.active&&pos.y>c.bottom-18&&pos.y<c.top+18&&(pos.x-c.x)**2+(pos.z-c.z)**2<(c.r+19)**2){near=true;break}
  }
  if(!near)return false;
  const f=hero?e.f:forward(e.yaw,e.pitch);
  const nose=pos.clone().addScaledVector(f,hero?2.72:3.28);
  let contact=surfaceContact(nose,1.68)||surfaceContact(pos,1.83);
  const frontal=!!contact;
  if(!contact){
    const wing=hero?e.r.clone():V(Math.cos(e.yaw),0,Math.sin(e.yaw));
    wing.applyAxisAngle(f,-e.bank-(hero?e.spin:e.roll));
    for(const sign of [-1,1]){
      const root=hero?e.plane.root:e.body;
      const intact=hero?e.plane.trim.nav[sign<0?0:1].visible:root.getObjectByName(sign<0?'wingL':'wingR').visible;
      const reach=(intact?root.userData.span:root.userData.rim)*root.scale.x;
      contact=surfaceContact(pos.clone().addScaledVector(wing,sign*(reach-.64)),.91);
      if(contact)break;
    }
  }
  if(!contact)return false;
  const {c,n,depth}=contact,closing=Math.max(0,-e.v.dot(n));
  if(closing<1.6&&depth<.83)return false;
  const hard=frontal&&closing>47&&closing>e.v.length()*.72;
  const point=contact.pos.clone().addScaledVector(n,-1.5);
  const amount=hard?999:Math.round((frontal?19:11)+.49*closing);
  e.impactNormal=n;
  if(hero)takeHit(amount,point,true,c?'Impact with a structure':'Dreadjaw hull collision');
  else if(!e.impact){
    e.impact=.59;
    if(!frontal&&e.health>amount)damagePlane(e,point,true);
    wound(e,amount,point,true);
  }
  if(c?.model&&c.active)demolish(c,Math.max(29,closing*2.3),point,hero);
  if(hero?e.recover:!e.health)return true;
  e.impactNormal=null;deflect(e,n,depth+.79);
  if(frontal||closing>10)blast(point,.62,true);
  return false;
}
function collideMount(e,radius){
  const p=player,n=p.p.clone().sub(e.p),len=n.length();
  n.multiplyScalar(1/(len||1));
  const speed=-p.v.dot(n),reinforced=p.rollAge>.081||p.boost;
  if(speed<=0||p.impact>0)return;
  takeHit(speed>49&&!reinforced?999:reinforced?17:34,e.p,true,'Collision with '+(e.type==='turret'?'flak battery':e.type));
  wound(e,Math.max(33,speed*(reinforced?1.9:1.34)),p.p,true);
  e.hurt=.532;
  if(!p.recover&&!cinema)deflect(p,n,radius-len);
}
function collidePilots(a,b){
  const hero=a===player;
  if((hero&&a.recover)||cinema||!b.health||a.impact>0||b.impact>0)return;
  const d=a.p.clone().sub(b.p),l=d.length();
  if(l>=(hero?3.6:a.r*.59)+b.r*.646)return;
  const v=a.v.clone().sub(b.v),closing=l>.01?-v.dot(d)/l:v.length();
  if(closing<1&&l>3.6)return;
  const fatal=closing>98||l<2.1,ram=b.role===2&&b.mode==='ram';
  const counter=hero&&(a.rollAge>.081||a.boost);
  const force=Math.max(0,Math.round(closing*.36));
  const woundA=fatal&&!counter?999:counter?12:Math.min(69,16+force);
  const woundB=(fatal||ram||counter)?999:29+force;
  if(hero)takeHit(woundA,b.p,true,ram?'Rammed by an enemy':'Midair collision');
  else {a.impact=.64;wound(a,woundA,b.p,true)}
  b.impact=.64;wound(b,woundB,a.p,true);
  const normal=l>.001?d.multiplyScalar(1/l):V(1,0,0);
  if(hero?!a.recover:a.health)deflect(a,normal,1.58);
  if(b.health)deflect(b,normal.negate(),1.58);
}

// The refineries, listening posts and tethered fuel tanks break into the
// same painted meshes that are visible before the impact.
function fuelDepot(x,y,z,s=1,airborne=false){
  const root=addGroup(arena,x,y,z),tank=new Art(),top=new Art(),basket=new Art();
  root.scale.setScalar(s);
  const at=h=>[0,h,0];
  tank.rod(at(-8),at(8),9.19,bloodRed,0,12);
  for(const sign of [-1,1]){
    tank.rod(at(sign*8),at(sign*10.2),9.18,rubine,0,12,7.4);
    tank.rod(at(sign*6.64),at(sign*7.76),9.51,ivory,1,12);
    tank.rod(at(sign*4.97),at(sign*5.75),9.42,iron,0,12);
    tank.rod(at(sign*9.17),at(sign*10.93),8.31,graphite,0,12);
    const pt=(i,j,k=0)=>[i,j,(9.24+k)*sign];
    tank.box(pt(0,0),[9.79,8.41,.331],ink,1);
    tank.face([pt(-3.21,-2.83,.18),pt(0,3.43,.18),pt(3.21,-2.83,.18)],lemon,4);
    tank.box(pt(0,.29,.26),[.851,2.42,.215],ink,1);
    tank.box(pt(0,-1.695,.26),[.944,.855,.22],ink,1);
    for(let i=0;i<3;i++){
      const a=sign*(.722+.544*i);
      tank.rod([9.18*Math.sin(a),-8,9.18*Math.cos(a)],[9.18*Math.sin(a),8,9.18*Math.cos(a)],.393,iron,0,5);
    }
  }
  tank.make(root,fineArt);
  top.rod(at(-1),at(.86),5.31,brass,0,10);
  top.rod(at(.86),at(2),2.57,ink);
  top.rod(at(1.901),at(3.75),1.523,coral,4);
  const cap=top.make(root,fineArt);cap.position.y=11.3;
  if(airborne){
    for(const side of [-1,1]){
      basket.rod([5.72*side,2,0],[11*side,8,0],.968,iron);
      basket.rod([11*side,5,0],[11*side,10,0],2.03,brass,0,8);
      basket.rod([11*side,5,0],[11*side,2.44,0],1.38,0x5af2ff,4,7,.04);
      basket.box([side*8,-1.2,0],[8.3,1.2,5.6],steel);
    }
    basket.rod(at(-.4),at(.776),8.334,ink,0,10);
    basket.rod(at(-1.647),at(.024),6.66,lemon,4,10);
    const base=basket.make(root,fineArt);base.position.y=-11;
  }
  column(x,z,y-11.8*s,y+12.95*s,9.715*s,root,38,true);
}
function lookout(x,y,z,scale,yaw){
  const root=addGroup(arena,x,y,z),tower=new Art(),dish=new Art();
  root.scale.setScalar(scale);root.rotation.y=yaw;
  for(let i=0;i<4;i++){
    const a=i*PI/2+.76,p=(r,h,da=0)=>[Math.sin(a+da)*r,h,Math.cos(a+da)*r];
    tower.rod(p(10,0),p(4.2,25),1.16,graphite,0,6);
    for(let j=0;j<3;j++){
      const r=9.91-1.86*j;
      tower.rod(p(r,j*7),p(r-1.86,7*j+7,PI/2),.498,brass,0,4);
    }
  }
  tower.rod([0,17,0],[0,20,0],7.77,coral,0,8);
  tower.rod([0,20,0],[0,21,0],7.94,lemon,4,8);
  tower.rod([0,21,0],[0,25,0],5.76,iron,0,8);
  tower.make(root,fineArt);
  const q=(i,r)=>[r*Math.cos(i*TAU/20),r*Math.sin(i*TAU/20),r*r*.037];
  for(let i=0;i<20;i++){
    dish.rod(q(i,1),q(i,15),.395,iron,0,4);
    for(const r of [6,11,15]){
      if(r===15||i%2) dish.rod(q(i,r),q(i+1,r),r===15?.774:.36,r===15?brass:steel,0,5);
      if(i%2===0||r<11)dish.face([q(i,Math.max(0,r-5)),q(i,r),q(i+1,r),q(i+1,Math.max(0,r-5))],i%4?0x316182:0x8accdd);
    }
    if(i%5===0)dish.rod(q(i,15),[0,0,17],.29,ivory,0,4);
  }
  dish.ring([0,0,6.14],12.65,.363,0x58fbff,4,null,20);
  dish.rod([0,0,0],[0,0,19],.82,steel,0,6);
  dish.orb([0,0,18],[2.11,2.11,2.11],0xafffff,4,null,7);
  const d=dish.make(root,fineArt);d.position.y=28;d.rotation.order='YXZ';d.rotation.x=-.414;
  animateObject(arena,d,(o,t)=>o.rotation.y=Math.sin(t*.566+x)*.88);
  column(x,z,y,y+42*scale,13.32*scale,root,54);
}
function floatingBase(x,y,z,r,kind){
  const base=addGroup(arena,x,y,z),b=new Art(),paint=kind===0?0xf5a71d:kind===1?0x168584:0xb23529;
  const seed=seeded(443+kind),n=12;
  const fac=Array.from({length:n},()=>.879+seed()*.21);
  const p=(j,h,s)=>[Math.cos(j*TAU/n)*fac[j%n]*s*r,r*h,Math.sin(j*TAU/n)*fac[j%n]*s*r];
  const lips=[[.01,1.02,iron],[-.235,1.059,paint],[-.417,1,0x8b4345],[-.69,.898,0x69344a],[-.77,.81,0xc36a48],[-1.037,.691,0x7d3746],[-1.481,.287,iron]];
  for(let i=0;i<n;i++){
    for(let j=1;j<lips.length;j++){
      const [h,a]=lips[j-1],[k,d,c]=lips[j];
      b.face([p(i,h,a),p(i+1,h,a),p(i+1,k,d),p(i,k,d)],c,0,V(0,r*(h+k)*.5,0));
    }
    const a=i*TAU/n,pos=(d,h)=>V(Math.sin(a)*r*d,h*r,Math.cos(a)*r*d);
    b.box(pos(.983,-.107),[.257*r,.097*r,.134*r],i%3?lemon:ivory,4,[0,a,0]);
    b.rod(pos(.981,-.194),pos(.385,-1.32),r*.039,steel,0,5);
    if(i%3===0){
      const c=pos(.826,-.782);
      b.rod(c,pos(.826,-.412),r*.174,iron,0,8,r*.137);
      b.rod(c,pos(.826,-.854),r*.165,brass,0,8);
      b.rod(pos(.826,-.871),pos(.826,-1.263),r*.121,kind===1?0x5bf5ff:coral,4,8,.18);
    }
  }
  b.rod([0,-.121*r,0],[0,0,0],r*1.077,iron,0,12);
  b.rod([0,-.054*r,0],[0,.024*r,0],r*1.081,steel,0,12);
  b.rod([0,-1.53*r,0],[0,-1.41*r,0],r*.39,brass,0,9);
  b.rod([0,-1.531*r,0],[0,-1.774*r,0],r*.337,0xff9147,4,9,.08*r);
  for(const s of [-1,1]){
    const xx=r*.777*s;
    b.box([xx,.141*r,0],[r*.32,.256*r,r*.662],paint);
    b.box([xx,.208*r,0],[r*.347,.044*r,r*.705],ink,1);
    b.box([xx,.221*r,0],[r*.369,.027*r,r*.624],lemon,4);
    b.box([xx,.283*r,0],[r*.371,.06*r,r*.731],steel);
    for(let j=0;j<4;j++)b.box([xx,.182*r,r*(.128*j-.2)],[r*.378,r*.071,r*.076],iron);
  }
  b.make(base,fineArt);
  const top=y+r*.022;
  column(x,z,y-.505*r,top,r*1.045);
  column(x,z,y-.967*r,y-.505*r,r*.807);
  column(x,z,y-1.43*r,y-.967*r,r*.517);
  for(const s of [-1,1])column(x+s*.777*r,z,y,y+.29*r,.244*r);
  cliffs.push({x,y:top,z,r:r*1.06,height:r*1.48});
  if(kind===1)lookout(x,top,z,1.43,-.323);
  else if(kind===0)fuelDepot(x,top+19.1,z,1.786);
  else{
    fuelDepot(x-10.2,top+10.71,z,.966);
    fuelDepot(x+10.2,top+10.71,z,.966);
  }
}
function havenDistricts(){
  floatingBase(-203,-9,92,37,1);
  floatingBase(212,-14,122,41,0);
  floatingBase(-182,-48,-278,36,2);
  floatingBase(267,-24,-311,38,1);
  fuelDepot(-86,90,136,1.03,true);fuelDepot(168,88,-133,1.17,true);
  fuelDepot(34,16,-199,1.11,true);fuelDepot(-344,113,-214,1.19,true);
  fuelDepot(96,57,544,.922,true);
  // Three distinct gun islands. Only the installations are destructible.
  for(const [i,[x,y,z]] of gunBases.entries()){
    const phi=TAU*i/3;
    for(const sign of [-1,1]){
      const dx=sign*37*Math.cos(phi),dz=-sign*37*Math.sin(phi);
      if(i===0&&sign<0||i===2&&sign>0)lookout(x+dx,y-16,z+dz,.95,phi+.51);
      else fuelDepot(x+dx,y-5,z+dz,.989);
    }
  }
}

// One draw call for expanding fire and soot. Each plume travels in world space,
// with a scalloped, ink-like flame front and a cooling core.
function pyroBatch(){
  const capacity=332,g=new T.InstancedBufferGeometry();
  const quad=new T.PlaneGeometry(2,2);
  g.index=quad.index;
  g.setAttribute('position',quad.attributes.position);
  g.setAttribute('origin',new T.InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage));
  g.setAttribute('life',new T.InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage));
  g.instanceCount=0;
  const material=new T.ShaderMaterial({
    depthWrite:false,transparent:true,
    vertexShader:`
      attribute vec3 origin,life;
      varying vec2 uvP;
      varying float age,seed;
      void main(){
        age=life.y;seed=life.z;
        uvP=position.xy;
        vec4 v=viewMatrix*vec4(origin,1.);
        float scale=(.561+.537*sin(3.1416*age))*(1.-.437*age);
        v.xy+=position.xy*min(-.188*v.z,life.x*1.393)*scale;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying vec2 uvP;
      varying float age,seed;
      float hash(vec2 p){
        vec3 n=fract(p.xyx*vec3(.1031,.103,.0973));
        n+=dot(n,n.yzx+33.33);return fract((n.x+n.y)*n.z);
      }
      float noise(vec2 p){
        vec2 k=floor(p),q=fract(p);q=q*q*(3.-2.*q);
        return mix(mix(hash(k),hash(k+vec2(1.,0.)),q.x),mix(hash(k+vec2(0.,1.)),hash(k+1.),q.x),q.y);
      }
      void main(){
        vec2 p=uvP;
        float t=age;
        vec2 q=p*3.28+vec2(seed*7.,seed-1.91*t);
        float twist=.429*(noise(q)-.5)+.183*(noise(2.67*q)-.5)+.102*(noise(5.47*q)-.5);
        float d=length(p)+twist;
        float a=(1.-smoothstep(.689,.785,d))*(1.-smoothstep(.45,.972,t));
        if(a<.003)discard;
        float heat=1.-d*.681-t*.931-.106*p.y+.084*sin(17.*twist);
        vec3 c=mix(vec3(.132,.092,.167),vec3(.387,.211,.241),smoothstep(-.117,.213,heat));
        c=mix(c,vec3(.932,.186,.041),smoothstep(.193,.271,heat));
        c=mix(c,vec3(1.,.493,.049),smoothstep(.323,.367,heat));
        c=mix(c,vec3(1.,.822,.147),smoothstep(.497,.541,heat));
        c=mix(c,vec3(1.,1.,.794),smoothstep(.597,.682,heat));
        c+=vec3(.41,.134,.028)*(1.-smoothstep(.02,.13,abs(heat-.23)));
        gl_FragColor=vec4(c,a*mix(.53,.955,smoothstep(.094,.413,heat)));
      }`
  });
  const fire=new T.Mesh(g,material);fire.frustumCulled=false;fire.renderOrder=1;arena.add(fire);
  return g;
}
const embers=pyroBatch();
function firePuff(e,u,r){
  const i=embers.instanceCount;if(i>=embers.attributes.life.count)return;
  embers.attributes.origin.setXYZ(i,e.p.x,e.p.y,e.p.z);
  embers.attributes.life.setXYZ(i,r,u,e.r*9.011+e.life*22.1);
  embers.instanceCount++;
}
function bulkheads(part,name){
  const cuts={rudders:[55.3],aft:[22.3,54.7],keel:[-21.7,21.7],bow:[-56.7,-22.3],prow:[-57.3]};
  for(const x of cuts[name]){
    const rad=29.895*Math.sqrt(1-(x/88)**2);
    const dir=Math.sign(x)*(name==='keel'||(name==='aft'&&x>41)||(name==='bow'&&x< -41)?1:-1);
    const at=(h,dy=0,dz=0)=>[x+dir*h,-1+dy,dz];
    part.rod(at(-1),at(0),rad,graphite,0,18);
    part.ring(at(.21),rad*.83,1.115,rust,0,[0,PI/2,0],18);
    for(let j=0;j<9;j++){
      const a=j*TAU/9;
      part.rod(at(.35),at(.34,Math.sin(a)*rad*.889,Math.cos(a)*rad*.889),.78,steel,0,5);
    }
    part.rod(at(.5),at(1.3),rad*.463,iron,0,12);
    part.ring(at(1.38),rad*.366,.812,coral,4,[0,PI/2,0],16);
    part.rod(at(1.34),at(1.49),rad*.188,0xffad28,4,10);
  }
}


const localFX=seeded(1724),dice=(lo,hi)=>mix(lo,hi,localFX());
const chips=[],contrails=[],scrawls=[],rounds=[];
function batch(geometry,max,opacity=1){
  const material=new T.MeshBasicMaterial({transparent:opacity!==1,opacity,depthWrite:opacity===1});
  const m=new T.InstancedMesh(geometry,material,max);
  m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.count=0;arena.add(m);return m;
}
const shards=batch(new T.OctahedronGeometry(1),320),chunks=batch(new T.DodecahedronGeometry(1,0),360);
const vapor=batch(new T.IcosahedronGeometry(1),440,.615),rays=batch(new T.CylinderGeometry(.092,.903,1,5),720,.82);
const comets=batch(new T.SphereGeometry(1,8,6),256),bursts=batch(new T.TorusGeometry(1,.021,4,48),36,.448);
const rods=batch(new T.CylinderGeometry(1,1,1,5),536);
const flashes=batch(new T.PlaneGeometry(1,1),79,.77);
flashes.material.map=softTexture();flashes.material.blending=T.AdditiveBlending;
const batches=[shards,chunks,vapor,rays,comets,bursts,rods,flashes],oFX=new T.Object3D(),tFX=new T.Color();
function stamp(m,c){
  if(m.count>=m.instanceMatrix.count)return;
  oFX.updateMatrix();m.setMatrixAt(m.count,oFX.matrix);m.setColorAt(m.count++,tFX.setHex(c));
}
function beam(a,b,r,c){
  const d=b.clone().sub(a);
  if(d.lengthSq()<.0001)return;
  oFX.position.copy(a).lerp(b,.5);oFX.scale.set(r,d.length(),r);
  oFX.quaternion.setFromUnitVectors(Y,d.normalize());stamp(rays,c);
}
function trail(a,b,width,color,life=.31){
  if(a&&b&&a.distanceToSquared(b)<80&&contrails.length<394)contrails.push({a:a.clone(),b:b.clone(),width,color,life,age:0});
}
function particle(p,v,life,r,c,type){
  if(chips.length<675)chips.push({p:p.clone(),v,life,r,c,type,age:0});
}
function smoke(p,r,hot=false){
  particle(p,V(dice(-1,1),dice(1,6),dice(-1,1)),dice(.45,.937),r,hot?0xff852d:0x3e3545,'smoke');
}
function blast(p,s=1,minor=false){
  if(player&&!cinema)s*=mix(.475,1,smooth(12,104,p.distanceTo(player.p)));
  const n=minor?5:19;
  for(let i=0;i<n;i++){
    const v=V(dice(-1,1),dice(-1,1),dice(-1,1)).normalize().multiplyScalar(dice(9,51)*Math.sqrt(s));
    particle(p,v,dice(.24,.625),dice(.267,.534)*s,i%2?lemon:ivory,'spark');
    if(minor||i>10)continue;
    const u=p.clone().addScaledVector(v,.093*Math.sqrt(s));
    particle(u,v.clone().multiplyScalar(.221),dice(.29,.705),dice(1.39,3.669)*s,i%3?0xff5714:0xffad17,'fire');
    if(i%2)smoke(u,1.43*s);
    particle(p,v.clone().multiplyScalar(.577),dice(.517,1.226),dice(.288,.884)*s,i%2?steel:bloodRed,'scrap');
  }
  particle(p,V(),minor?.14:.354,(minor?1.74:8.1)*s,0xfff49f,'ring');
  particle(p,V(),minor?.14:.334,(minor?7:39)*s,minor?0xff912a:0xffbf47,'pulse');
  if(!minor)for(let i=0;i<8;i++){
    const a=TAU*i/8+dice(-.34,.34),v=V(Math.cos(a),Math.sin(a),dice(-.65,.65)).multiplyScalar(dice(23,43)*s);
    particle(p,v,dice(.15,.389),s*1.38,i%2?0xff6121:0xffdd63,'flash');
  }
}
function caption(text,color=gold,side=1){
  scrawls.splice(0,scrawls.length,...scrawls.filter(a=>a.side!==side));
  scrawls.push({text,color,side,age:0});
}
function ageEffects(dt){
  fallApart(dt);
  for(const list of [chips,contrails,scrawls]){
    for(let i=list.length-1;i>=0;i--){
      const a=list[i];a.age+=dt;
      if(a.age>(a.life||.838)){list.splice(i,1);continue}
      if(!a.v)continue;
      if(a.type==='scrap'||a.type==='spark')a.v.y-=dt*33;
      a.p.addScaledVector(a.v,dt);
    }
  }
}
function drawEffects(){
  embers.instanceCount=0;
  for(const m of batches)m.count=0;
  for(const e of chips){
    const u=e.age/e.life,r=e.r;
    oFX.position.copy(e.p);oFX.rotation.set(u*6.1,u*11,r);
    switch(e.type){
      case 'pulse':shine(e.p,r*(1.2-u),e.c);break;
      case 'flash':beam(e.p,e.p.clone().addScaledVector(e.v,-e.age*.83),r*(1-u),e.c);break;
      case 'ring':oFX.quaternion.copy(camera.quaternion);oFX.scale.set(r*(u+.23),r*(u+.23),r*(1.01-u));stamp(bursts,e.c);break;
      case 'spark':oFX.scale.set(r*(1-u),r*5*(1-u),r*(1-u));oFX.quaternion.setFromUnitVectors(Y,e.v.clone().normalize());stamp(shards,e.c);break;
      case 'smoke':oFX.scale.setScalar(r*(.45+u*2.67)*(1-u*u));stamp(vapor,u>.32&&e.c!==0xffecd6?0x453944:e.c);break;
      case 'scrap':oFX.scale.set(r*(1-u),r*2*(1-u),r*(1-u));stamp(chunks,e.c);break;
      case 'fire':firePuff(e,u,r);break;
    }
  }
  for(const t of contrails){
    const dist=t.a.distanceTo(camera.position);
    if(dist<14.48)continue;
    const width=t.width*(1-t.age/t.life)*clamp((dist-14.7)/77,.248,1.51);
    shaft(t.a,t.b,width*.588,t.color);
  }
  for(const b of rounds){
    const vec=b.v.clone().normalize(),dist=b.p.distanceTo(camera.position);
    const r=(b.bad?b.flak?1.33:.798:b.rocket?.448:.205*(b.size||1))*clamp(dist/95,.68,3.17);
    const end=b.p.clone().addScaledVector(vec,-(b.bad?10:b.rocket?9.82:7.76));
    beam(b.p,end,r*1.517,b.bad?0xef2811:b.rocket?0xff7717:b.color);
    if(b.rocket){
      const tip=b.p.clone().addScaledVector(vec,r*2.96);
      shaft(b.p,tip,r*.93,0x342131);shine(b.p,r*11.37,0xff7627);
      shaft(b.p,b.p.clone().addScaledVector(vec,-r*5.22),.58*r,0xffed78);
    }else if(!b.bad)shine(b.p,9.37*r,b.color);
    oFX.position.copy(b.p);oFX.quaternion.setFromUnitVectors(Y,vec);
    oFX.scale.set(r,r*(b.bad?1.24:3.64),r);
    stamp(comets,b.bad?0xff4513:b.rocket?0xf35b19:b.tip);
    if(b.bad||b.rocket){
      oFX.position.addScaledVector(vec,r*.17);oFX.scale.multiplyScalar(.638);oFX.position.addScaledVector(camera.position.clone().sub(oFX.position).normalize(),r*.557);
      stamp(comets,b.bad?0xffdf54:ivory);
    }
  }
  specialFX(player);
  for(const e of targets)if(e.health&&e.wind>0&&e.shot&&(e.type!=='fighter'||e.role===1)){
    const n=clamp(e.wind/.728),pt=e.p.clone().lerp(e.shot,.084);
    oFX.position.copy(pt);oFX.scale.setScalar(2+(1-n)*3.2);stamp(comets,n<.42?0xffef89:0xff4521);
    for(let j=0;j<11;j++)beam(pt.clone().lerp(e.shot,.084*j),pt.clone().lerp(e.shot,.084*j+.056),.397,0xff2e13);
  }
  if(embers.instanceCount){embers.attributes.origin.needsUpdate=true;embers.attributes.life.needsUpdate=true}
  for(const m of batches){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
}

// The pilots steer using the same continuous flight coordinates as the player.
const pilots=[
  {tag:'HUNTER',speed:64,hp:96,r:7.2,turn:1.31,scale:1.21,trail:0x82fafa,color:'#7cf2ee'},
  {tag:'BOMBER',speed:45,hp:162,r:10.6,turn:.86,scale:1.27,trail:0xffb82e,color:'#ffb82e'},
  {tag:'RAMMER',speed:67,hp:76,r:6.6,turn:1.32,scale:1.23,trail:0xff5139,color:'#ff705a'},
  {tag:'ACE',speed:76,hp:143,r:7.5,turn:1.59,scale:1.24,trail:0xfa8eff,color:'#ff9ffc'}
];
function spawnPlane(i,where,objective=true,assigned){
  const role=assigned??(objective?[0,1,2,3,0,1]:[3,0,2,0,1])[i]??0,ai=pilots[role];
  const e=enemy('fighter',models[role].clone(),where,Math.round(ai.hp*(objective?1:.84)*rules.armor),ai.r,objective);
  const heading=i<2&&objective?.2*(i-1):bearing(player.p.clone().sub(e.p));
  Object.assign(e,{role,ai,yaw:heading,pitch:0,bank:0,speed:ai.speed*.78,side:i%2?-1:1,
    escape:objective&&i<2?.774+.26*i:.42,pass:0,evade:0,grace:1.24+i*.28,run:0,
    charge:0,stun:0,circle:0,roll:0,burn:0,mode:'join',cool:(1.57+i*.22)*rules.reload,order:'attack',flareAt:0,peel:0});
  e.v.copy(forward(heading,0)).multiplyScalar(e.speed);e.body.scale.setScalar(ai.scale);
  return e;
}
function leadPoint(from,p,speed,delay=0){
  const to=p.p.clone().sub(from).addScaledVector(p.v,delay),a=speed*speed-p.v.lengthSq();
  const b=to.dot(p.v),t=(b+Math.sqrt(Math.max(0,b*b+a*to.lengthSq())))/Math.max(1,a);
  return p.p.clone().addScaledVector(p.v,delay+clamp(t,.01,2.08)*.91);
}
function clearRun(e,delay){
  e.charge=e.run=e.wind=0;e.shot=null;e.escape=delay;e.side*=-1;e.cool=Math.max(e.cool,1.03);
}
function pilotStep(e,dt,p,dist){
  const {ai,role,side}=e,ace=role===3,big=role===1,ram=role===2;
  const mayApproach=!corridorMovementActive||selectCorridorApproachers(p.p.z,targets.map(other=>({id:other.index,z:other.p.z,alive:other.health>0}))).includes(e.index);
  for(const key of ['escape','pass','evade','grace','run','stun'])e[key]=Math.max(0,e[key]-dt);
  e.roll=e.evade&&ace?TAU*smooth(.78,0,e.evade)*side:0;
  const dif=e.p.clone().sub(p.p),ahead=dif.dot(p.f)/(dist||1),sideways=dif.dot(p.r);
  const f=forward(e.yaw,e.pitch),to=dif.clone().negate().normalize(),nose=f.dot(to);
  const caught=p.tether?.live&&p.tether.target===e;
  const home=Math.hypot(e.p.x,e.p.z)>546;
  // A prolonged turning fight costs energy. Extend out of the circle, then make another pass.
  if(!caught&&dist<168&&ahead<.7&&!e.escape&&!e.run&&!e.charge&&!e.stun)e.circle+=dt;
  else e.circle=Math.max(0,e.circle-dt*2);
  if(e.circle>3.62+(e.index%3)*.57){
    clearRun(e,2.54);e.circle=0;
  }
  if(dist<53&&e.pass<=0){
    sound.play('fly',.71,clamp(sideways/24,-1,1));e.pass=2.75;
    if(!ram&&!caught&&!e.escape)clearRun(e,big?2.55:1.57);
  }
  // A threatened pilot breaks once, then needs time to recover before another dodge.
  if(!big&&!ram&&!e.stun&&!caught&&!e.grace&&!e.escape&&dist>68){
    const seeking=(ace||level>0)&&breakLock(e,ace);
    if(seeking||(e.hurt>0&&ahead>.81)){
      e.evade=ace?.78:.56;e.grace=(ace?3.15:5.08)*rules.reload;e.side=sideways>0?1:-1;
      e.wind=0;e.shot=null;
    }
  }
  let goal=p.p.clone(),speed=ai.speed,turnCap=ai.turn,mode='intercept';
  if(corridorMovementActive&&e.p.z>p.p.z-140&&!mayApproach){
    goal.set(clamp(e.p.x*.45+p.p.x*.55,-92,92),clamp(e.p.y*.4+p.p.y*.6,32,148),p.p.z-215);
    speed=Math.max(ai.speed,p.speed*1.12);turnCap=Math.max(ai.turn,1.42);mode='hold_front';
    e.wind=e.charge=e.run=0;e.shot=null;
  }else if(corridorMovementActive&&e.p.z>p.p.z-36){
    goal.set(clamp(e.p.x*.45+p.p.x*.55,-92,92),clamp(e.p.y*.4+p.p.y*.6,32,148),p.p.z-205);
    speed=Math.max(ai.speed,p.speed*1.12);turnCap=Math.max(ai.turn,1.42);mode='turnback';
    e.wind=e.charge=e.run=0;e.shot=null;
  }else if(home&&!corridorMovementActive){
    goal.set(e.p.x*.25,91,e.p.z*.25);turnCap=1.71;mode='rejoin';
    if(e.charge||e.run)clearRun(e,.7);
  }else if(caught||e.stun>0){
    speed=ai.speed*(caught?.24:.52);turnCap=.37;e.wind=e.charge=e.run=e.evade=0;
    e.shot=null;goal.copy(e.p).addScaledVector(f,100);mode='disabled';
  }else if(e.escape){
    goal.copy(e.p).addScaledVector(f,117).addScaledVector(V(Math.cos(e.yaw),0,Math.sin(e.yaw)),side*34);
    goal.y=mix(e.p.y,88+side*31,.44);
    mode='extend';speed*=1.13;
  }else if(e.evade){
    goal.copy(e.p).addScaledVector(p.r,side*109).addScaledVector(f,40);
    goal.y+=e.side*62;speed*=1.18;turnCap=ace?2.24:1.76;mode='break';
  }else if(ram){
    if(e.charge>0){
      goal.copy(e.vector);speed=45;e.charge-=dt;mode='arming';
      if(e.charge<=0){e.charge=0;e.run=1.85;sound.play('boost',.38,side*.6)}
    }else if(e.run>0){
      goal.copy(e.vector);speed=154;turnCap=.57;mode='ram';
      if(to.dot(f)<-.1||goal.distanceTo(e.p)<13||e.run<dt*1.1)clearRun(e,2.09);
    }else{
      goal.addScaledVector(p.v,clamp(dist/171,0,1.29));speed=dist<190?57:81;
      if(dist<246&&dist>91&&nose>.77&&stageAge>.96&&!p.recover&&
          !targets.some(x=>x!==e&&x.health&&(x.charge>0||x.run>0))){
        e.charge=.89;e.vector=leadPoint(e.p,p,151,.53);
        sound.play('siren',.96,clamp(sideways/122,-.85,.85));
      }else if(dist<66)clearRun(e,1.851);
    }
  }else if(e.raider){
    const c=sortie.cargo,rel=e.p.clone().sub(c.p),r=rel.length();
    const cross=V(-rel.z,0,rel.x).normalize();
    goal.copy(c.p).addScaledVector(c.v,1.5).addScaledVector(cross,side*122).addScaledVector(rel,clamp(1.82-r/134,0,1.1));
    goal.y=clamp(c.p.y+32*side,58,204);speed=r>230?71:52;mode='bombing';
  }else if(big){
    // The belly turret can fire across the beam. Keep a wide orbit instead of turning head-on.
    const tangent=V(-dif.z,0,dif.x).normalize();
    goal.addScaledVector(tangent,side*188).addScaledVector(dif,clamp(1.35-dist/405,.06,1.2));
    goal.y=clamp(p.p.y+58+Math.sin(clock*.755+e.index)*22,34,190);mode='orbit';
  }else{
    const behind=ahead<-.5;
    if(behind){
      goal.addScaledVector(p.v,clamp((dist-135)/138,-.3,.98)).addScaledVector(p.r,side*12);
      speed=clamp(p.speed+(dist-125)*.28,40,ace?106:88);mode='tail';
    }else if(dist>152&&(ahead<.65||e.order==='pincer'||e.order==='cover')){
      mode=wingGoal(e,goal,p,dist,side);
      speed*=mode==='screen'?1.28:1.16;
    }else{
      goal.addScaledVector(p.v,clamp(dist/238,0,1.13));goal.y+=side*9*Math.sin(clock*1.65+e.index);
      if(ace&&dist>125)goal.addScaledVector(p.r,side*39);
    }
  }
  if(!e.run&&!caught&&!e.stun){
    speed*=[.92,1.025,1.12][level];turnCap*=[.9,1.04,1.15][level];
    if(e.leader){speed*=1.08;turnCap*=1.08}
  }
  // Predict the next crossing. Only a rammer deliberately stays on a collision course.
  if(!ram&&!caught&&!e.stun&&!p.recover){
    e.peel=Math.max(0,e.peel-dt);
    if(dist<147&&!e.peel){
      const rel=e.v.clone().sub(p.v),t=-dif.dot(rel)/Math.max(rel.lengthSq(),1);
      if(t>0&&t<.96&&dif.clone().addScaledVector(rel,t).lengthSq()<23**2){
        e.peel=.82;e.breakSide=sideways>0?1:-1;
        e.climb=e.p.y>173?-1:e.p.y<p.p.y-6?-1:1;
      }
    }
    if(e.peel>0){
      goal.copy(e.p).addScaledVector(f,55).addScaledVector(p.r,e.breakSide*96);
      goal.y+=e.climb*105;
      turnCap=Math.max(turnCap,1.63);mode='peel';
      e.wind=0;e.shot=null;
    }
  }
  // Space wingmen apart and climb before intersecting an island or the carrier.
  if(!e.charge&&!e.run){
    for(const other of targets){
      if(e===other||!other.health||other.type!=='fighter')continue;
      const sep=e.p.clone().sub(other.p),d=sep.length();
      if(d<58)goal.addScaledVector(sep,(58-d)*1.92/(d||1));
    }
    const next=e.p.clone().addScaledVector(f,Math.min(79,e.speed));
    const wallHit=closestCover(e.p,next,8);
    if(wallHit){
      const wall=wallHit.c;
      goal.y=clamp(e.p.y>wall.bottom-19?wall.top+85:wall.bottom-64,-58,216);
    }
    for(const wall of cliffs)if(Math.hypot(next.x-wall.x,next.z-wall.z)<84&&next.y<wall.y+21)goal.y=wall.y+86;
    if(fleet.root.visible&&hullSpace(next).lengthSq()<1.93)goal.y=Math.min(goal.y,fleet.root.position.y-86);
  }
  const steer=goal.sub(e.p),yaw=clamp(nearest(bearing(steer)-e.yaw,TAU)*2.42,-turnCap,turnCap);
  e.bank=mix(e.bank,-yaw*.68,damp(4.9,dt));e.yaw+=yaw*dt;
  e.pitch=mix(e.pitch,clamp(incline(steer),-.84,.84),damp(e.run?5.7:3.27,dt));
  e.speed=mix(e.speed,speed*(1-.082*(e.loss||0)),damp(e.run?6.94:2.89,dt));
  e.v.copy(forward(e.yaw,e.pitch)).multiplyScalar(e.speed);
  if(caught&&dist>52)e.v.addScaledVector(to,Math.min(138,dist*.69));
  e.p.addScaledVector(e.v,dt);e.p.y=clamp(e.p.y,-61,222);e.mode=mode;
  if(corridorMovementActive&&!isCorridorEnemyAhead(p.p.z,e.p.z,36)){
    const returning=targets.filter(other=>other!==e&&other.health&&other.p.z>p.p.z-140).length;
    if(returning>=2&&!e.obj)e.turnbackBehavior='despawn';
    if(e.turnbackBehavior==='despawn'){e.health=0;arena.remove(e.body);return false}
    e.p.z=p.p.z-40;e.v.z=-Math.max(p.speed*1.12,ai.speed);e.wind=0;e.shot=null;e.mode='turnback';return false;
  }
  if(hitScenery(e,false))return false;
  if(dist<e.r+6.72)collidePilots(p,e);
  if(!e.health)return false;
  leakFuel(e,dt);e.smoke-=dt;
  if(e.smoke<=0){
    const tail=e.p.clone().addScaledVector(f,-3.197);

    trail(e.tail,tail,e.run?1.6:.58,e.run?0xff511a:ai.trail,e.run?.71:.42);
    e.tail=tail;e.smoke=.047;
  }
  const victim=attackTarget(e),rangeTo=victim.p.distanceTo(e.p);
  if(ram||(p.recover&&!e.raider)||e.evade||e.escape||e.stun||e.peel||caught||rangeTo<27)return false;
  if(!big&&nose<(ace?.83:.787)||rangeTo>(big?392:ace?376:334))return false;
  if(closestCover(e.p,victim.p,1))return false;
  return targets.filter(x=>x!==e&&x.health&&x.ai&&x.wind>.03&&!!e.raider===!!x.raider).length<(level===2?2:1);
}
function pilotFire(e,target){
  const role=e.role,heavy=role===1,n=e.leader?5:heavy?3:role===3?3:2,speed=heavy?145:role===3?220:193;
  const d=target.clone().sub(e.p).normalize();
  const side=V(-d.z,0,d.x).normalize(),pan=clamp(e.p.clone().sub(player.p).dot(player.r)/138,-.88,.88);
  sound.play(heavy?'cannon':'shot10',.69*clamp(1-e.dist/594),pan);
  for(let j=0;j<n;j++){
    const offset=j-(n-1)/2;
    const pos=e.p.clone().addScaledVector(side,offset*(heavy?3.4:2.12)).addScaledVector(d,5);
    const vel=target.clone().addScaledVector(side,offset*(heavy?18:5.4)).sub(pos).setLength(speed*(1-.052*j));
    rounds.push({p:pos,v:vel,bad:true,age:0,life:3.66,flak:heavy,damage:e.raider?24:heavy?15:role===3?12:9,cause:e.ai.tag+'   /   Gunfire'});
  }
}

// All four mounted weapons are available from takeoff. Each has its own reload.
const specials=[
  {name:'SWARM',title:'Rocket swarm',color:'#ffc032',tint:0xffb822,wait:4.8,range:570,cos:.768,tip:'6 GUIDED ROCKETS'},
  {name:'TESLA',title:'Tesla cannon',color:'#68e6ff',tint:0x53ddff,wait:5.4,range:342,cos:.89,tip:'CHAIN STUN  /  340 M'},
  {name:'FIRE',title:'Flamethrower',color:'#ff7640',tint:0xff5821,wait:3.85,range:129,cos:.925,tip:'BURN CONE  /  130 M'},
  {name:'HOOK',title:'Magnetic harpoon',color:'#91ffa7',tint:0x62ffa7,wait:4.15,range:360,cos:.906,tip:'REEL IN  /  360 M'}
];
let special=0;
function specialIcon(i){
  const paths=['M4 19L6 13 15 4 22 2 20 9 11 18 5 20ZM8 11L3 11 1 16 6 15M13 17L12 22 17 20 17 14M3 21L1 23 M14 7L18 11',
  'M14 1L4 14H11L8 23 21 9H14Z',
  'M12 1Q13 8 7 11L6 7Q-2 20 11 22Q6 18 13 12Q17 18 14 22Q26 19 17 6L16 11Q16 5 12 1Z',
  'M2 22L19 5M8 7L22 2 17 16 15 8Z M3 13Q8 23 14 19Q19 16 13 12'];
  return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[i]+'" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.05" fill="'+(i===1||i===2?'currentColor':'none')+'"/></svg>';
}
function showSpecial(i,announce=true){
  special=i;
  const def=specials[i];
  $('payloadName').textContent=def.title.toUpperCase();
  $('payloadName').style.color=def.color;
  $('payloadInfo').textContent=def.tip;
  $('rocket').innerHTML=specialIcon(i)+def.name;$('rocket').style.borderColor=def.color;
  $('rocket').setAttribute('aria-label','Fire '+def.title);
  for(const [j,el] of Array.from($('payloadSlots').children).entries())el.setAttribute('aria-pressed',String(j===i));
  if(player&&(state==='launch'||state==='battle')){
    player.rocketCD=player.cooldowns[i];player.missile=0;
    if(announce)info(def.tip,1.32);
  }
  if(announce)sound.play('rack',.77);
}
function mountControls(){
  for(const [i,def] of specials.entries()){
    const el=document.createElement('button');
    el.type='button';el.title=(i+1)+'  '+def.title;
    el.setAttribute('aria-label',def.title);el.style.setProperty('--slot',def.color);
    el.innerHTML=specialIcon(i);
    el.onclick=()=>{sound.unlock();showSpecial(i);el.blur()};
    $('payloadSlots').appendChild(el);
  }
  showSpecial(0,false);
}
function resetWeapons(p){
  Object.assign(p,{cooldowns:[0,0,0,0],rocketCD:0,arming:0,missile:0,salvo:0,gap:0,locks:[],
    tether:null,plasma:null,flameTime:0,flameTick:0,podTime:0,kick:0,podSide:0,prompt:0});
  for(const e of targets)e.burn=0;
}
function hardpoint(p,side){
  const angle=p.bank+p.spin,r=4.41*side,h=-.4;
  return p.p.clone().addScaledVector(p.r,r*Math.cos(angle)-h*Math.sin(angle))
    .addScaledVector(p.up,r*Math.sin(angle)+h*Math.cos(angle)).addScaledVector(p.f,p.plane.id===1?.3:1.75);
}
function inFront(id,ignoreMines=false){
  const spec=specials[id];
  return targets.filter(e=>e.health>0&&!e.hidden&&!e.shielded&&(!ignoreMines||e.type!=='mine')&&e.dist<spec.range&&e.dot>spec.cos)
    .sort((a,b)=>{
      const rank=e=>(e===aiming?-.62:0)+(e.type==='mine'?1:0)+1-e.dot+e.dist*.00028;
      return rank(a)-rank(b);
    });
}
function launchMissile(p){
  const j=6-p.salvo,side=j%2?-1:1;
  const locks=p.locks.filter(t=>t.health>0&&!t.hidden&&!t.shielded);
  const foe=locks[j%Math.max(1,locks.length)]||inFront(0)[0];
  const pt=hardpoint(p,side),dir=p.f.clone().addScaledVector(p.r,side*(.34+.08*(j%3))).addScaledVector(p.up,[-.11,.23,.38][j>>1]);
  rounds.push({p:pt,v:dir.normalize().multiplyScalar(128),speed:128,rocket:true,age:0,life:3.45,aim:foe,bad:false,damage:24,side});
  p.podSide=side;p.podTime=.094;p.kick=.08;p.salvo--;p.gap+=.097;
  sound.play('salvo',j?.679:1,side*.53);
  if(j===0)sound.play('rocket',.579);
}
function trackRocket(b,dt){
  b.speed=Math.min(291,b.speed+dt*404);
  if(b.age>.094&&!b.foiled){
    if(!b.aim?.health){
      let dist=394;
      for(const e of targets){
        if(!e.health||e.hidden||e.shielded||e.type==='mine')continue;
        const d=e.p.clone().sub(b.p),l=d.length();
        if(l<dist&&d.dot(b.v)>l*b.speed*.68){b.aim=e;dist=l}
      }
    }
    if(b.aim?.health>0){
      const d=b.aim.p.clone().sub(b.p),t=d.length()/b.speed;
      if(d.dot(b.v)>-10*b.speed){
        const seek=d.addScaledVector(b.aim.v,Math.min(.65,t)*.906).setLength(b.speed);
        b.v.lerp(seek,damp(b.aim.evade&&b.aim.role===3?3.4:11.35,dt));
      }
    }
  }
  b.v.setLength(b.speed);
}
function fireArc(p,first){
  const hits=[first];
  while(hits.length<4){
    const last=hits.at(-1);let d=193,chosen=null;
    for(const e of targets){
      if(!e.health||e.hidden||e.shielded||hits.includes(e))continue;
      const len=last.p.distanceTo(e.p);if(len<d){d=len;chosen=e}
    }
    if(!chosen)break;hits.push(chosen);
  }
  p.plasma={hits,age:0};p.kick=.22;
  sound.play('storm',1);sound.play('zap',.76);
  for(const [n,e] of hits.entries()){
    if(e.type==='fighter'){e.stun=1.32;e.wind=e.charge=e.run=0}
    else{e.wind=0;e.cool=Math.max(e.cool,1.36)}
    particle(e.p,V(),.347,12.25,0x64faff,'ring');
    wound(e,[87,62,46,34][n],e.p);
    if(cinema||p.recover)break;
  }
  if(hits.length>1)info('CHAIN HIT   ×'+hits.length,1.01);
}
function flameWave(p){
  const dir=p.f.clone();
  if(aiming?.health&&aiming.dist<161)dir.lerp(aiming.p.clone().sub(p.p).normalize(),.55).normalize();
  p.flameDir=dir;
  const cover=closestCover(p.p,p.p.clone().addScaledVector(dir,130),3.2);
  if(cover?.c.model)demolish(cover.c,13.5,cover.c.center,true);
  for(const e of targets){
    if(!e.health||e.hidden||e.dist>130+e.r)continue;
    const to=e.p.clone().sub(p.p),ahead=to.dot(dir);
    if(ahead<0||to.addScaledVector(dir,-ahead).length()>e.r+3+ahead*.237)continue;
    e.burn=1.58;e.ember??=0;
    wound(e,12.5,e.p);if(cinema||p.recover)break;
  }
}
function magneticTow(p,dt){
  const cable=p.tether,t=cable.target;
  cable.age+=dt;
  if(!t.health||t.hidden||t.shielded||t.dist>434||t.dot<-.33){p.tether=null;return}
  if(!cable.live&&cable.age>=cable.flight){
    cable.live=true;
    sound.play('latch',1);particle(t.p,V(),.26,14,0x72ffbd,'ring');
    wound(t,28,t.p,true);if(!t.health||p.recover||cinema){p.tether=null;return}
    t.wind=0;t.shot=null;t.cool=Math.max(t.cool,1.93);
    info(t.type==='fighter'?'REELED IN  /  FIRE!':'MAGNETIC OVERLOAD',.86);
    if(t.type==='fighter')t.stun=.86;
  }
  if(cable.live&&(t.dist<59||cable.age>cable.flight+1.09)){
    p.tether=null;const hit=t.type==='fighter'?71:148;
    if(t.type==='fighter'){t.stun=.43;t.escape=1.45}
    sound.play('snap',1);blast(t.p,1.17);particle(t.p,V(),.31,18,0x66ffc7,'ring');
    wound(t,hit,t.p,true);p.kick=.17;
  }
}
function tickWeapons(dt,p){
  for(let i=0;i<4;i++)p.cooldowns[i]=Math.max(0,p.cooldowns[i]-dt);
  for(const timer of ['arming','kick','podTime','prompt'])p[timer]=Math.max(0,p[timer]-dt);
  p.rocketCD=p.cooldowns[special];
  if(p.plasma&&(p.plasma.age+=dt)>.322)p.plasma=null;
  if(p.tether)magneticTow(p,dt);
  if(cinema||p.recover)return;
  for(const e of targets)if(e.health&&e.burn>0){
    e.burn-=dt;e.ember-=dt;
    if(e.ember<=0){
      e.ember=.247;smoke(e.p,2.61,true);wound(e,5,e.p);if(cinema||p.recover)return;
    }
  }
  if(p.salvo&&(p.gap-=dt)<=0)launchMissile(p);
  if(p.flameTime>0){
    p.flameTime=Math.max(0,p.flameTime-dt);
    if((p.flameTick-=dt)<=0){p.flameTick+=.101;flameWave(p)}
  }
  if(p.recover||cinema||cleanup||p.arming||p.rocketCD||(!p.missile&&!held('KeyX')&&!(flightMouse.buttons&2)))return;
  const def=specials[special],locks=inFront(special,special===3);
  if((special===1||special===3)&&!locks.length){
    if(!p.prompt){p.prompt=1.52;info('AIM WITHIN '+Math.round(def.range/10)*10+' M',.69)}
    return;
  }
  p.cooldowns[special]=p.rocketCD=def.wait*(kitId===3?.82:1);p.missile=0;p.arming=.78;p.kick=.11;
  if(special===0){
    const main=locks.filter(e=>e.type!=='mine');
    p.locks=main.length?main:locks;p.salvo=6;p.gap=0;launchMissile(p);
    if(p.locks.length>1)info('SWARM  /  '+p.locks.length+' LOCKS',.87);
  }else if(special===1)fireArc(p,locks[0]);
  else if(special===2){
    p.flameTime=1.379;p.flameTick=0;p.flameDir=p.f.clone();sound.play('inferno',.98);
  }else{
    p.tether={target:locks[0],age:0,live:false,flight:.07+locks[0].dist/959};
    sound.play('harpoon',.97);
  }
}


const keys=new Set(),held=(...k)=>k.some(code=>keys.has(code)),stick={x:0,y:0};
let state='title',previous,player=null,targets=[],mines=[],kills=0,score=0,stage=0,stageAge=0,clock=0,cleanup=0,countdown=0,mode='',corridorMovementActive=false,corridorState={startZ:0,progress:0,bossArena:false},best=0,mobilePursuitToggle=false;
let aiming=null,marker=null,cinema=0,quake=0,redTime=0,impactTime=0,callout='',callTime=0,offCourse=false,chain=0,chainLife=0,uid=0,damageSide=0;
const SAVE='sky-raiders-storm-v1';
try{best=Math.max(0,Number(localStorage.getItem(SAVE))||0)}catch{}
const forward=(yaw,angle)=>V(Math.cos(angle)*Math.sin(yaw),Math.sin(angle),-Math.cos(angle)*Math.cos(yaw));
const bearing=d=>Math.atan2(d.x,-d.z),incline=d=>Math.atan2(d.y,Math.hypot(d.x,d.z));
function orient(p){
  p.f=forward(p.yaw,p.pitch);
  p.r=V(Math.cos(p.yaw),0,Math.sin(p.yaw));p.up=p.r.clone().cross(p.f);
}
function info(text,time=1.28){callout=text;callTime=time}
function enemy(type,model,pos,hp,radius,objective=true){
  const e={type,body:model,p:pos.clone(),v:V(),health:hp,max:hp,r:radius,obj:objective,index:++uid,hurt:0,cool:.81+(uid%5)*.621,wind:0,shot:null,smoke:0};
  if(type!=='engine'&&type!=='core'){arena.add(model);model.position.copy(e.p)}
  targets.push(e);
  if(type==='mine')mines.push(e);
  return e;
}
function nextStage(id){
  stage=id;stageAge=0;cleanup=0;aiming=marker=null;
  resetWeapons(player);repairPlane(player.plane,player);
  if(id>0){
    player.hp=Math.min(player.kit.armor,player.hp+Math.ceil(player.kit.armor*rules.repair));player.heat=0;player.jam=player.rocketCD=0;
    if(id===3)sound.play('go',.705);player.safe=level===0?2.48:1.05;
  }
  resetPursuit();
  if(op!==0){missionLeg(id);return}
  if(id===0){
    openPatrol();
    for(const [i,p] of dangers.entries()){
      const e=enemy('mine',mineShape.clone(),p,14,5.724,false);e.h=p.y;
    }
  }else if(id===1){
    for(const p of gunBases)enemy('turret',sentry.clone(),V(...p),Math.round(274*rules.armor),14.581);
    coverFlight([RAMMER,BOMBER,HUNTER,HUNTER,ACE].slice(0,3+level),.26);
  }else if(id===2){
    // Enter across the pilot's nose, leaving room for an attack run from either side.
    const center=player.p.clone();center.y=0;
    const near=center.clone().addScaledVector(forward(player.yaw,0),361);
    if(near.length()>546)near.copy(center).addScaledVector(center.clone().normalize(),-361);
    near.y=176;
    fleet.root.rotation.z=0;fleet.soot=0;fleet.arrival=clock;fleet.origin=near;fleet.yaw=Math.atan2(player.p.x-near.x,player.p.z-near.z)+.351;fleet.root.rotation.set(0,fleet.yaw,0);
    fleet.root.position.copy(near);fleet.root.visible=true;fleet.core.visible=false;
    for(const [i,housing] of fleet.pods.entries()){
      housing.visible=true;
      const e=enemy('engine',housing,housing.getWorldPosition(V()),Math.round(260*rules.armor),13.2);e.slot=i;e.cool=1.639+i*.731;
    }
    coverFlight([HUNTER,ACE,HUNTER,HUNTER].slice(0,2+level),.84);
  }else if(id===3){
    fleet.core.visible=true;enemy('core',fleet.core,fleet.core.getWorldPosition(V()),Math.round(640*rules.armor),16.4).cool=1.3;
    blast(fleet.core.getWorldPosition(V()),2.742);sound.play('wham');
    coverFlight([ACE,HUNTER,HUNTER,ACE].slice(0,2+level),-1.02);
  }
}
function detachBattle(){
  lootSystem.clear();
  obstacleSystem.clear();
  clearMissionProps();
  for(const part of looseParts)arena.remove(part.g);
  looseParts.length=0;restoreStructures();
  for(const e of targets)if(e.body.parent===arena)arena.remove(e.body);
  targets=[];mines=[];rounds.length=chips.length=contrails.length=scrawls.length=0;
  restoreFlagship();
}
function start(){
  mode=contracts[op].flightMode;
  corridorMovementActive=false;
  sound.unlock();sound.clear();clearInput();battlefield();detachBattle();
  clock=score=stage=stageAge=cleanup=kills=redTime=quake=callTime=chain=chainLife=cinema=uid=impactTime=0;
  offCourse=false;
  beginSortie();
  const kit=hangar[picked],plane=planes[picked];fitGuns(plane);
  player={kit,plane,load:armament(kit),hp:kit.armor,p:V(0,48,422),v:V(0,0,-kit.v),speed:kit.v,bank:0,yaw:0,pitch:0,
    heat:0,spin:0,jam:0,delay:0,rocketCD:0,rollCD:0,rollAge:0,rollDir:0,reload:0,tap:0,missile:0,
    n:0,shotAge:10,safe:0,boost:false,charge:100,empty:false,lives:rules.lives,recover:0,smoke:0,steer:0,focus:false,cause:''};
  corridorState={startZ:player.p.z,progress:0,bossArena:false};
  obstacleSystem.reset(player.p);
  if(op===1){player.p.y=109}
  if(op===2){player.p.y=126;player.p.z=468}
  corridorMovementActive=mode==='corridor';
  resetStick(player);orient(player);arena.add(plane.root);plane.root.scale.setScalar(1);plane.root.visible=true;plane.head.rotation.y=0;plane.head.rotation.z=0;
  poster.visible=false;arena.visible=true;nextStage(0);
  state='launch';countdown=2.637;sound.level();sound.play('count');
  chooseTarget();overlayState();follow(0,true);last=performance.now();
}
const zero=V();
function hullSpace(point){
  const d=point.clone().sub(fleet.root.position).applyAxisAngle(Y,-fleet.yaw);
  return d.set(d.x/88,(d.y+1)/32,d.z/30.4);
}
function chooseTarget(){
  const p=player;let candidate=null,score=Infinity,close=null,best=Infinity;
  for(const e of targets){
    if(e.health<=0)continue;
    const d=e.p.clone().sub(p.p),dist=d.length(),dot=d.dot(p.f)/(dist||1);
    e.dist=dist;e.dot=dot;
    e.hidden=(e.type==='engine'||e.type==='core')&&distanceLine(hullSpace(p.p),hullSpace(e.p),zero)<1;
    if(e.obj||op===2||op===1){
      const rank=(e.hidden?3:0)+dist*.0028+(1-dot)*2.14-(e===marker?.31:0)-(e.raider?5.6:0);
      if(rank<best){best=rank;close=e}
    }
    if(e.hidden||e.shielded||dist>558||dot<rules.cone-Math.min(.23,e.r/(dist+5)*.46))continue;
    if(e.type==='mine'&&dist>212)continue;
    const rank=(1-dot)*9+dist*.00167+(e.obj?0:e.type==='mine'?.43:.363)-(e===aiming?.223:0);
    if(rank<score){score=rank;candidate=e}
  }
  aiming=candidate;marker=op===1?gateTarget(p):close;
  if(p.lock?.health>0&&!p.lock.shielded&&p.focus)marker=p.lock;
  if(!p.focus&&!p.recover){
    const range=428,wall=closestCover(p.p,p.p.clone().addScaledVector(p.f,range));
    p.cover=wall?.c.model&&(!aiming||aiming.dist>range*wall.t)?wall.c:null;
    if(p.cover)aiming=null;
  }else p.cover=null;
}
function reward(e){
  if(e.type!=='mine'){kills++;chain=chainLife>0?Math.min(5,chain+1):1;chainLife=6.7}
  const val={mine:40,fighter:300,turret:540,engine:770,core:2200}[e.type]*(e.type==='mine'?1:chain);
  score+=val;
  caption('+'+val,gold,1);
  if(e.type!=='mine'){
    const roll=rand();
    const pickup=roll<.025
      ?{kind:'blueprint',amount:1,id:'blueprint_'+e.type}
      :roll<.075?{kind:'buff_damage',amount:10}
      :roll<.125?{kind:'buff_shield',amount:12}
      :roll<.175?{kind:'buff_wingman',amount:12}
      :roll<.255?{kind:'shard',amount:1}
      :roll<.325?{kind:'hp',amount:24}
      :roll<.395?{kind:'mp',amount:30}
      :roll<.755?{kind:'material',amount:1,id:['scrap','aluminum','carbon','brassCoil','servoKit'][Math.floor(rand()*5)]}
      :roll<.885?{kind:'gold',amount:Math.round(12+rand()*22)}
      :{kind:'exp',amount:Math.round(8+rand()*14)};
    lootSystem.spawn(pickup,e.p,uid);
    if(!player.recover)player.hp=Math.min(player.kit.armor,player.hp+([10,5,2][level])+(e.obj?0:2));
    if(e.leader){score+=1300;caption('+1300',gold,1)}
    caption(({fighter:'KRAKK!',engine:'BOOM!',core:'KA-BOOM!',turret:'WHAM!'})[e.type],creamUI,-1);
  }
}
function collectLoot(reward){
  sound.play('fx_pickup_loot',.78);
  if(reward.kind==='hp')player.hp=Math.min(player.kit.armor,player.hp+reward.amount);
  else if(reward.kind==='mp'){player.heat=Math.max(0,player.heat-reward.amount);player.jam=Math.max(0,player.jam-.55)}
  else if(reward.kind==='buff_damage'){
    player.damageBuff=Math.min(1.75,(player.damageBuff||1)+.25);player.damageBuffUntil=clock+reward.amount;
  }
  else if(reward.kind==='buff_shield'){
    if(player.aegisUntil<=clock)player.aegis=0;
    player.aegis=Math.min(120,(player.aegis||0)+60);player.aegisUntil=clock+reward.amount;
  }
  else if(reward.kind==='buff_wingman'){
    player.wingmanUntil=Math.max(player.wingmanUntil||0,clock+reward.amount);
    player.wingmanShotAt=Math.min(player.wingmanShotAt||clock,clock);
  }
  else onLootCollected?.(reward);
  const label=reward.kind==='material'?reward.id.toUpperCase():({buff_damage:'OVERCHARGE',buff_shield:'AEGIS',buff_wingman:'WINGMAN'})[reward.kind]||reward.kind.toUpperCase();
  info(reward.kind.startsWith('buff_')?label+'  /  '+reward.amount+'s' : '+'+reward.amount+' '+label,1.15);
}
function wound(e,hit,where,explosive=false){
  if(!e||e.health<=0)return;
  if(e.shielded){
    if(!e.blink||e.blink<clock){particle(e.p,V(),.31,22,0x71ebff,'ring');e.blink=clock+.22}
    return;
  }
  if(player.damageBuffUntil>clock)hit*=player.damageBuff;
  e.health-=hit;e.hurt=.135;impactTime=.132;
  if(op===3)updateShields(e);
  if(e.health>0){
    if(e.type==='fighter')damagePlane(e,where);
    blast(where,explosive?1.8:.964,!explosive);sound.play(explosive?'boom':'ping',explosive?.54:.56,clamp(e.p.clone().sub(player.p).dot(player.r)/120,-.8,.8));
    return;
  }
  e.health=0;
  if(e.type==='fighter'){shatter(e);arena.remove(e.body)}
  else if(e.type==='engine'||e.type==='turret')wreckBattery(e);
  else if(e.body.parent===arena)arena.remove(e.body);else e.body.visible=false;
  reward(e);
  blast(e.p,e.type==='mine'?1.541:e.type==='fighter'?1.923:e.type==='core'?6.53:4.152);
  sound.play('boom',e.type==='mine'?.597:.932,clamp(e.p.clone().sub(player.p).dot(player.r)/180,-.78,.78));
  if(e.type==='engine'||e.type==='turret')quake=.228;
  if(e.type==='mine'&&e.p.distanceTo(player.p)<20)takeHit(11,e.p,false,'Mine blast');
  if(e.type==='core'){
    sortie.finishTime=clock;
    beginFinale();
  }
}
function takeHit(hit,from,impact=false,cause='Enemy fire'){
  const p=player;
  if(p.recover||cinema||state!=='battle'||(impact?p.impact>0:(p.safe>0||p.rollAge>.081)))return;
  if(impact)p.impact=.67;
  let incoming=impact?hit:Math.max(1,Math.round(hit*rules.damage));
  if(p.aegis>0&&p.aegisUntil>clock){
    const absorbed=Math.min(p.aegis,incoming);p.aegis-=absorbed;incoming-=absorbed;
    if(absorbed>0)particle(p.p,V(),.22,15,0x67d7ff,'ring');
  }
  redTime=incoming>0?.425:.12;quake=incoming>0?.234:.08;p.safe=.51;
  damageSide=from?Math.sign(from.clone().sub(p.p).dot(p.r)):0;
  if(incoming<=0){sound.play('snap',.42);return}
  p.hp=Math.max(0,p.hp-incoming);
  sound.play('hit',1.038);
  if(p.hp)damagePlane(p,from,impact);
  if(!p.hp){
    p.cause=cause;resetPursuit();
    shatter(p);blast(p.p,2.13);p.boost=false;p.recover=1.898;p.lives--;resetMouse();p.v.set(0,0,0);resetWeapons(p);
    sound.play('boom');chain=chainLife=0;rounds.length=0;
  }
}
function respawn(){
  const p=player;
  if(!p.lives){end(false);return}
  const destination=marker?marker.p.clone():V(0,58,0);
  const v=V(-destination.x,0,-destination.z);if(v.lengthSq()<12)v.z=1;v.normalize();
  p.p.copy(destination).addScaledVector(v,243);p.p.y=destination.y+21;
  p.yaw=bearing(destination.sub(p.p));p.pitch=-.068;p.bank=p.heat=p.jam=p.rocketCD=0;
  resetWeapons(p);repairPlane(p.plane,p);p.impact=1.18;p.hp=p.kit.armor;p.safe=3.36;p.charge=100;offCourse=false;p.speed=p.kit.v;
  resetStick(p);orient(p);p.v.copy(p.f).multiplyScalar(p.speed);follow(0,true);updateMouseDeck();info('BACK IN THE FIGHT');
}

function fireWeapon(){
  const p=player,k=p.kit,load=p.load;
  if(p.jam>0||p.delay>0)return;
  const seek=aiming;
  p.tap=0;p.delay+=load.delay;p.n++;
    if(k.kit===3&&p.shotAge>.3)sound.play('spinup',.48);
    p.shotAge=0;
    p.heat=Math.min(100,p.heat+load.heat);
    if(p.heat>=100){p.jam=1.262;sound.play('load');info('COOLING GUNS',1.205)}
    sound.fire(k.kit,p.n%2?1:-1,true,.913,0,false,load,p.n);
  for(let j=0;j<2;j++){
    if(picked!==2&&j!==p.n%2)continue;
    const pt=p.plane.muzzles[j].position.clone();
    pt.applyAxisAngle(V(0,0,1),p.bank+p.spin);
    const start=p.p.clone().addScaledVector(p.r,pt.x).addScaledVector(p.up,pt.y).addScaledVector(p.f,-pt.z);
    const speed=(433+p.speed)*load.speed;
    const hit=seek?seek.p.clone().addScaledVector(seek.v,seek.dist/speed):p.p.clone().addScaledVector(p.f,315);
    const v=hit.sub(start).normalize().multiplyScalar(speed);
    const explosive=loadedBlast(load,p.n);
    const shot={p:start,v,aim:seek,speed,rocket:false,damage:load.dmg,bad:false,age:0,life:1.29,
      arc:load.ammo===0,cold:load.ammo===2,explodes:explosive,
      size:load.size*(explosive?1.48:1),color:explosive?0xff3616:load.color,tip:explosive?0xffb32b:load.tip};
    rounds.push(shot);
    if(load.gun===2){
      for(const dir of [-1,1]){
        const pellet=v.clone().addScaledVector(p.r,dir*speed*.052).addScaledVector(p.up,speed*.009*dir).setLength(speed);
        rounds.push({...shot,p:start.clone(),v:pellet,aim:null,damage:load.dmg*.5,life:210/speed,size:.82,explodes:false,color:load.color,tip:load.tip});
      }
    }
    particle(start.clone().addScaledVector(p.f,-3),p.v.clone().multiplyScalar(.917).addScaledVector(p.r,j?8:-8).addScaledVector(p.up,5),.51,.278,brass,'spark');
  }
}
function roll(dir){
  const p=player;
  if(state!=='battle'||p.recover||p.rollCD||cinema)return;
  p.rollAge=.673;p.rollCD=2.185*(kitId===2?.75:1);p.rollDir=dir;sound.play('fly');
}
function flight(dt){
  const p=player;
  // Carry sub-frame error only while the trigger is down.
  p.delay=p.delay>0?p.delay-dt:0;
  for(const k of ['safe','rollAge','rollCD','jam'])p[k]=Math.max(0,p[k]-dt);
  if(p.recover>0){
    p.recover=Math.max(0,p.recover-dt);if(!p.recover)respawn();return;
  }
  p.impact=Math.max(0,p.impact-dt);
  p.spin=p.rollAge?-TAU*p.rollDir*smooth(.673,0,p.rollAge):0;
  const mouseBoost=mouseThrottle(dt);
  const acc=(held('ShiftLeft','ShiftRight')||mouseBoost)&&!p.empty&&!corridorState.bossArena;
  if(acc!==p.boost&&acc)sound.play('boost',.742);
  p.boost=acc;p.charge=clamp(p.charge+dt*(acc?-29:kitId===1?23.8:17),0,100);
  if(!p.charge)p.empty=true;
  if(p.charge>21)p.empty=false;
  guidePlane(p,dt);
  const brake=p.focus&&!!marker&&op!==1&&clock>=p.extendUntil&&marker.dist<158&&marker.dist>18;
  const speed=corridorMovementActive&&corridorState.bossArena?0:(p.kit.v+(acc?48:0))*(brake&&!acc?.623:1);
  p.speed=mix(p.speed,speed,damp(2.79,dt));
  orient(p);p.v.copy(p.f).multiplyScalar(p.speed);
  if(p.rollAge)p.v.addScaledVector(p.r,p.rollDir*55*Math.sin(PI*p.rollAge/.673));
  p.p.addScaledVector(p.v,dt);
  if(corridorMovementActive){
    p.p.x=clamp(p.p.x,-CORRIDOR_FLIGHT.halfWidth,CORRIDOR_FLIGHT.halfWidth);
    p.p.y=clamp(p.p.y,CORRIDOR_FLIGHT.floorY,CORRIDOR_FLIGHT.ceilingY);
    corridorState.progress=getCorridorProgress(corridorState.startZ,p.p.z);
    if(corridorState.progress>=1&&!corridorState.bossArena)enterCorridorBossArena();
  }
  p.p.y=clamp(p.p.y,-110,253);
  if(hitScenery(p,true))return;
  const obstacleHit=obstacleSystem.collide(p.p);
  if(obstacleHit){
    blast(obstacleHit.position,obstacleHit.destroyed?2.2:1.3,true);
    if(obstacleHit.destroyed)lootSystem.spawn({kind:'material',amount:Math.max(1,obstacleHit.chainCount),id:'scrap'},obstacleHit.position,obstacleHit.id);
    sound.play(obstacleHit.destroyed?'boom':'hit',obstacleHit.destroyed?.8:.65);
    takeHit(obstacleHit.damage,obstacleHit.position,true,'Obstacle impact');
  }
  p.shotAge+=dt;
  p.heat=Math.max(0,p.heat-dt*(p.jam?85:p.shotAge>.149?49:8));
  if(p.tap>0||held('Space')||(flightMouse.buttons&1))fireWeapon();
  tickWeapons(dt,p);
  p.tap=Math.max(0,p.tap-dt);p.missile=Math.max(0,p.missile-dt);
  leakFuel(p,dt);p.smoke-=dt;
  if(p.smoke<=0){
    p.smoke=.017;
    for(let j=0;j<2;j++){
      const s=j?1:-1,reach=(p.plane.trim.nav[j].visible?p.plane.wing:p.plane.wing-1.19)*s;
      const tip=p.p.clone().addScaledVector(p.r,reach*Math.cos(p.bank+p.spin)).addScaledVector(p.up,reach*Math.sin(p.bank+p.spin)).addScaledVector(p.f,-.61);
      if(acc||Math.abs(p.steer)>.27||p.rollAge)trail(p['tip'+j],tip,acc?.234:.139,acc?0x8ff7ff:ivory,.377);
      p['tip'+j]=tip;
    }

  }
}

function fireHostile(e,target){
  const p=player,flak=e.type!=='fighter',boss=e.type==='core',speed=flak?136:179;
  sound.play(flak?'cannon':'shot10',.53*clamp(1-e.dist/526),clamp(e.p.clone().sub(p.p).dot(p.r)/120,-.83,.83));
  const fan=boss?2:flak?1:0;
  for(let i=-fan;i<=fan;i++){
    const start=e.p.clone(),dest=target.clone().addScaledVector(p.r,i*16.454);
    if(boss)dest.y+=Math.sin(clock*1.564+i)*8;
    const v=dest.sub(start).normalize().multiplyScalar(speed);
    rounds.push({p:start,v,bad:true,age:0,life:4.8,flak,damage:flak?16:9});
  }
}
function enemies(dt){
  if(fleet.root.visible){
    const o=fleet.root;
    o.position.copy(fleet.origin).addScaledVector(V(-Math.cos(fleet.yaw),0,Math.sin(fleet.yaw)),Math.sin((clock-fleet.arrival)*.112)*54);
    o.position.y+=Math.sin(clock*.379)*6;
    o.updateMatrixWorld(true);
    if(clock>fleet.soot||!fleet.soot){
      fleet.soot=clock+.087;
      for(const h of fleet.pods)if(!h.visible)smoke(h.getWorldPosition(V()),5.4,true);
    }
  }
  for(const e of targets){
    if(!e.health)continue;
    e.hurt=Math.max(0,e.hurt-dt);
    let to=player.p.clone().sub(e.p),distance=to.length(),canFire=true;
    if(e.type==='mine'){
      e.p.y=e.h+Math.sin(clock*1.412+e.index)*3.122;
      if(distance<12.8){
        e.health=0;arena.remove(e.body);blast(e.p,2.26);sound.play('boom',.75);takeHit(23,e.p,false,'Mine blast');
      }
      continue;
    }
    if(e.type==='fighter'){
      e.impact=Math.max(0,(e.impact||0)-dt);
      canFire=pilotStep(e,dt,player,distance);
      if(e.health&&e.impact<=0)for(const other of targets){
        if(other.type==='fighter'&&other.index<e.index&&other.health&&e.p.distanceToSquared(other.p)<225){
          collidePilots(e,other);if(!e.health)break;
        }
      }
    }else if(e.type==='turret'){
      canFire=stage===1&&distance<459;
      if(distance<17.68&&e.hurt===0&&!player.recover&&stage===1){
        collideMount(e,17.68);
      }
    }else{
      const old=e.p.clone();e.body.getWorldPosition(e.p);
      e.v.copy(e.p).sub(old).multiplyScalar(1/dt).clampLength(0,12);
      canFire=distance<569;
      if(distance<e.r+3.65&&!player.recover&&e.hurt===0){
        collideMount(e,e.r+3.65);
      }
    }
    if(!e.health||cinema)continue;
    e.cool-=dt;
    if(e.wind>0){
      e.wind-=dt;
      if(e.wind<=0){
        if(e.type==='fighter')pilotFire(e,e.shot);else fireHostile(e,e.shot);e.shot=null;
        e.cool=(e.type==='core'?.914:e.type==='engine'?2.612:e.type==='turret'?2.36:e.role===1?2.39:e.role===3?1.34:1.879+mod(e.index*.736,.73))*rules.reload*(e.leader?.67:1);
      }
    }else if(canFire&&e.cool<=0&&(e.raider||distance>27&&!player.recover)&&stageAge>1.272){
      e.wind=e.type==='fighter'?(e.role===1?.69:.375):e.type==='core'?.576:.728;
      const lead=distance/((e.type==='fighter'?179:136)+player.speed*.671);
      e.shot=e.type==='fighter'?leadPoint(e.p,attackTarget(e),e.role===1?145:e.role===3?220:193,e.wind*(e.raider?1:[.61,.9,1.04][level])):player.p.clone().addScaledVector(player.v,lead+e.wind*.817);
      if(e.type!=='fighter')sound.play('alarm',.237);
    }
  }
}
function distanceLine(a,b,p){
  const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z;
  const u=clamp(((p.x-a.x)*x+(p.y-a.y)*y+(p.z-a.z)*z)/(x*x+y*y+z*z||1));
  return (a.x+u*x-p.x)**2+(a.y+u*y-p.y)**2+(a.z+u*z-p.z)**2;
}
function projectiles(dt){
  for(let j=rounds.length-1;j>=0;j--){
    const b=rounds[j],old=b.p.clone();b.age+=dt;
    if(b.rocket)trackRocket(b,dt);
    else if(b.aim?.health>0){
      const d=b.aim.p.clone().sub(b.p),len=d.length();
      if(d.dot(b.v)>0){
        const v=d.addScaledVector(b.aim.v,len/b.speed).normalize().multiplyScalar(b.speed);
        b.v.lerp(v,damp(b.rocket?6.33:3.55,dt)).setLength(b.speed);
      }
    }
    b.p.addScaledVector(b.v,dt);
    if(b.rocket&&Math.floor(27*b.age)!==Math.floor(27*(b.age-dt))){
      if(b.age>.24)particle(old,V(0,2,0),.303,.678,0xffecd6,'smoke');
      trail(b.tail,old,.628,0xffd15a,.251);b.tail=old;
    }
    if(b.bad&&b.flak&&Math.floor(16*b.age)!==Math.floor(16*(b.age-dt)))smoke(old,.732,true);
    if(stopAtCover(b,old)){
      if(player.recover||cinema){rounds.length=0;break}
      rounds.splice(j,1);continue
    }
    let done=b.age>b.life;
    if(!done&&b.bad&&freighterHit(b,old))done=true;
    if(!done&&b.bad){
      if(distanceLine(old,b.p,player.p)<(b.flak?10:6.74)**2){
        takeHit(b.damage,b.p,false,b.cause||'Flak barrage');blast(b.p,b.flak?1.34:.81,true);done=true;
      }else if(!b.passed&&b.p.distanceToSquared(player.p)<28**2&&b.p.clone().sub(player.p).dot(b.v)>0){
        b.passed=true;sound.play('pass',b.flak?.94:.68,clamp(b.p.clone().sub(player.p).dot(player.r)/14,-1,1));
      }
    }else if(!done){
      if(fleet.root.visible&&hullSpace(b.p).lengthSq()<1){blast(b.p,.722,true);rounds.splice(j,1);continue}
      const obstacleHit=obstacleSystem.hitSegment(old,b.p,b.damage);
      if(obstacleHit){
        if(obstacleHit.destroyed){blast(obstacleHit.position,3.2,true);sound.play('boom',.8);lootSystem.spawn({kind:'material',amount:Math.max(1,obstacleHit.chainCount),id:'scrap'},obstacleHit.position,obstacleHit.id)}
        else{blast(obstacleHit.position,.72,true);sound.play('ping',.45)}
        done=true;
      }
      if(done){rounds.splice(j,1);continue}
      for(const e of targets){
        if(!e.health||distanceLine(old,b.p,e.p)>(e.r+(b.rocket?1.47:.821))**2)continue;
        if(b.rocket){wound(e,b.damage,b.p,true);blast(b.p,.748)}else impactMod(e,b);
        done=true;break;
      }
    }
    if(cinema||player.recover){rounds.length=0;break}
    if(done)rounds.splice(j,1);
  }
}
function tickWingman(){
  if(!player.wingmanUntil||player.wingmanUntil<=clock){wingmanDrone.visible=false;return}
  let target=null,nearest=390**2;
  for(const e of targets){
    if(!e.health||e.shielded)continue;
    const distance=e.p.distanceToSquared(player.p);
    if(distance<nearest){nearest=distance;target=e}
  }
  if(!target||clock<(player.wingmanShotAt||0))return;
  player.wingmanShotAt=clock+.74;
  const origin=player.p.clone().addScaledVector(player.r,14).addScaledVector(player.up,3);
  wound(target,14,origin);
  particle(origin.clone().lerp(target.p,.5),target.p.clone().sub(origin).normalize().multiplyScalar(45),.2,1.8,0x72ffc3,'spark');
  sound.play('ping',.32,.42);
}
function battleStep(dt){
  clock+=dt;stageAge+=dt;
  chainLife=Math.max(0,chainLife-dt);
  quake=Math.max(0,quake-dt);redTime=Math.max(0,redTime-dt);callTime=Math.max(0,callTime-dt);impactTime=Math.max(0,impactTime-dt);
  lootSystem.tick(dt,player.p,corridorMovementActive,collectLoot);
  obstacleSystem.tick(dt,player.p,corridorMovementActive,()=>{info('HAZARD AHEAD  /  EVADE',1.45);sound.play('alarm',.45)});
  ageEffects(dt);
  if(cinema>0){finaleTick(dt);return}
  if(cleanup&&op){clearLeg(dt);return}
  tickObjectives(dt);
  if(state!=='battle')return;
  if(op===1&&isClear()&&!player.recover){clearLeg(dt);return}
  chooseTarget();flight(dt);
  if(state!=='battle')return;
  tickWingman();
  if(!cinema){planSquadron();enemies(dt);if(!cinema)projectiles(dt);chooseTarget()}
  if(sortie.failed){end(false);return}
  if(!player.recover&&!cinema&&isClear())clearLeg(dt);
}

// Each profile sets the sustained rate and the fraction used for fine aiming.
const profiles=[
  {yaw:.62,pitch:.852,fine:.347},
  {yaw:.735,pitch:1.024,fine:.443},
  {yaw:.884,pitch:1.247,fine:.535}
];
const CONTROL_SAVE='sky-raiders-brass-bay-v1-handling';
let sensitivity=1;
try{
  const value=localStorage.getItem(CONTROL_SAVE);
  if(['0','1','2'].includes(value))sensitivity=Number(value);
}catch{}
function setSensitivity(id,save=true){
  sensitivity=id;
  document.querySelectorAll('#handling button').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===id)));
  document.querySelectorAll('[data-setting-sensitivity]').forEach(el=>el.setAttribute('aria-pressed',String(Number(el.dataset.settingSensitivity)===id)));
  if(save)try{localStorage.setItem(CONTROL_SAVE,String(id))}catch{}
}
function renderSettings(){
  for(const key of ['master','music','sfx','ambience']){
    const input=$(key+'Volume'),output=$(key+'Value');
    input.value=String(Math.round(preferences.audio[key]*100));output.value=input.value+'%';
  }
  $('settingsLanguage').value=locale;$('graphicsQuality').value=preferences.quality;
  $('reduceEffects').checked=preferences.reduceEffects;
  document.querySelectorAll('[data-setting-sensitivity]').forEach(el=>el.setAttribute('aria-pressed',String(Number(el.dataset.settingSensitivity)===sensitivity)));
}
function openSettings(){renderSettings();$('settings').hidden=false;$('settingsClose').focus()}
function effectiveReducedEffects(){return preferences.reduceEffects||lowMotion.matches}
function resetStick(p){
  p.horizontalTime=p.verticalTime=p.yawRate=p.pitchRate=p.steer=0;
}
function advanceAxis(time,key,dt){
  return !key?0:key*Math.min(.8,(time*key>0?Math.abs(time):0)+dt);
}
function shapeKey(key,time,gain){
  return key*mix(gain,1,smooth(.103,.594,Math.abs(time)));
}
function shapeStick(v){
  const n=clamp((Math.abs(v)-.088)/.912);
  return Math.sign(v)*n*(.54+.46*n);
}
// Integrate the smoothed rate over the whole substep. This keeps small key
// corrections consistent across refresh rates and brakes promptly on release.
function blendRate(p,field,demand,response,dt){
  const initial=p[field],factor=damp(response,dt);
  p[field]=mix(initial,demand,factor);
  return demand*dt+(initial-demand)*factor/response;
}
function guidePlane(p,dt){
  const cfg=profiles[sensitivity];
  const kx=Number(held('KeyD','ArrowRight'))-Number(held('KeyA','ArrowLeft'));
  const ky=Number(held('KeyW','ArrowUp'))-Number(held('KeyS','ArrowDown'));
  p.horizontalTime=advanceAxis(p.horizontalTime,kx,dt);
  p.verticalTime=advanceAxis(p.verticalTime,ky,dt);
  const useMouse=flightMouse.active&&!kx&&!ky&&!stick.x&&!stick.y&&!(held('KeyF')||flightMouse.pursuit);
  const sx=useMouse?flightMouse.h:shapeStick(stick.x);
  const sy=useMouse?flightMouse.v:shapeStick(stick.y);
  const steering=clamp(shapeKey(kx,p.horizontalTime,cfg.fine)+sx,-1,1);
  const vertical=shapeKey(ky,p.verticalTime,cfg.fine);
  if(corridorMovementActive){
    const axes=moveCorridorAxes(p.p.x,p.p.y,steering,ky?vertical:sy,dt);
    p.p.x=axes.x;p.p.y=axes.y;p.yaw=p.pitch=p.yawRate=p.pitchRate=0;
    p.focus=false;p.lock=null;p.extendUntil=0;p.steer=steering;
    p.bank=mix(p.bank,-.36*steering,damp(6.2,dt));
    return;
  }
  const rho=Math.hypot(p.p.x,p.p.z);
  if(rho>681)offCourse=true;
  if(rho<626)offCourse=false;
  p.focus=trackAssist(p,dt,!!(kx||ky||sx||sy));
  const guided=offCourse||p.focus;
  const bigTarget=p.focus&&(marker.type==='engine'||marker.type==='core');
  if(!bigTarget)p.extendUntil=0;
  else if(clock>=p.extendUntil&&(marker.dist<48||(marker.dist<84&&marker.dot<.45))){
    p.extendUntil=clock+138/p.kit.v;
    p.passVector=forward(p.yaw,0).multiplyScalar(184);
    if(p.p.clone().add(p.passVector).setY(0).length()>634){
      const inward=V(-p.p.x,0,-p.p.z).normalize();
      p.passVector.addScaledVector(inward,171);
    }
    p.passVector.add(p.p);p.passVector.y=fleet.root.position.y-109;
  }
  const assist=offCourse||p.focus;
  const boostFactor=p.boost?.826:1;
  const limit=p.kit.turn*cfg.yaw*boostFactor*(1-.059*p.loss);
  let desiredYaw=limit*steering;
  let angle=ky?ky*.794:sy*.794;
  let pitchLimit=ky?Math.abs(vertical)*cfg.pitch:sy?cfg.pitch:.901;
  if(guided){
    const dir=offCourse?V(-p.p.x,61-p.p.y,-p.p.z):clock<p.extendUntil?p.passVector.clone().sub(p.p):
      marker.p.clone().addScaledVector(marker.v,Math.min(.7,marker.dist/482)).sub(p.p);
    const maxRate=offCourse?1.565:p.kit.turn*.864*boostFactor;
    let err=nearest(bearing(dir)-p.yaw,TAU);
    if(Math.abs(err)>3.014&&Math.abs(p.yawRate)>.074)err=Math.sign(p.yawRate)*Math.abs(err);
    desiredYaw=clamp(err*3.89,-maxRate,maxRate);
    angle=clamp(incline(dir),-.988,.988);
    if(p.focus&&marker.hidden)angle=-.812;
    pitchLimit=1.145;
  }
  // Hold the chosen escape direction briefly after the path clears. This
  // prevents the pursuit aid from immediately steering back into a wall.
  if(assist){
    const escape=avoidCover(p);
    if(escape){
      angle=escape>0?Math.max(.884,angle):Math.min(-.857,angle);
      pitchLimit=1.23;
    }
  }else p.escapeUntil=0;
  const ceiling=smooth(182,235,p.p.y),floor=smooth(-52,-97,p.p.y);
  if(ceiling||floor){
    angle=clamp(angle,mix(-1,.673,floor),mix(1,-.673,ceiling));
    if((ceiling&&p.pitch>angle)||(floor&&p.pitch<angle))pitchLimit=Math.max(.946,pitchLimit);
  }
  const desiredPitch=clamp((angle-p.pitch)*(guided?4.55:4.68),-pitchLimit,pitchLimit);
  const brakeYaw=!steering||p.yawRate*steering<0;
  const brakePitch=(!ky&&!sy)||p.pitchRate*desiredPitch<0;
  const yawStep=blendRate(p,'yawRate',desiredYaw,guided?8.321:brakeYaw?24:14.1,dt);
  const pitchStep=blendRate(p,'pitchRate',desiredPitch,guided?10.72:brakePitch?24:14.1,dt);
  p.yaw=nearest(p.yaw+yawStep,TAU);
  p.pitch=clamp(p.pitch+pitchStep,-1.01,1.01);
  if(Math.abs(p.pitch)<.00012&&Math.abs(p.pitchRate)<.001&&!ky&&!sy&&!guided)p.pitch=p.pitchRate=0;
  p.steer=clamp(p.yawRate/(p.kit.turn*.747),-1,1);
  p.bank=mix(p.bank,-.619*p.steer,damp(Math.abs(p.steer)<.15?8.3:5.8,dt));
}

// Screen-space flight control is shared by the three standalone builds.
// Keep mouse buttons separate from keyboard keys so one can be released
// without releasing the other. The cursor starts centered after UI clicks.
const flightMouse={active:false,x:0,y:0,h:0,v:0,buttons:0,wheel:0,wheelTime:0,
  pursuit:false,rollSign:0,middleTime:0,middleElapsed:0,px:null,py:null};
const canSwitchPayload=typeof showSpecial==='function';
const middleHold=.225;
function mouseFlightAllowed(){
  return (state==='launch'||state==='battle')&&!bench&&!cinema&&!player.recover;
}
function mousePursuit(on){
  flightMouse.pursuit=on;
  const key=document.getElementById('mouseFollow');
  if(key){
    key.setAttribute('aria-pressed',String(on));
    key.querySelector('span').textContent=on?'RELEASE':'PURSUE';
  }
}
function releaseMouseSteer(){
  flightMouse.active=false;
  flightMouse.h=flightMouse.v=0;
  if(flightMouse.pursuit)mousePursuit(false);
  canvas.style.cursor='';
}
function centerFlightMouse(){
  const m=flightMouse;
  m.x=W*.5;m.y=H*.5;m.h=m.v=0;
  m.active=true;
  canvas.style.cursor=m.pursuit?'':'none';
}
function resetMouse(){
  releaseMouseSteer();
  const m=flightMouse;
  m.buttons=m.wheel=m.wheelTime=m.middleElapsed=m.rollSign=0;
  if(state!=='battle'&&state!=='launch'||cinema||player?.recover)$('mouseDeck').hidden=true;
}
function updateMouseDeck(){
  const live=mouseFlightAllowed(),m=flightMouse;
  const deck=$('mouseDeck');
  deck.hidden=!live||coarse;
  if(live&&typeof assistStatus==='function'){
    if(!rules.lock){
      $('mouseFollow').disabled=false;
      $('mouseFollow').lastElementChild.textContent=m.pursuit?'RELEASE':'PURSUE';
      $('follow').textContent='PURSUE';
    }
    assistStatus();
  }
  if(!live||coarse)return;
  if(!m.active&&!held('KeyF')&&![...steerCodes].some(k=>keys.has(k)))centerFlightMouse();
}
function mouseAxis(distance,radius){
  const dead=Math.min(W,H)*.019;
  const amount=clamp((Math.abs(distance)-dead)/Math.max(1,radius-dead));
  const fine=.59+(sensitivity-1)*.143;
  return Math.sign(distance)*amount*mix(fine,1,amount);
}
function mouseThrottle(dt){
  const m=flightMouse;
  if(!m.rollSign)return false;
  m.middleElapsed+=dt;
  return m.middleElapsed>=middleHold;
}
function mouseFlightHint(){
  const m=flightMouse;
  if(m.pursuit)return 'Pursuing target    /    Click RELEASE to steer';
  if(m.rollSign&&m.middleElapsed>=middleHold)return 'BOOST    /    Release wheel to slow down';
  if(clock<5.5)return canSwitchPayload?'LMB  Guns    /    RMB  Special    /    Wheel  Switch':'LMB  Guns    /    RMB  Rocket';
  if(clock<12.1)return 'Click wheel  Roll    /    Hold wheel  Boost';
  if(!player.rest&&!aiming&&marker&&marker.dot<.065)return 'Click PURSUE to track the target';
  return player.rollCD?'ROLL  '+player.rollCD.toFixed(1)+'s':'';
}
function bindMouse(){
  const m=flightMouse;
  const deck=document.createElement('div');
  deck.id='mouseDeck';deck.hidden=true;
  deck.innerHTML='<button type="button" id="mouseFollow" title="Track the target or return to mouse flight" aria-pressed="false"><svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="6.4"/><path d="M10 0V6 M10 14V20 M0 10H6 M14 10H20"/></svg><span>PURSUE</span></button><button type="button" id="mousePause" aria-label="Pause" title="Pause"><svg viewBox="0 0 20 20"><path d="M6 3V17 M14 3V17" stroke-width="4"/></svg></button>';
  document.body.appendChild(deck);
  const style=document.createElement('style');
  style.textContent='#mouseDeck{position:fixed;z-index:5;right:1.85vw;bottom:calc(min(13.95vw,25vh) + 5px);display:flex;gap:.34em;font-size:clamp(11px,min(.99vw,1.76vh),22px);transform:skew(-7deg)}#mouseDeck button{display:flex;align-items:center;justify-content:center;gap:.43em;min-width:2.68em;min-height:2.48em;background:#161625ed;color:#fff0ce;border:.18em solid #161625;box-shadow:inset 0 0 0 .085em #8d8391,0 .16em #16162566}#mouseDeck svg{width:1.28em;height:1.28em;fill:none;stroke:currentColor;stroke-width:2.3;transform:skew(7deg)}#mouseDeck #mouseFollow{min-width:8.21em}#mouseDeck #mouseFollow[aria-pressed=true]{background:#56f4ce;color:#151526}#mouseDeck button:hover{background:#ffbe19;color:#161625}#mouseDeck #mouseFollow svg{color:#56f4ce}#mouseDeck #mouseFollow:hover svg,#mouseDeck #mouseFollow[aria-pressed=true] svg{color:#161625}@media(max-aspect-ratio:1/1){#mouseDeck{bottom:calc(min(23vw,16vh) + 6px)}}';
  document.head.appendChild(style);
  $('mousePause').onclick=()=>{if(mouseFlightAllowed())pause()};
  $('mouseFollow').onclick=()=>{
    if(!mouseFlightAllowed()||player.rest||(!marker&&!m.pursuit&&typeof assistStatus==='function'))return;
    mousePursuit(!m.pursuit);centerFlightMouse();$('mouseFollow').blur();
  };
  function onField(e){
    return e.target===canvas||e.target===overlay||e.target===document.body||e.target===document||e.target===window;
  }
  function isMouse(e){
    return (!e.pointerType||e.pointerType==='mouse')&&!e.sourceCapabilities?.firesTouchEvents;
  }
  function steer(e){
    if(!isMouse(e))return;
    const x=e.clientX,y=e.clientY;
    // Embedded browsers may send only MouseEvents or report zero movementX/Y.
    // Track absolute CSS coordinates instead of relying on movement deltas.
    if(x===m.px&&y===m.py)return;
    m.px=x;m.py=y;
    if(!mouseFlightAllowed()||m.pursuit||held('KeyF')||stick.x||stick.y)return;
    for(const code of steerCodes)if(keys.has(code))return;
    if(!onField(e))return;
    if(!m.active)centerFlightMouse();
    m.x=clamp(x,0,W);m.y=clamp(y,0,H);
    const gain=[.985,1.12,1.27][sensitivity];
    m.h=mouseAxis(m.x-W*.5,Math.min(W*.414,H*.53)/gain);
    m.v=mouseAxis(H*.5-m.y,Math.min(H*.401,W*.55)/gain);
  }
  addEventListener('pointermove',steer,true);
  addEventListener('mousemove',steer,true);
  deck.addEventListener('mouseenter',()=>{if(m.active&&!m.pursuit)centerFlightMouse()});
  // Native mouse events include every edge in a simultaneous left/right chord.
  addEventListener('mousedown',e=>{
    if(!isMouse(e)||!onField(e)||!mouseFlightAllowed()||e.button>2)return;
    e.preventDefault();
    if(e.button===0){m.buttons|=1;player.tap=.176}
    if(e.button===2){m.buttons|=2;player.missile=.246}
    if(e.button===1){
      m.rollSign=e.clientX<W*.5?-1:1;m.middleTime=e.timeStamp;m.middleElapsed=0;
    }
  },true);
  addEventListener('mouseup',e=>{
    if(!isMouse(e))return;
    if(e.button===0)m.buttons&=~1;
    if(e.button===2)m.buttons&=~2;
    if(e.button===1&&m.rollSign){
      if(mouseFlightAllowed()&&m.middleElapsed<middleHold&&e.timeStamp-m.middleTime<middleHold*1000)roll(m.rollSign);
      m.rollSign=m.middleElapsed=0;
    }
  },true);
  function leave(e){
    if(isMouse(e)&&!e.relatedTarget)resetMouse();
  }
  document.documentElement.addEventListener('mouseleave',leave);
  canvas.addEventListener('pointerleave',e=>{
    if(isMouse(e)&&!(e.relatedTarget?.nodeType&&deck.contains(e.relatedTarget)))resetMouse();
  });
  canvas.addEventListener('pointercancel',e=>{if(isMouse(e))resetMouse()});
  for(const event of ['contextmenu','auxclick'])canvas.addEventListener(event,e=>{
    if(state==='launch'||state==='battle')e.preventDefault();
  });
  canvas.addEventListener('wheel',e=>{
    if(!canSwitchPayload||!mouseFlightAllowed()||!e.deltaY||e.ctrlKey||e.metaKey)return;
    e.preventDefault();
    const change=e.deltaY*(e.deltaMode===1?32:e.deltaMode===2?H:1);
    if(e.timeStamp-m.wheelTime>160||Math.sign(m.wheel)!==Math.sign(change))m.wheel=0;
    m.wheelTime=e.timeStamp;m.wheel+=change;
    if(Math.abs(m.wheel)>=48||e.deltaMode){
      showSpecial(mod(special+Math.sign(m.wheel),specials.length));
      m.wheel=0;
    }
  },{passive:false});
}
function mouseIndicator(){
  const m=flightMouse;
  if(!m.active||m.pursuit||!mouseFlightAllowed())return;
  const dx=m.x-W*.5,dy=m.y-H*.5,distance=Math.hypot(dx,dy);
  const accent=m.buttons&2?(canSwitchPayload?specials[special].color:'#ff8250'):m.buttons&1?gold:mint;
  const s=Math.max(.78,u),r=distance/s;
  block(W*.5,H*.5,()=>{
    ctx.rotate(Math.atan2(dy,dx));
    if(r>61){
      ctx.setLineDash([4,7]);ctx.lineCap='round';
      ctx.beginPath();ctx.moveTo(35,0);ctx.lineTo(r-14,0);
      ctx.lineWidth=3.8;ctx.strokeStyle='#11142477';ctx.stroke();
      ctx.lineWidth=1.45;ctx.strokeStyle='#fff7d6cc';ctx.stroke();
      ctx.setLineDash([]);
    }
    if(!m.h&&!m.v){
      if(state==='launch')disc(r,0,6,null,black,4);
      disc(r,0,6,null,accent,2);
    }else{
      disc(r,0,7,'#151a2b57',black,5);disc(r,0,7,null,accent,2.3);
      shape([[r+9,-5],[r+16,0],[r+9,5]],accent,black,1.9);
    }
  },s);
}

const skyModes=['AUTO SKY','SUNSET','STORM','NIGHT','DAY'];
const lowMotion=matchMedia('(prefers-reduced-motion: reduce)');
let skyMode=0;
function stepWeather(){
  skyMode=(skyMode+1)%skyModes.length;
  $('skyName').textContent=skyModes[skyMode];
  if(state==='battle'||state==='launch')info('SKY  /  '+skyModes[skyMode],1.09);
  else if(state==='paused'||state==='win'||state==='lost'){drawFlight(0,true);overlayState()}
}
function skyCycle(t){
  const live=arena.visible,w=climate.value;
  let dusk=0,night=0,storm=0;
  if(skyMode===0&&live){
    const fade=smooth(0,5,stageAge);
    if(stage===0)dusk=smooth(6,38,clock)*.932;
    if(stage===1){dusk=mix(smooth(6,38,clock-stageAge)*.932,1,fade);night=.323*smooth(6,19,stageAge)}
    if(stage===2){dusk=1-fade;night=mix(.323,1,fade);storm=smooth(.45,4.21,stageAge)}
    if(stage===3){night=1;storm=1-smooth(.018,5.48,stageAge)}
  }else if(skyMode===1)dusk=1;
  else if(skyMode===2){night=1;storm=1}
  else if(skyMode===3)night=1;
  const index=Math.floor(t/5.734),phase=mod(t,5.734);
  const flash=effectiveReducedEffects()?0:storm*smooth(.41,.54,phase)*(1-smooth(.57,1.03,phase));
  w.set(dusk,night,storm,flash);
  rain.visible=storm>.01&&!effectiveReducedEffects();
  if(rain.visible)rain.material.uniforms.intensity.value=storm;
  strike.visible=flash>.004;
  if(strike.visible){
    const up=V(0,1,0),front=camera.getWorldDirection(V());front.y=0;front.normalize();
    front.applyAxisAngle(up,(index%2?1:-1)*(.31+.27*Math.sin(index*719)**2));
    strike.position.copy(camera.position).addScaledVector(front,live?1072:477);
    strike.rotation.y=Math.atan2(-front.x,-front.z);
    strike.scale.setScalar(live?1:.45);
    flashDir.value.copy(front);flashDir.value.y=.16;flashDir.value.normalize();
    if(strike.userData.index!==index)buildBolt(index);
    strike.material.opacity=flash*.986;
  }
  if(live)driftClouds(t);
}
const strike=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({
  color:0xe4fcff,depthWrite:false,transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending
}));
strike.visible=false;strike.frustumCulled=false;strike.renderOrder=-4;scene.add(strike);
function buildBolt(index){
  strike.userData.index=index;
  const rng=seeded(731+index),v=[];
  function fork(x,y,dx,l,steps,width,level){
    for(let j=0;j<steps;j++){
      const X=x+dx+(rng()-.5)*l/steps*1.61,Y=y-l/steps;
      const w=width*(1-.86*j/steps);
      v.push(x-w,y,0,x+w,y,0,X+w,Y,0,x-w,y,0,X+w,Y,0,X-w,Y,0);
      if(level&&j>1&&j<steps-3&&rng()<.157)fork(x,y,(rng()-.5)*31,.301*l,10,width*.421,level-1);
      x=X;y=Y;
    }
  }
  fork(0,636,1.562,856,38,3.249,2);
  strike.geometry.dispose();
  strike.geometry=new T.BufferGeometry();
  strike.geometry.setAttribute('position',new T.Float32BufferAttribute(v,3));
}
function makeRain(){
  const r=seeded(2190),pos=[],ends=[],g=new T.BufferGeometry();
  for(let i=0;i<910;i++){
    const x=r(),y=r(),z=r();
    pos.push(x,y,z,x,y,z);ends.push(0,1);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('dropEnd',new T.Float32BufferAttribute(ends,1));
  const lines=new T.LineSegments(g,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{seconds:clockUniform,intensity:{value:0}},
    vertexShader:`
      uniform float seconds;
      attribute float dropEnd;
      varying float fade;
      void main(){
        float k=dropEnd;
        vec3 drop=fract(position+vec3(seconds*.176,-seconds*(.783+.547*position.x),0.));
        float z=22.+drop.z*53.;
        vec2 p=(drop.xy-.5)*vec2(2.84,1.94);
        p+=vec2(-.22,1.)*(.026+.063*position.x)*k;
        fade=(1.-k*.86)*(.068+.139*drop.z)*(.24+.76*smoothstep(.06,.65,length(p)));
        gl_Position=projectionMatrix*vec4(p*z,-z,1.);
      }`,
    fragmentShader:`
      varying float fade;
      uniform float intensity;
      void main(){gl_FragColor=vec4(.73,.89,1.,intensity*fade);}`
  }));
  lines.frustumCulled=false;lines.visible=false;lines.renderOrder=1;scene.add(lines);return lines;
}
const rain=makeRain();

// A shared three-dimensional density and light volume. Render only the
// intersections of camera rays with each drifting bank, including from inside.
const banks=[];
function cloudVolume(){
  const w=90,h=46,d=58,n=w*h*d,R=seeded(62345);
  const src=new Float32Array(n),rgba=new Uint8Array(n*2);
  const noise=Float32Array.from({length:32768},()=>R()-.5);
  function value(x,y,z){
    const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z);
    const a=x-ix,b=y-iy,c=z-iz;
    function slice(k){
      const i=(k&31)<<10,m=i+((iy&31)<<5),p=i+(((iy+1)&31)<<5),l=ix&31,r=(ix+1)&31;
      return mix(mix(noise[m+l],noise[m+r],a),mix(noise[p+l],noise[p+r],a),b);
    }
    return mix(slice(iz),slice(iz+1),c);
  }
  function mass(x,y,z,r,tall=1){
    const u=1.29*r,v=r*tall;
    for(let k=Math.max(0,Math.floor(z-r));k<Math.min(d,z+r);k++){
      for(let j=Math.max(0,Math.floor(y-v));j<Math.min(h,y+v);j++){
        const q=1-((k-z)/r)**2-((j-y)/v)**2,base=w*(j+h*k);
        if(q<=0)continue;
        for(let i=Math.max(0,Math.floor(x-u));i<Math.min(w,x+u);i++){
          src[base+i]=Math.max(src[base+i],q-((i-x)/u)**2);
        }
      }
    }
  }
  for(const [x,y,z,r] of [[46,16,28,17],[26,15,26,12],[32,24,31,11],[57,21,26,12],[45,29,26,12],[65,14,34,11],[16,13,29,8],[76,12,33,6]]){
    mass(x,y,z,r,.85);
    for(let j=0;j<29;j++){
      const a=j*2.39,dy=R()-.36,sz=r*(.233+R()*.36),q=(1-dy*dy)**.5;
      mass(x+1.138*q*r*Math.cos(a),y+r*dy,z+.956*r*q*Math.sin(a),sz);
    }
  }
  for(let i=0;i<n;i++){
    if(!src[i])continue;
    const x=i%w,y=Math.floor(i/w)%h,z=Math.floor(i/(w*h));
    const warp=.44*value(x*.23,y*.23,z*.23)+.26*value(x*.49,y*.49,z*.49)+.14*noise[i&32767];
    src[i]=smooth(0,.64,src[i]+warp-.039)*smooth(0,5,Math.min(x,w-1-x,y,h-1-y,z,d-1-z));
  }
  for(let i=0;i<n;i++){
    const x=i%w,y=Math.floor(i/w)%h,z=Math.floor(i/(w*h));
    let shadow=0;
    for(let k=1;k<22;k++){
      const xx=x-(k>>1),yy=y+k,zz=z-Math.floor(.33*k);
      if(xx<0||yy>=h||zz<0)break;
      shadow+=src[xx+w*(yy+h*zz)];
    }
    rgba[i*2]=src[i]*255;
    rgba[i*2+1]=255*(.68*Math.exp(-.162*shadow)+.32*smooth(8,35,y));
  }
  const tex=new T.Data3DTexture(rgba,w,h,d);
  tex.format=T.RGFormat;tex.type=T.UnsignedByteType;
  tex.minFilter=tex.magFilter=T.LinearFilter;tex.unpackAlignment=1;tex.needsUpdate=true;
  return tex;
}
function makeBanks(){
  if(!renderer.capabilities.isWebGL2)return;
  const box=new T.BoxGeometry(2,2,2);
  const mat=new T.ShaderMaterial({
    uniforms:{wx:climate,field:{value:cloudVolume()},res:screenSize,detail:{value:1}},
    side:T.BackSide,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 origin,edge;
      varying float dist;
      void main(){
        edge=position;
        origin=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
        vec4 view=modelViewMatrix*vec4(position,1.);
        dist=length(view.xyz);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      precision highp sampler3D;
      uniform sampler3D field;
      uniform vec4 wx;
      uniform vec2 res;
      uniform float detail;
      varying vec3 origin,edge;
      varying float dist;
      void main(){
        vec3 dir=edge-origin;
        vec3 inv=sign(dir)/max(abs(dir),vec3(.00001));
        vec3 nearPlane=min((-1.-origin)*inv,(1.-origin)*inv);
        float entry=clamp(max(nearPlane.x,max(nearPlane.y,nearPlane.z)),0.,1.);
        float l=(1.-entry)*length(dir);
        if(l<.031)discard;
        float count=mix(8.,15.,detail);
        vec3 p=.5+.5*(origin+dir*entry);
        vec3 stepDir=dir*(1.-entry)*.5/count;
        p+=stepDir*.36;
        float energy=0.,mass=0.;
        for(int i=0;i<15;i++){
          if(float(i)>=count||mass>.98)break;
          vec2 sampleData=texture(field,p).rg;
          float opacity=min(1.,sampleData.r*l*4.55/count)*(1.-mass);
          energy+=opacity*sampleData.g;
          mass+=opacity;
          p+=stepDir;
        }
        if(mass<.015)discard;
        float value=clamp(energy/mass,0.,1.);
        vec3 shade=mix(vec3(.472,.426,.632),vec3(.375,.191,.421),wx.x);
        vec3 lit=mix(vec3(1.,.977,.853),vec3(1.,.657,.305),wx.x);
        vec3 mid=mix(vec3(.983,.69,.559),vec3(.929,.312,.243),wx.x);
        shade=mix(shade,vec3(.043,.078,.19),wx.y);
        mid=mix(mid,vec3(.204,.293,.491),wx.y);
        lit=mix(lit,vec3(.437,.714,.908),wx.y);
        lit=mix(lit,vec3(.49,.539,.703),wx.z);
        vec3 c=mix(shade,mid,smoothstep(.11,.614,value));
        c=mix(c,lit,smoothstep(.43,.927,value));
        c+=.234*wx.w*vec3(.69,.81,1.);
        float off=length((gl_FragCoord.xy/res-.5)*vec2(res.x/res.y,1.));
        float close=smoothstep(35.,196.,dist*entry);
        float alpha=mix(.274,.884,close)*mix(.44,1.,smoothstep(.063,.294,off));
        gl_FragColor=vec4(c,alpha*mass);
      }`
  });
  const coords=[
    [-368,119,-36,142,44,76], [346,147,45,167,57,94],[163,304,-498,242,81,101],
    [78,123,574,171,48,97],[-359,75,373,113,33,79],[447,54,-366,187,61,98],
    [-413,-38,-337,196,62,98],[293,-71,206,146,32,76],[-167,-51,247,94,28,72],
    [32,36,-25,119,32,66],[46,166,233,89,34,69],[-615,63,-49,159,76,106],
    [590,161,411,167,61,79],[-188,294,392,251,79,144]
  ];
  for(const [i,c] of coords.entries()){
    const [x,y,z,a,b,h]=c,m=new T.Mesh(box,mat);m.scale.set(a,b,h);
    m.position.set(x,y,z);m.rotation.y=Math.sin(i*18)*.859;
    m.renderOrder=-7;arena.add(m);banks.push({m,x,y,z});
  }
}
function driftClouds(t){
  if(!banks.length)return;
  banks[0].m.material.uniforms.detail.value=ratio<.756?0:1;
  for(const [i,bank] of banks.entries()){
    const {m,x,y,z}=bank;
    m.position.set(x+41*Math.sin(t*.047+i),y+7*Math.sin(t*.085+i),z+23*Math.cos(t*.052+i));
  }
}

const planes=[],models=[],parts=[],pursueTrails=[];
let fleet,coverFleet,coverFoes=[],picked=0,trialEnd=0,trialTime=-10,trialCount=0,tickNext=0;
function makeCover(){
  for(let i=0;i<3;i++){
    planes.push(aircraft(i,poster));models.push(banditModel(i));
  }
  models.push(banditModel(3));
  ocean(poster,-54);
  harborBackdrop();
  coverFleet=flagship(poster);
  coverFleet.root.scale.setScalar(.066);coverFleet.root.rotation.y=-.235;coverFleet.root.position.set(15.13,11.87,-51.47);
  for(const [i,x,y,z,scale,yaw,bank] of [[0,.42,6.07,-31,.266,2.54,-.265],[1,23.739,4.059,-36,.326,2.24,.302],[2,-1.063,-7.25,-20,.264,2.54,.253]]){
    const f=models[i].clone();poster.add(f);f.position.set(x,y,z);f.scale.setScalar(scale);
    f.rotation.set(-.109,yaw,bank,'YXZ');coverFoes.push({f,x,y,bank});
  }
  const bands=new Art();
  for(let j=0;j<42;j++){
    const s=j%2?1:-1,px=range(12.6,23)*s,py=range(-11,11);
    bands.face([[px,py,-21],[px+range(3,9)*s,py+range(-.31,.91),-21],[px+3*s,py+.182,-21]],j%3?ivory:lemon,1);
  }
  bands.make(poster,null);select(0);
}
function select(delta){
  picked=mod(picked+delta,3);
  for(const a of planes){repairPlane(a);poster.add(a.root);a.root.visible=a.id===picked;a.root.scale.setScalar(a.id===2?.802:.884)}
  fitGuns(planes[picked]);
  $('idx').textContent='0'+(picked+1)+' / 03';$('planeName').textContent=hangar[picked].name.toUpperCase();
  $('weapon').textContent='// '+hangar[picked].gun.toUpperCase();
  $('category').textContent=['FIGHTER','INTERCEPTOR','HEAVY'][picked];
  $('model').style.setProperty('--color',tint(hangar[picked].paint));
  trialEnd=trialCount=tickNext=0;trialTime=-10;
}
function demo(){
  if(state!=='title')return;
  sound.unlock();trialCount=0;tickNext=0;trialEnd=performance.now()/1000+.54;
}
function cover(t){
  const a=planes[picked],f=W/H;
  camera.near=.32;
  camera.fov=portrait?clamp(2*Math.atan(.464/f)*180/PI,50,105):clamp(2*Math.atan(.559/f)*180/PI,24,47);
  camera.position.set(0,2.924,portrait?12.814:13.604);
  camera.rotation.set(-.116,0,.044,'YXZ');camera.updateProjectionMatrix();
  const firing=t<trialEnd||keys.has('Space');
  if(firing&&t>=tickNext){
    trialTime=t;tickNext=t+a.kit.shot;trialCount++;
    sound.fire(a.kit.kit,trialCount%2?-1:1,true,.863);
    if(picked===1&&trialCount===1)sound.play('spinup');
  }
  $('fire').classList.toggle('active',firing);
  if(a.pods)for(let i=0;i<4;i++)a.pods[i].visible=special===i;
  a.root.scale.setScalar((a.id===2?.679:.746)*(portrait?mix(1,.783,smooth(.63,1,f)):1));
  a.root.position.set(portrait?.18:3.447,(portrait?-.491-.141/f+.633*smooth(.642,1,f):1.217)+.077*Math.sin(t*2.07),portrait?-.269:0);
  a.root.rotation.set(.118,2.317+.06*Math.sin(t*.575),.088+.049*Math.sin(t*1.535),'YXZ');
  a.head.rotation.y=.582+.087*Math.sin(t*1.113);a.head.rotation.z=.054*Math.sin(t*2);
  posePlane(a,t,true,t-trialTime,trialCount);
  coverFleet.root.position.y=(portrait?9.13:Math.min(9.05,29.67/f-7.53))+.259*Math.cos(t*1.217);
  coverFleet.root.position.x=10.863+1.05*Math.sin(t*.301);
  for(const o of coverFleet.props)o.rotation.z=t*13;
  for(const [j,o] of coverFoes.entries()){
    o.f.position.x=o.x+Math.sin(t*.61+j)*.847;o.f.position.y=o.y+.334*Math.sin(t*1.77+j);
    o.f.rotation.z=o.bank+.18*Math.sin(t*1.326+j);
  }
  render(t);
}
function render(t){
  skyCycle(t);
  sky.material.uniforms.sortie.value=arena.visible?1:0;
  sky.position.copy(camera.position);clockUniform.value=t;
  for(const o of moving)if(o.parent.visible)o.fn(o.obj,t);
  renderer.render(scene,camera);
}

let camFov=60,lead=0;
function follow(dt,snap=false){
  const p=player;
  camera.near=portrait?21.09:14.28;
  if(cinema>0||state==='win'&&op===0)finaleShot();
  else if(p.recover)wreckCamera(p);
  else{
    const t=snap?1:damp(6.27,dt);
    lead=mix(lead,p.steer,t);
    camFov=mix(camFov,(portrait?68:58)+(p.boost?7:0)+(p.rollAge?3.25:0),t);
    const extra=state==='launch'?smooth(0,2.6,countdown):p.recover?.451:0;
    const dist=portrait?28.65:18.92;
    camera.position.copy(p.p).addScaledVector(p.f,-dist-5*extra)
      .addScaledVector(p.up,(portrait?8.37:5.833)+4*extra).addScaledVector(p.r,-lead*.825);
    camera.up.copy(p.up).applyAxisAngle(p.f,p.bank*-.096+.015*Math.sin(clock*69)*quake);
    camera.lookAt(p.p.clone().addScaledVector(p.f,143).addScaledVector(p.r,lead*1.87));
    camera.fov=camFov;
    if(p.shotAge<.09){const kick=Math.exp(-28*p.shotAge);
      camera.position.addScaledVector(p.f,-kick*(p.plane.id===2?.214:.091));camera.rotateX(.0023*kick);
    }
    if(p.kick)camera.position.addScaledVector(p.f,-p.kick*1.18);
    if(quake)camera.position.addScaledVector(p.r,quake*1.138*Math.sin(clock*128)).addScaledVector(p.up,quake*Math.cos(clock*131));
  }
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
}
function drawFlight(dt,snap=false){
  const t=state==='launch'?2.637-countdown:clock+2.637,p=player,plane=p.plane;
  const hero=plane.root;
  hero.visible=!cinema&&!p.recover&&(state!=='win'||op!==0)&&(state!=='lost'||!!sortie.failed);
  hero.position.copy(p.p).addScaledVector(p.up,Math.sin(t*4.6)*.087);
  hero.quaternion.copy(basis(p.r,p.up,p.f));hero.rotateZ(p.bank+p.spin);
  hero.rotateX(.035+.018*Math.cos(t*4.641));
  wingmanDrone.visible=!!p.wingmanUntil&&p.wingmanUntil>clock&&!p.recover;
  if(wingmanDrone.visible){
    wingmanDrone.position.copy(p.p).addScaledVector(p.r,14).addScaledVector(p.up,3+Math.sin(t*3.1)*1.6);
    wingmanDrone.quaternion.copy(basis(p.r,p.up,p.f));wingmanDrone.rotateZ(p.bank+p.spin);
  }
  plane.head.rotation.y=-.493*p.steer;plane.head.rotation.z=-.16*p.bank;
  posePlane(plane,t,p.boost,p.shotAge,p.n,p.load);
  if(plane.pods)for(let i=0;i<4;i++)plane.pods[i].visible=special===i;
  for(const e of targets){
    if(e.health<=0)continue;
    const m=e.body;
    if(e.type==='fighter'){
      m.position.copy(e.p);m.rotation.set(e.pitch,-e.yaw,e.bank+e.roll+.164*e.hurt*Math.sin(t*104),'YXZ');
      const turret=m.getObjectByName('turret');
      if(turret)turret.rotation.y=e.yaw-bearing((e.raider?sortie.cargo.p:p.p).clone().sub(e.p));
    }else if(e.type==='mine'){
      m.position.copy(e.p);m.rotation.set(0,t*.543+e.index,t*.323);
    }else if(e.type==='turret')m.rotation.y=Math.atan2(p.p.x-e.p.x,p.p.z-e.p.z);
    else if(e.type==='core')m.rotation.y=t*1.39;
  }
  if(fleet.root.visible)for(const r of fleet.props)r.rotation.z=t*14.63;
  follow(dt,snap);drawEffects();render(t);paintHUD();
}

const $=id=>document.getElementById(id),overlay=$('fx'),ctx=overlay.getContext('2d');
const black='#161625',creamUI='#fff0ce',gold='#ffbf24',red='#f63d17',mint='#58f2d1',white='#fff9e9';
let W,H,u,portrait,pixel,ratio;
let coarse=matchMedia('(pointer:coarse)').matches;
function logo(){
  const g=$('logo').getContext('2d'),rng=seeded(75914);
  const poly=(fill,...verts)=>{
    g.beginPath();for(const [x,y] of verts)g.lineTo(x,y);g.closePath();g.fillStyle=fill;g.fill();
  };
  g.translate(720,412);g.rotate(-.096);g.transform(1,0,-.174,1,0,0);g.translate(-720,-412);
  const shape=(color,scale,dy)=>{
    g.save();g.translate(720,412+dy);g.scale(scale,scale);g.translate(-720,-412);
    poly(color,[70,335],[224,335],[2,56],[353,122],[376,57],[679,57],[748,5],[856,48],[1132,43],[1112,127],[1416,72],[1208,337],[1398,337],[1340,402],[1362,646],[1098,729],[813,710],[706,807],[611,706],[51,738],[74,645],[8,622],[97,541]);
    g.restore();
  };
  shape(creamUI,1.01,0);shape(black,.986,3);shape(red,.955,3);shape(black,.918,0);
  for(const s of [-1,1]){
    g.save();g.translate(720,0);g.scale(s,1);
    for(let j=0;j<3;j++){
      const x=603-j*68,y=122+j*81;
      poly(j===0?gold:j===1?'#ff8617':red,[312,y+31],[x,y],[x-42,y+65],[317,y+78]);
    }
    poly(black,[287,98],[409,75],[333,346],[231,350]);g.restore();
  }
  function stamp(label,x,y,w,h,fill,shade){
    const source=document.createElement('canvas');source.width=1440;source.height=824;
    const p=source.getContext('2d');
    p.font='400px Russo';const m=p.measureText(label);
    const sx=w/m.width,sy=h/m.actualBoundingBoxAscent;
    for(const q of [g,p]){
      q.save();q.translate(x,y);q.scale(sx,sy);q.font='400px Russo';q.lineJoin='round';
      if(q===g){
        q.strokeStyle=black;q.lineWidth=54;q.fillStyle=black;
        for(let a=0;a<=34;a+=5){q.strokeText(label,0,a);q.fillText(label,0,a)}
        q.fillStyle=shade;q.fillText(label,0,12);
      }else{
        q.fillStyle=fill;q.strokeStyle=fill;q.lineWidth=4.5;q.strokeText(label,0,0);q.fillText(label,0,0);
      }
      q.restore();
    }
    p.globalCompositeOperation='source-atop';p.fillStyle='rgba(160,41,17,.154)';
    p.beginPath();p.moveTo(0,y-h*.25);p.lineTo(1440,y-h*.588);p.lineTo(1440,y+5);p.lineTo(0,y+5);p.fill();
    for(let i=0;i<2900;i++){
      const px=x+w*rng(),py=y-h*rng(),l=1+Math.pow(rng(),5)*14;
      p.fillStyle=rng()<.27?black:'rgba(143,54,22,.36)';
      p.beginPath();p.moveTo(px,py);p.lineTo(px+l,py-l*.32);p.lineTo(px+l*.538,py+1+l*.23);p.fill();
    }
    for(let i=0;i<15;i++){
      const px=x+w*rng(),py=y-h*rng();
      p.fillStyle=black;p.beginPath();p.moveTo(px,py);p.lineTo(px+20+rng()*86,py-14);p.lineTo(px+8,py+3);p.fill();
    }
    g.drawImage(source,0,0);
  }
  stamp('SKYFIRE',229,373,982,275,creamUI,'#d6a775');
  stamp('METAL STORM',94,644,1241,251,gold,'#de4d0b');
  for(const s of [-1,1]){
    g.save();g.translate(718,681);g.scale(s,1);
    for(let i=0;i<2;i++)for(let j=0;j<9;j++)if((j+i)%2===0)g.fillStyle=creamUI,g.fillRect(114+j*25,i*24,25,24);
    poly(red,[24,0],[100,0],[51,52]);g.restore();
  }
  poly(creamUI,[667,680],[763,680],[756,723],[737,730],[733,758],[693,758],[694,728],[671,719]);
  poly(mint,[635,733],[663,733],[656,751],[628,751]);poly(mint,[777,733],[805,733],[812,751],[784,751]);
  poly(black,[676,693],[707,704],[703,714],[682,711]);poly(black,[749,693],[718,704],[720,714],[744,711]);
  g.fillStyle=black;g.fillRect(704,739,5,24);g.fillRect(718,739,5,24);
}
function resolution(){
  renderer.setPixelRatio(ratio);renderer.setSize(W,H,false);renderer.getDrawingBufferSize(screenSize.value);
  inkScale.value=ratio*clamp(H/790,.79,1.78);
}
function resize(){
  W=innerWidth;H=innerHeight;pixel=Math.min(devicePixelRatio||1,2);
  portrait=W<=H;u=portrait?Math.min(W/717,H/1024):Math.min(W/1366,H/768);
  overlay.width=W*pixel;overlay.height=H*pixel;ctx.setTransform(pixel,0,0,pixel,0,0);
  ratio=Math.min(pixel,qualityCap(),Math.sqrt(2650000/(W*H)));
  resolution();camera.aspect=W/H;camera.updateProjectionMatrix();
}

function shape(points,fill,stroke=0,w=2){
  ctx.beginPath();for(const [x,y] of points)ctx.lineTo(x,y);ctx.closePath();
  if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=w;ctx.stroke()}
}
function tag(x,y,w,h,c,slant=7,line=0){shape([[x+slant,y],[x+w,y],[x+w-slant,y+h],[x,y+h]],c,line?black:null,line)}
function disc(x,y,r,fill,stroke,width=2){
  ctx.beginPath();ctx.arc(x,y,r,0,TAU);if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
}
function word(txt,x,y,size,color=creamUI,align='center',stroke=0,skew=true){
  ctx.save();ctx.translate(x,y);if(skew)ctx.transform(1,0,-.147,1,0,0);
  ctx.textAlign=align;ctx.textBaseline='middle';ctx.font=size+'px Russo, sans-serif';
  if(stroke){ctx.strokeStyle=black;ctx.lineWidth=stroke;ctx.strokeText(txt,0,0)}
  ctx.fillStyle=color;ctx.fillText(txt,0,0);ctx.restore();
}
function block(x,y,draw,s=u){
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);draw();ctx.restore();
}
function planeIcon(x,y,s,c){
  block(x,y,()=>shape([[0,-15],[3,-11],[3,-4],[15,2],[15,5],[3,3],[2,10],[6,13],[6,15],[0,14],[-6,15],[-6,13],[-2,10],[-3,3],[-15,5],[-15,2],[-3,-4],[-3,-11]],c),s);
}
function gauge(x,y,n,span,value,color){
  for(let i=0;i<n;i++){
    const gap=span/n;
    tag(x+i*gap,y,gap+.892,14,'#5a4750',3);
    if(value>i/n)tag(x+i*gap,y,3+(gap-2.108)*clamp(value*n-i),14,color,3);
  }
}
function plate(x,y,w,h,tone='#73687c',d=8){
  const c=ctx.createLinearGradient(0,y,0,y+h);
  c.addColorStop(0,'#302a3b');c.addColorStop(.52,'#201d2d');c.addColorStop(.53,'#19182a');c.addColorStop(1,'#111324');
  tag(x+1,y+3,w,h,'#14132491',d,3);
  tag(x,y,w,h,c,d,2.8);
  shape([[x+d,y+1],[x+w-1,y+1],[x+w-2,y+2.8],[x+d,y+2.8]],tone);
  shape([[x+1,y+h-3],[x+w-d-1,y+h-3],[x+w-d-2,y+h-1],[x+.5,y+h-1]],'#090918');
}
function healthUI(){
  const p=player,frac=p.hp/p.kit.armor;
  plate(0,0,269,48,'#8a8392',10);
  tag(4,3,52,42,frac<.29?red:gold,8);
  planeIcon(30,24,.922,black);
  gauge(63,17,11,147,frac,frac<.29?red:mint);
  word(p.hp,235,25,21);
  tag(2,51,159,26,'#131324f1',6,1.5);
  word('RESERVE',15,65,12,'#fdda99','left',0,false);
  for(let i=0;i<rules.lives-1;i++)planeIcon(105+i*31,64,.562,i<p.lives-1?gold:'#725460');
  tag(161,51,99,26,'#131324f1',6,1.5);
  word('FOES',175,65,12,'#ff9867','left',0,false);
  word(String(airborne()).padStart(2,'0'),237,65,16,white);
}
function mapUI(){
  const p=player,r=79,ring=ctx.createRadialGradient(0,0,1,0,0,r);
  ring.addColorStop(0,'#14515b');ring.addColorStop(.88,'#0e202f');ring.addColorStop(1,'#060e1b');
  disc(1,3,83,'#10142291',black,4.4);
  disc(0,0,r+1,ring,'#796674',3);
  disc(0,0,r-1,null,creamUI,1.67);
  for(let i=0;i<60;i++){
    ctx.rotate(PI/30);ctx.fillStyle=i%5===4?creamUI:'#a9baba';
    ctx.fillRect(-.7,-76,i%5===4?2.2:1.3,i%15===14?10:i%5===4?6:2.7);
  }
  for(let i=1;i<=3;i++)disc(0,0,i*22,null,'#82e6de55',.99);
  ctx.fillStyle='#6cc7c151';ctx.fillRect(-66,-.5,132,1);ctx.fillRect(-.5,-66,1,132);
  ctx.save();
  ctx.beginPath();ctx.arc(0,0,66,0,TAU);ctx.clip();
  const scan=ctx.createConicGradient(clock*2.1,0,0);
  scan.addColorStop(0,'#49f7cf00');scan.addColorStop(.822,'#49f7cf00');scan.addColorStop(.997,'#49f7cf41');scan.addColorStop(1,'#87ffea84');
  ctx.fillStyle=scan;ctx.fillRect(-66,-66,132,132);ctx.restore();
  shape([[0,0],[-38,-55],[0,-66],[38,-55]],'#9bfdda23');
  shape([[-6,-83],[6,-83],[0,-73]],gold,black,1.5);
  for(const e of targets){
    if(!e.health||e.type==='mine')continue;
    const delta=e.p.clone().sub(p.p);
    const x=delta.dot(p.r),y=-delta.dot(forward(p.yaw,0)),k=67/Math.max(552,Math.hypot(x,y));
    const c=e.raider?red:e===marker?gold:(e.ai?.color||red);
    if(e.ai){
      ctx.save();ctx.translate(x*k,y*k);ctx.rotate(e.yaw-p.yaw);
      if(e.charge||e.run)disc(0,0,9+Math.sin(clock*16),null,red,2.3);
      shape([[0,-7],[5,5],[0,3],[-5,5]],c,black,1.126);ctx.restore();
    }else disc(x*k,y*k,e===marker?6.06:4.19,c,black,1.061);
  }
  if(op===1||op===2){
    const point=op===1?sortie.gates[sortie.passed]:sortie.cargo;
    if(point){
      const d=point.p.clone().sub(p.p),k=67/Math.max(552,Math.hypot(d.x,d.z));
      const x=d.dot(p.r)*k,y=-d.dot(forward(p.yaw,0))*k;
      if(op===1)disc(x,y,7,null,gold,3);
      else shape([[x-7,y],[x,y-6],[x+7,y],[x,y+6]],'#64e6ff',black,1.4);
    }
  }
  planeIcon(0,0,.601,mint);
}
function weaponsUI(){
  const p=player;
  plate(0,0,281,37);plate(0,43,281,38,specials[special].color);
  const gun=upgrades[0][p.load.gun],ammo=upgrades[1][p.load.ammo];
  word(p.jam?'COOL':gun?.short||'GUNS',16,21,15,p.jam?red:gun?.color||creamUI,'left');
  if(ammo){
    tag(207,4,70,32,'#453549');
    word(ammo.short,243,20,15,ammo.color);
    if(p.load.ammo===1)for(let i=0;i<4;i++)tag(219+11*i,29,9,4,i<=p.n%4?ammo.color:'#674539',1);
  }
  gauge(72,13,14,ammo?124:182,p.heat/100,p.heat>72?red:gold);
  const def=specials[special];
  tag(9,48,31,26,def.color,5);word(flightMouse.active?'RMB':coarse?String(special+1):'X',25,62,flightMouse.active?10.5:15,black);
  word(def.name,45,63,16,def.color,'left');
  const k=p.rocketCD;
  tag(122,49,77,25,k?'#523f47':def.color,5);
  if(k){
    tag(122,49,5+72*(1-k/def.wait),25,'#c54c25',5);
    word(k.toFixed(1)+'s',160,63,14);
  }else word('READY',160,63,14,black);
  for(let i=0;i<4;i++){
    const x=204+i*16;
    tag(x,69,14,5,p.cooldowns[i]?'#725460':specials[i].color,1);
    if(i===special)word(String(i+1),x+7,58,15,def.color,'center',0,false);
    else word(String(i+1),x+7,58,12,creamUI,'center',0,false);
  }
}
function missionUI(){
  if(op){
    const race=op===1,escort=op===2,c=escort?'#71e6ff':race?gold:'#ff8153',cargo=sortie.cargo;
    const shield=sortie.leader?.shielded;
    const name=race?'GATES '+sortie.passed+' / 12':escort?'CARGO '+Math.floor(100*cargo.hp/cargo.max)+'%':shield?'ESCORTS LEFT':table[stage][0];
    const remaining=race?sortie.timer:escort?Math.max(0,legLength*(3-stage)-stageAge):0;
    const fill=race?sortie.passed/12:escort?cargo.hp/cargo.max:sortie.leader.health/sortie.leader.max;
    plate(-202,0,404,48,c,10);
    tag(-198,4,58,40,c,8);
    word('0'+(1+stage),-169,26,21,black);
    word(name,-24,26,21);
    word(race||escort?duration(Math.ceil(remaining)):shield?targets.filter(t=>t.jammer&&t.health).length:Math.ceil(fill*100)+'%',139,26,22,race&&remaining<10?'#ff5332':c);
    tag(-205,47,394,15,black,4);
    if(fill>0)tag(-200,49,4+380*fill,9,shield?'#54edff':!race&&fill<.3?red:c,3);
    return;
  }
  const total=table[stage][2],left=targets.filter(e=>e.obj&&e.health>0).length;
  const count=sortie.pending;
  const name=table[stage][0];
  const c=stage>=2?red:gold;
  plate(-202,0,404,48,c,10);
  tag(-198,4,58,40,c,8);
  word('0'+(1+stage),-169,26,21,stage>=2?creamUI:black);
  word(name,-13,26,stage===2?20:21);
  if(stage<3)word((total-left-count)+' / '+total,150,26,18,gold);
  else word('CORE',149,26,16,gold);
  if(stage<2){
    const w=344/total;
    tag(-181,48,354,9,black,3);
    for(let j=0;j<total;j++)tag(-176+j*w,49,w-3,5,j<total-left-count?gold:'#64505b',1.4);
    if(stage===0){
      tag(-71,58,142,24,'#161625ea',5);
      word('WAVE   '+sortie.wave+' / 3',0,71,14,gold);
    }
  }
  if(stage>1){
    const mounts=targets.filter(e=>e.type===(stage===2?'engine':'core'));
    const fraction=mounts.reduce((s,e)=>s+e.health,0)/mounts.reduce((s,e)=>s+e.max,0);
    tag(-205,47,394,17,black,4);if(fraction>0)tag(-200,49,4+380*fraction,10,red,3);
  }
}
function speedUI(){
  const p=player;
  const v=String(Math.round(p.speed*3.6));
  word(v,0,-35,51,white,'left',7);
  word('KM/H',115,-25,17,white,'left',4.5);
  for(let i=0;i<3;i++){
    const x=i*15+125;
    shape([[x,-62],[x+9,-62],[x+17,-52],[x+9,-42],[x,-42],[x+8,-52]],p.boost?'#7efff3':i*88<p.speed*3.6?gold:'#5a4455',black,2.9);
  }
  plate(0,0,235,33,'#69d8d2',6);word('BOOST',16,17,14,creamUI,'left');gauge(78,9,10,138,p.charge/100,p.empty?red:mint);
}
function navLabel(body,text,color){
  if(!body)return;
  const d=body.p.clone().sub(player.p),dist=d.length();
  if(dist<25)return;
  const q=body.p.clone().project(camera);
  const x=W*(q.x+1)/2,y=H*(1-q.y)/2;
  if(q.z>1||q.z<0||x<35*u||x>W-35*u||y<96*u||y>H-65*u){
    const dx=d.dot(player.r),dy=-d.dot(player.up);
    const a=d.dot(player.f)<0&&Math.abs(dx)<Math.abs(dy)?(dx<0?PI:0):Math.atan2(dy,dx);
    const radius=Math.min(W*.36/(Math.abs(Math.cos(a))+.001),H*.27/(Math.abs(Math.sin(a))+.001));
    block(W*.5+radius*Math.cos(a),H*.5+radius*Math.sin(a),()=>{
      ctx.save();ctx.rotate(a);shape([[-13,-15],[16,0],[-13,15],[-6,0]],color,black,3);ctx.restore();
      word(text,0,28,14,color,'center',3.8);
    });
  }else{
    const range=clamp((op===1?51:31)*H/(dist+18)/u,44,168);
    block(x,Math.max(H*.232,y-range*u),()=>{
      tag(-75,-13,150,26,black,5);word(text+'   '+Math.round(dist)+' m',0,1,14,color);
    });
  }
}
function lockUI(){
  const p=player;
  const marked=aiming||(op!==1?marker:null);
  if(op===1)navLabel(sortie.gates[sortie.passed],'GATE '+(sortie.passed+1),gold);
  if(op===2)navLabel(sortie.cargo,'CARGO','#72edff');
  if(p.cover?.active){
    const q=p.cover.center.clone().project(camera),x=W*(q.x+1)*.5,y=H*(1-q.y)*.5;
    block(x,y-42*u,()=>{
      plate(-52,-17,104,26);
      word(p.cover.volatile?'FUEL TANK':'RADAR',0,-4,13,gold);
      tag(-48,10,96,5,black);tag(-48,10,96*p.cover.hp/p.cover.armor,5,red);
    });
  }
  const q=p.p.clone().addScaledVector(p.f,164).project(camera);
  const aimX=(q.x+1)*W/2,aimY=(1-q.y)*H/2;
  block(aimX,aimY,()=>{
    const hue=impactTime?gold:white;
    disc(0,0,16,null,'#10162cc4',3.9);disc(0,0,16,null,hue,1.59);disc(0,0,2.04,hue,black,1);
    if(p.focus)for(let i=0;i<4;i++){
      const a=i*PI/2+.48;
      ctx.beginPath();ctx.arc(0,0,21,a,a+.59);ctx.strokeStyle=black;ctx.lineWidth=3.47;ctx.stroke();
      ctx.strokeStyle=mint;ctx.lineWidth=1.75;ctx.stroke();
    }
    for(let i=0;i<4;i++){
      ctx.rotate(PI/2);ctx.fillStyle=black;ctx.fillRect(13,-2,15,4);
      ctx.fillStyle=hue;ctx.fillRect(14,-1,13,2);
      if(impactTime){ctx.save();ctx.rotate(.785);ctx.fillStyle=red;ctx.fillRect(8,-2,14,4);ctx.restore()}
    }
  });
  for(const e of targets){
    if(!e.health)continue;
    const active=e===marked,mine=e.type==='mine';
    if(!active&&mine&&e.dist>188)continue;
    const point=e.p.clone().project(camera),x=(point.x+1)*W*.5,y=(1-point.y)*H*.5;
    const behind=point.z>1||point.z<0;
    if(behind||x<26*u||x>W-26*u||y<72*u||y>H-44*u){
      if(e!==marker)continue;
      const delta=e.p.clone().sub(p.p),dx=delta.dot(p.r),dy=-delta.dot(p.up);
      let rot=Math.atan2(dy,dx);
      if(behind&&Math.abs(dx)<Math.abs(dy))rot=dx<0?PI:0;
      const reach=Math.min(W*(portrait?.394:.381)/(Math.abs(Math.cos(rot))+.0001),H*.303/(Math.abs(Math.sin(rot))+.0001));
      block(W/2+reach*Math.cos(rot),H/2+reach*Math.sin(rot),()=>{
        ctx.save();ctx.rotate(rot);shape([[-15,-17],[16,0],[-15,17],[-5,0]],gold,black,3.335);ctx.restore();
        word((e.raider?'BOMBER  ':e.jammer?'ESCORT  ':'')+Math.round(e.dist)+' m',0,29,14,creamUI,'center',4);
      });
      continue;
    }
    if(e.raider||e.jammer||e.leader&&!e.shielded){
      block(x,y,()=>{const k=clamp(7210/e.dist,35,106);shape([[-8-k,0],[-k,-9],[8-k,0],[-k,9]],e.leader?gold:e.jammer?'#63f4ff':red,black,2.3)});
    }
    if((e.charge||e.run)&&e.ai){
      const dangerR=(39+Math.sin(clock*16)*4)*u;
      disc(x,y,dangerR,null,black,4.25*u);disc(x,y,dangerR,null,red,2.5*u);
    }
    if(e.wind>0&&(e.type!=='fighter'||e.role===1)){
      const radius=clamp(16+e.wind*36,16,44)*u;
      disc(x,y,radius,null,black,4*u);disc(x,y,radius,null,red,2.35*u);
      disc(x,y,(2+Math.abs(Math.cos(e.wind*22))*3)*u,white);
    }
    if(!active){
      if(e.hidden||e.dist>633||mine&&e.dist>128)continue;
      const k=clamp(8525/e.dist,16,54)*u;
      block(x,y-k,()=>{
        if(mine){word('!',0,0,21,red,'center',3.69);return}
        shape([[-7,-4],[0,0],[7,-4],[0,6]],e.obj?red:creamUI,black,1.982);
      });continue;
    }
    const color=e.hurt?white:aiming?gold:'#ff572b';
    const r=clamp((e.r+2.6)*H/(Math.max(1,e.dist+19)*u*2*Math.tan(camera.fov*PI/360)),21,79);
    block(x,y,()=>{
      for(let i=0;i<4;i++){
        ctx.rotate(PI*.5);ctx.beginPath();ctx.moveTo(.62*r,r);ctx.lineTo(r,r);ctx.lineTo(r,.56*r);
        ctx.strokeStyle=black;ctx.lineWidth=5.111;ctx.stroke();
        ctx.strokeStyle=color;ctx.lineWidth=2.711;ctx.stroke();
      }
      const label=e.ai?.tag||({fighter:'BANDIT',mine:'MINE',turret:'FLAK',engine:'ENGINE',core:'CORE'})[e.type];
      const tipH=H*(portrait?(coarse?.261:.225):.173);
      const underTip=Math.abs(x-W*.5)<239*u&&y-u*(r+21)<tipH+27*u;
      if(y>127*u){
        const ly=underTip?r+19:-r-21,txt=label+'   '+Math.round(e.dist)+' m';
        ctx.font='14px Russo';const wid=ctx.measureText(txt).width+23;
        tag(-wid*.5,ly-11,wid,22,'#171629eb',5,1.35);
        word(txt,0,ly+1,14,white);
        tag(-wid*.5-3,ly-12,5,23,color,3,1.21);
      }
      tag(-32,-r-7,64,5.69,black,2,1);
      tag(-31,-r-6,62*e.health/e.max,3.69,color,1);
    });
  }
}
function closingFire(){
  const p=player;
  let closest=.734;
  for(const b of rounds){
    if(!b.bad)continue;
    const delta=b.p.clone().sub(p.p),rel=b.v.clone().sub(p.v);
    const t=-delta.dot(rel)/Math.max(1,rel.lengthSq());
    if(t>.05&&t<closest&&delta.addScaledVector(rel,t).lengthSq()<19**2)closest=t;
  }
  return closest<.734;
}
function paintBuffHUD(){
  if(!player||state==='launch')return;
  const p=player,buffs=[];
  if(p.damageBuffUntil>clock){
    const gunLevel=Math.max(1,Math.round(((p.damageBuff||1)-1)/.25));
    buffs.push({name:'GUN Lv '+gunLevel,tag:'DMG',time:p.damageBuffUntil-clock,total:10,color:'#ff7048'});
  }
  if(p.aegis>0&&p.aegisUntil>clock)buffs.push({name:'AEGIS',tag:'SHD',time:p.aegisUntil-clock,total:12,color:'#67d7ff',value:Math.ceil(p.aegis)});
  if(p.wingmanUntil>clock)buffs.push({name:'WINGMAN',tag:'DRN',time:p.wingmanUntil-clock,total:12,color:'#72ffc3'});
  if(!buffs.length)return;
  const slot=111,width=buffs.length*slot,s=coarse?.82:.9;
  block(W*.5,H-(coarse?183:92)*u,()=>{
    buffs.forEach((buff,i)=>{
      const x=-width/2+i*slot;
      plate(x,-22,slot-5,45,'#556b7b',5);
      disc(x+14,-5,9,buff.color,black,1.4);
      word(buff.tag,x+14,-5,8,black,'center',.5);
      word(buff.name,x+27,-12,11,creamUI,'left',1.1);
      word((buff.value!==undefined?buff.value+'  /  ':'')+Math.max(0,buff.time).toFixed(1)+'s',x+27,1,10,gold,'left',.8);
      tag(x+7,13,slot-20,4,'#48495b',2);
      tag(x+7,13,(slot-20)*clamp(buff.time/buff.total),4,buff.color,2);
    });
  },u*s);
}
function paintCorridorProgress(){
  if(!corridorMovementActive)return;
  const progress=clamp(corridorState.progress);
  block(W*.5,H*.132,()=>{
    plate(-129,-15,258,30,'#67d7ff',6);
    word('TO BOSS  '+Math.round(progress*100)+'%',0,-4,13,creamUI,'center',1.2);
    tag(-112,7,224,4,'#46485a',2);tag(-112,7,224*progress,4,mint,2);
  },u*(coarse?.84:.92));
}
function paintHUD(){
  ctx.clearRect(0,0,W,H);ctx.lineJoin='round';
  if(state==='battle'||state==='launch')assistStatus();
  const p=player,pad=24*u;
  if(cinema){
    if(fleet.light&&!effectiveReducedEffects()){ctx.fillStyle='rgba(255,203,117,'+fleet.light*.61+')';ctx.fillRect(0,0,W,H)}
    ctx.fillStyle=black;ctx.fillRect(0,0,W,H*.086);ctx.fillRect(0,H*.914,W,H*.086);
    word('DREADJAW DOWN!',W/2,H*.815,48*u,gold,'center',9*u);return;
  }
  const edge=ctx.createRadialGradient(W*.5,H*.46,H*.31,W*.5,H*.46,Math.max(H*.76,W*.656));
  edge.addColorStop(0,'#17204400');edge.addColorStop(1,p.boost?'#0b214950':'#1c16472c');
  ctx.fillStyle=edge;ctx.fillRect(0,0,W,H);
  if(p.boost)for(let i=0;i<48;i++){
    const phase=mod(clock*1.615+i*.8161,1),a=i*2.399,d1=.54+.53*phase,d2=d1+.119+.117*phase;
    const x=Math.cos(a)*W*.573,y=Math.sin(a)*H*.651;
    shape([[W*.5+x*d1,H*.5+y*d1],[W*.5+x*d2-2*u*Math.sin(a),H*.5+y*d2],[W*.5+x*d2+2*u*Math.sin(a),H*.5+y*d2+2*u]],'#fffcddac');
  }
  if(redTime){
    const cx=W*(.5-.18*damageSide),v=ctx.createRadialGradient(cx,H*.51,H*.237,cx,H*.51,W*.68);
    v.addColorStop(0,'#ff401400');v.addColorStop(1,'rgba(255,42,9,'+redTime*1.717+')');
    ctx.fillStyle=v;ctx.fillRect(0,0,W,H);
  }
  if(!p.recover&&state!=='launch')lockUI();
  mouseIndicator();
  const small=portrait?.838:1;
  block(pad,pad,healthUI,u*small);
  block(W/2,portrait?pad+(coarse?172:82)*u:pad,missionUI,u*small);
  block(W-pad-(coarse?Math.max(60,82*u):0),pad,()=>{
    plate(-195,0,195,47);word('SCORE',-155,25,14,gold);word(String(score).padStart(6,'0'),-14,26,26,creamUI,'right');
    if(chain>1&&chainLife>0)word('×'+chain+' COMBO',-13,71,20,gold,'right',4);
  },u*small);
  if(coarse){
    block(pad,pad+79*u,weaponsUI,u*.783);
    block(W-pad-72*u,pad+Math.max(49+64*u,146*u),mapUI,u*.778);
  }else{
    block(pad,H-pad-77*u,weaponsUI,u*small);
    block(W-pad-79*u,H-pad-79*u,mapUI,u*small);
    block(pad,H-pad-121*u,speedUI,u*small);
  }
  if(state==='launch'||state==='paused'&&previous==='launch'){
    word(table[0][0],W*.5,H*.279,41*u,creamUI,'center',8*u);
    word(Math.ceil(countdown),W*.5,H*.402,109*u,gold,'center',12*u);
    word(table[0][1].toUpperCase(),W*.5,H*.532,18*u,creamUI,'center',4*u);
    word(rules.name+'    /    '+(rules.lock?rules.lock+'s PURSUIT':'FULL PURSUIT'),W*.5,H*.584,15*u,gold,'center',4*u);
    if(!coarse&&flightMouse.active)block(W*.5,H-49*u,()=>{
      tag(-204,-18,408,36,'#161625e8');
      word('MOUSE',-160,1,16,mint);word('Move to fly    /    Center to level out',39,1,15,creamUI);
    });
  }else if(p.recover){
    word(p.lives?'PLANE LOST':'SHOT DOWN',W*.5,H*.213,41*u,red,'center',7*u);
    word(p.cause.toUpperCase(),W*.5,H*.284,18*u,creamUI,'center',4*u);
    if(p.lives)word('REDEPLOYING',W*.5,H*.33,15*u,gold,'center',4*u);
  }else{
    const top=portrait?(coarse?.261:.225):.173;
    const dive=targets.find(e=>e.health&&(e.charge>0||e.run>0));
    const tail=targets.find(e=>e.health&&e.mode==='tail'&&e.dist<192&&e.dot<-.55&&e.wind>0);
    const obstacle=!p.focus&&!offCourse&&closestCover(p.p,p.p.clone().addScaledVector(p.f,.975*p.speed+6),2.3);
    if(obstacle&&!p.rollAge){
      block(W*.5,H*top,()=>{tag(-116,-17,232,34,red,8,3);word('COLLISION RISK',0,1,18,white)});
    }else if(dive&&!p.rollAge){
      const side=dive.dot<-.65?'BEHIND':dive.dot>.86?'AHEAD':dive.p.clone().sub(p.p).dot(p.r)>0?'RIGHT':'LEFT';
      block(W*.5,H*top,()=>{tag(-151,-17,302,34,red,8,3);word('RAMMER '+side+'   /   '+(p.rollCD?'TURN':flightMouse.active?'MMB':coarse?'ROLL':'Q or E'),0,1,17,white)});
    }else if(!p.rollAge&&!p.safe&&closingFire()){
      block(W*.5,H*top,()=>{tag(-112,-17,224,34,red,8,3);word(p.rollCD?'INCOMING FIRE':flightMouse.active?'DODGE   /   MMB':coarse?'ROLL TO DODGE':'DODGE   /   Q or E',0,1,18,white)});
    }else if(tail)word('ON YOUR SIX',W*.5,H*top,20*u,red,'center',5*u);
    else if(offCourse)word('RETURNING TO THE BATTLE',W*.5,H*top,21*u,gold,'center',5*u);
    else if(marker?.hidden)word('DIVE BELOW THE HULL',W*.5,H*top,19*u,gold,'center',5*u);
    else if(stageAge<3.255&&stage>0&&(op!==3||sortie.leader.shielded))word(table[stage][1].toUpperCase(),W*.5,H*top,20*u,creamUI,'center',4*u);
    else if(callTime>0)word(callout,W*.5,H*top,20*u,gold,'center',5*u);
    else if(p.focus)word(clock<p.extendUntil?'BREAKING AWAY':'PURSUIT'+(rules.lock?'  '+p.assistLeft.toFixed(1)+'s':''),W*.5,H*top,16*u,mint,'center',4*u);
    else if(p.rest&&!coarse&&!flightMouse.active)word('PURSUIT  /  '+p.rest.toFixed(1)+'s',W*.5,H*top,16*u,creamUI,'center',4*u);
    if(!coarse){
      const tips=flightMouse.active?mouseFlightHint():clock<5.5?'SPACE  Guns    /    X  Special    /    C  Switch':
        clock<12.1?'HOLD  F   Pursue target     /     Q  E   Roll':!aiming&&marker&&marker.dot<.065?'HOLD  F   Pursue target':p.rollCD?'ROLL  '+p.rollCD.toFixed(1)+'s':'';
      if(tips)block(W*.5,H-44*u,()=>{ctx.font='15px Russo';const width=39+ctx.measureText(tips).width;tag(-width/2,-17,width,34,'#201a25de');word(tips,0,1,15,creamUI)},u*small);
    }
    for(const a of scrawls){
      const x=W*(.5+a.side*.218),y=H*(.416-a.age*.092);
      block(x,y,()=>{
        ctx.rotate(-.174);ctx.globalAlpha=clamp((.816-a.age)*4.02);
        if(a.side<0){
          ctx.save();const pts=[];
          for(let j=0;j<22;j++){
            const a=j*TAU/22,d=j%2?.608:1.03+.137*Math.sin(j*23);
            pts.push([Math.cos(a)*d*91,Math.sin(a)*d*34]);
          }
          shape(pts,'#ee3a14',black,3.951);ctx.scale(.774,.746);shape(pts,gold);ctx.restore();
        }
        word(a.text,0,0,a.side>0?32:29,a.color,'center',5.721);
      },u*small*(.688+.365*smooth(0,.132,a.age)));
    }
  }
  paintCorridorProgress();paintBuffHUD();
}

// Mission loot. A mechanism and a cartridge can be fitted independently.
const upgrades=[
  [
    {name:'HEAVY BORE',short:'BORE',color:'#ffbe21',title:'+65% DAMAGE',line:'25% faster bullets',trade:'18% slower fire rate'},
    {name:'BELT DRIVE',short:'BELT',color:'#ff7048',title:'+50% FIRE RATE',line:'20% less heat per shot',trade:'Best in short bursts'},
    {name:'SCATTERGUN',short:'FAN',color:'#9cdd6e',title:'+2 SIDE SHOTS',line:'Half damage per pellet',trade:'Side shots reach 210 m'}
  ],
  [
    {name:'ARC ROUNDS',short:'ARC',color:'#67d7ff',title:'CHAIN LIGHTNING',line:'65% to a second target',trade:'Arcs up to 165 m'},
    {name:'BLAST CAPS',short:'HE',color:'#ff8052',title:'4TH VOLLEY BLAST',line:'2.6× direct hit damage',trade:'Splash within 88 m'},
    {name:'FROST CORE',short:'ICE',color:'#6cf2cf',title:'−65% HEAT',line:'15% more damage',trade:'Longer bursts'}
  ]
];
function armament(kit,gun=-1,ammo=-1){
  const bore=gun===0,belt=gun===1,cold=ammo===2;
  return {
    gun,ammo,delay:kit.shot/(bore?.82:belt?1.5:1),speed:bore?1.25:1,
    dmg:kit.dmg*(bore?1.65:1)*(cold?1.15:1),heat:kit.heat*(belt?.8:1)*(cold?.35:1),
    size:bore?1.52:belt?.92:1,
    color:ammo===0?0x4aa7ff:cold?0x39ffd8:gun===2?0xff8034:belt?0xff5b24:0xffb629,
    tip:ammo===0?0xbcedff:cold?0xd5fff2:0xffed7d
  };
}
function loadedBlast(load,n){return load.ammo===1&&n%4===0}
function impactMod(e,b){
  const arc=b.arc,damage=b.damage,pan=clamp(b.p.clone().sub(player.p).dot(player.r)/120,-.8,.8);
  wound(e,damage*(b.explodes?2.6:1),b.p,b.rocket);
  if(cinema||player.recover)return;
  if(b.explodes){
    sound.play('burst',.83,pan);
    particle(b.p,V(),.276,23,0xff6835,'ring');
    for(let i=0;i<5;i++)particle(b.p,V(dice(-16,16),dice(-18,18),dice(-17,17)),.256,3.25,0xff6513,'fire');
    for(const other of targets){
      if(other!==e&&other.health>0&&b.p.distanceToSquared(other.p)<=88**2)wound(other,damage*.85,other.p);
      if(cinema||player.recover)break;
    }
  }else if(arc){
    let dest=null,dist=165**2;
    for(const other of targets){
      if(other===e||!other.health)continue;
      const d=e.p.distanceToSquared(other.p);
      if(d<=dist){dest=other;dist=d}
    }
    const end=dest?dest.p:e.p;
    electricArc(b.p,end);
    sound.play('zap',dest?.88:.51,pan);
    if(dest)wound(dest,damage*.65,end);
  }else if(b.cold){
    particle(b.p,V(),.197,4.6,0x62ffd9,'ring');
  }
}
function electricArc(a,b){
  const count=Math.min(38,Math.max(4,Math.ceil(a.distanceTo(b)/5)));
  let from=a;
  for(let i=1;i<=count&&contrails.length<390;i++){
    const to=a.clone().lerp(b,i/count);
    if(i<count)to.add(V(dice(-2,2),dice(-3,3),dice(-2,2)));
    for(const [width,color,life] of [[1.64,0x2795ff,.186],[.87,0xdbffff,.136]])contrails.push({a:from,b:to,width,color,life,age:0});
    from=to;
  }
  particle(b,V(),.171,6.3,0x77ddff,'ring');
}

// Hand-inked cutaways on the parts cards.
function partArt(i){
  const ink='#231d2b',steel='#807488',light='#d7dbcb',brass='#f99819',paint='#ee3618',deep='#993126',rim='#fff4cd';
  const plate=(path,fill=ink,w=3.7)=>'<path d="'+path+'" fill="'+fill+'" stroke-width="'+w+'"/>';
  const box=(x,y,w,h,c,r=0)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'"/>';
  const bolt=(x,y,r,c=light,w=2.6)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" stroke-width="'+w+'" fill="'+c+'"/>';
  const pipes=(n,fn)=>Array.from({length:n},(_,j)=>fn(j)).join('');
  const tube=(x,y,length,r,coat=steel)=>{
    const dx=x+length;
    return '<g transform="translate(0 '+y+')">'+box(x,-r,length,r*2,coat,3)+
      plate('M'+(x+2)+' '+(-r+2)+'h'+(length-6)+'v'+r*.36+'h-'+(length-6)+'Z',rim,0)+
      plate('M'+x+' '+(r*.47)+'h'+length+'v'+r*.54+'h-'+length+'Z','#28142669',0)+
      '<ellipse cx="'+dx+'" cy="0" rx="'+r*.54+'" ry="'+r+'" fill="'+light+'"/>'+
      '<ellipse cx="'+(dx+.8)+'" cy="0" rx="'+r*.269+'" ry="'+r*.63+'" fill="'+ink+'" stroke="none"/></g>';
  };
  const base=box(51,43,69,45,steel,4)+box(46,50,12,28,ink,2)+box(42,55,12,15,brass)+
    plate('M58 81L82 86L75 100H53Z',steel)+plate('M85 85H100L106 99H90Z',light);
  const guard=plate('M56 51L67 38H112L122 51V83L110 91H64L56 84Z',paint)+
    plate('M58 76L121 74V82L110 89H64L58 84Z',deep,0)+plate('M60 51L69 41H108L115 49Z','#ff9546',0)+
    bolt(66,58,3.7)+bolt(111,81,3.7)+bolt(65,81,3.7)+box(81,34,23,6,steel)+
    plate('M83 52L100 52L90 64H99L78 80L84 67H76Z','#ffda41',2.4);
  let art='';
  if(i===0)art=base+tube(104,65,67,16)+pipes(3,j=>box(124+j*8,47,6,36,brass))+
    tube(149,65,44,26,steel)+box(155,40,8,49,brass)+box(172,40,7,49,brass)+guard+
    plate('M62 36L67 27H85L93 34V39H62Z',steel)+plate('M67 35L70 29H78V35Z',rim,0);
  if(i===1)art=base+tube(91,65,95,9)+tube(90,50,94,9)+tube(91,79,91,9)+
    box(154,37,12,54,paint,3)+box(157,43,6,9,rim)+box(126,37,10,54,brass)+guard+
    plate('M64 75L115 74L108 95L97 112H52L59 94Z')+
    pipes(4,j=>'<g transform="translate('+(64+12*j)+' 76) skewX(-12)">'+box(0,0,11,29,brass,2)+plate('M3 4H6V23H3Z',rim,0)+box(-1,18,13,6,steel)+'</g>');
  if(i===2)art=base+'<g transform="rotate(-9 122 55)">'+tube(96,48,84,14,steel)+'</g>'+
    '<g transform="rotate(9 120 77)">'+tube(102,83,76,14,steel)+'</g>'+tube(100,66,90,16)+
    box(141,32,12,68,brass,3)+box(141,39,12,8,rim)+bolt(147,65,4,ink)+guard;
  if(i>=3){
    const shade=[null,null,null,'#36cbff','#ff562a','#23eac2'][i];
    function round(x,y,angle,s){
      return '<g transform="translate('+x+' '+y+') rotate('+angle+') scale('+s+')">'+
        plate('M-54 -21H15L24 -15L41 -14L63 -4V4L41 14L24 15L15 21H-54Z',brass)+
        plate('M-50 7H20L16 19H-50Z','#b9531e',0)+plate('M-50 -18H12L19 -12H-50Z','#ffe27c',0)+
        plate('M22 -15L42 -14L66 -3V4L42 14L22 15Z',shade)+plate('M24 -13H40L55 -6H24Z',rim,0)+
        box(-55,-23,10,46,steel)+box(-36,-21,46,42,ink,2)+box(-30,-17,34,34,shade)+
        plate('M-27 -14H1V-8H-27Z',rim,0)+box(8,-22,9,44,steel)+
        (i===3?plate('M-15 -13H-3L-14 0H-5L-26 16L-21 4H-29Z',rim,2.1):
         i===4?bolt(-14,0,11,rim)+plate('M-23 -8L-16 -5L-12 -10L-10 -4L-4 -6L-10 1L-6 5L-15 4L-20 10L-18 2L-26 1L-20 -3Z',ink,0):
         '<path d="M-13 -14V14M-25 -7L-1 7M-25 7L-1 -7" stroke="'+rim+'" stroke-width="4"/>')+'</g>';
    }
    art=round(89,53,-28,.84)+round(131,74,-13,1.03);
    if(i===3)art+=plate('M132 10L114 33L128 31L118 49L157 18L138 23L148 9Z',rim,2.7);
    if(i===4)art+=plate('M154 54L139 31L154 37L151 17L165 30L181 18L175 34L196 35L170 47Z','#ffcf25',3);
    if(i===5)art+=plate('M148 14L155 28L169 34L155 39L149 54L143 40L128 35L142 28Z',rim,2.9);
  }
  return '<svg viewBox="0 0 240 126" aria-hidden="true"><g stroke="'+ink+'" stroke-width="4" stroke-linejoin="round" transform="rotate(-13 120 64)">'+art+'</g></svg>';
}

const offers=Array.from(document.querySelectorAll('.offer'));
let bench=null;
function openBench(tier=-1){
  const range=tier<0;
  if(range&&state!=='title')return;
  clearInput();
  if(!range)resetStick(player);
  state=range?'range':'upgrade';
  sound.drive(0,false,true);
  sound.play('rack',.69);
  bench={range,tier:range?0:tier,choices:[range||tier===0?0:player.load.gun,tier===1?0:-1],last:0,
    n:0,until:0,next:0,shots:[],heat:0,jam:0,at:-10};
  overlayState();showOffers();
}
function showOffers(){
  const {range,tier,choices}=bench;
  $('shopFlag').textContent=range?'BRASS BAY  /  TEST ONLY':'SECTOR 0'+(tier+1)+' CLEAR   /   UPGRADE '+(tier+1)+' OF 2';
  $('shopTitle').textContent=range?'GUN RANGE':tier?'CHOOSE AMMO':'UPGRADE YOUR GUN';
  $('shopTip').textContent=range?'Choose a gun mod after sector one and an ammo mod after sector two.':
    'Up next  /  '+table[tier+1][0]+'   ·   '+table[tier+1][1];
  [$('mechanism'),$('cartridge')].forEach((el,i)=>{
    el.setAttribute('aria-pressed',String(tier===i));el.disabled=!range;
  });
  offers.forEach((el,i)=>{
    const item=upgrades[tier][i];
    el.style.setProperty('--paint',item.color);
    el.innerHTML='<span class="digit">'+(1+i)+'</span><i class="check"></i><span class="illustration">'+partArt(tier*3+i)+'</span><strong>'+item.name+
      '</strong><span class="stats"><b>'+item.title+'</b>'+item.line+'<br>'+item.trade+'</span>';
  });
  $('commit').firstElementChild.textContent=range?'BACK TO HANGAR':'INSTALL & FLY';
  $('commit').lastElementChild.textContent=range?'ESC':'ENTER ↵';
  refreshLoad();
}
function refreshLoad(){
  const b=bench,[g,a]=b.choices,k=hangar[picked];
  b.load=armament(k,g,a);
  offers.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===b.choices[b.tier])));
  const tags=b.choices.map((v,i)=>upgrades[i][v]?.name).filter(Boolean);
  $('buildName').innerHTML='<small>'+k.name.toUpperCase()+' &nbsp; / &nbsp; '+k.gun.toUpperCase()+'</small>'+(tags.join(' + ')||'STOCK GUNS');
  $('try').classList.remove('active');
  b.until=b.heat=b.n=b.jam=b.next=0;b.at=-10;b.shots.length=0;keys.delete('Space');
  drawTest(performance.now()/1000);
}
function chooseMod(i,toggle=false){
  const b=bench;
  if(!b)return;
  b.choices[b.tier]=toggle&&b.range&&b.choices[b.tier]===i?-1:i;
  refreshLoad();sound.play('rack',.52);
}
function turnPage(i){
  if(!bench?.range||bench.tier===i)return;
  bench.tier=i;
  if(bench.choices[i]===-1)bench.choices[i]=0;
  showOffers();sound.play('rack',.6);
}
function commitMod(){
  if(!bench)return;
  const b=bench;
  $('try').classList.remove('active');
  bench=null;clearInput();
  if(b.range){
    state='title';sound.clear();overlayState();cover(performance.now()/1000);
    return;
  }
  player.load=b.load;fitGuns(player.plane,b.load);player.n=0;player.delay=0;player.shotAge=10;
  rounds.length=0;state='battle';
  nextStage(stage+1);chooseTarget();
  sound.play('install');sound.level();overlayState();last=performance.now();
}
function tryMod(){
  if(!bench)return;
  sound.unlock();
  const b=bench,t=performance.now()/1000;
  if(t>b.until){
    b.n=0;b.next=t;b.heat=b.jam=0;b.last=t;
    if(picked===1)sound.play('spinup',.48);
  }
  b.until=t+Math.max(.94,b.load.delay*3.25);
  testTick(t);
}
function benchKey(code){
  if(!bench)return;
  const b=bench;
  if(code==='Escape'||code==='KeyU'){if(b.range)commitMod();return}
  if(code==='Enter'||code==='NumpadEnter'){commitMod();return}
  if(code==='Space'){tryMod();keys.add('Space');return}
  if(b.range&&(code==='Digit0'||code==='Numpad0'))chooseMod(-1);
  if(/^(Digit|Numpad)[123]$/.test(code))chooseMod(Number(code.slice(-1))-1);
  if(['ArrowLeft','KeyA','ArrowRight','KeyD'].includes(code)){
    const dir=code==='ArrowLeft'||code==='KeyA'?-1:1;
    chooseMod(mod(b.choices[b.tier]+dir,3));
  }
  if(['ArrowUp','ArrowDown','KeyW','KeyS'].includes(code))turnPage(1-b.tier);
}
function bindBench(){
  $('rangeButton').onclick=()=>{sound.unlock();openBench()};
  offers.forEach((el,i)=>el.onclick=()=>chooseMod(i,true));
  $('mechanism').onclick=()=>turnPage(0);$('cartridge').onclick=()=>turnPage(1);
  $('try').onclick=tryMod;$('commit').onclick=commitMod;
}
function testTick(t){
  const b=bench;if(!b)return;
  const k=hangar[picked],load=b.load;
  const dt=clamp(t-b.last,0,.12);b.last=t;
  const active=t<b.until||keys.has('Space');
  b.heat=Math.max(0,b.heat-dt*(t<b.jam?85:t-b.at>.149?49:8));
  if(active&&t>=b.jam){
    if(b.next<t-.087)b.next=t;
    while(t>=b.next){
      b.n++;b.at=b.next;b.next+=load.delay;
      const blast=loadedBlast(load,b.n);
      b.shots.push({time:b.at,blast,hit:false,n:b.n});
      sound.fire(k.kit,b.n%2?1:-1,true,.913,0,false,load,b.n);
      b.heat=Math.min(100,b.heat+load.heat);
      if(b.heat>=100){b.jam=t+1.262;sound.play('load');break}
    }
  }
  for(const s of b.shots)if(!s.hit&&t-s.time>=.235/load.speed){
    s.hit=true;
    sound.play('ping',.56,.37);
    if(s.blast||load.ammo===0)sound.play(s.blast?'burst':'zap',.83,.4);
  }
  const dirty=active||b.shots.length||b.heat>0||b.wasHot;
  b.wasHot=b.heat>0;
  b.shots=b.shots.filter(s=>t-s.time<.59);
  $('try').classList.toggle('active',active);
  if(dirty)drawTest(t);
}

function drawTest(t){
  const b=bench,l=b.load,c=$('testArt').getContext('2d');
  const line=(pts,color,w=4)=>{
    c.beginPath();for(const [x,y] of pts)c.lineTo(x,y);
    c.strokeStyle=color;c.lineWidth=w;c.stroke();
  };
  const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
  const disc=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()};
  const part=(x,y,w,h,col)=>{
    rect(x-5,y-5,w+10,h+10,black);rect(x,y,w,h,col);
    rect(x,y,w,h*.19,'#fff4cd98');rect(x,y+h*.76,w,h*.24,'#210f284a');
  };
  rect(0,0,1024,140,'#483b4d');
  for(let i=0;i<1100;i+=56){
    line([[i,0],[i,140]],'#5b4959',2);line([[0,i],[1024,i]],'#5b4959',2);
    rect(i,0,5,13,'#937679');
  }
  for(let i=0;i<19;i++)rect(i*56+8,69,39,3,'#a18d865e');
  const fx=t-b.at,kick=Math.max(0,1-fx/.085),arc=l.ammo===0;
  c.save();c.translate(-kick*28,0);
  const gun=tint(hangar[picked].paint),accent=tint(l.color);
  for(const h of (l.gun===2?[-24,24,0]:l.gun===1?[-14,14]:[0])){
    const r=l.gun===0?24:11;
    part(86,70+h-r,126,r*2,'#92828a');part(171,67+h-r,44,r*2+6,l.gun===0?gold:'#847780');
    rect(200,70+h-r,14,r*2,black);
  }
  part(22,34,115,72,gun);part(-6,47,38,46,'#887583');
  part(102,30,34,80,accent);
  for(let j=0;j<3;j++)rect(44+j*15,54,9,31,black);
  if(kick>.06){
    for(let j=0;j<8;j++){
      const h=Math.cos(j*2.41)*kick;
      line([[211,70],[215+kick*(145-j*14),70+78*h]],j%2?creamUI:accent,(9+j)*kick);
    }
    disc(221,70,kick*22,white);
  }
  c.restore();
  for(const x of arc?[815,948]:[854]){
    const y=x===948?43:70;
    const r=x===948?32:54;
    part(x-7,y,14,81,'#ad8d77');
    [black,creamUI,red,creamUI,red].forEach((col,j)=>disc(x,y,r*(1-.194*j),col));
  }
  for(const s of b.shots){
    const age=t-s.time,f=Math.min(1,age*l.speed/.235),end=arc?815:854,x=mix(184,end,f);
    const hits=l.gun===2?[-1,1,0]:[0];
    if(!s.hit){
      for(const dir of hits){
        const y=70+dir*(19+24*f);
        line([[x-65,y],[x,y]],s.blast&&!dir?'#ff4113':accent,l.size*(dir?7:13));
        line([[x-27,y],[x+6,y]],creamUI,dir?4:6);
      }
      continue;
    }
    const a=(age-.235/l.speed)/.234;
    if(a>=1)continue;
    c.save();c.globalAlpha=1-a;
    if(arc){
      const pts=Array.from({length:9},(_,i)=>[end+16*i,70-i*3+(i%2?18:-9)*Math.sin(i*17+s.n)]);
      line(pts,accent,16);line(pts,white,6);disc(948,43,19,white);
    }
    if(s.blast){
      disc(end,70,84*a,'#ff4a15');disc(end,70,67*a,gold);disc(end,70,48*a,white);
    }
    for(let i=0;i<9;i++){
      const q=i*2.401+s.n,w=106*a;
      line([[x+Math.cos(q)*w*.36,70+Math.sin(q)*w*.36],[x+Math.cos(q)*w,70+Math.sin(q)*w]],i%2?creamUI:accent,6);
    }
    c.restore();
  }
  rect(0,130,1024,10,black);rect(0,130,10.24*b.heat,10,t<b.jam?red:l.ammo===2?mint:gold);
}

// Pair the same in-flight fittings with each plane's original wing hardpoints.
function fitGuns(plane,load=null){
  const gun=load?.gun??-1,ammo=load?.ammo??-1;
  if(plane.fittings)plane.fittings.visible=false;
  plane.fittings=null;
  const z=plane.id===1?-4.315:([-4.32,-3.875,-3.62][gun]??-3.598);
  const tintA=[0x41b8ff,0xff380c,0x36ffc2][ammo]??0xff5514;
  const tintB=[0xb2f6ff,0xff9821,0xc9ffed][ammo]??lemon;
  for(const m of plane.muzzles){
    m.position.z=z;
    const attr=m.children[0].geometry.attributes.paint;
    if(!m.userData.base)m.userData.base=attr.array.slice();
    const base=m.userData.base;
    attr.array.set(base);
    if(ammo>=0){
      for(let j=0;j<base.length;j+=3){
        if(base[j+1]>226)continue;
        const rgb=base[j+1]>140?tintB:tintA;
        attr.array[j]=rgb>>16;attr.array[j+1]=(rgb>>8)&255;attr.array[j+2]=rgb&255;
      }
    }
    attr.needsUpdate=true;
    m.children[1].material.color.setHex(ammo<0?0xff9121:tintA);
  }
  if(gun<0)return;
  const id=gun*4+ammo+1;
  plane.kits??=new Map();
  if(!plane.kits.has(id)){
    const b=new Art(),accent=ammo<0?[brass,lemon,0x9bdb56][gun]:tintA;
    for(const muzzle of plane.muzzles){
      const {x,y}=muzzle.position,s=Math.sign(x);
      const at=(w,h,d)=>[x+w*s,y+h,d];
      const barrel=(w,h,from,to,r,c,end=r)=>b.rod(at(w,h,from),at(w,h,to),r,c,0,10,end);
      if(gun===0){
        barrel(0,0,.21,-1.82,.585,iron,.496);
        barrel(0,0,-1.82,-3.47,.416,steel);
        for(let j=0;j<4;j++)barrel(0,0,-1.82-j*.332,-1.95-j*.332,.481,j%2?ink:brass);
        barrel(0,0,-3.31,z,.502,iron);
        barrel(0,0,-3.53,-3.87,.516,lemon);
        barrel(0,0,z+.134,z-.012,.517,panel);
        barrel(0,0,z-.017,z-.058,.386,ink);
        b.box(at(0,.403,-.77),[.728,.317,1.5],brass);
        for(let j=0;j<3;j++)b.box(at(0,.572,-1.17+j*.39),[.547,.061,.154],ink);
      }else if(gun===1){
        b.box(at(.04,.123,-.652),[.952,.651,1.976],steel);
        b.box(at(.01,.41,-.681),[.757,.166,1.582],coral);
        b.box(at(.916,.093,-.316),[1.036,.226,1.025],ink);
        for(let j=0;j<6;j++){
          const w=.35+.195*j,h=.237+.166*Math.cos(j*.562);
          barrel(w,h,.32,-.596,.102,brass);
          barrel(w,h,-.596,-.881,.102,bone,.018);
          barrel(w,h,.192,.351,.114,iron);
        }
        for(const dir of [-1,1])barrel(dir*.232,0,-1.46,z,.142,steel);
        barrel(0,0,-1.84,-2.084,.429,panel);
        barrel(0,0,-3.146,-3.416,.439,coral);
      }else{
        b.box(at(0,.023,-.76),[1.356,.668,1.897],steel);
        b.box(at(0,.39,-.766),[1.294,.221,1.483],0x759944);
        for(const dir of [-1,1]){
          b.rod(at(dir*.393,0,-1.48),at(dir*.574,0,-3.381),.211,iron);
          barrel(dir*.56,0,-2.97,-3.379,.272,panel);
          barrel(dir*.56,0,-3.369,-3.457,.226,ink);
          b.box(at(dir*.489,.507,-.76),[.117,.067,1.382],bone);
        }
        b.box(at(0,0,-2.311),[1.625,.644,.294],brass);
      }
      b.box(at(0,.213,.126),[.931,.746,.478],ink);
      b.box(at(0,.295,.346),[.712,.406,.135],accent,ammo<0?0:4);
      for(const dir of [-1,1])b.box(at(dir*.249,.603,.031),[.194,.096,.542],accent,ammo<0?0:4);
    }
    plane.kits.set(id,b.make(plane.root,fineArt));
  }
  plane.fittings=plane.kits.get(id);plane.fittings.visible=true;
}

// Brass Bay. A scrolling sea with sun glints, wavelets, shadows under the floating dry docks.
function ocean(parent,y=-307){
  const mesh=new T.Mesh(new T.PlaneGeometry(7420,7420,1,1),new T.ShaderMaterial({
    depthWrite:true,uniforms:{seconds:clockUniform,wx:climate,hangar:{value:parent===poster?1:0}},
    vertexShader:`
      varying vec3 wp;
      void main(){
        vec4 v=modelMatrix*vec4(position,1.);
        wp=v.xyz;
        gl_Position=projectionMatrix*viewMatrix*v;
      }`,
    fragmentShader:`
      varying vec3 wp;
      uniform float seconds,hangar;
      uniform vec4 wx;
      float hash(vec2 p){
        vec3 h=fract(p.xyx*vec3(.1031,.103,.0973));
        h+=dot(h,h.yxz+33.33);
        return fract((h.x+h.y)*h.z);
      }
      float swell(vec2 p){
        vec2 a=floor(p),d=fract(p);
        d=d*d*(3.-2.*d);
        return mix(mix(hash(a),hash(a+vec2(1,0)),d.x),mix(hash(a+vec2(0,1)),hash(a+vec2(1,1)),d.x),d.y);
      }
      float shade(vec2 p,vec2 center,float r){
        return smoothstep(.31,1.,1.-length((p-center)*vec2(1.,1.22))/r);
      }
      void main(){
        vec2 v=wp.xz*mix(1.,5.,hangar);
        vec3 dir=normalize(wp-cameraPosition);
        float t=seconds;
        float d=length(wp-cameraPosition)*mix(1.,5.,hangar);
        vec2 a=v*vec2(.024,.171);
        a.y+=1.83*sin(.017*v.x+.025*v.y+t*.71);
        float n=swell(a+vec2(t*.41,-t*.79));
        float f=swell(a*1.82+vec2(t*.85,t*1.21));
        float h=swell(v*.005+vec2(.04*t,.09*t));
        float light=.71*n+.29*f;
        vec3 c=mix(vec3(.026,.161,.306),vec3(.025,.536,.604),.15+.72*h+.18*light);
        c+=vec3(.134,.255,.223)*(smoothstep(.51,.546,h+.128*light)*.45+.61*smoothstep(.7,.74,light));
        c+=vec3(.27,.453,.37)*smoothstep(.792,.822,light);
        c*=1.-.56*(shade(v,vec2(-211.,136.),186.)+shade(v,vec2(455.,68.),216.)+shade(v,vec2(153.,-283.),198.));
        vec2 sun=normalize(vec2(mix(-.49,.022,hangar),-1.));
        float lane=dot(normalize(dir.xz),sun);
        float reflection=smoothstep(.957,1.,lane+.047*(light-.572));
        float haze=smoothstep(360.,2360.,d);
        c=mix(c,vec3(.69,.427,.47),haze*.77);
        c=mix(c,vec3(1.,.594,.226),reflection*(.21+.52*haze+.19*h));
        c+=vec3(.891,.533,.197)*reflection*smoothstep(.594,.747,light);
        c=mix(c,vec3(1.,.969,.681),reflection*smoothstep(.705,.73,light));
        c=mix(c,vec3(.971,.616,.415),smoothstep(mix(1180.,492.,hangar),mix(2330.,1720.,hangar),d));
        vec3 copper=mix(vec3(.147,.091,.229),vec3(.491,.209,.297),light+.12*h);
        copper=mix(copper,vec3(.992,.367,.152),haze*.66);
        copper+=vec3(.74,.33,.113)*reflection*(.31+.72*light);
        copper+=vec3(.946,.639,.385)*reflection*smoothstep(.645,.707,light);
        copper+=vec3(.531,.274,.212)*smoothstep(.783,.808,light);
        c=mix(c,copper,wx.x);
        vec3 night=mix(vec3(.013,.038,.142),vec3(.012,.247,.421),.697*h+.357*light);
        night+=vec3(.184,.627,.823)*(.416*reflection*light+smoothstep(.711,.758,light)*(.186+.764*reflection));
        night=mix(night,vec3(.189,.398,.548),haze*.78);
        night=mix(night,vec3(.212,.267,.37)*(.42+.59*light+haze*.32),wx.z*.76);
        c=mix(c,night,wx.y);
        c+=wx.w*vec3(.27,.48,.737)*light*light;
        gl_FragColor=vec4(c,1.);
      }`
  }));
  mesh.position.y=y;mesh.rotation.x=-PI*.5;parent.add(mesh);
}
function bayScene(){
  ocean(arena);
  const layers=new Art(),rng=seeded(441),ridge=(r,y,h,dx,col)=>{
    let last=null;
    for(let j=0;j<=180;j++){
      const a=j*TAU/180,tall=.37+.327*Math.sin(a*13+dx)+.232*Math.cos(a*27+dx)+.316*rng();
      const l=r*(.972+.036*rng()),x=l*Math.sin(a),z=-l*Math.cos(a);
      const row=[[x,-384,z],[x,y+h*tall,z]];
      if(last)layers.face([last[0],last[1],row[1],row[0]],col,1);
      last=row;
    }
  };
  ridge(2147,-33,256,2,0x604063);ridge(1703,-98,196,4,0x41374f);
  for(let i=0;i<76;i++){
    const a=i*TAU/76,r=1340+146*Math.sin(35*i),x=Math.sin(a)*r,z=-Math.cos(a)*r,y=-168+166*Math.sin(i*534);
    const xx=34+rng()*48;
    layers.rod([x,-372,z],[x,y,z],xx*1.338,0x433448,0,7,xx);
    if(i%3){
      layers.box([x,y-3,z],[xx*1.81,19,xx*1.81],ink);
      for(let j=0;j<5;j++){
        const top=y+rng()*78,px=x+Math.cos(j*3.14)*xx*.27,pz=z+Math.sin(j*4)*xx*.4;
        layers.box([px,(y+top)*.5,pz],[24,top-y,27],steel);
        layers.box([px,top-6,pz],[25,3,28],lemon,4);
        if(j===1)layers.rod([px,top,pz],[px,top+51,pz],1.84,bloodRed);
      }
    }
  }
  layers.make(arena,null);
  // Freighters, hull chevrons, crates and wakes are a single instanced design per vessel.
  const tug=new Art();
  tug.prism([[-9,5,26],[-10,5,-12],[0,5,-30],[10,5,-12],[9,5,26]],7,ink);
  tug.prism([[-9,5.2,26],[-10,5.2,-12],[0,5.2,-30],[10,5.2,-12],[9,5.2,26]],1.7,coral);
  tug.box([0,10,13],[16,9,9],ivory);
  tug.box([0,13,13],[17,2.79,9.71],iron);
  tug.rod([0,14,13],[0,22,13],2.83,bloodRed,0,8);
  for(const k of [-1,1]){
    for(let n=0;n<3;n++)tug.box([4*k,8,-12+7*n],[6.92,6,6.54],(k+n)%2?0xe88612:0x865345);
    for(let j=0;j<3;j++){
      const x=(11+2*j)*k;
      tug.face([[x,.644,-12],[x+k*24,.6,66],[x+k*8,.61,24]],j===1?ice:ivory,1);
    }
  }
  const ship=tug.make(null,lineArt);
  for(const [i,a] of [0,.121,1.47,3.1,3.28,5.1].entries()){
    const obj=ship.clone();arena.add(obj);
    const r=i%3?594:458;
    animateObject(arena,obj,(o,t)=>{
      const angle=a+t*.029;
      o.position.set(r*Math.sin(angle),-306.71,r*Math.cos(angle));o.rotation.y=angle-PI*.5;
    });
  }
}
function harborBackdrop(){
  // Distant layered crags and amber windows around the hangar.
  const city=new Art(),rg=seeded(555);
  const stone=(x,y,z,w,h,c)=>city.box([x,y-h*.5,z],[w,h,w],c,1);
  for(let k=0;k<3;k++){
    for(let i=-46;i<=45;i++){
      const x=i*12+rg()*8,z=-515+k*106+rg()*17;
      const plaza=.866-.7*Math.exp(-Math.pow((x-14)/119,2));
      const y=plaza*(rg()*17+1+Math.sin(i*.51+k)*15)-k*11-21;
      const width=14+rg()*13,c=[0xffab75,0xdf7c5e,0xa65551][k];
      stone(x,y,z,width,250,c);
      if(i%4)stone(x-3,y+4,z,9,9,c);
      if(i%3===1){
        stone(x-2,y+18,z,2,21,c);
        stone(x-2,y+18,z,2,1,0xff6e18);
      }
      if(k>0)for(let j=0;j<3;j++)stone(x+3*j-4,y-3,z+width*.51,1.36,.707,rg()>.37?0xffac44:0x372136);
    }
  }
  for(let j=-3;j<4;j++){
    const ax=26+j*73,bx=ax+73,z=-254,dark=0x733751;
    stone(ax,-11,z,4.6,56,dark);
    stone(ax,-8,z,1.46,9,dark);
    stone(ax,-7.8,z,1.76,.984,lemon);
    stone(ax+36,-41,z,74,2.4,dark);
    let last=[ax,-14,z];
    for(let i=1;i<=12;i++){
      const f=i/12,y=-14-19*Math.sin(PI*f),x=ax+73*f;
      city.rod(last,[x,y,z],.512,dark,1,4);
      if(i<12)city.rod([x,y,z],[x,-41,z],.198,dark,1,4);
      last=[x,y,z];
    }
  }
  city.make(poster,null);
  const far=new Art();
  for(const [x,y,z,s] of [[-98,-8,-139,1.39],[97,-24,-218,1.63],[120,-14,-204,1.562],[-66,-18,-196,1.418],[-123,-23,-250,1.22]]){
    const p=(i,j,k=0)=>[x+s*i,y+s*j-7,z+s*k];
    far.rod(p(0,-49),p(0,0),6.86,graphite,1,8,5.5);
    far.rod(p(0,-3),p(0,-1),6.64,coral,1,8);
    far.rod(p(0,-.14),p(0,.36),6.46,ink,1,8);
    for(let i=-1;i<=1;i++){
      const h=i===0?10:6;
      far.rod(p(i*2.63,0),p(i*2.63,h),1.1,iron,1,8,.83);
      far.rod(p(i*2.63,h-1),p(i*2.63,h),1.1,brass,1,8);
    }
  }
  far.make(poster,null);
  const tails=new Art();
  for(const [x,y,z] of [[6,6,-31],[24,5,-34],[-1,-7.5,-20]]){
    for(let i=0;i<2;i++)tails.face([[x,y+i*.12,z],[x+23,y+4+i*.735,z-16],[x+11,y+2.1+i*.325,z-9]],i?0xffca74:0xfff1bc,1);
  }
  tails.make(poster,null);
}
function fortressWorks(b,style,node,parent){
  for(const [y,r,c] of [[-.228,1.07,ink],[-.342,1.163,brass],[-.448,1.173,iron],[-.838,1.042,steel],[-1.045,.923,graphite],[-1.161,.714,iron]]){
    b.rod([0,y,0],[0,y+.082,0],r,c,0,12,r*.99);
  }
  for(let i=0;i<12;i++){
    const a=TAU*i/12,pt=(r,y)=>[r*Math.sin(a),y,r*Math.cos(a)];
    b.box(pt(1.096,-.204),[.415,.127,.087],i%2?0xff8123:0xffe78d,4,[0,a,0]);
    b.box(pt(1.151,-.413),[.377,.176,.047],i%2?steel:0xa53922,0,[0,a,0]);
    b.box(pt(1.053,-.714),[.196,.642,.151],i%3?graphite:steel,0,[-.272,a,0]);
    b.rod(pt(.56,-1.37),pt(1.043,-.762),.045,ink,0,5);
    if(i%2)continue;
    b.rod(pt(.74,-.855),pt(.74,-1.227),.154,iron,0,7,.103);
    b.rod(pt(.74,-1.177),pt(.74,-1.237),.132,brass,0,7);
    b.rod(pt(.74,-1.239),pt(.74,-1.535),.085,0xff7615,4,7,.007);
  }
  b.rod([0,-1.011,0],[0,-1.57,0],.43,iron,0,9,.378);
  b.rod([0,-1.56,0],[0,-1.657,0],.483,brass,0,9);
  b.rod([0,-1.655,0],[0,-1.714,0],.412,0xff6514,4,9);
  if(!style)return;
  for(const side of [-1,1]){
    const x=side*.52;
    for(let i=0;i<2;i++)b.rod([x+i*.146,-.647,.782],[x+i*.146,-1.65,.622],.034,iron,0,5);
    b.box([x,-.91,.766],[.328,.681,.033],bloodRed,1,[.12,0,0]);
    checks(b,x,-1.136,.758,.326,.113,6,2);
    jaw(b,[x,-.868,.826],.272);
  }
  const coil=new Art();
  coil.rod([0,-1.718,0],[0,-2.498,0],.323,0xf8480d,4,8,.01);
  coil.rod([0,-1.718,0],[0,-2.218,0],.341,0xffb318,4,8,.02);
  const fire=coil.make(node,null);
  glow(node,0xff6218,1.743,.882).position.y=-1.803;
  animateObject(parent,fire,(obj,t)=>obj.scale.y=1+.038*Math.sin(t*23.4));
}
// Layered engine nozzles, hand-painted wing insignia and streamers in local airframe space.
function flightTrim(root,id,b,c,accent,wing){
  const jets=[],nav=[],ribbons=[];
  const cable=addGroup(root);
  for(const side of [-1,1]){
    const n=id===2?1.561:1.305;
    const x=side*n;
    const center=addGroup(cable,x,.128,2.54);
    const flare=glow(center,0xff8923,4.8,.88);flare.position.z=1.345;
    const hot=glow(center,0xffef8c,2.12,1);hot.position.z=1.41;
    const streak=glow(center,0xff9930,1,.816);streak.scale.set(4.73,.33,1);streak.position.z=1.525;
    const jet=new Art();
    for(let j=0;j<8;j++){
      const a=j*TAU/8,p=(r,z,dt=0)=>[Math.cos(a+dt)*r,Math.sin(a+dt)*r,z];
      jet.face([p(.322,0),p(.321,0,.549),p(.15,2.3+.507*Math.cos(j*14),.17)],j%2?0xff9f0c:0xff4800,4);
      jet.face([p(.306,.19),p(.306,.19,.65),p(.05,1.97,.1)],j%3?0xffed73:0xffffcc,4);
    }
    const burn=jet.make(center,null);
    jets.push({flare,hot,streak,burn});
    const navLight=glow(cable,side<0?0xff4419:0x5efbff,1.637,.87);
    navLight.position.set((wing-.31)*side,.21,id===1?3.468:1.266);nav.push(navLight);
    const flag=addGroup(root,side*.834,1.715,.783);
    const strip=new T.PlaneGeometry(1,1,21,1),ribbonShape=new T.Mesh(strip,new T.MeshBasicMaterial({color:accent,side:T.DoubleSide}));
    strip.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(strip.attributes.position.count*3),3));
    const map=strip.attributes.color;
    for(let j=0;j<map.count;j++){
      const k=j%22;
      map.setXYZ(j,k===13||k===15?.109:1,k===13||k===15?.064:1,k===13||k===15?.13:1);
    }
    ribbonShape.material.vertexColors=true;ribbonShape.frustumCulled=false;flag.add(ribbonShape);ribbons.push(strip.attributes.position);
    const pt=(x,y,z)=>[side*x,y,z];
    const dark=id===0?0x8b1619:id===1?0xc54309:0x046163;
    // Nickel cowl braces, recessed access hatches and painted tail flashes.
    for(let i=0;i<5;i++){
      const a=(i-2)*.426;
      const polar=(r,z)=>pt(Math.cos(a)*r,Math.sin(a)*r,z);
      b.rod(polar(1.037,-3.355),polar(1.032,-3.157),.057,ivory,1,5);
    }
    b.box(pt(1.774,.333,4.038),[.17,.036,.554],bone,1);
    b.box(pt(2.043,.33,4.127),[.209,.036,.426],ink,1);
    b.box(pt(2.294,.33,4.166),[.197,.036,.382],bone,1);
    b.box(pt(1.975,.211,4.442),[1.132,.114,.072],dark);
    for(let i=0;i<7;i++)b.rod(pt(.479+.277*i,.353,4.312),pt(.479+.277*i,.399,4.316),.035,ivory,1,5);
    const z=id===1?2.574:1.083;
    b.rod(pt(5.29,.127,z),pt(5.477,.246,z+.207),.078,steel);
    b.rod(pt(5.477,.246,z+.207),pt(5.53,.261,z+.762),.042,panel);
    const pivot=pt(.813,.968,.94);
    b.rod(pivot,pt(.83,1.26,.064),.064,ink);
    b.rod(pivot,pt(.934,.538,.66),.057,panel);
  }
  return {jets,nav,ribbons};
}
function flyTrim(plane,t,boost){
  const {jets,nav,ribbons}=plane.trim;
  const flight=arena.visible;
  for(let i=0;i<2;i++){
    const {flare,streak,hot,burn}=jets[i],s=i?-1:1,pulse=.905+.08*Math.sin(t*38+s)+.032*Math.cos(t*69);
    const q=flight?(boost?1.092:.864):.774;
    const z=flight?(boost?2.22:1.28):1.16;
    flare.position.z=z*pulse;hot.position.z=(z+.059)*pulse;streak.position.z=(z+.106)*pulse;
    flare.scale.setScalar(3.98*pulse*q);hot.scale.setScalar(2.11*q*pulse);
    flare.material.color.setHex(flight&&boost?0x18aaff:0xff6716);
    hot.material.color.setHex(flight&&boost?0xd3ffff:0xffff91);
    streak.material.color.setHex(flight&&boost?0x37dafa:0xffbf28);
    streak.scale.set(4.886*q,.25*pulse*q,1);burn.scale.z=.711*z*pulse;
    nav[i].material.opacity=.663+.267*Math.sin(t*5.681+s);
    const att=ribbons[i];
    for(let j=0;j<att.count;j++){
      const f=(j%22)/21,edge=j<22?1:-1;
      const x=s*f*(.326+.402*Math.sin(f*6.313-t*11.16+s));
      const y=(edge*.089+f*(.268+.192*Math.sin(f*13-t*15.17+s*.46)))+Math.sin(t*6+s)*.044;
      att.setXYZ(j,x,y,f*(i?2.065:3.21)+.07*edge);
    }
    att.needsUpdate=true;
  }
}
function paintTowers(b){
  for(let i=0;i<10;i++){
    const a=(i+.5)*TAU/10;
    const pt=(r,h,k=0)=>[r*Math.sin(a+k),h,r*Math.cos(a+k)];
    b.box(pt(.576,-.287),[.232,.152,.061],iron,0,[0,a,0]);
    b.box(pt(.596,-.229),[.164,.045,.062],lemon,4,[0,a,0]);
    b.rod(pt(.662,-.261),pt(.838,-.788),.039,steel,0,5);
    b.rod(pt(.79,-.864),pt(.835,-1.228,.276),.024,iron,0,4);
    b.rod(pt(.79,-.864),pt(.836,-1.228,-.276),.024,iron,0,4);
    if(i%2===0){
      b.rod(pt(.786,-.884),pt(1.024,-1.377),.063,ink,0,6);
      b.box(pt(.973,-1.337),[.279,.324,.082],bloodRed,0,[0,a,0]);
      b.box(pt(1.025,-1.398),[.295,.072,.034],brass,1,[0,a,0]);
      b.rod(pt(1.038,-1.348),pt(.448,-2.39),.061,steel,0,5);
      b.rod(pt(1.03,-1.412),pt(.809,-1.83),.042,brass,0,6);
    }else{
      b.rod(pt(.603,-.283),pt(.766,-.73),.062,brass,0,5);
      b.rod(pt(.773,-1.772),pt(.612,-2.404),.049,steel,0,5);
    }
  }
  b.rod([0,-1.875,0],[0,-1.793,0],.851,iron,0,10);
  b.rod([0,-1.856,0],[0,-1.816,0],.875,brass,0,10);
  b.rod([0,-2.442,0],[0,-2.343,0],.63,iron,0,10);
  b.rod([0,-2.54,0],[0,-2.439,0],.567,steel,0,10);
  b.rod([0,-2.578,0],[0,-2.541,0],.557,lemon,4,10);
}

// The flight log is local to this copy. Each contract and difficulty has its own records.
const contracts=[
  {name:'METAL STORM',kind:'RAID',flightMode:'arena',color:'#ffb328',brief:'Break the patrol, silence the flak and tear Dreadjaw apart.',par:95,
   steps:[['BREAK THE PATROL','Clear all three patrol waves',0],['SILENCE THE FLAK','Knock out three gun batteries',3],['DREADJAW ENGINES','Destroy four airship engines',4],['DREADJAW CORE','Destroy the exposed reactor',1]]},
  {name:'GATE CRASH',kind:'TIME TRIAL',flightMode:'arena',color:'#4de6cc',brief:'Fly through 12 gold gates. Each gate adds time. Boost on the straights.',par:45,
   steps:[['GATE CRASH','Fly through the gold gates',4],['BANK & BURN','Follow the gates over the islands',4],['FINAL SPRINT','Boost through the last four gates',4]]},
  {name:'SKY FREIGHT',kind:'ESCORT',flightMode:'arena',color:'#80d7ff',brief:'Protect the blue freighter. Shoot the bombers marked with a red diamond.',par:0,
   steps:[['LIFT OFF','Defend the freighter from bombers',1],['CROSSFIRE','Stop the pincer attack',1],['HOME STRETCH','Protect the cargo until docking',1]]},
  {name:'BLACK ACES',kind:'BOUNTY',flightMode:'arena',color:'#ff7853',brief:'Shoot the linked escorts to drop each ace’s shield, then hunt the leader.',par:66,
   steps:[['RED FANG','Break the shield by shooting the escort',1],['IRON MAW','Destroy both shield escorts',1],['VOLT VIPER','Watch for reserve escorts',1]]}
];
const levels=[
 {name:'ROOKIE',tip:'Full pursuit  /  Light fire  /  ×0.75',lives:3,lock:0,rest:0,damage:.68,armor:.87,reload:1.27,repair:1,points:.75,cone:.949},
 {name:'RAIDER',tip:'4s pursuit  /  3 planes  /  ×1.0',lives:3,lock:4,rest:3,damage:1,armor:1.05,reload:.97,repair:.48,points:1,cone:.974},
 {name:'ACE',tip:'2.5s pursuit  /  2 planes  /  ×1.5',lives:2,lock:2.5,rest:4,damage:1.18,armor:1.16,reload:.79,repair:.26,points:1.5,cone:.984}
];
const kits=[
 {name:'STOCK',cost:0,tip:'Standard flight kit'},
 {name:'TURBO',cost:2,tip:'Boost recharges 40% faster'},
 {name:'GYRO',cost:5,tip:'Roll cooldown reduced by 25%'},
 {name:'RACK',cost:9,tip:'Special weapons reload 18% faster'}
];
const logKey='sky-raiders-metal-storm-operations-v1';
let op=0,level=1,kitId=0,records={},persistent=true,medals=0,reportCard=null;
let rules=levels[level],table=contracts[op].steps;
const recordId=(i=op,l=level)=>i+'-'+l;
const getLog=(i=op)=>records[recordId(i)]||{bits:0,best:0,time:0,wins:0};
const numStars=bits=>(bits&1)+((bits>>1)&1)+((bits>>2)&1);
const totalMedals=()=>Object.values(records).reduce((sum,r)=>sum+numStars(r.bits),0);
function readLog(){
  try{
    const data=JSON.parse(localStorage.getItem(logKey)||'{}');
    const valid=v=>Number.isSafeInteger(v)&&v>=0;
    for(let i=0;i<contracts.length;i++)for(let j=0;j<levels.length;j++){
      const id=recordId(i,j),r=data?.records?.[id];
      if(r&&[r.bits,r.best,r.time,r.wins].every(valid)&&r.bits<=7)records[id]=r;
    }
    medals=totalMedals();
    if(valid(data.op)&&contracts[data.op])op=data.op;
    if(valid(data.level)&&levels[data.level])level=data.level;
    if(valid(data.kitId)&&kits[data.kitId]?.cost<=medals)kitId=data.kitId;
  }catch{persistent=false}
}
function writeLog(){
  try{localStorage.setItem(logKey,JSON.stringify({op,level,kitId,records}));persistent=true}catch{persistent=false}
}
function medalArt(active=true){
  return '<svg aria-hidden="true" class="badge" viewBox="0 0 32 32" fill="'+(active?'#ffbf20':'#625760')+'"><path stroke="#241c29" stroke-width="1.7" d="m16 1 4.6 9.4L31 12l-7.5 7.3 1.8 10.4L16 25l-9.3 4.7 1.8-10.4L1 12l10.4-1.6Z"/><path fill="#fff6cb" opacity=".43" d="m16 5 2.8 7-12 1 6.2-.9Z"/></svg>';
}
function awards(bits){return [1,2,4].map(bit=>medalArt(!!(bits&bit))).join('')}
function goals(){
  return ['Victory','No planes lost',op===2?'Cargo ≥ 70%':'Finish in '+duration(contracts[op].par)];
}
function recordFlight(win){
  const {par}=contracts[op],time=Math.ceil(sortie.finishTime??clock),r=getLog();
  const challenge=op===2?sortie.cargo.hp>=.7*sortie.cargo.max:time<=par;
  const bits=win?1|(player.lives===rules.lives?2:0)|(challenge?4:0):0;
  const before=medals;
  const earned=numStars(bits&~r.bits);
  if(win){
    score+=player.lives*550+Math.max(0,(par||80)+55-time)*24+(challenge?1100:0);
    if(op===2)score+=Math.round(4000*sortie.cargo.hp/sortie.cargo.max);
  }
  score=Math.round(score*rules.points);
  const next={bits:r.bits|bits,best:Math.max(score,r.best),wins:r.wins+Number(win),
    time:win?Math.min(time,r.time||Infinity):r.time};
  records[recordId()]=next;medals=totalMedals();
  const unlock=kits.filter(k=>k.cost>before&&k.cost<=medals).map(k=>k.name);
  reportCard={bits,earned,unlock,time,best:next.best,high:score>r.best};
  writeLog();
}
function renderReport(paused){
  $('changeMission').hidden=paused;
  $('commendations').hidden=paused;
  $('eyebrow').textContent=contracts[op].name+'   /   '+rules.name+'   /   '+hangar[picked].name.toUpperCase();
  if(paused)return;
  const r=reportCard;
  $('heading').textContent=state==='win'?['RAID COMPLETE','COURSE CLEAR','CARGO SAFE','ACES DOWN'][op]:
    sortie.failed?'MISSION FAILED':'SHOT DOWN';
  const victory=['Dreadjaw is down. Brass Bay is clear.','All 12 gates cleared.','','All three squad leaders eliminated.'];
  if(op===2)victory[op]='Freighter docked with '+Math.floor(100*sortie.cargo.hp/sortie.cargo.max)+'% hull.';
  const loadout=[upgrades[0][player.load.gun]?.name,upgrades[1][player.load.ammo]?.name,kitId?kits[kitId].name:null].filter(Boolean);
  $('tip').textContent=state==='win'?victory[op]:sortie.failed||player.cause||'No planes left';
  if(loadout.length)$('tip').textContent+='\n'+loadout.join(' + ');
  const note=r.unlock.length?'KIT UNLOCKED  /  '+r.unlock.join(' + '):r.earned?'+'+r.earned+' NEW  /  '+medals+' OF 36 STARS':r.high?'NEW HIGH SCORE':'BEST  /  '+r.best;
  $('commendations').innerHTML='<div>'+goals().map((label,i)=>'<span>'+medalArt(!!(r.bits&(1<<i)))+label+'</span>').join('')+'</div><b>'+note+(!persistent?'  /  SESSION ONLY':'')+'</b>';
}
// Hand-drawn mission patches. The silhouettes match each objective in flight.
function patchArt(i){
  const hull='#201a29',wheat='#fff3cf',steel='#655873';
  let obj='';
  const path=(d,c=hull,w=3)=>'<path d="'+d+'" fill="'+c+'" stroke="'+hull+'" stroke-width="'+w+'" stroke-linejoin="round"/>';
  const ring=(x,y,r,w,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" stroke="'+c+'" stroke-width="'+w+'" fill="none"/>';
  const prop=x=>path('M'+x+' 53l-4-31 6 4 3 30 3 26-6-3Z',hull,1);
  if(i===0)obj=path('M48 51 23 33l4 20-14 9 25 4 7 19 11-15')+
    path('M36 54 64 34l75-5 27 10 15 14-9 9-32 14-73-1Z','#eb431e',4)+
    path('M59 40l12-7 51-5v48l-51-2Z',steel)+path('M80 34h15v41H80z',hull)+
    path('M75 45l10-6 12 4 1 10-5 4v6H82v-5l-7-4Z',wheat,1)+path('M79 48l6 3-4 2zm15 0-6 3 4 2z')+
    path('M133 56l9 11 6-12 8 7 7-12 11 3-18 17-16 4Z',wheat,2)+
    path('M68 74h66l-18 14H82z',hull)+ring(80,77,8,4,'#ffab16')+ring(120,77,8,4,'#ffab16');
  if(i===1)obj=[34,27,21].map((r,j)=>ring(52+j*54,55-j*4,r,10,hull)+ring(52+j*54,55-j*4,r,5,j?wheat:'#ffb900')).join('')+
    path('M12 66 72 47 41 69l4 24-11-6-5-14Z',wheat)+path('M106 28v44l31-24Z','#ffa900',4);
  if(i===2)obj=path('M35 52 72 36l11-19 10 2-1 23 36 4 21-24 10 1-3 27 22 9-26 9-53-1-11 25-13-3-4-24Z','#fff0cc',4)+
    path('M59 44h68l10 14-69 5-22-8Z','#21baa9')+path('M75 65h61l-3 22H80Z','#ffac21')+
    path('M88 66v20m32-20v20','none',5)+prop(43)+prop(139);
  if(i===3)obj=ring(100,52,39,6,hull)+ring(100,52,33,2,wheat)+
    path('M100 4v98M39 52h122','none',4)+path('M100 18 114 43l50 14-5 9-47-5 11 22-23-9-23 9 11-22-47 5-5-9 50-14Z','#33283e')+
    path('M100 33l10 19-10 12-10-12Z','#ffcf29')+path('M32 35 13 27l6 13 18 5m131-10 19-8-6 13-18 5',wheat);
  return '<svg class="patch" viewBox="0 0 200 106" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g transform="rotate(-9 100 52)">'+obj+'</g></svg>';
}
function paintBoard(){
  table=contracts[op].steps;rules=levels[level];
  const r=getLog(),next=kits.find(k=>k.cost>medals);
  $('missionChoice').textContent=contracts[op].name+'   /   '+rules.name;
  const unlockLabel=!persistent?(locale==='vi'?'CHỈ LƯU PHIÊN NÀY':'SESSION ONLY'):
    next?(locale==='vi'?`MỞ KHÓA ${next.name} KHI ĐẠT ${next.cost} SAO`:`NEXT  /  ${next.name} AT ${next.cost}`):
    (locale==='vi'?'ĐÃ MỞ TOÀN BỘ BỘ TRANG BỊ':'ALL KITS OPEN');
  $('medalTotal').innerHTML=medalArt()+medals+' / 36<small>'+unlockLabel+'</small>';
  for(const [id,active] of [['missions',op],['levels',level],['kits',kitId]]){
    Array.from($(id).children).forEach((b,i)=>{
      b.setAttribute('aria-pressed',String(active===i));
      if(id==='missions')b.querySelector('.stars').innerHTML=awards(getLog(i).bits);
      if(id==='kits'){
        b.disabled=kits[i].cost>medals;
        b.innerHTML=kits[i].name+(b.disabled?'<small>'+medalArt()+kits[i].cost+'</small>':'');
      }
    });
  }
  $('levelTip').textContent=rules.tip;$('kitTip').textContent=kits[kitId].tip;
  const brief=op===0?'Fight '+patrolTotal()+' planes in three waves, silence the flak and destroy Dreadjaw.':contracts[op].brief;
  $('objectives').innerHTML='<div>'+brief+'</div><small>'+goals().map((g,i)=>'<span>'+medalArt(!!(r.bits&(1<<i)))+g+'</span>').join('')+'</small>';
  $('personal').innerHTML='<b>BEST &nbsp; '+(r.best||'—')+'</b><br>'+ (r.time?duration(r.time)+' &nbsp; / &nbsp; '+r.wins+' WIN'+(r.wins===1?'':'S'):'NO WINS YET');
}
function showBoard(open){
  $('operations').hidden=!open;
  $('lobby').hidden=$('tools').hidden=$('help').hidden=open;
  paintBoard();
  if(open){$('board').parentElement.scrollTop=0;$('missions').children[op].focus({preventScroll:true})}
  else $('brief').blur();
}
function codeForBoard(e){
  const code=e.code;
  if(code==='Escape'||code==='KeyG'||code==='KeyB')showBoard(false);
  else if(code==='Enter'||code==='NumpadEnter'){
    if(e.target.closest?.('#opsClose,#opsBack'))showBoard(false);
    else $('opsGo').click();
  }
  else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(code)){
    const horizontal=code==='ArrowLeft'||code==='ArrowRight',id=horizontal?'missions':'levels';
    const i=mod((horizontal?op:level)+(['ArrowLeft','ArrowUp'].includes(code)?-1:1),$(id).children.length);
    $(id).children[i].click();$(id).children[i].focus();
  }
  else if(/^Digit[1234]$/.test(code))$('missions').children[Number(code.at(-1))-1].click();
  else return false;
  return true;
}
function bindBoard(){
  readLog();
  for(const [id,items] of [['missions',contracts],['levels',levels],['kits',kits]]){
    items.forEach((item,i)=>{
      const b=document.createElement('button');
      if(id==='missions'){
        b.style.setProperty('--tint',item.color);
        b.innerHTML='<div class="art">'+patchArt(i)+'<small>0'+(i+1)+'</small></div><b>'+item.name+'</b><div class="role">'+item.kind+'<span class="stars"></span></div>';
      }else b.textContent=item.name;
      b.title=item.tip||item.brief;
      b.onclick=()=>{
        if(id==='missions')op=i;else if(id==='levels')level=i;else kitId=i;
        writeLog();paintBoard();sound.play('rack',.57);
      };
      $(id).append(b);
    });
  }
  $('brief').onclick=()=>{sound.unlock();showBoard(true)};
  $('opsClose').onclick=$('opsBack').onclick=()=>showBoard(false);
  $('changeMission').onclick=()=>{returnHome();showBoard(true)};
  $('opsGo').onclick=()=>{showBoard(false);start()};
  paintBoard();
}

// All contracts share the bay, damage model, controls and upgrade bench.
let sortie=null,gateMesh,gatePreview,freighter;
const legLength=20;
// Wave rosters use the same pilot indices as the aircraft pool.
const HUNTER=0,BOMBER=1,RAMMER=2,ACE=3;
const patrols=[
  [[HUNTER,BOMBER,RAMMER,HUNTER],[HUNTER,ACE,BOMBER],[HUNTER,ACE]],
  [[HUNTER,BOMBER,RAMMER,HUNTER,HUNTER],[ACE,HUNTER,BOMBER,HUNTER],[HUNTER,ACE,RAMMER]],
  [[HUNTER,BOMBER,RAMMER,HUNTER,ACE,HUNTER],[ACE,HUNTER,BOMBER,HUNTER,ACE],[HUNTER,ACE,RAMMER,BOMBER]]
];
const airLimit=()=>[5,7,9][level];
function airborne(){
  let count=0;
  for(const e of targets)if(e.ai&&e.health>0)count++;
  return count;
}
function patrolTotal(){
  return patrols[level].reduce((n,flight)=>n+flight.length,0);
}
function openPatrol(){
  const side=sortie.side;
  const formation=[[-17,54,268],[135,86,195],[-200,44,194],[-101,98,185],[75,46,253],[208,123,112]];
  const first=patrols[level][0];
  for(const [i,role] of first.entries()){
    const [x,y,z]=formation[i];
    const e=spawnPlane(i,V(x*side,y,z),true,role);
    if(i>=3){
      e.yaw=side*(i%2?-1:1)*.46;
      e.v.copy(forward(e.yaw,0)).multiplyScalar(e.speed);
      e.escape=.8+i*.095;
    }
  }
  sortie.wave=1;sortie.pending=patrolTotal()-first.length;
  sortie.nextWave=9;
}
function sendPatrol(){
  const roles=patrols[level][sortie.wave],count=airborne();
  if(count+roles.length>airLimit()||count>level+1&&stageAge<sortie.nextWave)return;
  spawnWing(roles,true,sortie.wave%2?-.31:.52);
  sortie.wave++;sortie.pending-=roles.length;sortie.nextWave=stageAge+10;
  info('WAVE '+sortie.wave+'   /   '+roles.length+' INBOUND',1.6);sound.play('alarm',.55);
}
function coverFlight(roles,angle=0,limit=airLimit()){
  const room=Math.max(0,limit-airborne());
  if(room)spawnWing(roles.slice(0,room),false,angle);
}
function beginSortie(){
  rules=levels[level];table=contracts[op].steps;
  const side=Math.random()<.5?-1:1;
  sortie={side,failed:'',passed:0,timer:[37,24,17][level],bonus:[7,4,3][level],round:0,leader:null,
    planAt:0,flank:side,finishTime:null,wave:0,pending:0};
  reportCard=null;
  if(op===0)table=[['BREAK THE PATROL','Destroy '+patrolTotal()+' fighters in three waves',patrolTotal()],...table.slice(1)];
  if(op===1){
    // Two mirrored racing lines above the gun islands. The first gate is straight ahead.
    const points=[[0,109,237],[86,119,29],[229,164,-190],[116,151,-385],[-136,104,-419],[-362,161,-280],
      [-437,116,-17],[-305,89,225],[-79,128,389],[191,145,341],[396,166,149],[429,144,-125]];
    sortie.gates=points.map(([x,y,z],i)=>({type:'gate',idx:i,p:V(side*x,y,z),v:V(),r:42,health:1}));
    if(!gateMesh){gateMesh=makeGate(false);gatePreview=makeGate(true)}
  }
  if(op===2){
    if(!freighter)freighter=makeFreighter();
    freighter.visible=true;
    sortie.cargo={p:V(),v:V(),hp:320,max:320,hit:0};
    moveCargo(0);
  }
}
function clearMissionProps(){
  for(const mesh of [gateMesh,gatePreview,freighter])if(mesh)mesh.visible=false;
}
function makeGate(preview){
  const art=new Art(),rim=preview?0x44758d:ink,stripe=preview?0x8fe7f1:0xffc120;
  const xy=(i,r,z=0)=>[Math.sin(i*TAU/32)*r,Math.cos(i*TAU/32)*r,z];
  for(let i=0;i<32;i++){
    art.rod(xy(i,44),xy(i+1,44),preview?1.46:3.05,rim,1,6);
    for(const side of [-1,1])art.rod(xy(i,44,side*(preview?1:2.1)),xy(i+1,44,side*(preview?1:2.1)),preview?.7:1.73,
      i%2===0||preview?stripe:0xff7119,4,6);
    if(!preview){
      art.rod(xy(i,40),xy(i+1,40),.56,0xffee8b,4,5);
      if(i%4===0){
        art.box(xy(i,45),[9,11,8],ink,1,[0,0,-i*TAU/32]);
        art.box(xy(i,45),[6,7,8.4],0xffd535,4,[0,0,-i*TAU/32]);
        art.face([xy(i-.6,41),xy(i+.6,41),xy(i,34)],0xffdf58,4);
      }
    }
  }
  const model=art.make(arena,null);model.visible=false;return model;
}
function gateTarget(p){
  const active=sortie.gates[sortie.passed];
  if(!active)return null;
  const d=active.p.clone().sub(p.p);active.dist=d.length();active.dot=d.dot(p.f)/(active.dist||1);
  return active;
}
function aimGates(){
  const g=gateTarget(player),next=sortie.gates[sortie.passed+1];
  gateMesh.visible=!!g;gatePreview.visible=!!next;
  if(!g)return;
  if(!g.axis||g.dist>110){
    const dir=g.p.clone().sub(player.p).normalize();
    if(g.axis&&g.axis.dot(dir)>-.86)g.axis.lerp(dir,.08).normalize();else g.axis=dir;
  }
  gateMesh.position.copy(g.p);gateMesh.lookAt(g.p.clone().sub(g.axis));
  if(next){gatePreview.position.copy(next.p);gatePreview.lookAt(g.p)}
}
function raceTick(dt){
  sortie.timer=Math.max(0,sortie.timer-dt);
  if(!sortie.timer){sortie.failed='Out of time. Boost between gates.';end(false);return}
  aimGates();
  const g=gateTarget(player);
  if(player.recover||!g)return;
  const offset=player.p.clone().sub(g.p),depth=offset.dot(g.axis);
  if(g.depth!==undefined&&g.depth*depth<=0&&g.dist<40){
    const perfect=g.dist<16;
    g.health=0;sortie.passed++;sortie.timer+=sortie.bonus;
    const pts=perfect?1350:850;score+=pts;
    info((perfect?'BULLSEYE   /   ':'GATE   /   ')+'+'+sortie.bonus+'s',.96);
    sound.play(perfect?'ready':'go',.82);caption('+'+pts,gold,1);
    particle(g.p,V(),.54,46,0xffde3b,'ring');
    aimGates();
  }else g.depth=depth;
}
function makeFreighter(){
  const art=new Art(),teal=0x078cac,light=0x78ffff;
  art.rod([0,0,-26],[0,0,16],7.9,teal,0,12,8.7);
  art.rod([0,0,-32],[0,0,-25],3.1,snow,0,12,7.9);
  art.rod([0,0,16],[0,0,27],8.7,snow,0,12,3.5);
  art.box([0,5,-20],[10,8,12],ink);art.box([0,6,-21],[10.6,4,11],light,4);
  art.box([0,9,-20],[12,1.4,13],teal);
  art.box([0,.7,1],[68,4.5,12],teal);art.box([0,4,23],[37,2,8],snow);
  for(const z of [-15,-6,3,12]){
    art.box([0,-7,z],[16,11,9],ink);art.box([0,-7,z],[16.8,8,7.6],0xff9715);
    art.box([0,-7,z],[17,8,1.5],steel);
  }
  for(const s of [-1,1]){
    const x=25*s;
    art.rod([x,1,-14],[x,1,10],4.8,snow,0,10,5.8);
    art.rod([x,1,10],[x,1,13],6,ink,1,10,4);
    art.rod([x,1,13],[x,1,14],3.6,light,4);
    art.box([s*14,8,22],[1.7,12,8],teal);art.box([s*14,14,22],[2,2,8],lemon);
    art.box([s*34,1,1],[3,2,13],light,4);
  }
  const mesh=art.make(arena,fineArt);
  for(const s of [-1,1]){
    const prop=new Art();
    for(let j=0;j<3;j++){
      const a=j*TAU/3;
      prop.box([5*Math.sin(a),5*Math.cos(a),0],[1.7,11,.67],ink,0,[0,0,-a]);
      prop.box([10*Math.sin(a),10*Math.cos(a),0],[1.7,2,.78],lemon,4,[0,0,-a]);
    }
    prop.orb([0,0,0],[2,2,2],lemon);
    const rotor=prop.make(mesh,null);rotor.name='rotor';rotor.position.set(s*25,1,-15);
  }
  return mesh;
}
function cargoPoint(time){
  const a=time*.125;
  return V(sortie.side*(245*Math.sin(a)-40),145+19*Math.sin(a*1.39),290*Math.cos(a)+24);
}
function moveCargo(dt){
  const c=sortie.cargo,t=stage*legLength+Math.min(stageAge,legLength);
  c.hit=Math.max(0,c.hit-dt);c.p.copy(cargoPoint(t));
  c.v.copy(cargoPoint(t+.025)).sub(c.p).multiplyScalar(40);
  freighter.position.copy(c.p);freighter.rotation.set(incline(c.v),-bearing(c.v),-.119*Math.cos(t*.12),'YXZ');
  for(const o of freighter.children)if(o.name==='rotor')o.rotation.z+=dt*26;
  if(c.hp<.5*c.max&&Math.floor(t*9)!==Math.floor((t-dt)*9))smoke(c.p,3.5,true);
}
function freighterHit(b,old){
  if(op!==2||!b.bad)return false;
  const c=sortie.cargo;
  if(distanceLine(old,b.p,c.p)>15**2)return false;
  if(c.hit<=0&&!cleanup){
    c.hit=.43;c.hp=Math.max(0,c.hp-Math.round(b.damage*rules.damage));
    sound.play('hit',.57);blast(b.p,1.8);info('CARGO HIT   /   '+Math.ceil(c.hp/c.max*100)+'%',.72);
    if(!c.hp){blast(c.p,5.6);sound.play('boom');freighter.visible=false;sortie.failed='Freighter destroyed. Target the marked bombers.'}
  }
  return true;
}
// Give a new flight room to turn without spawning inside a structure.
function launchPoint(p,dir,distance,height){
  for(const offset of [0,.43,-.49,.89,-1.1,1.62,-1.7,2.3,-2.55,PI]){
    const v=p.clone().addScaledVector(forward(dir+offset,0),distance);v.y=clamp(height,51,199);
    if(Math.hypot(v.x,v.z)>558||closestCover(v,v,24))continue;
    if(fleet.root.visible&&hullSpace(v).lengthSq()<2.4)continue;
    if(!targets.some(e=>e.health&&e.p.distanceToSquared(v)<45**2))return v;
  }
  return V(p.x*.34,196,p.z*.34);
}
function spawnWing(roles,objective=false,offset=0){
  if(corridorMovementActive){
    return roles.map((role,i)=>{
      const lane=corridorSpawnPosition(player.p.x,player.p.y,player.p.z,i,sortie.side);
      const at=V(lane.x,lane.y,lane.z);
      const e=spawnPlane(i+3,at,objective,role);
      e.turnbackBehavior='u_turn_front';e.yaw=Math.PI;e.pitch=0;e.v.copy(forward(e.yaw,e.pitch)).multiplyScalar(e.speed);
      return e;
    });
  }
  const a=player.p.clone().setY(0),dir=a.length()>365?bearing(a.negate()):player.yaw;
  return roles.map((role,i)=>{
    const angle=dir+sortie.side*(offset+[.23,-.63,1.05,-1.29,.62,-.18][i]);
    const at=launchPoint(player.p,angle,288+i*24,player.p.y+[24,1,-22,-45,67,42][i]);
    return spawnPlane(i+3,at,objective,role);
  });
}
function convoyWave(){
  const c=sortie.cargo,dir=bearing(c.v),sign=sortie.side*(sortie.round%2?-1:1);
  const attackers=stage===0&&sortie.round===0?1:stage===2||level===2?2:1;
  for(let j=0;j<attackers;j++){
    const a=dir+(j?-1:1)*sign*(.78+stage*.43);
    const at=launchPoint(c.p,a,257+32*j,c.p.y+21-j*60);
    const e=spawnPlane(3+j,at,true,1);
    e.raider=true;e.yaw=bearing(c.p.clone().sub(at));e.cool=2.83+j*.66;e.escape=.18;
  }
  const guards=targets.filter(e=>e.ai&&e.health&&!e.raider).length;
  const spots=Math.max(0,level+2-guards);
  const wing=[stage===2?ACE:HUNTER,HUNTER,stage===0?HUNTER:ACE,HUNTER];
  coverFlight(wing.slice(0,Math.min(spots,sortie.round?level+1:level+2)),sortie.round?-.84:.24);
  sortie.round++;sound.play('alarm',.4);info('BOMBERS INBOUND',1.38);
}
function missionLeg(i){
  if(op===1){
    aimGates();
    const patrol=[HUNTER,i===2?ACE:HUNTER,HUNTER,ACE];
    coverFlight(patrol.slice(0,1+level+Number(i===2)),i%2?-.82:.22);
    return;
  }
  if(op===2){
    sortie.round=0;
    if(i)sortie.cargo.hp=Math.min(sortie.cargo.max,sortie.cargo.hp+16);
    convoyWave();return;
  }
  if(corridorMovementActive){info('WAVE '+(i+1)+'  /  ENEMIES AHEAD',1.55);sound.play('alarm',.48)}
  const role=[0,1,3][i];
  const team=spawnWing([role,i===1?0:1,...(i===1||level===2?[i===1?3:0]:[])]);
  const leader=team[0];
  leader.leader=true;leader.obj=true;leader.ai={...leader.ai,tag:table[i][0]};
  leader.max=leader.health=Math.round([360,640,740][i]*rules.armor);
  leader.body.scale.multiplyScalar(1.25);leader.r*=1.25;
  leader.grace=.87;leader.flareAt=0;leader.cool=1.12;
  sortie.leader=leader;
  linkEscorts(leader,team.slice(1));
  // These interceptors defend the ace without adding extra shield links.
  coverFlight([HUNTER,HUNTER,ACE].slice(0,level+1),1.08);
}
function enterCorridorBossArena(){
  corridorState.bossArena=true;corridorState.progress=1;
  if(stage<2){
    for(const e of targets)if(e.body.parent===arena)arena.remove(e.body);
    targets=[];mines=[];rounds.length=0;
    nextStage(2);
  }
  const gate=player.p.clone().addScaledVector(player.f,142);
  particle(gate,V(),.82,46,0x67d7ff,'ring');
  sound.play('wham',.74);info('BOSS PHASE ARENA  /  BLACK ACES',2.1);
}
function linkEscorts(leader,escorts){
  leader.shielded=true;leader.obj=false;
  for(const e of escorts){
    e.jammer=e.obj=true;
    e.ai={...e.ai,tag:'ESCORT'};
    e.health=e.max=Math.ceil(e.ai.hp*1.35*rules.armor);
  }
}
function updateShields(e){
  if(e.jammer&&e.health<=0&&!targets.some(t=>t.jammer&&t.health>0)){
    const boss=sortie.leader;
    boss.shielded=false;boss.obj=true;boss.stun=.74;boss.wind=0;boss.shot=null;
    particle(boss.p,V(),.56,39,0x67f6ff,'ring');sound.play('snap',.84);
    info('SHIELD DOWN   /   '+boss.ai.tag,1.65);
  }
  if(e.leader&&stage===2&&e.health>0&&e.health<e.max*.52&&!e.reinforced){
    e.reinforced=true;linkEscorts(e,spawnWing(level===2?[0,3]:[0]));
    info('BACKUP ESCORT   /   SHIELD UP',2);sound.play('alarm',.6);
  }
}
function tickObjectives(dt){
  if(cleanup)return;
  if(!op){
    if(player.recover)return;
    if(stage===0&&sortie.pending)sendPatrol();
    if(stage===1&&!sortie.flakReinforced&&targets.filter(t=>t.type==='turret'&&t.health>0).length===2){
      sortie.flakReinforced=true;
      coverFlight([HUNTER,ACE,HUNTER].slice(0,1+level),-.98);
      info('FLAK REINFORCEMENTS',1.36);
    }
  }
  else if(op===1){
    const before=sortie.passed;
    raceTick(dt);
    if(sortie.passed!==before&&sortie.passed%4===2){
      coverFlight([HUNTER,stage===2?ACE:HUNTER].slice(0,level?2:1),-.93);
    }
  }
  else if(op===2){
    moveCargo(dt);
    if(stageAge>=9.5&&sortie.round===1)convoyWave();
  }
}
function isClear(){
  if(op===1)return sortie.passed===(stage+1)*4;
  if(op===2)return stageAge>=legLength;
  if(op===3)return !sortie.leader.health;
  return stage<3&&!sortie.pending&&!targets.some(e=>e.obj&&e.health>0);
}
function clearLeg(dt){
  if(!cleanup){
    cleanup=op===1?.001:op?.88:1.79;
    rounds.length=0;player.salvo=0;info('SECTOR CLEAR',1.47);sound.play('ready');
    if(op&&stage===2)sortie.finishTime=clock;
    if(op===2)score+=2400;
    if(op){
      // Surviving escorts peel away between waves. They do not count as kills.
      resetPursuit();marker=aiming=null;
      for(const e of targets)arena.remove(e.body);
      targets=[];player.tether=player.plasma=null;
    }
  }
  cleanup-=dt;
  if(cleanup<=0){
    if(stage<2)openBench(stage);
    else if(op)end(true);
    else nextStage(3);
  }
}

// Mouse and mobile buttons toggle pursuit; keyboard F remains hold-to-pursue. Lock time and cooldown are shared by difficulty.
function resetPursuit(){
  Object.assign(player,{focus:false,lock:null,assistLeft:0,rest:0,needsRelease:held('KeyF'),extendUntil:0});
  if(flightMouse.pursuit)mousePursuit(false);
}
function releaseLock(p){
  const used=rules.lock-p.assistLeft;
  p.rest=rules.rest?Math.max(.72,rules.rest*clamp(used/rules.lock)):0;
  p.lock=null;p.focus=false;p.needsRelease=held('KeyF');
  if(flightMouse.pursuit)centerFlightMouse();
}
function trackAssist(p,dt,manual){
  p.rest=Math.max(0,p.rest-dt);
  if(!held('KeyF'))p.needsRelease=false;
  const requested=(mobilePursuitToggle||held('KeyF')&&!p.needsRelease||flightMouse.pursuit)&&(!manual||mobilePursuitToggle)&&!offCourse;
  if(!rules.lock)return !!(requested&&marker);
  if(p.lock){
    p.assistLeft=Math.max(0,p.assistLeft-dt);
    if(!requested||!p.lock.health||p.lock.shielded||!p.assistLeft){
      if(requested&&p.lock.health)info('TAKE CONTROL',.76);
      releaseLock(p);return false;
    }
  }else if(requested&&marker&&p.rest<=0){
    p.lock=marker;p.assistLeft=rules.lock;
  }
  return !!p.lock;
}
function assistStatus(){
  if(!player||!rules.lock)return;
  const p=player;
  const label=p.rest?Math.ceil(p.rest*10)/10+'s':p.focus&&p.lock?'RELEASE  '+p.assistLeft.toFixed(1)+'s':'PURSUE';
  const b=$('mouseFollow');
  b.disabled=false;
  if(b.lastElementChild.textContent!==label)b.lastElementChild.textContent=label;
  const touch=p.rest?label:p.focus?'LOCK':mobilePursuitToggle?'SEARCH':'PURSUE';
  const mobileButton=$('follow');
  if(mobileButton.textContent!==touch)mobileButton.textContent=touch;
  mobileButton.setAttribute('aria-pressed',String(mobilePursuitToggle));
  mobileButton.classList.toggle('active',mobilePursuitToggle);
}
function planSquadron(){
  if(clock<sortie.planAt)return;
  sortie.planAt=clock+[.73,.45,.29][level];
  const wing=targets.filter(e=>e.health&&e.ai);
  const escorts=wing.filter(e=>!e.raider&&(e.role===0||e.role===3)&&!e.stun);
  const rank=e=>e.dist+e.dot*168+(e.order==='tail'?-98:0)+(e.leader?-35:0);
  escorts.sort((a,b)=>rank(a)-rank(b));
  const watched=wing.find(e=>e.leader||e.raider&&e.dist<330)||wing.find(e=>e.hurt||e.health<e.max*.53);
  for(const e of wing){e.order='attack';e.protect=null}
  if(level===0)return;
  for(const [i,e] of escorts.entries()){
    if(e.health<e.max*.27&&!e.brokeOff&&wing.length>1){
      e.brokeOff=true;clearRun(e,1.62);e.grace=2.2;
    }
    if(watched&&watched!==e&&(i===1||escorts.length===1)&&watched.p.distanceTo(player.p)<335){
      e.order='cover';e.protect=watched;
    }else if(!i)e.order='tail';
    else{e.order='pincer';e.lane=(i%2?1:-1)*sortie.flank}
  }
}
function breakLock(e,ace){
  // Only rockets already approaching the aircraft can be fooled. Later shots can still hit.
  const seekers=rounds.filter(b=>b.rocket&&b.aim===e&&b.v.dot(e.p.clone().sub(b.p))>0&&b.p.distanceToSquared(e.p)<154**2);
  if(!seekers.length)return false;
  if((ace||e.leader)&&level>0&&clock>=e.flareAt){
    e.flareAt=clock+(level===2?6.5:9);
    const f=forward(e.yaw,e.pitch),r=V(Math.cos(e.yaw),0,Math.sin(e.yaw));
    for(let i=0;i<8;i++){
      const v=e.v.clone().multiplyScalar(.38).addScaledVector(r,(i%2?1:-1)*(27+5*i)).addScaledVector(f,-20);
      v.y+=i*9-31;
      particle(e.p.clone(),v,.82,2.6,0xffe390,'spark');
      particle(e.p.clone(),v.clone().multiplyScalar(.65),.81,1.46,0xffb33d,'smoke');
    }
    for(const b of seekers.slice(0,level===2?4:2)){
      b.aim=null;b.foiled=true;b.life=Math.min(b.life,b.age+.64);
      b.v.addScaledVector(r,e.side*128);b.v.y-=68;
    }
    sound.play('pass',.4);info('FLARES   /   SWITCH TO GUNS',1);
  }
  return true;
}
function attackTarget(e){
  return e.raider?sortie.cargo:player;
}
function wingGoal(e,goal,p,dist,side){
  if(e.order==='cover'&&e.protect?.health){
    const q=e.protect;
    // Cut across the attacker's approach, then fall in behind as the player passes.
    goal.copy(p.p).lerp(q.p,.28).addScaledVector(p.v,.66).addScaledVector(p.r,side*41);
    goal.y=clamp(p.p.y+side*32,28,196);
    return 'screen';
  }
  if(e.order==='pincer'){
    goal.addScaledVector(p.r,e.lane*143).addScaledVector(p.f,-73);
    goal.y=clamp(p.p.y+e.lane*48,25,190);return 'pincer';
  }
  goal.addScaledVector(p.f,-105).addScaledVector(p.r,side*53);
  return 'flank';
}

let last=0,frameSeconds=0,frameCount=0;
const mobileButtons=Array.from(document.querySelectorAll('[data-key]'));
const mobilePointerKeys=new Map();
const mobileKeyPointers=new Map();
const mobileButtonPointers=new Map();
function releaseMobilePointer(pointerId){
  const active=mobilePointerKeys.get(pointerId);
  if(!active)return;
  mobilePointerKeys.delete(pointerId);
  const keyPointers=mobileKeyPointers.get(active.code);
  keyPointers?.delete(pointerId);
  if(!keyPointers?.size){mobileKeyPointers.delete(active.code);keys.delete(active.code)}
  const buttonPointers=mobileButtonPointers.get(active.button);
  buttonPointers?.delete(pointerId);
  if(!buttonPointers?.size){mobileButtonPointers.delete(active.button);active.button.classList.remove('active')}
}
function clearInput(){
  resetMouse();
  steeringEvents.length=0;keys.clear();stick.x=stick.y=trialEnd=0;
  $('stick').firstElementChild.style.transform='none';
  mobilePointerKeys.clear();mobileKeyPointers.clear();mobileButtonPointers.clear();
  mobileButtons.forEach(b=>b.classList.remove('active'));
  mobilePursuitToggle=false;
  $('follow').setAttribute('aria-pressed','false');$('follow').classList.remove('active');
  if(player)player.tap=player.missile=0;
}
function duration(t){return Math.floor(t/60)+':'+('0'+Math.floor(t%60)).slice(-2)}
function overlayState(){
  const title=state==='title',res=state==='win'||state==='lost',pause=state==='paused',fly=state==='battle'||state==='launch';
  if(title&&!$('operations').hidden)return;
  $('bench').hidden=!bench;$('rangeButton').hidden=!title;$('creditsButton').hidden=!title;$('settingsButton').hidden=!title&&!pause;$('localeToggle').hidden=!title&&!pause;
  if(!title)$('credits').hidden=true;
  if(!title)$('licenses').hidden=true;
  if(!title&&!pause)$('settings').hidden=true;
  $('lobby').hidden=!title;$('tools').hidden=fly;$('help').hidden=!title&&!pause;
  $('veil').hidden=!res&&!pause;$('handling').hidden=!pause;
  $('fire').disabled=!title;$('firelabel').textContent=title?(locale==='vi'?'Bắn thử':'Test fire'):tr('fire');
  $('mobile').hidden=!coarse||!fly;$('touchPause').hidden=!coarse||!fly;
  $('touchTip').textContent=title?'Choose a special weapon  /  Drag to fly':'PURSUE tracks the target  /  SWAP changes weapons';
  updateMouseDeck();
  if(!fly)ctx.clearRect(0,0,W,H);
  if(!res&&!pause)return;
  $('heading').textContent=pause?tr('paused'):state==='win'?tr('raidComplete'):tr('shotDown');
  $('tip').textContent=table[stage][1]+'\n'+(coarse?'Roll to dodge fire':'Wheel click to roll   /   Hold wheel to boost');
  if(pause)$('tip').textContent+='\n'+specials[special].title.toUpperCase()+(coarse?'   /   SWAP':'   /   Wheel or 1–4 to switch');
  if(pause&&player.load.gun>=0)$('tip').textContent+='\n'+[upgrades[0][player.load.gun]?.name,upgrades[1][player.load.ammo]?.name].filter(Boolean).join(' + ');
  renderReport(pause);
  const result=pause?[['Time',duration(clock)],['Kills',kills],['Score',score]]:[['Time',duration(reportCard.time)],['Kills',kills],['Score',score],['Best',reportCard.best]];
  $('report').innerHTML=result.map(([n,v])=>'<div><small>'+n.toUpperCase()+'</small><span>'+v+'</span></div>').join('');
  $('againLabel').textContent=pause?tr('resume'):tr('flyAgain');$('againKey').textContent=pause?'ESC':'ENTER ↵';
  $('hangar').textContent=(coarse?'':'G  /  ')+tr('returnToHangar');
}
function returnHome(){
  state='title';clearInput();sound.clear();sound.level();sound.drive(0,false,true);
  poster.visible=true;arena.visible=false;detachBattle();select(0);paintBoard();overlayState();last=0;
}
function end(win){
  state=win?'win':'lost';clearInput();
  recordFlight(win);
  best=Math.max(best,score);try{localStorage.setItem(SAVE,String(best))}catch{}
  sound.drive(0,false,true);sound.play(win?'win':'wham');overlayState();
}
function pause(){
  if(state==='paused'){state=previous;last=performance.now()}
  else if(state==='battle'||state==='launch'){previous=state;state='paused';clearInput();resetStick(player)}
  else return;
  sound.level();overlayState();
}
function mute(){
  muted=!muted;sound.unlock();sound.level();$('sound').setAttribute('aria-pressed',String(muted));
  $('sound').setAttribute('aria-label',muted?'Enable sound':'Mute');
}
function closeCredits(){
  $('credits').hidden=true;
  $('creditsButton').focus();
}
function openLicenses(){
  const source=typeof thirdPartyLicenses==='string'?thirdPartyLicenses:'';
  const marker=source.indexOf('The MIT License');
  $('threeLicenseText').textContent=marker>=0?source.slice(marker).trim():'MIT license text is included with the project assets.';
  $('russoLicenseText').textContent=marker>=0?source.slice(0,marker).trim():'SIL Open Font License 1.1 text is included with the project assets.';
  $('licenses').hidden=false;$('licensesClose').focus();
}
function closeLicenses(){$('licenses').hidden=true;$('licensesOpen').focus()}
function closeSettings(){$('settings').hidden=true;$('settingsButton').focus()}
function command(code){
  if(!$('licenses').hidden&&code==='Escape'){closeLicenses();return}
  if(!$('settings').hidden&&code==='Escape'){closeSettings();return}
  if(!$('credits').hidden&&code==='Escape'){closeCredits();return}
  if(state==='title'&&code==='KeyB'){showBoard(true);return}
  if(code==='KeyM'){mute();return}
  if(bench){benchKey(code);return}
  if(code==='KeyV'){stepWeather();return}
  if(['title','launch','battle'].includes(state)&&(code==='KeyC'||/^(Digit|Numpad)[1234]$/.test(code))){
    sound.unlock();showSpecial(code==='KeyC'?(special+1)%4:Number(code.at(-1))-1);return;
  }
  if(state==='title'&&code==='KeyU'){sound.unlock();openBench();return}
  if(code==='Escape'||code==='KeyP'){pause();return}
  if(code==='KeyR'||code==='Enter'||code==='NumpadEnter'){
    if(code==='KeyR'||state==='title'||state==='win'||state==='lost')start();
    else if(state==='paused')pause();
    return;
  }
  if(code==='KeyG'&&(state==='paused'||state==='win'||state==='lost')){returnHome();return}
  if(state==='title'){
    if(code==='KeyA'||code==='ArrowLeft')select(-1);
    if(code==='KeyD'||code==='ArrowRight')select(1);
    if(code==='Space'){demo();keys.add(code)}
  }else if(state==='battle'||state==='launch'){
    if(code==='KeyE'||code==='KeyQ')roll(code==='KeyE'?1:-1);
    if(code==='Space')player.tap=.176;
    if(code==='KeyX')player.missile=.246;
    keys.add(code);
  }
}
function input(){
  bindBoard();
  mountControls();
  bindMouse();
  $('skyToggle').onclick=()=>{stepWeather();$('skyToggle').blur()};
  bindBench();
  setSensitivity(sensitivity,false);
  document.querySelectorAll('#handling button').forEach((el,i)=>el.onclick=()=>setSensitivity(i));
  $('prev').onclick=()=>select(-1);$('next').onclick=()=>select(1);
  $('start').onclick=start;$('again').onclick=()=>state==='paused'?pause():start();
  $('fire').onclick=demo;$('sound').onclick=mute;$('hangar').onclick=returnHome;$('touchPause').onclick=pause;
  $('creditsButton').onclick=()=>{$('credits').hidden=false;$('creditsClose').focus()};
  $('creditsClose').onclick=closeCredits;
  $('credits').onclick=e=>{if(e.target===$('credits'))closeCredits()};
  $('settingsButton').onclick=openSettings;
  $('settingsClose').onclick=closeSettings;
  $('settings').onclick=e=>{if(e.target===$('settings'))closeSettings()};
  $('licensesOpen').onclick=openLicenses;$('licensesClose').onclick=closeLicenses;
  $('licenses').onclick=e=>{if(e.target===$('licenses'))closeLicenses()};
  for(const key of ['master','music','sfx','ambience'])$(key+'Volume').oninput=e=>{
    preferences.audio[key]=Number(e.target.value)/100;
    $(key+'Value').value=e.target.value+'%';savePreferences();sound.unlock();sound.setLevels(preferences.audio);
  };
  $('settingsLanguage').onchange=e=>{
    locale=e.target.value==='en'?'en':'vi';preferences.locale=locale;savePreferences();setLocale(locale);onLocaleChange(locale);applyLocale();renderSettings();
    if(!$('operations').hidden)paintBoard();
  };
  $('graphicsQuality').onchange=e=>{preferences.quality=['low','balanced','high'].includes(e.target.value)?e.target.value:'high';savePreferences();resize()};
  $('reduceEffects').onchange=e=>{preferences.reduceEffects=e.target.checked;savePreferences()};
  document.querySelectorAll('[data-setting-sensitivity]').forEach(el=>el.onclick=()=>setSensitivity(Number(el.dataset.settingSensitivity)));
  $('localeToggle').onclick=()=>{locale=locale==='vi'?'en':'vi';preferences.locale=locale;savePreferences();setLocale(locale);onLocaleChange(locale);applyLocale();if(!$('operations').hidden)paintBoard();else overlayState()};
  $('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}};
  addEventListener('keydown',e=>{
    if(e.metaKey||e.altKey||e.ctrlKey)return;
    if(!$('operations').hidden){
      if(e.repeat)return;
      if(codeForBoard(e))e.preventDefault();
      return;
    }
    if(e.target.closest?.('#brief,#changeMission')&&['Space','Enter','NumpadEnter'].includes(e.code))return;
    if(bench?.range&&e.target.matches?.('button:focus-visible')&&['Enter','NumpadEnter'].includes(e.code)&&e.target.closest('#bench')&&!e.target.matches('.offer'))return;
    if(state==='paused'&&e.target.closest?.('#handling')&&['Space','Enter','NumpadEnter'].includes(e.code))return;
    if(['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Space','Enter','NumpadEnter'].includes(e.code))e.preventDefault();
    if(flightMouse.active&&(steerCodes.has(e.code)||e.code==='KeyF'))releaseMouseSteer();
    if(!e.repeat&&!queueDirection(e,true))command(e.code);
  });
  addEventListener('keyup',e=>{if(!queueDirection(e,false))keys.delete(e.code)});
  function blur(){clearInput();if(bench)bench.until=0;if(state==='battle'||state==='launch')pause()}
  addEventListener('blur',blur);document.addEventListener('visibilitychange',()=>{if(document.hidden)blur()});
  addEventListener('resize',()=>{resetMouse();resize();updateMouseDeck();if(bench){if(bench.range)cover(performance.now()*.001);else{drawFlight(0,true);overlayState()}}else if(state==='paused'||state==='lost'||state==='win'){drawFlight(0,true);overlayState()}});
  addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch')return;
    resetMouse();if(!coarse){coarse=true;overlayState()}
  },{capture:true});
  $('follow').onclick=()=>{
    mobilePursuitToggle=!mobilePursuitToggle;
    $('follow').setAttribute('aria-pressed',String(mobilePursuitToggle));
    $('follow').classList.toggle('active',mobilePursuitToggle);
    $('follow').textContent=mobilePursuitToggle?'SEARCH':'PURSUE';
  };
  for(const el of mobileButtons){
    el.onpointerdown=e=>{
      e.preventDefault();
      if(mobilePointerKeys.has(e.pointerId))return;
      el.setPointerCapture(e.pointerId);
      const code=el.dataset.key;
      let keyPointers=mobileKeyPointers.get(code);
      if(!keyPointers){keyPointers=new Set();mobileKeyPointers.set(code,keyPointers)}
      const firstPress=keyPointers.size===0;
      keyPointers.add(e.pointerId);keys.add(code);
      mobilePointerKeys.set(e.pointerId,{code,button:el});
      let buttonPointers=mobileButtonPointers.get(el);
      if(!buttonPointers){buttonPointers=new Set();mobileButtonPointers.set(el,buttonPointers)}
      buttonPointers.add(e.pointerId);el.classList.add('active');
      if(firstPress)command(code);
    };
    el.onpointerup=e=>releaseMobilePointer(e.pointerId);
    el.onpointercancel=e=>releaseMobilePointer(e.pointerId);
    el.onlostpointercapture=e=>releaseMobilePointer(e.pointerId);
  }
  const pad=$('stick');
  const drag=e=>{
    if(!pad.hasPointerCapture(e.pointerId))return;
    const r=pad.getBoundingClientRect(),x=(e.clientX-r.left-r.width/2)/(r.width*.35),y=(e.clientY-r.top-r.height/2)/(r.width*.35);
    const m=Math.max(1,Math.hypot(x,y));
    stick.x=x/m;stick.y=-y/m;
    pad.firstElementChild.style.transform='translate('+stick.x*89+'%,'+(-stick.y*89)+'%)';
  };
  pad.onpointerdown=e=>{e.preventDefault();pad.setPointerCapture(e.pointerId);drag(e)};
  pad.onpointermove=drag;pad.onlostpointercapture=()=>{stick.x=stick.y=0;pad.firstElementChild.style.transform='none'};
}
function advance(delta){
  const steps=Math.ceil(delta*90);
  for(let i=0;i<steps;i++){
    const dt=delta/steps;
    if(state==='launch'){
      const prev=Math.ceil(countdown);countdown-=dt;
      if(countdown<=0){state='battle';countdown=0;sound.play('go')}
      else if(Math.ceil(countdown)!==prev)sound.play('count');
    }else if(state==='battle')battleStep(dt);
    else break;
  }
}
// Preserve both edges of taps that land within one render frame.
const steerCodes=new Set(['KeyA','KeyD','KeyW','KeyS','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);
const steeringEvents=[];
function queueDirection(e,heldDown){
  if(state!=='battle'||!steerCodes.has(e.code))return false;
  const now=performance.now();
  const time=e.timeStamp>0&&e.timeStamp<=now?e.timeStamp:now;
  steeringEvents.push({code:e.code,heldDown,time});
  return true;
}
function advanceFrame(ms,dt){
  if(!steeringEvents.length){advance(dt);return}
  let cursor=ms-dt*1000;
  while(steeringEvents.length&&steeringEvents[0].time<=ms){
    const event=steeringEvents.shift(),edge=Math.max(cursor,event.time);
    if(edge>cursor)advance((edge-cursor)*.001);
    if(state!=='battle')return;
    if(event.heldDown)keys.add(event.code);
    else keys.delete(event.code);
    cursor=edge;
  }
  if(ms>cursor)advance((ms-cursor)*.001);
}
function run(ms){
  const dt=last?clamp((ms-last)*.001,0,.139):0;last=ms;
  if(bench)testTick(ms*.001);
  else if(state==='title')cover(ms*.001);
  else if(state==='launch'||state==='battle'){
    advanceFrame(ms,dt);sound.drive(player.speed,player.boost,!!player.recover||cinema>0);
    if(dt>0){
      frameSeconds+=dt;frameCount++;
      if(frameSeconds>1.11){
        const fps=frameCount/frameSeconds,top=Math.min(pixel,qualityCap(),Math.sqrt(2650000/(W*H)));
        const step=fps<46?-.114:fps>58?.06:0;
        const n=clamp(ratio+step,Math.min(top,.59),top);
        if(Math.abs(n-ratio)>.023){ratio=n;resolution()}
        frameCount=frameSeconds=0;
      }
    }
    // Resizing the drawing buffer clears it. Paint the new resolution this frame.
    drawFlight(dt);
    if(bench||state==='win'||state==='lost')overlayState();
  }
  requestAnimationFrame(run);
}
sound.preheat();
resize();makeCover();input();arena.visible=false;applyLocale();overlayState();
requestAnimationFrame(run);

}
