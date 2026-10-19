## 2026-10-19 · 去除双墨层与全文复制（本条取代10-17整段图文取样方案）

mode4已合成导航图文后，镜片只取单一图像，不再叠第二份glassInk。灰/玻璃使用同一lensUv；肩部8 CSS px内最多4px几何弯折，彩色通道分离限制在最外3px、偏移±1.35px。纯白无对比边界时不产生装饰性色带。

`paintPageBand` 先冻结surface/image背景，再清空2D画布，仅绘制独立透明textMask。组件分别调用renderer的 `setBackdrop(source)` 与 `setPageTextMask(source.textMask)`；后者只采alpha差为窄rim提供色差，绝不把近似字形作为中央文字复制。凸出底座的中央alpha=0，原生WXML可以直接透出。新增纹理随clear、resize、context restore、dispose管理，仍只有两个128px光学FBO。

验证脚本 `project-memory/scripts/verify-dock-rim.py` 通过Mesa实际执行生产fragment，覆盖DPR1/2/3、四个lift状态；该脚本不模拟完整微信合成流程，页面文字近似mask及真机效果仍待验收。前一轮“图文整段进入backdrop”已被用户以鬼影否决。

## 2026-10-17 · 实际图文色散补充（KF试版）

浮起镜片从包括导航图文的合成画面取样，将外侧红、中心绿、内侧蓝在真实明暗边界处分离；白底无边界时不伪造彩虹环。宿主可调用 `setPageBand(items, backgroundColor)`，其中 items 是按当前视口测得的 `{left,top,width,height,text,image,surface,color,fontSize,fontWeight,align,mode}`。仅带 `glass-refract-source` 与对应 `data-glass-*` 的本页文字、图片、色块参与近似同步；四栏目切换与滚动时更新。新增离屏2D画布输出128px条带供原WebGL折射，未改底座形状、描边、动作和静态回退。

此接口不拍摄真实WXML像素，复杂渐变／多行排版／未标记节点可能与原生绘制不完全相同。旧文关于“不可自动采集任意WXML”仍有效；旧“滚动完全不上传纹理”的说法只适用于原图片位置接口，不适用于新增显式页面条带。微信真机视觉与性能尚未验收。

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
- `backgroundRect`：`{x,y,width,height}`，图片容器在当前视口的CSS像素矩形，按`aspectFill`投影。未标记的文字、渐变遮罩、任意WXML不能自动进入折射。
- `backgroundColor`：容器外真实页面纯色，支持`#rgb`或`#rrggbb`，默认白色。
- 高频更新可用`this.selectComponent('#homeDock').setBackgroundRect(rect)`；只更新CPU亮度网格采样与GL uniforms，不做getImageData，不上传纹理。父级scroll-view的scrollTop换算为`y = 原始容器视口top - scrollTop`。
- `change`：`event.detail={index,id}`，id依次为`purchase/accessories/wishlist/account`。只在选中项确实变更后触发一次，取消手势恢复原选择。
- `ready`：WebGL及图文图集就绪；`rendererror`：使用静态导航回退；`backdroperror`：采样图未加载，继续用纯色玻璃。可接入日志，不向产品界面展示技术报错。

底座宽屏宽减32px、高64px；与屏幕底部距离为安全区+12px。预留页面内容至少`安全区+100px`底部空白，避免按钮/最后一条内容被遮挡。导航包含在原生scroll-view外的页面根部。

## 边界

这不是对任意WXML实时截图。只采样宿主明确提供的同一图片与纯色，图片位置跟随真实滚动。标题/按钮等仍是原生层；若它们位于底座后方，玻璃不会复制文字进入折射。多图片/复杂区域当前请传对应可控图片容器或真实纯色，不能用不相关图冒充背景。图片源路径仍在换图时上传；新版显式页面条带在当前栏目滚动时以65ms节流重新量测并上传。滑动不读取GPU。

## 验证

已运行：组件动作与生命周期回归；renderer资源生命周期回归；Mesa llvmpipe实际GLSL编译及生产GL命令回放，检查DPR3、双128px FBO、透明外缘、背景容器裁切、灰/玻璃两端像素连续。Linux环境缺中文字体，离屏截图的文字显示不用于判断微信中文渲染。尚未运行微信开发者工具与真机，此集成效果不等同已验收。

## 2026-10-10 预览34后材质修订（本轮待验收）

保留原底座尺寸、布局坐标、浅色中性材质、深色图文与170/140/15/180/260ms时序。浅背景基础白霜从约76%降到24%；按缓存背景明度连续调整，暗背景最多约70%，维持浅色材料与深色图文。降低基础模糊，让真实图片中的地面纹理和影子透过；静止镜片也保留折射，休息灰材质从96%遮盖降到42%。升起时加强凸透背景放大、宽缓光学肩部高光与拖动尾部形变；中央图文单独清晰合成，避免材质过渡产生双重图标。未加入新的底座轮廓描边，也未恢复黑导航。

已用Mesa llvmpipe编译实际GLSL并回放生产渲染命令，查看并调整纯白、深色、纹理输入，以及静止、按住、拖动状态；纯白画面对照预览34按预乘alpha准确合成到白底后查看。检查原生DPR3、两个128px光学FBO、导航外透明/有限柔和投影、背景容器裁切、材质端点连续、拖尾边界；两套组件/renderer回归通过，滚动仍不重新读取canvas或上传纹理。另以本轮实际运行图片 `assets/showroom/hero-ea.jpg`（59,965 bytes、750×1333）重放393×852视口、DPR3、整屏aspectFill与真实亮度缓存；将静止/按住/拖动的预乘alpha输出准确合成到同图的实际地面区域后看图。已看到地面反射细纹穿过底座、静止选中镜片与凸透肩部，按住/拖动进一步折射和形变。微信中文字体与真机仍待验收。

纯白输入本身没有地面细纹可以折射，内部明暗与柔软投影只表达玻璃体积；不能把它称作采集了任意页面。真正的透景来自宿主传入、与原生页面一致的图片及其视口矩形，空backgroundSrc仍只能得到纯色输入。

## 2026-10-10 当前磨砂试版（本轮待验收）

依据最新反馈，底座改为均匀、适度磨砂：固定2.8 CSS px取样间距的九点1:2:1高斯近似核，背景模糊不随底座边缘突然扩大；雾化比例按已缓存的背景明度连续调为44%–53%，保留背景色，雾面为浅中性灰，避免纯白实心板或纯透明。静止/升起镜片、拖尾、尺寸、透明外缘与原170/140/15/180/260ms时序均保留；无新增轮廓描边。无WebGL回退仅调整浅灰半透明材质，仍不冒充高斯光学渲染。

本轮实际Mesa llvmpipe编译与生产命令回放覆盖真实操作区纯色`#edf1f1`、白色、可控纹理的静止/按住状态，并按预乘alpha合成到各自背景后看图；纹理比上一版更柔和，图标保持清晰，材质端点与两项生命周期/交互测试通过。首页照片缩短后，导航初始底层是浅灰操作区，宿主应传空backgroundSrc与真实`#edf1f1`，不能把操作区后方不存在的照片送入折射。组件只模糊宿主明确提供的图片或纯色，无法采集任意WXML；纯色区域没有真实细纹可模糊。微信真机仍待验收。
