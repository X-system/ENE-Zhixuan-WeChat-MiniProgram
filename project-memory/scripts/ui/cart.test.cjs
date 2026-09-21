const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../../..');
const source = fs.readFileSync(path.join(root, 'pages/cart/index.js'), 'utf8');
function setup() {
  let definition;
  const storage = { 'ene-cart': [{key:'a',machine:{id:'a'},quantity:1},{key:'b',machine:{id:'b'},quantity:2}] };
  const app = {globalData:{layout:{},selectedMachine:null}};
  const routes = [];
  const wx = {getStorageSync:k=>storage[k],setStorageSync:(k,v)=>storage[k]=v,navigateTo:x=>routes.push(x),reLaunch:x=>routes.push(x),showToast:()=>{}};
  vm.runInNewContext(source,{Page:d=>definition=d,wx,getApp:()=>app,require:n=>n.endsWith('liquid-page')?require(path.join(root,'utils/liquid-page.js')):n.endsWith('layout')?{getLayout:()=>({})}:{tap:()=>{}}});
  const page = {...definition,data:structuredClone(definition.data),setData:d=>Object.assign(page.data,d)};
  page.onShow();return {page,storage,app,routes};
}
const event = key=>({currentTarget:{dataset:{key}}});
{
  const {page,storage}=setup();
  page.del(event('a')); page.del(event('a')); page.plus(event('a')); page.minus(event('a'));
  assert.equal(storage['ene-cart'].length,1);assert.equal(storage['ene-cart'][0].key,'b');assert.equal(storage['ene-cart'][0].quantity,2);
  page.minus(event('b'));page.minus(event('b'));assert.equal(storage['ene-cart'][0].quantity,1);
}
{
  const {page,app,routes}=setup();
  page.openItem(event('a'));page.openItem(event('a'));assert.equal(routes.length,1);
  routes[0].fail();assert.equal(app.globalData.selectedMachine,null);
  page.openItem(event('b'));assert.equal(routes.length,2);routes[0].fail();assert.equal(app.globalData.selectedMachine.id,'b');
}
{
  const {page,routes}=setup();page.products();assert.equal(routes.length,1);
  page.onHide();page.home();assert.equal(routes.length,1);
  page.onShow();routes[0].fail();assert.equal(page.data.navIndex,2);
  page.home();assert.equal(routes.length,2);routes[1].fail();assert.equal(page.data.navIndex,2);
}
console.log('3 cart replay scenarios passed: stale taps, route locking, hide/return/failure.');
