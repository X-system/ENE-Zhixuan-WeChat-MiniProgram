const assert = require('node:assert/strict')
const {createSpring,stepSpring,lensGeometry} = require('../liquid-glass-miniprogram/lib/lens-spring')
function run(speed,hz) {
 const s=createSpring(60),dt=1/hz;let target=60,peak=0,surge=false,settled=false
 for(let i=0;i<hz*2;i++) {
   if(i<hz*.2)target+=speed*dt
   const r=stepSpring(s,target,dt,72)
   if(i<hz*.2)peak=Math.max(peak,Math.abs(r.lag))
   else if(r.lag<-.1)surge=true
   if(i>hz && !r.moving)settled=true
 }
 return {peak,surge,settled}
}
const fast=run(1000,60),slow=run(25,60)
assert.ok(fast.peak>slow.peak*10,'fast movement must stretch much more than slow movement')
assert.ok(fast.surge,'tail momentum must pass the stopped head')
assert.ok(fast.settled,'RAF must be able to stop after settling')
for(const hz of [30,60,120])assert.ok(run(1000,hz).settled)
assert.ok(Math.abs(run(1000,30).peak-run(1000,120).peak)<10,'time-based spring should not depend on event count')
for(const width of [280,375,430])for(const lag of [-100,0,100])for(const x of [-300,60,1000]){
 const g=lensGeometry(width,550,0,1,x,lag)
 assert.equal(g.y+g.height/2,582,'vertical center must never move')
 assert.ok(g.x>=9.99 && g.x+g.width<=width-9.99,'deformed lens must remain on screen')
}
const normal=lensGeometry(375,550,1,1,180,0),long=lensGeometry(375,550,1,1,180,65)
assert.ok(long.width>normal.width*1.4)
assert.ok(long.height<normal.height)
console.log('PASS velocity stretch, stop surge, 30/60/120Hz settling and horizontal bounds',fast,slow)


const {navLayout,recoverySquash} = require('../liquid-glass-miniprogram/lib/nav-layout')
for(const width of [280,375,430,768]) {
 const layout=navLayout(width)
 for(let i=0;i<4;i++) {
  const shape=lensGeometry(width,550,i,0,layout.center(i),0)
  assert.equal(shape.x+shape.width/2,layout.center(i),'resting endpoints must stay centered on their icon')
  assert.ok(shape.x>=20-1e-8 && shape.x+shape.width<=width-20+1e-8)
 }
 assert.equal(layout.center(0)+layout.center(3),width,'endpoint layout must be mirrored')
}
assert.equal(recoverySquash(0),0)
assert.equal(recoverySquash(60),.55)
assert.ok(recoverySquash(120) > recoverySquash(220))
for(let t=0;t<=260;t+=5) assert.ok(recoverySquash(t)>=0 && recoverySquash(t)<=.55)
assert.equal(recoverySquash(260),0)
console.log('PASS symmetric endpoint centers and bounded squash/rebound')
