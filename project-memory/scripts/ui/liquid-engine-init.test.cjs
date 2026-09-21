// Exercise the production component ready lifecycle with WeChat's selector grammar.
// Official contract: wechat-miniprogram/api-typings, SelectorQuery.select/selectAll.
// Tag selectors such as "canvas" are not supported by native SelectorQuery.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const root = path.resolve(__dirname, '../../..')
const source = fs.readFileSync(path.join(root, 'components/liquid-engine/index.js'), 'utf8')
function setup({ missing, gpuError, deferred = false } = {}) {
  let definition, rendererCalls = 0, scheduled = 0, finishQuery
  const notices = [], selected = [], warnings = []
  const nodes = Object.fromEntries(['background','processor','paint'].map(id=>[id,{
    kind:id==='processor'?'webgl':'2d',
    requestAnimationFrame(){scheduled++;return scheduled},
    cancelAnimationFrame(){}
  }]))
  if(missing)delete nodes[missing]
  const page={setData(patch){if(patch.liquidNotice)notices.push(patch.liquidNotice)}}
  const query={
    select(s){selected.push({s,all:false});return this},
    selectAll(s){selected.push({s,all:true});return this},
    fields(){return this},
    exec(cb){
      finishQuery=()=>{
        const result=selected.map(({s,all})=>{
          const node=/^#[a-zA-Z][\w-]*$/.test(s)?nodes[s.slice(1)]:null
          return all?(node?[{node}]:[]):(node?{node}:null)
        })
        cb(result)
      }
      if(!deferred)finishQuery()
    }
  }
  vm.runInNewContext(source,{
    Component:d=>definition=d,
    require:n=>n.includes('renderer')?{createRenderer(canvas){
      rendererCalls++;assert.equal(canvas,nodes.processor)
      if(gpuError)throw Error('GPU initialization test failure')
      return {dispose(){}}
    }}:n.includes('page')?{attach(id,engine){engine.page=page},detach(){}}:{},
    Number,Date,Math,console:{error(...args){warnings.push(args)}}
  })
  const engine={...definition.methods,properties:{scope:77},createSelectorQuery:()=>query}
  return {engine,ready(){definition.lifetimes.ready.call(engine)},detach(){definition.lifetimes.detached.call(engine)},finish(){finishQuery()},notices,selected,
    calls:()=>rendererCalls,frames:()=>scheduled}
}
{
 const t=setup();t.ready()
 assert.equal(t.calls(),1,'valid native nodes must reach WebGL initialization; a tag query returns no nodes')
 assert.equal(t.frames(),1)
 assert.equal(t.notices.length,0)
 assert.deepEqual(t.selected.map(x=>x.s),['#background','#processor','#paint'])
}
{
 const t=setup({missing:'paint'});t.ready()
 assert.equal(t.calls(),0)
 assert.equal(t.notices.length,1)
 assert.match(t.notices[0].content,/G01/)
 assert.ok(!t.notices[0].content.includes('当前设备'))
}
{
 const t=setup({gpuError:true});t.ready()
 assert.equal(t.calls(),1)
 assert.equal(t.notices.length,1)
 assert.match(t.notices[0].content,/G02/)
 assert.equal(t.frames(),0)
}
{
 const t=setup({deferred:true});t.ready();t.detach();t.finish()
 assert.equal(t.calls(),0);assert.equal(t.frames(),0)
}
console.log('PASS native ID queries, missing node diagnosis, genuine GL initialization failure, detach during initialization')
