// A user's gesture owns the camera until five seconds after the final finger lifts.
const TAU=Math.PI*2;
const home=()=>({yaw:0,pitch:0,zoom:1,panX:0,panY:0});
function createViewState(options={}){const idle=options.idleMs||5000,speed=options.rotationSpeed||.000075;let view=home(),touching=false,lastInput=null,restore=null;
 return {
  input(next,now){view={...next};touching=true;lastInput=now;restore=null;return {...view}},
  release(now){touching=false;lastInput=now;restore=null},
  reset(){view=home();touching=false;lastInput=null;restore=null;return {...view}},
  tick(now,dt,reduced=false){
   if(touching||reduced||options.autoRotate===false&&options.autoRestore===false)return {...view};
   if(lastInput!==null){if(options.autoRestore===false||now-lastInput<idle)return {...view};
    if(!restore){restore={start:now,from:{...view,yaw:Math.atan2(Math.sin(view.yaw),Math.cos(view.yaw))}}}
    const t=Math.min(1,(now-restore.start)/850),e=t*t*(3-2*t);
    for(const k of ['yaw','pitch','panX','panY'])view[k]=restore.from[k]*(1-e);view.zoom=restore.from.zoom+(1-restore.from.zoom)*e;
    if(t>=1){lastInput=null;restore=null;view=home()}return {...view};
   }
   if(options.autoRotate!==false)view.yaw=(view.yaw+Math.min(100,Math.max(0,dt))*speed)%TAU;
   return {...view};
  }
 }
}
module.exports={createViewState};
