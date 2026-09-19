// The compact configuration stage is aspectFill from a 1280 × 720 source.
// Its connector starts at the right edge of the on-stage specification label.
function compactGuideStyle(width,height,rpx){
 if(!(width>0&&height>0&&rpx>0))return ''
 const scale=Math.max(width/1280,height/720)
 const endX=(width-1280*scale)/2+800*scale
 const endY=(height-720*scale)/2+390*scale
 const left=174*rpx,top=64*rpx
 return `left:${left}px;top:${top}px;width:${Math.max(0,endX-left)}px;height:${Math.max(0,endY-top)}px`
}
module.exports={compactGuideStyle}
