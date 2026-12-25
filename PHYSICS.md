# Overdrive: physics, tracks and AI

This code was run and tested before this document was written. **Port it to TypeScript with the same maths and constants.** Tidy the names and split it into modules, but do not swap in a different model. Tune only after the tests pass.

## How it handles
Speed is split into forward (`vf`) and sideways (`vr`) parts relative to the car. Steering sets a yaw rate limited by grip. When the car rotates, its velocity does not, which creates sideways slip. Grip then removes that slip: quickly when gripping, slowly when drifting. That one difference produces the drift.

**Signs:** Y up, facing +Z at yaw 0. Forward is `(sin yaw, cos yaw)` in `(x, z)`, matching three.js `rotation.y`. Right is `(-cos yaw, sin yaw)`. Positive steer turns right, which *decreases* yaw. Lateral offset `d` is positive to the right of the centreline. Curvature `k` is positive for left turns.

## Reference code
```js
export const CAR={vTop:78,accel:16,brake:32,coast:3,reverseTop:12,latAccel:28,minRadius:9,yawResponse:8,gripRate:9,driftGripRate:2.2,driftYawMul:1.35,driftRecover:0.35,driftKeep:0.6,boostAccel:12,boostTopMul:1.18,boostSeconds:3}
export function buildTrack(pts,step=2){ // pts [x,z,y,width], closed centripetal Catmull-Rom
 const n=pts.length,raw=[];
 for(let i=0;i<n;i++){const P=[pts[(i-1+n)%n],pts[i],pts[(i+1)%n],pts[(i+2)%n]];const t=[0];
  for(let k=1;k<4;k++)t[k]=t[k-1]+Math.sqrt(Math.hypot(P[k][0]-P[k-1][0],P[k][1]-P[k-1][1]));
  for(let s=0;s<200;s++){const u=t[1]+(t[2]-t[1])*s/200;const L=(a,b,ta,tb)=>a.map((v,j)=>v+(b[j]-v)*(u-ta)/(tb-ta));
   const A1=L(P[0],P[1],t[0],t[1]),A2=L(P[1],P[2],t[1],t[2]),A3=L(P[2],P[3],t[2],t[3]);
   raw.push(L(L(A1,A2,t[0],t[2]),L(A2,A3,t[1],t[3]),t[1],t[2]))}}
 const cum=[0];for(let i=1;i<=raw.length;i++){const a=raw[i-1],b=raw[i%raw.length];cum[i]=cum[i-1]+Math.hypot(b[0]-a[0],b[1]-a[1])}
 const length=cum.at(-1),N=Math.round(length/step),S=[];let j=0;
 for(let i=0;i<N;i++){const d=i*length/N;while(cum[j+1]<d)j++;const f=(d-cum[j])/(cum[j+1]-cum[j]),a=raw[j],b=raw[(j+1)%raw.length];S.push({x:a[0]+(b[0]-a[0])*f,z:a[1]+(b[1]-a[1])*f,y:a[2]+(b[2]-a[2])*f,w:a[3]+(b[3]-a[3])*f})}
 for(let i=0;i<N;i++){const a=S[(i-1+N)%N],b=S[(i+1)%N],h=Math.hypot(b.x-a.x,b.z-a.z);S[i].tx=(b.x-a.x)/h;S[i].tz=(b.z-a.z)/h;S[i].grade=(b.y-a.y)/h}
 for(let i=0;i<N;i++){const a=S[(i-3+N)%N],b=S[(i+3)%N];S[i].k=Math.atan2(a.tz*b.tx-a.tx*b.tz,a.tx*b.tx+a.tz*b.tz)/(6*length/N)} // + = left
 return {length,N,ds:length/N,S}}
export function locate(tr,x,z,hint){let bi=0,bd=1e18;const chk=i=>{const s=tr.S[i],d=(s.x-x)**2+(s.z-z)**2;if(d<bd){bd=d;bi=i}};
 if(hint==null)for(let i=0;i<tr.N;i++)chk(i);else for(let o=-15;o<=15;o++)chk((hint+o+tr.N)%tr.N);
 const s=tr.S[bi];return{i:bi,d:(x-s.x)*-s.tz+(z-s.z)*s.tx,s}} // d>0 = right of centre
export const newCar=(tr,i=0,d=0)=>{const s=tr.S[i];return{x:s.x-s.tz*d,z:s.z+s.tx*d,yaw:Math.atan2(s.tx,s.tz),vf:0,vr:0,yawRate:0,grip:1,boost:0,i,d,hits:0}}
export function step(c,inp,tr,dt,P=CAR){
 const v=Math.max(0,c.vf),drift=inp.drift&&Math.abs(inp.steer)>.25&&v>15||(inp.drift&&c.grip<.5&&v>15);
 c.grip=drift?0:Math.min(1,c.grip+dt/P.driftRecover);
 const lerp=(a,b)=>a+(b-a)*c.grip;
 const bo=inp.boost&&c.boost>0;if(bo)c.boost=Math.max(0,c.boost-dt/P.boostSeconds);
 const top=P.vTop*(bo?P.boostTopMul:1);
 let a=inp.throttle*(P.accel+(bo?P.boostAccel:0))*(1-(v/top)**2);
 if(!inp.throttle)a-=P.coast*Math.sign(c.vf)*Math.min(1,Math.abs(c.vf));
 if(inp.brake)a=c.vf>.5?-P.brake*inp.brake:(c.vf>-P.reverseTop?-8*inp.brake:0);
 c.vf+=a*dt;
 const sp=Math.abs(c.vf),ym=Math.min(sp/P.minRadius,P.latAccel/Math.max(sp,1))*lerp(P.driftYawMul,1);
 const target=-inp.steer*ym*Math.sign(c.vf||1);
 c.yawRate+=(target-c.yawRate)*(1-Math.exp(-P.yawResponse*dt));
 const dy=c.yawRate*dt;c.yaw+=dy;
 // world velocity unchanged by yaw: rotate body components
 const f=c.vf*Math.cos(dy)-c.vr*Math.sin(dy),r=c.vf*Math.sin(dy)+c.vr*Math.cos(dy);
 const r2=r*Math.exp(-lerp(P.driftGripRate,P.gripRate)*dt);
 const keep=lerp(P.driftKeep,1); c.vf=Math.sign(f||1)*Math.sqrt(f*f+keep*(r*r-r2*r2));c.vr=r2;
 const slip=Math.atan2(Math.abs(c.vr),Math.max(1,c.vf));
 if(drift)c.boost=Math.min(1,c.boost+dt*.35*Math.min(1,slip/.35));
 const sn=Math.sin(c.yaw),cs=Math.cos(c.yaw);let vx=sn*c.vf-cs*c.vr,vz=cs*c.vf+sn*c.vr;
 c.x+=vx*dt;c.z+=vz*dt;
 const L=locate(tr,c.x,c.z,c.i),lim=L.s.w/2-1.1;c.i=L.i;c.d=L.d;c.slip=slip;c.hit=false;
 if(Math.abs(L.d)>lim){const sg=Math.sign(L.d),nx=-L.s.tz*sg,nz=L.s.tx*sg,o=Math.abs(L.d)-lim;c.x-=nx*o;c.z-=nz*o;const vn=vx*nx+vz*nz;
  if(vn>0){vx-=1.3*vn*nx;vz-=1.3*vn*nz;const k=1-Math.min(.35,vn*.02);vx*=k;vz*=k;c.vf=sn*vx+cs*vz;c.vr=-cs*vx+sn*vz;c.hit=true;if(vn>2)c.hits++}}
 return c}
export function speedProfile(tr,lat=22,brake=20,top=78){const v=tr.S.map(s=>Math.min(top,Math.sqrt(lat/Math.max(1e-4,Math.abs(s.k)))));
 for(let p=0;p<2;p++)for(let i=tr.N-1;i>=0;i--)v[i]=Math.min(v[i],Math.sqrt(v[(i+1)%tr.N]**2+2*brake*tr.ds));return v}
export function bot(c,tr,prof){const look=8+c.vf*.35,s=tr.S[(c.i+Math.round(look/tr.ds))%tr.N];let e=Math.atan2(s.x-c.x,s.z-c.z)-c.yaw;e=Math.atan2(Math.sin(e),Math.cos(e));
 const want=2*c.vf*Math.sin(e)/look,ym=Math.min(c.vf/CAR.minRadius,CAR.latAccel/Math.max(c.vf,1))||1;
 const vt=prof[(c.i+3)%tr.N];return{steer:Math.max(-1,Math.min(1,-want/Math.max(ym,.05))),throttle:c.vf<vt?1:0,brake:c.vf>vt+2?1:0,drift:false,boost:false}}
```

## Track layouts
Each point is `[x, z, y, width]` in metres. The curve is closed, and sample 0 is the start line.
```js
export const TRACKS={
'neon-city':[[0,0,0,18],[0,180,0,18],[0,360,0,18],[45,450,0,17],[150,480,2,16],[260,450,6,16],[300,360,10,16],[370,290,12,16],[480,290,12,17],[580,250,8,17],[610,150,3,17],[570,50,0,16],[470,10,0,16],[400,-60,0,16],[390,-170,0,17],[310,-240,0,17],[190,-240,0,17],[60,-215,0,18],[5,-120,0,18]],
'desert-run':[[0,0,0,20],[20,220,2,20],[60,430,8,20],[170,560,16,18],[330,570,24,18],[440,470,28,18],[560,400,24,18],[700,440,16,19],[830,400,10,19],[880,270,6,19],[810,150,4,18],[670,120,8,18],[560,40,12,18],[570,-110,8,18],[480,-220,4,18],[330,-230,2,18],[230,-150,0,18],[120,-190,0,19],[25,-140,0,20]],
'overdrive-oval':[[0,-250,0,24],[0,0,0,24],[0,250,0,24],[55,390,0,25],[180,450,0,26],[305,390,0,25],[360,250,0,24],[360,0,0,24],[360,-250,0,24],[305,-390,0,25],[180,-450,0,26],[55,-390,0,25]]}
```

## Cars
Merge each entry over the base `CAR` constants.
```js
export const CARS={
  zenra:   {},
  quinque: {vTop:82, accel:14.5, latAccel:27},
  retura:  {vTop:75, accel:18, latAccel:28.5},
  goliath: {vTop:80, accel:14, latAccel:26, driftYawMul:1.45},
}
```

## Measured results
Bot laps use `speedProfile(track, latAccel * 0.85, 20, vTop)`, flying lap, no drift or boost, zero wall hits everywhere.

| Track | Length | Tightest radius | Zenra | Quinque | Retura-E | Goliath |
|---|---|---|---|---|---|---|
| Neon City | 2242 m | 47 m | 41.50 s | 41.99 s | 41.20 s | 42.78 s |
| Desert Run | 2872 m | 36 m | 52.15 s | 52.73 s | 51.79 s | 53.70 s |
| Overdrive Oval | 2179 m | 99 m | 32.13 s | 31.90 s | 32.43 s | 32.57 s |

Six more tracks were laid out later. Their points are in `src/data/tracks.ts`, and these times come from the finished game with the same bot. Every layout keeps its radius above 30 m, its slope below 8% and its legs more than 60 m apart (`sim.test.ts`).

| Track | Length | Tightest radius | Zenra | Quinque | Retura-E | Goliath |
|---|---|---|---|---|---|---|
| Harbor Nine | 2749 m | 50 m | 49.80 s | 50.35 s | 49.49 s | 51.27 s |
| Reactor Loop | 1954 m | 67 m | 32.92 s | 33.18 s | 32.79 s | 33.80 s |
| Glasshouse | 2478 m | 31 m | 47.02 s | 47.60 s | 46.58 s | 48.44 s |
| Skybridge | 3047 m | 74 m | 48.02 s | 48.22 s | 48.03 s | 49.14 s |
| Polar Array | 2732 m | 33 m | 51.64 s | 52.32 s | 51.21 s | 53.25 s |
| Orbital Ring | 2465 m | 147 m | 35.52 s | 35.61 s | 35.66 s | 36.31 s |

Base car on open ground: 0 to 100 km/h in 1.82 s, top speed 78 m/s (281 km/h), 89.5 m/s after 2.9 s of boost, 67 m to stop from top speed.

These are true speeds. The speedometer reads through a curve (`src/ui/speed.ts`) so the figures look like a GT3 car's: the same flat out, lower in corners and off the line, and under 200 mph on boost. Display only.

Full right steer and full throttle for 1.5 s:

| Entry speed | Grip: turned, exit speed | Drift: turned, slip, exit speed, boost gained |
|---|---|---|
| 25 m/s | 66 deg, 44.0 m/s | 98 deg, 25 deg, 38.4 m/s, 43% |
| 40 m/s | 47 deg, 54.9 m/s | 67 deg, 18 deg, 51.4 m/s, 35% |
| 60 m/s | 35 deg, 67.8 m/s | 48 deg, 14 deg, 65.6 m/s, 26% |

## What still has to be written
The code above covers one car alone on a track. These parts are **not** prototyped:

- **Car against car.** Treat each car as a box the size of its model (`size` in `src/data/cars.ts`). This replaced two circles, which let cars overlap by up to 1.1 m. Push overlaps apart equally, exchange velocity along the contact normal with restitution 0.2, cap the change at 6 m/s per car per contact, and add no spin. Then apply the wall check again.
- **Laps.** Keep a continuous progress value per car. Each step add the wrapped change in sample index, in the range -N/2 to N/2. Cars start behind the line with negative progress. Lap 1 begins when progress reaches 0. Require checkpoints in order.
- **Grid.** Rows 9 m apart, first row 8 m behind the line, cars offset 3 m either side of centre.
- **AI drivers.** Start from `bot()`. Pass each car's own parameters instead of the global `CAR`. Give each driver a line offset within 30% of half the road width, faded out in tight corners. Rival strength runs from 0 to 100. Later made harder at the player's request: rivals blend from their own lane toward a racing line (the path of least bending, `racingLine()`), and the tables in `AI` (`tuning.ts`) set line use, corner grip, braking and drifting at 0, 25, 50, 75 and 100. Corner grip is 0.557, 0.713, 0.838, 0.93 and 0.995 of `latAccel`, with up to 4% variation per driver. When closing on a slower car within 25 m, move the offset to the freer side. Rivals race fairly: they start in the lane they are parked in, never move toward a car alongside or across the nose of one about to be (`cutInRoom`, `cutInTime`), and match the speed of a car they cannot pass yet. Use boost out of corners and on straights from strength 30 up.
- **Recovery.** Stationary for 3 s with throttle applied: reset to the centreline.
- **Height and pitch** from interpolated samples. Gravity along the slope is `-9.8 * grade` on forward acceleration at half strength.

`locate()` only searches 15 samples either side of its hint. After a reset or teleport, call it without a hint.

The reference returns new objects from `locate()`. Remove those allocations in the port.

## Required tests
1. Port matches the reference: Zenra bot laps within 0.1 s of the table on all tracks (before slope gravity is added).
2. All 12 car and track pairs finish 3 laps with no wall hits.
3. 0 to 100 km/h between 1.7 and 2.0 s. Top speed within 1 m/s.
4. Steer +1 from yaw 0 moves the car toward -X. Steer -1 moves it toward +X.
5. Drift turns further than grip from 25, 40 and 60 m/s, and fills boost.
6. 60 runs of 60 s with random inputs: no NaN and no car beyond the walls.
7. Same seed and inputs give identical results twice.
8. Every track: closed, tightest radius above 30 m, sections more than 150 m apart along the lap stay 60 m apart, grade under 8%.
9. Six-car races on every track and difficulty: all finish, none stuck, lap counts correct, and stronger rivals are faster.
10. Reversing over the start line and driving back does not award a lap.
