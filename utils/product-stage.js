// Camera calibrated against the homepage photographs, in their 900x1200 frame.
// The room is a separate fixed image; only the product receives orbit/pan/zoom.
const stages={
 EA:{yaw:-0.5427373,pitch:-0.0575948,distance:18.5957970,center:[-0.6494337,1.8310214,0],focal:1683.5564588},
 MA:{yaw:0.6966969,pitch:-0.0473814,distance:18.7479446,center:[0.4760969,1.5965576,0],focal:1660.2029077}
};
function stageProjection(width,height,series,zoom=1){
 const s=stages[series]||stages.EA,cover=Math.max(width/900,height/1200),f=s.focal*cover*zoom,near=3,far=70;
 return new Float32Array([2*f/width,0,0,0,0,2*f/height,0,0,0,0,-(far+near)/(far-near),-1,0,0,-2*far*near/(far-near),0]);
}
module.exports={stages,stageProjection};
