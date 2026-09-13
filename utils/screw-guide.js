// The aspectFill image is 1280 x 720. Anchor is on the screw centre, not casing.
function guideStyle(width,height,rpx){
 if(!(width>0&&height>0&&rpx>0))return '';
 const scale=Math.max(width/1280,height/720);
 const endX=(width-1280*scale)/2+800*scale;
 const endY=(height-720*scale)/2+390*scale;
 const left=229*rpx,top=155*rpx;
 return `left:${left}px;top:${top}px;width:${Math.max(0,endX-left)}px;height:${Math.max(0,endY-top)}px`;
}
module.exports={guideStyle};
