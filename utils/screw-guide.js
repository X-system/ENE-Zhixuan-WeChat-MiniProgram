// Runtime config-screw.jpg is 1000 x 563. Anchor is on the exposed screw,
// not the barrel casing. Map the same aspectFill crop used by every image layer.
function guideStyle(width,height){
 if(!(Number.isFinite(width)&&Number.isFinite(height)&&width>0&&height>0))return '';
 const scale=Math.max(width/1000,height/563);
 const endX=(width-1000*scale)/2+625*scale;
 const endY=(height-563*scale)/2+305*scale;
 // The floating label uses the same photo-relative geometry. Percentages keep
 // the initial guide aligned even when a short screen caps the photo width.
 const left=width*229/702,top=height*155/(702*9/16);
 return `left:${left/width*100}%;top:${top/height*100}%;width:${Math.max(0,endX-left)/width*100}%;height:${Math.max(0,endY-top)/height*100}%`;
}
module.exports={guideStyle};
