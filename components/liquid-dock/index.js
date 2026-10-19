const {navLayout, recoverySquash} = require('./nav-layout')
const {createRenderer} = require('./renderer')
const {buildNavContent} = require('./nav-content')
const {createSpring, stepSpring} = require('./lens-spring')
const {cacheLuminance, dockLuminance} = require('./backdrop-tone')
const {paintPageBand} = require('./page-band')
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
const TABS = [{id:'purchase',label:'购机',icon:'home'},{id:'accessories',label:'配件',icon:'machines'},
  {id:'wishlist',label:'心愿单',icon:'heart'},{id:'account',label:'我的',icon:'profile'}]
function colorRgb(hex) {
  const raw = String(hex || '#ffffff').replace('#', '')
  const h = raw.length === 3 ? raw.split('').map(x => x + x).join('') : raw
  return /^[0-9a-f]{6}$/i.test(h) ? [0,2,4].map(i => parseInt(h.slice(i,i+2),16)/255) : [1,1,1]
}

Component({
  options: {styleIsolation:'isolated'},
  properties: {
    active: {type:Number,value:0,observer(value) {
      if (!this._initialized) return
      const selected = clamp(Math.round(Number(value) || 0),0,3)
      if (selected === this.data.selected) return
      this.setData({selected})
      this._active = selected
      this._lensX = navLayout(this._width).center(selected)
      this._motion = null; this._navGesture = null; this._lift = 0
      this.requestFrame()
    }},
    visible: {type:Boolean,value:true,observer(value) {
      if (!this._initialized) return
      if (value) this.resume(); else this.pause()
    }},
    backgroundSrc: {type:String,value:'',observer(value) { if (this._initialized) this.loadBackdrop(value) }},
    backgroundRect: {type:Object,value:null,observer(value) { this.setBackgroundRect(value) }},
    backgroundColor: {type:String,value:'#ffffff',observer(value) { this._backgroundColor = colorRgb(value); this.updateTone(); this.requestFrame() }}
  },
  data: {ready:false,selected:0,tabs:TABS,canvasBottom:0},
  lifetimes: {
    attached() {
      this._initialized = true; this._destroyed = false; this._generation = 0; this._imageGeneration = 0
      this._hidden = !this.properties.visible; this._pageHidden = false
      this._active = clamp(Math.round(Number(this.properties.active) || 0),0,3)
      this._press = 0; this._lift = 0; this._squash = 0; this._scrollY = 0; this._height = 128
      this._backgroundColor = colorRgb(this.properties.backgroundColor)
      this._pageItems = null; this._pageImages = {}; this._pageBandActive = false
      // The host can supply its measured viewport before attached finishes.
      // Preserve that direct update instead of restoring the initial bound rect.
      this._backgroundRect = this._backgroundRect || this.properties.backgroundRect
      this.setData({selected:this._active}); this.updateLayout()
    },
    ready() { this.startRenderer() },
    detached() { this.dispose() }
  },
  pageLifetimes: {
    hide() { this._pageHidden = true; this.pause() },
    show() { this._pageHidden = false; if (this.properties.visible) this.resume() },
    resize() { this.updateLayout(() => this.startRenderer()) }
  },
  methods: {
    updateLayout(done) {
      let info={}
      try { info=wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync() } catch (_) {}
      this._width=Math.max(280,info.windowWidth||375)
      this._dpr=clamp(info.pixelRatio||1,1,4)
      const safeBottom=info.safeArea ? clamp((info.screenHeight||info.windowHeight)-info.safeArea.bottom,0,44) : 0
      const canvasBottom=safeBottom-20
      this._stageTop=(info.windowHeight||812)-canvasBottom-128
      this._navY=32
      this._lensX=navLayout(this._width).center(this.data.selected)
      this._tailSpring=createSpring(this._lensX); this._springTime=0; this._tailLag=0
      this.updateTone()
      this.setData({canvasBottom},done)
    },
    startRenderer() {
      if (this._destroyed) return
      this._hidden=this._pageHidden||!this.properties.visible
      const generation=++this._generation
      this.stopFrame(); clearTimeout(this._iconTimeout)
      this.clearNavImages()
      if (this._renderer) this._renderer.dispose()
      this._renderer=null; this._motion=null; this._navGesture=null; this._lift=0; this._squash=0; this._rebound=null
      this.setData({ready:false})
      this.createSelectorQuery().select('#glassCanvas').fields({node:true,size:true})
        .select('#sceneCanvas').fields({node:true,size:true})
        .select('#navCanvas').fields({node:true,size:true})
        .select('#pageCanvas').fields({node:true,size:true}).exec(results => {
          if(this._destroyed||generation!==this._generation) return
          try {
            this._canvas=results && results[0] && results[0].node
            this._scene=results && results[1] && results[1].node
            this._navCanvas=results && results[2] && results[2].node
            this._pageCanvas=results && results[3] && results[3].node
            if(!this._canvas||!this._scene||!this._navCanvas||!this._pageCanvas) throw new Error('Canvas nodes unavailable')
            this._renderer=createRenderer(this._canvas,{width:this._width,height:128,dpr:this._dpr,transparent:true,onRestore:()=>this.requestFrame()})
            this.uploadSolid()
            this.loadNavImages(generation)
            this.loadBackdrop(this.properties.backgroundSrc)
            if(this._pageItems) this.drawPageBand()
          } catch(error) {this.fail(error.message)}
        })
    },
    uploadSolid() {
      this._backdropLoaded=false; this._backdropLuminance=null
      this._pageBandActive=false
      this.updateTone()
      if (!this._renderer) return
      this._renderer.setBackdrop({width:1,height:1,logicalWidth:1,logicalHeight:1,data:new Uint8Array([255,255,255,255])})
      this._renderer.setPageTextMask(null)
      this.requestFrame()
    },
    loadBackdrop(src) {
      const generation=++this._imageGeneration
      clearTimeout(this._imageTimeout)
      if(this._image) {this._image.onload=null;this._image.onerror=null}
      this._image=null
      if(!this._scene) {this.updateTone(); return}
      this.uploadSolid()
      if(!src) { if(this._pageItems) this.drawPageBand(); return }
      const img=this._scene.createImage(); this._image=img
      const fail=() => {
        if(this._destroyed||generation!==this._imageGeneration) return
        clearTimeout(this._imageTimeout); this.uploadSolid()
        this.triggerEvent('backdroperror',{src})
      }
      img.onload=() => {
        if(this._destroyed||generation!==this._imageGeneration) return
        clearTimeout(this._imageTimeout)
        try {
          const scale=Math.min(1,2048/Math.max(img.width,img.height))
          const w=Math.max(1,Math.round(img.width*scale)),h=Math.max(1,Math.round(img.height*scale))
          this._scene.width=w;this._scene.height=h
          const ctx=this._scene.getContext('2d')
          ctx.drawImage(img,0,0,w,h)
          const pixels=ctx.getImageData(0,0,w,h)
          this._backdropLuminance=cacheLuminance(pixels,img.width,img.height)
          if(this._renderer) this._renderer.setBackdrop({width:w,height:h,logicalWidth:img.width,logicalHeight:img.height,
            data:new Uint8Array(pixels.data.buffer,pixels.data.byteOffset,pixels.data.byteLength)})
          this._backdropLoaded=true; this.updateTone(); this.requestFrame()
        } catch(_) {fail()}
      }
      img.onerror=fail
      this._imageTimeout=setTimeout(fail,10000)
      img.src=src
    },
    setBackgroundRect(rect) {
      this._backgroundRect=rect
      this.updateTone(); this.requestFrame()
    },
    setPageBand(items, backgroundColor) {
      this._pageItems=Array.isArray(items) ? items : []
      this._pageColor=backgroundColor || '#ffffff'
      this.drawPageBand()
    },
    pageImage(src) {
      if(!src || !this._pageCanvas) return null
      const cached=this._pageImages[src]
      if(cached) return cached.ready ? cached.image : null
      const image=this._pageCanvas.createImage()
      const entry={image,ready:false}
      this._pageImages[src]=entry
      image.onload=()=>{if(this._destroyed || this._pageImages[src]!==entry)return;entry.ready=true;this.drawPageBand()}
      image.onerror=()=>{if(this._pageImages[src]===entry)entry.failed=true}
      image.src=src
      return null
    },
    drawPageBand() {
      if(this._destroyed||!this._renderer||!this._pageCanvas||!this._pageItems)return
      try {
        const source=paintPageBand(this._pageCanvas,this._width,Math.min(this._dpr,2),this._stageTop,this._pageColor,this._pageItems,
          src=>this.pageImage(src))
        this._renderer.setBackdrop(source)
        this._renderer.setPageTextMask(source.textMask)
        this._pageBandActive=true
        this.requestFrame()
      } catch(error) {this._pageBandActive=false;this.triggerEvent('backdroperror',{message:String(error.message||error)})}
    },
    updateTone() {
      if(!this._initialized||!this._width) return
      const value=dockLuminance(this._backdropLuminance,this._backgroundRect,this._backgroundColor,this._width,this._stageTop)
      this._backdropBrightness=value

    },
    renderBackgroundRect() {
      const r=this._backgroundRect
      if(!this._backdropLoaded||!r||!(r.width>0)||!(r.height>0)) return {x:-10,y:-10,width:0,height:0}
      return {x:Number(r.x)||0,y:(Number(r.y)||0)-this._stageTop,width:Number(r.width),height:Number(r.height)}
    },
    clearNavImages() {
      Object.values(this._navImages||{}).forEach(img=>{img.onload=null;img.onerror=null})
      this._navImages={}
    },
    loadNavImages(generation) {
      let remaining=this.data.tabs.length*2
      this._iconTimeout=setTimeout(()=>{if(!this._destroyed&&generation===this._generation)this.fail('Navigation icons timeout')},10000)
      this.data.tabs.forEach(tab=>['idle','active'].forEach(state=>{
        const name=tab.icon+'-'+state,img=this._navCanvas.createImage()
        this._navImages[name]=img
        img.onload=()=>{
          if(this._destroyed||generation!==this._generation) return
          if(--remaining===0) {
            clearTimeout(this._iconTimeout)
            try {
              this._renderer.setNavContent(buildNavContent(this._navCanvas,this._width-32,this.data.tabs,this.data.selected,this._navImages,this._dpr))
              this.setData({ready:true}); this.requestFrame(); this.triggerEvent('ready')
            } catch(error) {this.fail(error.message)}
          }
        }
        img.onerror=()=>{if(!this._destroyed&&generation===this._generation)this.fail('Navigation icons unavailable')}
        img.src='/assets/nav-icons/'+name+'.png'
      }))
    },
  requestFrame() {
    if (this._frame != null || this._hidden || this._destroyed || !this._renderer) return
    const callback = () => {
      this._frame = null
      if (this._destroyed || this._hidden || !this._renderer) return
      const now = Date.now()
      let animate = false
      if (this._motion) {
        const motion = this._motion
        const elapsed = now - motion.start
        const t = clamp(elapsed / motion.travel, 0, 1)
        // Immediate velocity: no ease-in dead period after touchstart.
        const ease = 1 - Math.pow(1 - t, 3)
        this._active = motion.from + (motion.to - motion.from) * ease
        this._lensX = motion.x + (motion.targetX - motion.x) * ease
        this._lensDY = 0
        const rise = 1 - Math.pow(1 - clamp(elapsed / 110, 0, 1), 3)
        this._lift = motion.lift + (1 - motion.lift) * rise
        // Arrival -> brief visible glass -> smooth recovery; never shrink in transit.
        const recovering = motion.releaseAt != null
        const fallT = recovering ? clamp((now - motion.releaseAt) / 180, 0, 1) : 0
        this._lift *= 1 - fallT * fallT * (3 - 2 * fallT)
        this._stretch = 0
        animate = t < 1 || rise < 1 || recovering
        if (fallT === 1) {
          this._active = motion.to; this._lensX = motion.targetX
          this._lift = 0; this._motion = null; animate = false
          this._rebound = {start: motion.releaseAt + 180}
        }
      } else if (this._navGesture) {
        const t = clamp((now - this._navGesture.start) / 110, 0, 1)
        this._lift = this._navGesture.lift + (1 - this._navGesture.lift) * (1 - Math.pow(1 - t, 3))
        this._stretch = 0
        animate = t < 1
      }

      if (this._rebound) {
        const elapsed = now - this._rebound.start
        this._squash = recoverySquash(elapsed)
        if (elapsed >= 260) { this._rebound = null; this._squash = 0 }
        else animate = true
      }

      const fluid = (this._navGesture && this._navGesture.moved) || (this._motion && this._motion.fluid)
      if (fluid && this._lift > .001) {
        if (!this._tailSpring) this._tailSpring = createSpring(this._lensX)
        const elapsed = this._springTime ? (now - this._springTime) / 1000 : 1 / 60
        const tail = stepSpring(this._tailSpring, this._lensX, elapsed, navLayout(this._width).item * .85)
        this._tailLag = tail.lag
        animate = animate || tail.moving
      } else {
        this._tailSpring = createSpring(this._lensX)
        this._tailLag = 0
      }
      this._springTime = now
      try {
        if (this._renderer.render({scrollY: 0, controlledBackground: !this._pageBandActive, backgroundRect: this.renderBackgroundRect(), backgroundColor: this._backgroundColor, backgroundLuminance: this._backdropBrightness, active: (this._lensX - navLayout(this._width).left) / navLayout(this._width).item - .5, press: this._press,
          navY: this._navY, lensX: this._lensX, lensDY: 0, tailLag: this._tailLag, lift: this._lift, squash: this._squash, stretch: this._stretch, refraction: 1, blur: 1, tint: .14, plain: false}) === false) {
          throw new Error('图形上下文不可用，请点重新尝试')
        }
      } catch (error) { this.fail(error.message); return }
      if (animate) this.requestFrame()
    }
    this._frameIsTimeout = !this._canvas || typeof this._canvas.requestAnimationFrame !== 'function'
    this._frame = this._frameIsTimeout ? setTimeout(callback, 16) : this._canvas.requestAnimationFrame(callback)
  }
,
  stopFrame() {
    if (this._frame == null) return
    if (this._frameIsTimeout) clearTimeout(this._frame)
    else if (this._canvas && this._canvas.cancelAnimationFrame) this._canvas.cancelAnimationFrame(this._frame)
    this._frame = null
  }
,
  beginMotion(selected, fluid = false, held = false) {
    const now = Date.now()
    const targetX = navLayout(this._width).center(selected)
    const travel = fluid ? 140 : 170
    this._rebound = null
    this._squash = 0
    this._motion = {from: this._active, to: selected, x: this._lensX,
      targetX, fluid, lift: this._lift || 0, start: now, travel,
      releaseAt: held ? null : now + travel + 15}
    this.requestFrame()
  }
,
  settleTab(selected, fluid = false) {
    const now = Date.now()
    if (!fluid && this._motion && this._motion.to === selected) {
      // Finish the travel already started on touch-down; do not restart it on lift.
      this._motion.releaseAt = Math.max(now, this._motion.start + this._motion.travel + 15)
    } else this.beginMotion(selected, fluid)
    const previous = this.data.selected
    this.setData({selected})
    if (previous !== selected) this.triggerEvent('change', {index: selected, id: this.data.tabs[selected].id})
    this.requestFrame()
  }
,
  selectTab(event) {
    // touchend handles normal taps; this remains available to accessibility activation.
    if (Date.now() - (this._lastNavTouch || 0) < 450) return
    const selected = Number(event.currentTarget.dataset.index)
    if (!Number.isInteger(selected) || selected < 0 || selected > 3) return
    this.settleTab(selected)
  }
,
  onNavStart(event) {
    if (!this.data.ready) return
    const touch = event.touches && event.touches[0]
    if (!touch) return
    const index = clamp(Math.floor((touch.clientX - navLayout(this._width).left) / navLayout(this._width).item), 0, 3)
    this._motion = null
    this._tailSpring = createSpring(this._lensX)
    this._springTime = Date.now()
    this._tailLag = 0
    this._navGesture = {start: Date.now(), lift: this._lift || 0, x: touch.clientX, y: touch.clientY,
      previousX: touch.clientX, index, original: this.data.selected, moved: false,
      offset: index === this.data.selected ? this._lensX - touch.clientX : 0}
    this.beginMotion(index, false, true)
  }
,
  onNavMove(event) {
    const touch = event.touches && event.touches[0], g = this._navGesture
    if (!g || !touch) return
    if (Math.abs(touch.clientX - g.x) > 3) g.moved = true
    if (g.moved) {
      this._motion = null
      g.dx = touch.clientX - g.previousX
      g.previousX = touch.clientX
      const layout = navLayout(this._width)
      this._lensX = clamp(touch.clientX + g.offset, layout.center(0), layout.center(3))
      this._lensDY = 0
    }
    this.requestFrame()
  }
,
  onNavEnd() {
    const g = this._navGesture
    if (!g) return
    const selected = g.moved ? clamp(Math.round((this._lensX - navLayout(this._width).left) / navLayout(this._width).item - .5), 0, 3) : g.index
    this._navGesture = null
    this._lastNavTouch = Date.now()
    this.settleTab(selected, g.moved)
  }
,
  onNavCancel() {
    const g = this._navGesture
    this._navGesture = null
    this._lastNavTouch = Date.now()
    if (g) { this._motion = null; this.settleTab(g.original, g.moved) }
  }    ,
    onCanvasError() { this.fail('WebGL context unavailable') },
    pause() {
      this._hidden=true;this._motion=null;this._navGesture=null;this._rebound=null;this._lift=0;this._squash=0
      this._tailLag=0;this._springTime=0;this._tailSpring=null;this._press=0
      this._active=this.data.selected;this._lensX=navLayout(this._width||375).center(this.data.selected)
      this.stopFrame()
    },
    resume() {
      if(this._destroyed||this._pageHidden||!this.properties.visible) return
      this._hidden=false;if(this._pageItems)this.drawPageBand();this.requestFrame()
    },
    fail(message) {
      if(this._destroyed) return
      this._generation++;this._imageGeneration++
      this.pause();clearTimeout(this._iconTimeout);clearTimeout(this._imageTimeout);this.clearNavImages()
      if(this._image) {this._image.onload=null;this._image.onerror=null}
      if(this._renderer) this._renderer.dispose()
      this._renderer=null;this.setData({ready:false})
      this.triggerEvent('rendererror',{message:String(message||'WebGL unavailable')})
      // Background sampling is independent of WebGL and remains useful to the fallback.
      if(this._scene&&!this._backdropLuminance) this.loadBackdrop(this.properties.backgroundSrc)
    },
    dispose() {
      this._destroyed=true;this._generation++;this._imageGeneration++;this.pause()
      clearTimeout(this._imageTimeout);clearTimeout(this._iconTimeout);this.clearNavImages()
      if(this._image){this._image.onload=null;this._image.onerror=null}
      Object.values(this._pageImages||{}).forEach(entry=>{entry.image.onload=null;entry.image.onerror=null})
      this._pageImages={}
      if(this._renderer)this._renderer.dispose()
      this._renderer=null;this._canvas=null;this._scene=null;this._navCanvas=null;this._pageCanvas=null;this._image=null;this._backdropLuminance=null
    }
  }
})
