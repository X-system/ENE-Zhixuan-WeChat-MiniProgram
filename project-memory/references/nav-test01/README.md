# NAV-test01 → 首页液态玻璃导航

来源：`X-system/ENE-Zhixuan-WeChat-MiniProgram` 的 `NAV-test01@81a93cfb940677532c4e9bf95aa54e83e58e1171`，`experiments/liquid-glass-miniprogram`。该实验预览11得到用户认可，其运行源码来源提交为 `3f2eaa`。本组件集成与四栏目文案是新实现，仍待本轮微信真机验收；没有改动实验分支。

保留原双层光学 shader、连续灰色/玻璃材质、横向拖尾弹簧、同一布局坐标、原生 DPR（最高4）、170ms点按移动/140ms拖动吸附/15ms短展示/180ms材质收回/260ms轻柔恢复。灰块不预先画入透明折射输入。两个光学 FBO 仍仅128 CSS px高；组件最终canvas也仅128 CSS px高。

集成修改：输出导航以外透明，不遮盖真实WXML；传入同一主视觉图片及其容器当前视口坐标，为底座提供可控纹理；添加首页四栏目、show/hide资源管理、无WebGL时可使用的静态导航回退。回退不是液态玻璃模拟。

## 接口

页面 JSON：`"usingComponents":{"liquid-dock":"/components/liquid-dock/index"}`。

```xml
<liquid-dock id="homeDock" active="{{dockIndex}}" visible="{{showDock}}"
  background-src="{{dockImage}}" background-rect="{{dockRect}}"
  background-color="#ffffff" bindchange="onDockChange" />
```

- `active`：0购机 / 1配件 / 2心愿单 / 3我的。外部更新立即对齐；手势中只预览，松手后触发`change`。
- `visible`：隐藏时暂停渲染，恢复不重新上传图标。宿主页面隐藏时也自动暂停。
- `backgroundSrc`：本地包图片或可读取的图片地址，使用与页面相同的图片；空值代表纯色。
- `backgroundRect`：`{x,y,width,height}`，图片容器在当前视口的CSS像素矩形，按`aspectFill`投影。文字、渐变遮罩、任意WXML不能自动进入折射。
- `backgroundColor`：容器外真实页面纯色，支持`#rgb`或`#rrggbb`，默认白色。
- 高频更新可用`this.selectComponent('#homeDock').setBackgroundRect(rect)`；仅更新GL uniforms，不做getImageData，不上传纹理。父级scroll-view的scrollTop换算为`y = 原始容器视口top - scrollTop`。
- `change`：`event.detail={index,id}`，id依次为`purchase/accessories/wishlist/account`。只在选中项确实变更后触发一次，取消手势恢复原选择。
- `ready`：WebGL及图文图集就绪；`rendererror`：使用静态导航回退；`backdroperror`：采样图未加载，继续用纯色玻璃。可接入日志，不向产品界面展示技术报错。

底座宽屏宽减32px、高64px；与屏幕底部距离为安全区+12px。预留页面内容至少`安全区+100px`底部空白，避免按钮/最后一条内容被遮挡。导航包含在原生scroll-view外的页面根部。

## 边界

这不是对任意WXML实时截图。只采样宿主明确提供的同一图片与纯色，图片位置跟随真实滚动。标题/按钮等仍是原生层；若它们位于底座后方，玻璃不会复制文字进入折射。多图片/复杂区域当前请传对应可控图片容器或真实纯色，不能用不相关图冒充背景。纹理只在图片更换/首次加载时通过2D canvas上传，滑动时不读取GPU。

## 验证

已运行：组件动作与生命周期回归；renderer资源生命周期回归；Mesa llvmpipe实际GLSL编译及生产GL命令回放，检查DPR3、双128px FBO、透明外缘、背景容器裁切、灰/玻璃两端像素连续。Linux环境缺中文字体，离屏截图的文字显示不用于判断微信中文渲染。尚未运行微信开发者工具与真机，此集成效果不等同已验收。
