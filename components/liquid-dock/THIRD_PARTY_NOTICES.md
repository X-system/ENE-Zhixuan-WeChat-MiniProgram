# Liquid Glass 实验 — 开源来源

折射距离衰减、胶囊表面法线以及容器/内层按钮两级纹理取样改编自：
https://github.com/dashersw/liquid-glass-js
固定提交：78cb6ccb0b9987bb60a88b14ccbd13a9e6e8ab2a
原文件：container.js、button.js。

本实验用微信 Canvas 2D 构造可控背景纹理，替代上游 html2canvas 网页截取；两级效果在同一 WebGL context 内以 framebuffer 完成。采样数减少，静止停止刷新，无常驻彩色色散。不是完整库移植，不宣称可以截图任意 WXML 或等同 iOS 系统合成器。

以下为原项目完整许可证：

MIT License

Copyright (c) 2025 Armagan Amcalar

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.


## Lucide navigation icons

Source: https://github.com/lucide-icons/lucide/tree/66d8f9fc394b8530377e5f6112f0b8908ba01280/icons
Icons in the integrated component: house, layout-grid, heart, user-round. Original geometry retained; colors and raster export size changed. Heart read from the same pinned source commit, icons/heart.svg (blob 9e0ba0601acd8d872c1e31ab21bab3bee8f96feb). Full license: /assets/nav-icons/LUCIDE-LICENSE.txt.


Dark fallback derivatives: /components/liquid-dock/icons/*-night.png retain the same Lucide geometry with white ink at 48px.
