# LAB 01 本地验收记录 — 2026-09-21

## 通过的检查

- `lifecycle.test.cjs`：真实 renderer API 在GL mock下执行，纹理只在场景变动时上传，切换/拖动不重复上传；resize/dispose释放资源。
- `page.test.cjs`：布局、DPR上限、拖动边界、按钮选择、动画归位停止、切背景、错误、隐藏/恢复和卸载。
- `scene.test.cjs`：实际 scene.js 输出工厂实景、文字网格、冰蓝色面，完整不透明RGBA纹理。
- `test_offscreen.py`：提取实际GLSL，适配桌面GLSL语法后，在Mesa EGL上下文真实编译、link、绘制和readPixels。GL_VENDOR=Mesa，GL_RENDERER=llvmpipe (LLVM 20.1.2, 256 bits)，OpenGL 4.5。
- 四个端点、中间位置、按压、不同背景、滚动、第二尺寸；最终Alpha=255；原图模式与背景全画面差<=1/255；上下方向正确；玻璃范围外像素不变；端点未产生黑色裁剪和平色色块。
- 真实scene三模式 × 四个选择位置，共12张375×650离屏效果图已查看代表图，证明纹理参与折射，非仅高光渐变。
- 原项目UI检查全部通过，根业务运行文件未改；`check_handoff.py --full-local`通过。

## 本轮检查中修正

1. 原图模式必须完全旁路，不能只关明暗而继续折射。
2. TypedArray输入为top-down，只有输入背景pass反转坐标；FBO复制独立pass，不重复反转。
3. 折射位移与模糊按逻辑像素/DPR计算，避免高密屏过弱。
4. 初始化、纹理容量和上传错误明确失败；失败和卸载释放资源，迟到的图片回调不复活页面。

## 不属于已验证范围

Mesa是桌面软件渲染，不是微信基础库或iPhone/Android GPU。微信真机叠层、机型兼容性、帧率及审美最终验收仍需扫码检查；不承诺100%复刻原生iOS或任意WXML背景捕获。

测试PNG仅为可重现的中间产物，不放入小程序运行包。云编译与二维码结果见实验分支HANDOFF最新记录。
