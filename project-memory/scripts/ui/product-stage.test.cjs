const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../../..'),{stages,stageProjection}=require(root+'/utils/product-stage'),{sceneAt}=require(root+'/utils/machine-3d');
for(const series of ['EA','MA']){
 const s=stages[series];assert.ok(s.focal>1000&&s.distance>12);assert.ok(series==='EA'?s.yaw<0:s.yaw>0,'reference photos show opposite machine ends');
 const a=stageProjection(393,524,series),b=stageProjection(320,426.6666667,series);assert.ok(Math.abs(a[0]-b[0])<1e-6&&Math.abs(a[5]-b[5])<1e-6,'same photo framing at equal aspect');
 assert.equal(stageProjection(393,524,series,2)[0],a[0]*2);assert.ok(a[14]<-6,'near plane preserves depth for close panel surfaces');
 const model=sceneAt('showroom',0,series);assert.ok(model.nodes.every(n=>!n.fx),'no rotating room, plinth or ground-shadow mesh in product scene');
}
const component=fs.readFileSync(root+'/components/product-viewer/index.wxml','utf8');assert.ok(!component.includes('product-fallback'));assert.ok(!component.includes('machine-{{'));assert.ok(component.includes('product-stage-backdrop')&&component.includes('bindload="backdropLoaded"'));
const home=fs.readFileSync(root+'/pages/home/index.wxml','utf8');assert.ok(home.includes("modelMode[scene.id]?'photo-hidden'"),'3D intent hides photo before readiness');assert.ok(component.includes('model-loading')&&component.includes("active && !ready"));assert.ok(home.includes('prepare="{{activeTab===0 && seriesId===scene.id'));assert.ok(!home.includes('top:{{heroHeadingTop + 85}}px;height:'));
console.log('PASS photo-relative perspective, stable room layer, complete-frame handoff and no alternate loading photo');
