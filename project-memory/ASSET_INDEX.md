## 2026-11-07 · R93 尺寸页反馈与核验

- R93-PHONE-DIMENSION-FEEDBACK：IMG_5889.png，既有原件 libfile_22a5dadd7ee48191a8564995e74ca01a；只参考高度后移与固定尺寸视角的用户修改要求。
- R93-QA-288-STATIC-DIMENSIONS：project-memory/references/dimension-r93/review-cad-288-default.png；内部GPU/生产标注核验，不是微信真机或用户审美验收。
- R93-QA-361-STATIC-DIMENSIONS：project-memory/references/dimension-r93/review-cad-361-default.png；内部GPU/生产标注核验，不是微信真机或用户审美验收。
- R93-QA-398-STATIC-DIMENSIONS：project-memory/references/dimension-r93/review-cad-398-default.png；内部GPU/生产标注核验，不是微信真机或用户审美验收。

## 2026-11-06 · R92：修复尺寸模型拖动卡顿（当前最高优先级）

用户报告“尺寸这个参数，模型移动起来很卡顿”，要求检查修复并继续。按当前KF 7aa06b283e3a37a0f5210110333852795af450a7 局部修复，运行提交5724ade844c21e5410d6e3df7bd19a6c32b7a297。R91静态画面检查没有覆盖真实部件避让的拖动性能，本次用户报告作为已发生的回归，不把R91静态通过当作真机流畅证明。

根因：每个拖动事件与独立40ms动画时钟重复重绘；862个CAD部件区域被每组候选文字反复扫描，凸包/SAT投影及同一尺寸延长线遮挡重复计算。现改为32px空间网格先筛附近区域，精确凸包与SAT轴按需一次准备，延长线遮挡每个几何候选只算一次；八角投影减少临时数组且数值结果相同。尺寸是静态结构，关闭其空闲动画时钟；触摸突发事件合并为16ms一次最新姿态，累计每次位移，松手刷新最后姿态，复位/隐藏/卸载取消待绘与过期回调。其它12项动态机构的时钟和手机手势保持。

37套本地及云端检查通过。三种屏宽合计48个真实CAD视角，前后各96次交错计时调用；本地标注均值34.29→2.97ms，降低91.33%，仅为桌面Node CPU测试，不冒充手机帧率。三种屏宽的默认/背面/端视/裁切共12组生产标注、部件投影及GPU指令与R91逐字节一致，保留方案5淡青地台、三尺寸同显、13px数值、真实跨度/端视/局部视图说明。R88/R89模型、材质、法线、7段5228754B/SHA256 76cdb08a2d96364d7c13bb2033e7c77e37112854896cd14e9de6d922ed1346c5均保持，不降低模型精度或渲染分辨率。

微信preview92/run42175996630成功，SDK 24.686秒；原图独立存放/ENE-预览二维码，同一身份第64版。有效期至11月6日15点04分（北京时间）（实际生成+20分钟）；七牛HTTPS/MIME/原字节核对，Bark image HTTP200/API200为服务接受，不冒充手机确认。本轮对话原图内嵌交付。记录history/R92-IMPLEMENTATION.json、R92-VALIDATION.json、R92-VISUAL-PARITY.json、R92-TEST-RESULTS.json、R92-CI-RECEIPT.json；回归脚本scripts/ui/cad-dimension-performance.test.cjs含冻结R91独立对照，组件测试覆盖连续触摸、末帧、无空闲重绘、切后台清理。

仅KF；V0.0.6仍b865c571c2931c3d7fd3480ebb2f8e85f6c76033，其它九分支保持，不更新快照。首页、选配、导航、离线R88网页和Site不在本轮改动范围；无正式上传/审核/发布。方案5仍为试用而非最终视觉验收，手机连续拖动/缩放/平移体验待用户扫码反馈；后续在KF按具体反馈局部处理。

<!-- R92-END -->

## 2026-11-06 · R91：按方案5试用地台投影尺寸标注（当前最高优先级）

用户选择“方案5吧，试试看”。仅确认方案5用于本轮试用，不扩大为最终手机视觉或整个小程序验收。R90方案5原件 R90-DIMENSION-OPTION-05 / libfile_c5adc95c1da08191825839d2e5486f9d 保留；其它四版不应用。运行提交5306a50aa9c70358f0d65dee183f77905dafb904，基于eb6de75acef9e8bbd2f045d5a46c125d2221e5b1，只写KF；V0.0.6仍b865c571c2931c3d7fd3480ebb2f8e85f6c76033，main/NAV-test01等其它九分支保持，不重复保存快照。

尺寸场景采用淡青地台、四角与细边线，长L/宽W标尺只从真实底面边选取，高H独立竖向标注；默认取景按方案5。数值仍来自当前机型目录，不改工程参数。字13px，直接沿对应尺寸线，短跨度旁置避免遮住真实箭头跨度，端视注明“端视”，重度放大裁切注明“局部视图”并保留三项完整数值，不伪造尺寸长度。按真实部件投影范围与旋转文字的形状联合避让；小屏有适当取景留白，宽度可换到另一条地台边以保持清晰。投影结果按相机缓存，静止时复用；原手机旋转/缩放/平移、参数无自动旋转/归位保持。

R88/R89已确认的原机身、颜色、贴图、油缸/活塞/固定杆装配和法线保持；七段5228754B/SHA256 76cdb08a2d96364d7c13bb2033e7c77e37112854896cd14e9de6d922ed1346c5未改。新增地台均为effect示意层。首页、其余12类参数、导航与选配流程不改；离线R88网页及旧Site不在本轮更新范围，无正式上传/审核/发布。

36套本地及云端检查通过，1944组尺寸视角、144组目录投影、三宽12个实际GPU渲染与生产标注检查完成；三宽首帧都显示三条真实标尺。尺寸CAD mesh与R89逐字节一致，其余12参数动作帧仍与已确认R88一致；相机变化刷新避让，静止复用缓存。六张QA图及重现脚本已存项目档案，明确非微信真机截图。微信preview91/run42150855919成功，SDK18.492秒；手机观感/性能仍待用户扫码试用。

二维码原图独立保存/ENE-预览二维码，同一身份第63版；有效期至11月6日10点53分（北京时间），以实际生成时刻+20分钟计算。七牛HTTPS/MIME/原字节核对；Bark image HTTP200/API200仅表示服务接受，不冒充手机回执。本轮对话按原图内嵌交付。详见history/R91-IMPLEMENTATION.json、R91-VALIDATION.json、R91-CI-RECEIPT.json。下一步等用户试用方案5的具体反馈，在KF局部调整，不自行切换其它方案。

<!-- R91-END -->

## 2026-11-06 · R90：机器尺寸5张方案图，等待选择（仅方案，无小程序变更）

用户对尺寸标注仍不满意，要求5个版本、5张独立图片。已用已确认R89真实CAD生成1600×1200独立图：01极简三向标尺、02外框包络标尺、03三视图分区、04屏幕固定标尺、05地台投影标尺。每版同时显示长4.9m、宽1.3m、高1.8m，线条按实际模型投影绘制；文字边界及三项标注互不重叠检查通过，五图均已逐张实看。不是重画或更换机身，也不是微信真机截图。

五图均为未选方案，不构成用户验收；图内涉及随角度调整/屏幕固定的描述是待选择后的实现方向，静态图不证明全角度效果。完整身份、hash及构图说明见project-memory/history/R90-DIMENSION-PROPOSALS.json；原PNG已保存/ENE-尺寸标注方案。后续先按用户选择确定方向，再局部修改尺寸标注，不能把5版都写进小程序。

当前小程序运行内容仍是R89/27c88f993b7062f807e5bd7fde6e839c8ec2b24e；本轮不修改运行文件、不编译、不重发二维码、不发送非二维码Bark；V0.0.6/main/NAV-test01等九分支保持。下方R89模型接受范围继续有效，机器尺寸的用户满意度明确仍待处理。

<!-- R90-END -->

## 2026-11-06 · R89：已确认的R88网页模型同步小程序（当前最高优先级）

用户明确说“可以了，把这个模型同步到小程序里……编译好后发给我”，接受范围为R88离线模型，并授权同步到KF及受影响的相关模型；此前仅离线、不改小程序的限制在本轮模型同步范围内解除，不扩大为全部UI/真机验收。R83仍为已否决历史。仅KF；运行提交27c88f993b7062f807e5bd7fde6e839c8ec2b24e，基于3746abbe7befe41c1df2aa7e01d9a746af836cb1；V0.0.6仍b865c571c2931c3d7fd3480ebb2f8e85f6c76033，其它九条分支不动，不重复保存版本快照。

共享CAD模块同步R86/R87/R88修正：电机恢复铸件灰；固定延长杆852/1117及接头851/881为灰色，钢色杆827/860与活塞头826/859及密封圈刚性连接，缸体沿固定活塞组件滑动。两侧各五个位姿核查贴合与前后端净空；灰挡盖、固定座和滑轨保持正确固定关系，射嘴退让仍为.3159362188、距模板模具面.012。35度折角分界和逐部件拓扑法线修正消除融化/锯齿状反光，保留真实硬边、原AO和位置。原7段5228754B/SHA256 76cdb08a2d96364d7c13bb2033e7c77e37112854896cd14e9de6d922ed1346c5未动，不减模、不降低原精度。

首页整机和13类实机参数（锁模力、拉杆间距、注射速度/行程、锁模行程、容模、顶出、系统功率、电热、尺寸、重量、螺杆、材料）统一经过共享构建；逐一与已确认R88 HTML对比，几何/法线/材质/三个动作帧哈希完全一致，855个展示部件/551012三角形保留。异常掠射法线三角形38267→0，端盖1080为231→0，AO幅值误差<1e-6。行业工艺示意不包含本次出错机构，保留原用途；MA仍明确采用EA参考结构。小程序手机手势、加载、首页通铺照片/3D切换和慢转/5秒恢复、参数手动操作无自动旋转/归位、尺寸三项同显、NAV43/R69保留；桌面CAD鼠标/选取工具不搬入手机，本轮不部署Site、不正式上传/审核/发布。

参考原件：离线HTML libfile_98209e2b068881918649970a7419cc0f 第3版，SHA256 cec2bd93552b12561f42aeb9747a6af61de17ddb516eece32edc3c7a40f14169；源码 libfile_31e8fff179448191a7d3e1b43e56ae99 第2版，SHA256 2a5c853289bf01674cbdf1ddb1063aa3d1886d7d10057b9291de0017c8df545e。后续小程序以KF共享模块为准；这两个离线原件保留为用户确认依据。旧R85私有Site未更新，不再当作本轮最新网页模型。

35套本地及云端检查通过，微信preview90/run42144685134成功；SDK16.531秒，编译主包2013309B/完整7520608B；主包源1902480B未增加。原JPEG470×470/47305B保存独立/ENE-预览二维码，同一二维码身份第62版；有效期至11月6日9点55分（北京时间）（实际生成+20分钟）。七牛HTTPS/MIME/原字节核对，Bark image HTTP200/API200仅表示服务接受，不冒充手机送达。新码在本轮对话原图内嵌；真机视觉与性能待用户扫码，不冒充手机验收。验证history/R89-VALIDATION.json，编译与推送回执history/R89-CI-RECEIPT.json，独立参考签名scripts/cad/review-r89/accepted-r88.json。

<!-- R89-END -->

## 2026-11-03 · R85：按新两图局部校正与网页实机检查版（当前最高优先级）

用户在R84回退后给出新的明确指令，授权本轮局部修改及网页模型。R83仍为已否决历史，不恢复其新造绿色护盖。仅KF；运行提交902b926db4152638dac8144ac591e69d2c012fa7，基于6f5714d2b0568c3ed440503103766533f44248b7。V0.0.6仍b865c571c2931c3d7fd3480ebb2f8e85f6c76033，main/NAV-test01/其它分支不动，不另存快照。

原CAD灰色挡盖902、把手903及896–901恢复到铸件上的固定坐标；不重造、不改原青绿色1115/1116。848–850固定座按真实铸件后安装面X=.7154569626贴合；852/1117为固定黑灰缸体，851/881端盖不动，827/860为刚性平移的银色活塞杆。五个射台位置核查连接与插入量；滑轨保持固定，射嘴仍只退让.3159362188，在模具侧安装面后.012，未继续把射台移远。共享构建同步所有受影响整机及注射参数视图。七段原数模5228754B及SHA256 76cdb08a2d96364d7c13bb2033e7c77e37112854896cd14e9de6d922ed1346c5未改。

L/W/H始终同时显示，13px水平屏幕文字，联合选择真实外廓边与外侧短尺寸线；1,944个视角组合未出现文字重叠/裁切或主尺寸线交叉。端视与大幅裁切明确标记，不伪造跨度。参数手动旋转/缩放/平移、无自动旋转/归位；首页通铺/原首帧、慢转与5秒恢复/NAV43/R69保留。

网页检查版 https://ene-model-review.ad-cc.chatgpt.site 已部署成功；仅所有者当前ChatGPT账号访问，含整机/射台连接/三向尺寸、外壳半透明、射台联动滑块与播放、旋转/缩放/平移。使用同七段CAD和共享模块。当前受管浏览器无法创建WebGL上下文；数据解码/运动/排布测试通过，原坐标软件几何图已检查，但最终GPU渲染观感与微信真机尚未核验，不宣称用户验收。后续复用同一Site，不另建重复站点。

34套本地及云端检查通过；微信预览89/run41618208592成功。二维码原JPEG48724B保存在独立/ENE-预览二维码同一身份第61版；有效期至11月3日18点40分（北京时间，实际生成+20分钟）。七牛HTTPS原字节核对；Bark image HTTP200/API200仅表示服务接受，不冒充手机回执。仅微信预览，无正式上传/审核/发布。详见history/R85-VALIDATION.json、R85-CI-RECEIPT.json、R85-WEB-RECEIPT.json。

<!-- R85-END -->

- R85-ANNOTATED-GRAY-GUARD: Only existing gray guard902 moves to casting; preserve other source-model shapes. libfile_4e5c125b0bd481918af4b9b364a88ce8
- R85-ANNOTATED-CYLINDER: Red casting anchor fixed; green long sleeve dark fixed; blue short piston polished silver moving. Other-model photo not wholesale reference. libfile_60d5e4b650048191beb3d40043eeec35
- R85-GEOMETRY-FRONT: Inspect actual source CAD guard/cylinder/piston assembly from front pose; approximate software shading, no browser/GPU or native proof. project-memory/references/cad/review-r85/geometry-front.jpg
- R85-GEOMETRY-BACK: Inspect actual source CAD guard/cylinder/piston assembly from rear pose; approximate software shading, no browser/GPU or native proof. project-memory/references/cad/review-r85/geometry-back.jpg

## 2026-11-03 · R84 回退：R83已被用户否决，恢复R82并暂停修改（当前最高优先级）

微信恢复预览88/run41607053585成功，32套云端必过检查通过，编译主包2001948B/完整7490779B与R82相同。二维码原JPEG46544B已保存独立目录固定身份第60版；有效期至11月3日17点18分（北京时间）。七牛HTTPS原字节核对，Bark image HTTP200/API200表示服务接受，不冒充手机已收到。回执history/R84-CI-RECEIPT.json。后续暂停模型和尺寸修改，等待用户重新沟通。

用户明确要求：“完全不对……先恢复上一版，我们再重新沟通修改”。已在KF用追加回退提交4ef95e310854647bf32b3c713f0e74bada865ae7恢复到R82/cf52387cafb370a367a05689f59cb703fdce5a10的完整运行内容；6个运行文件和4个相应测试逐字节恢复，全部298个非交接/档案blob与R82一致。此次不继续修正或美化，也不把恢复当作R82所有遗留问题已获认可。

R83的新增短护盖、固定套筒/铰链重组、材质调整、共享模型改造及三向尺寸联合排布全部撤回。下方R83章节、QA图片和回执仅为已否决的历史，不是当前设计依据。长宽高同时清晰展示、两张异型号照片仅参考圈出局部等目标保留为待沟通，暂停实现；必须先与用户重新沟通，获得新的明确修改指令后才动模型或尺寸。当前仅恢复及重新预览交付，不自行开启下一轮开发。

main/V0.0.6/NAV-test01及其它分支保持；V0.0.6仍b865c571c2931c3d7fd3480ebb2f8e85f6c76033。照片原件、失败尝试及其来源记录保留，不伪称成功或审美验收。二维码仍原图内嵌+Bark image，按实际生成时间+20分钟明确北京时间截止，独立/ENE-预览二维码。

## 2026-11-03 · R83当前规则

R83新增局部结构参考：R83-CONNECTION-CLOSED = a0059d9c82b3bb95e9637ee2fe7152c7.jpg，libfile_7aa8e0269dd481919bc71f031ac0eb79；R83-CONNECTION-OPEN = 7929bf1e310572fee61ee0bd42546eea.jpg，libfile_a0ad4f3440bc8191a97b9d59bce191b7。两张均只参考圈出的翻盖、铰链、固定座及套筒/银色杆，不是同一型号，不能作为其它外观/结构批准。原件已实看核哈希，ASSETS.json保存身份。内部R83-ASSEMBLY-REVIEW、R83-DIMENSION-REVIEW为实际WebGL验证，非真机或用户验收。

<!-- R83-END -->

## 2026-11-01 · R82 装配与技术示意修正（优先于历史）

五张新反馈原件R82-FEEDBACK-1至5已本地打开、核大小/hash，复用用户上传的既有Library身份。图1/2是装配与滑轨缺陷，图3是中央安装面贴合问题，图4授权局部透明高亮与门透明，图5否决杂乱标尺；不是全版本验收。白底实机图也已实看作装配外观参照，设备效果图仍为20份独立原件，不恢复旧ZIP。

R82-ASSEMBLY-REVIEW和R82-TECHNICAL-REVIEW为实际原CAD生产渲染/组件的内部核查，存references/cad/review-r82，未当作客户CAD母版或手机验收。原始数模七段字节/hash不变，杆件展示衍生记录在assembly.js。二维码仍单独/ENE-预览二维码，不进入主项目或模型目录；每次20分钟、对话原图加Bark image。

## 2026-10-31 · R81：通铺首页、线内尺寸与重量演示（优先于历史）

R81-FEEDBACK-1至5为本轮五张用户原图，实际读取核hash并复用原有Library身份，不重复上传。图2仅是锁模/行程取景目标；其它为缺陷证据。图4包含无关个人通知，不另复制或公开到Git。原设备效果图20份独立原件仍是外观参考，旧ZIP不存在，不恢复。

R81-CAD-REVIEW、R81-HOME-REVIEW和R81-CLIP-BEFORE/AFTER是实际浏览器/原数模渲染的内部核查，存references/cad/review-r81，未当作客户母版或微信真机验收。完整1130图元/1126网格/737684三角面和7段5228754B保持，仅在注射剖视选择隐藏896–898。二维码仍独立/ENE-预览二维码，不写入主项目或证据目录；preview85原JPEG已保存固定身份第56版并Bark image接受，默认20分钟。

<!-- R81-END -->

## 2026-10-30 · R80

六张本轮反馈原件R80-FEEDBACK-1至6已本地实看及核hash，复用现有Library身份，不重传、不当作设备母版。最后一张指出射嘴穿铸件；图4只用于取景位置目标。内审渲染及来源/限制见references/cad/review-r80，不冒称真机验收。

## 2026-10-30 · R79最终运行版：preview82成功；执行环境离线，二维码交付受阻

最新KF运行提交 `95797579acbc197c0157e52f3897171c9d87487b`，CI82/run40998065439/job123875759757成功，30套检查通过。电源开关最后增加安装深度校准：黄色底座贴合原CAD柜门外表面，旋钮贴合底座；独立贴合断言已在云端通过。其余R79模型、数值、手势、默认20分钟与二维码独立目录规则保持。全任务的源代码修改已完成；真机观感仍待用户扫码。

新QR Artifact12951608355，生成时间2026-10-30 11:34:50（北京时间），按20分钟有效期至10月30日11点54分。七牛自动准备任务123876125235成功，私有图片凭据Artifact12952237626，仍位于专用 `ene/preview-qr/`。本轮中途Work执行环境断开（environment_offline / Environment is not connected），不能读取执行端文件或执行HTTP推送；因此preview82的原图内嵌、Library稳定二维码替换与Bark图片推送尚未完成，不得宣称已交付。下载引用未写入档案；恢复后重新通过Artifact获取，不使用临时签名URL定位。

上次Library固定二维码第54版及已接受的Bark推送是preview81，已被82替代，仅作历史；不要把它当82发给用户。恢复后只需取回82的新码与私有链接并校验原字节、替换同一二维码身份到独立文件夹、按生成时刻+20分钟标期限、对话显示原图并推送Bark image。如届时82已过期，只重新生成同一代码的新预览。V0.0.6/main及其它分支保持，不重做已通过的R79开发。

## 2026-10-30 · R79 已编译：preview81，二维码20分钟与双通道图片交付

KF运行提交 `35c6b304017634fa8d9b850c396c660cab71f7c1`；微信CI81/run40994852926/job123865498513成功，30套检查通过，七牛图片准备任务成功。此条更新下方历史“待编译/禁缩放/30分钟/图片推送待测试”的状态；手机新版本观感仍待扫码，不扩大为用户验收。

本轮已校正HMI屏幕与黄黑警告贴的照片透视，电源开关按实际安装位置重建并隐藏重复展示件；清除射台白外壳和下方柜门上的错误三角AO，原CAD位置/拓扑与七段5228754B数据保持。锁模力增加带背板、分模面、型芯型腔、导柱导套、冷却接头和顶出空间的通用教学模具；客户模具并未提供，不冒充客户原件。拉杆场景只留四根实际拉杆，内侧净距标尺保持。锁模行程9.6→5.6秒；顶出前示意板背面贴合真实模板面。所有技术数字在画面内专用留白带显示，W/H/L/S等标尺写完整数值；投影标注避让部件并限制在画面内。

技术参数支持单指旋转、双指缩放/平移；首开即水平旋转，松手3秒后开始850ms复位并恢复旋转，自动速度约7.45度/秒。暂停、减少动态、重播、隐藏/卸载、迟到回调、加载进度及失败重试保持；首页仍是5秒恢复。NAV43/R69、默认首页与选配照片、完整原始数模及V0.0.6/main/其它分支保持，仅KF推进。

用户已确认上次七牛HTTPS图片在手机直显成功；今后每次预览必须对话原图＋Bark image图片推送，禁止以链接代替。二维码默认按生成时间加20分钟，直接写“有效期至：x月x日x点x分（北京时间）”；这是用户默认时窗，新预览可能提前使旧码失效。Bark的ttl仅为消息保留，不当作微信有效期。每次记录API接受与手机实际确认的区别；本次API200，不伪造设备送达回执。

全部预览二维码放在主项目外的 `/ENE-预览二维码`，文件夹id `6ae3fbe34cd48191b4aa2430974100ef`；原三张已移入，固定最新身份 `libfile_73a7607277108191b8aea013d23248ee` 保持，本次第54版路径 `/ENE-预览二维码/fresh-preview.jpg`。七牛统一 `ene/preview-qr/` 前缀，可单独整目录删除；不现在删除，也不混入模型/主文件夹。如目录以后被用户删除，再创建专用目录，不恢复旧码。图片以真实JPEG类型交付。私有Bark配置身份不变，第3版已保存；密钥、设备token和临时签名链接均不得写Git/日志/公开文档。

真实新码：Artifact12950737072，JPEG470×470/46694B，SHA256 `167f7aae18bb01430cc1bd21acc697f73859a80f6e81329336df366937a99d60`；生成11:01，有效期至10月30日11点21分（北京时间）。七牛HTTPS逐字节一致，Bark image已接受。标准预览SDK23.812秒，ZIP7184694B，编译主包1987703B，96KiB源包余量门禁通过；useCOS=false/minify=false/postcss=true。30套回归、176组目录参数、三屏13场景与真实组件/GPU检查通过；中文浏览器标注已核对，不代替微信真机帧率与审美验收。回执 `history/R79-CI-RECEIPT.json`，复现与证据 `scripts/cad/review-r79`、`references/cad/review-r79`。无正式上传/审核/发布。

## 2026-10-29 · R78已编译：preview80，待扫码

KF运行提交a971f5c0077534c10009d13901876ecfbbdba245，CI80/run40868329263/job123428646613成功，29套本地/云端检查通过。首页切3D立即显示白底百分比/旋转圈，文案“正在加载3D模型，请稍后...”与参数页一致；失败保留页面并可重试，不显示机器备用图。窄屏加载期间收起顶部设备两项数值，完整首帧后再显示，避免下载速度一行遮挡参数。默认照片、概览与确认照片保持。

已修复隐藏画布初始化、短固定时限及失败静默退出；数据缓存、按实际进度续期、异步包兼容与文件路径兼容已完成。原CAD/AO5228754B、1130图元/1126网格/737684三角形与R77外观逐字节保持。NAV43全部20文件、R69原按钮与全部非KF分支保持，V0.0.6仍9e5ef6cdb8a81f087d22439e8898bbd3e70b46f3。

本次标准预览SDK16.882秒，上传ZIP7171378B；完整预览主任务日志47秒，上次CI78为251秒。辅助检查与PC包并行，npm缓存命中后安装50→8秒；这是本次测量，不保证每次同耗时。主包源码128文件1880400B，微信编译后1978864B，分包余量检查通过；useCOS=false/minify=false/postcss=true，临时私钥清理成功。

真实新QR Artifact12893909601，JPEG470×470/47290B，SHA256 ceaa89cbd2dd69de70ccc4f774d646f01d5cccd2fae4aa4d7801dd567bc12d48；固定二维码身份已更新第50版并写回本地身份，按实际JPEG原字节准备内嵌。3宽生产组件/解码/WebGL与5份云端中文静态页面已核对；原生日志因未配置返回0条，不当作失败原因结论。手机加载耗时/兼容性/观感仍待扫码。CI79由窄屏微调后的80替代，未作为最终QR交付。回执见history/R78-CI-RECEIPT.json，无正式上传/审核/发布。

## 2026-10-29 · R78素材使用更新

25张不再使用的技术JPG原字节/身份保留，仅停止打包并清空运行消费者；加载与失败均改为白色进度界面。首页默认照片、设备概览/确认照片、展厅背景、CAD贴图保持。七段CAD/AO二进制5228754B逐字节保持。新增R78浏览器加载UI与实际GPU验证资料，非手机验收。

## 2026-10-29 · R77已编译：preview78，待扫码

KF运行源提交505b8a761b61b08565fd0b72886badc23ff20b56（实机外观/加载实现befa2fcfdb74d06614f0048440fa49443c3b6656）；CI78/run40836769001/job123323344030成功，28套本地及云端检查通过。共用模型改为原生二进制与有界加载/缓存/进度/重试，原CAD/AO数据逐字节保持；完整ENE贴标及外壳/玻璃/护罩/仪表等按当前设备效果图修正，整机参数视图共享新外观。源737684三角形保留；展示隐藏重叠备选装配，照片补充细节不当作厂方工程认证。

原COS上传约400秒后由71%回到0%，CI76/77被后续构建替代；改用官方ci.preview标准通道useCOS=false后成功。实际上传ZIP7237249B，较R76的12348900B少41.39%；这是构建包测量，不是手机加载速度。minify=false/postcss=true不变，临时私钥清理成功。主包144文件1984529B，所有分包保留96KiB门禁。

真实新QR Artifact12881316313，JPEG470×470/46775B，SHA256 f214badc4bd31566481fbb0aef4cbc6be8eddd6019c8d35533e4aa16568d49dc；固定二维码身份第49版已保存并写回本地身份，原字节按实际JPEG准备内嵌。4份中文云端静态页面已目检（CI76与成功CI78应用运行字节相同），78帧生产WebGL＋18帧最终整机、12个三屏组件和4首页视角通过；手机冷/热加载、帧率及观感待扫码，未宣称100%全角度相同。

仅KF推进；V0.0.6保持9e5ef6cdb8a81f087d22439e8898bbd3e70b46f3，main及其它分支保持。NAV43全部20文件、R69原按钮、默认首页/选配照片、业务保持；MA首页旧模型与MA技术的EA参考说明保持。原CAD/STEP/XT及未展开历史blob保留。收据：history/R77-CI-RECEIPT.json；没有正式上传/审核/发布。

## 2026-10-29 · R77 加载优化与整机外观修正（新微信预览待生成）

用户补充：所有模型最终能加载，但需几分钟；本轮重点是整机完整Logo与按“设备效果图”细化外观。R76未获此项验收。仅KF推进，V0.0.6/main/NAV43/R69原按钮/默认首页及选配照片保持，MA首页旧模型保持。

共用加载改为原R76数据的7段原生二进制，合计5228754B且SHA逐字节相同；三路有界下载、代码后导入、异步文件读取、缓存、进度、失败重试、贴图路径恢复及超时；不另接模型服务器，不把慢加载未经实测归咎带宽。稀疏部件解包与原Float32逐字节相同，没有继续删减CAD精度。完整1130图元/737684三角形保留；整机显示同一实际装配族，隐藏重叠Z0170T备选520–789，原数据保留。镂空旧字形1128/1129仅在展示层替换完整原Logo/字标，正反两面比例及方向正确。按EA正/左右/射台及系统原图修正青绿色、白钣金、黑框玻璃、护罩、仪表、下封板与贴纸等，增加中性棚拍反射；补充表面细节属于照片重建展示，不是厂方工程认证。背景和首帧相机不变，技术局部真实联动保留；整机参数视图共享新外观。

28套检查、78帧生产WebGL＋18帧最终整机、12个三屏真实组件与4个首页方向通过。完整校验和稀疏/稠密解包比对有记录；未测微信真机加载耗时/帧率，不承诺全角度100%一致。新二维码与原生效果待随后CI及扫码；不得复用旧preview75当新码。实现/验证见history/R77-VALIDATION.json与scripts/cad/finish-r77。历史4份QA原件未本地展开，远端原SHA保留。

## 2026-10-29 · CI75回执

第75次微信预览QR已更新同一固定身份第48版；实际JPEG原字节，见history/R76-CI-RECEIPT.json。新增R76-CI-STATIC-REVIEW为4张云端静态备用图检查（中文正常），并非原生手机/动态模型验收。

## 2026-10-29 · R76

R75-CAD-DATA-0…6稳定身份更新为R76无损v2包，新增真实部件片段范围；17个技术备用图同身份更新为真实CAD360×240渲染。新增R76-CAD-SCENE-REVIEW和R76-CAD-PHONE-REVIEW为内部浏览器证据，非客户原图/真机验收。源STEP/XT/GLB及原产品照片身份/字节保持。

## 2026-10-29 · R75预览回执

真实QR74复用固定身份第47版；CAD移动分包已微信编译，素材仍待用户视觉验收。详见history/R75-CI-RECEIPT.json。

## 2026-10-29 · R75

R75-CAD-DATA-0…6为CAD-002-GLB-COMPACT的本地分包移动网格衍生，1130图元/1126节点；取色材质/16样本接触AO。R75-CAD-PRODUCT-REVIEW仅内部真实WebGL前后视图，未手机验收。

## 2026-10-28 · CAD-002交付

实际STEP衍生展示GLB、meshopt紧凑GLB、独立可旋转HTML、四视图与六张图ZIP已保存，五个身份/大小/hash见references/cad/CAD-002-deliverables.json。源CAD统一浅蓝色，非产品最终涂装；三处展示补面误差/限制见conversion.json。首页未替换，真机未测。

## 2026-10-28 · CAD-002 STEP整机

原STEP已完整导入，原件身份复用；518简单定义/78装配定义、1203引用、毫米；统一CAD浅蓝色。最终网格补面与渲染交付处理中，当前小程序未替换。见references/cad/CAD-002-import-notes.md。

## 2026-10-28 · CAD-001

原版ENE-EA0180T整机Parasolid数模，180370846B，原件身份已保留；缺少XT读取器，未转换/未渲染。后续需完整STEP AP214。详见references/cad/CAD-001-import-notes.md。

## 2026-10-28 · R72

R72-HOME-REFERENCE = IMG_5709.png原图、libfile_94aff9ff00708191924d690d4bea524a，参考背景/首帧/颜色；R72-SHOWROOM-PLATE为去设备固定展厅衍生图；R72-FIRST-FRAME-REVIEW为内部浏览器比较，均不代表真机批准。生成提示与配方见references/r72/background-prompt.md。

## 2026-10-28 · R71

R71-DETAIL-ATLAS：系统原件CORP-IMG-017提取HMI/小警示；1024图集，see references/r71/texture-recipe.json。R71-REVIEW-COMPARISON/DETAIL为生产WebGL前后对比，非手机验收。23个R65-NATIVE备用图身份更新；旧整图纹理原字节保留但不再运行。

## 2026-10-27 · R70首页图片默认、3D按需显示

原R65-NATIVE-HERO-EA-NATIVE/MA-NATIVE原字节恢复首页使用与显式打包；R70-HOME-MODE-REVIEW记录右侧3D开关的图片/模型两态。没有新增或重绘设备照片，模型几何沿用R67。

## 2026-10-27 · R67交互整机与锁模新示意

运行整机代码为utils/ene-product.js与utils/machine-3d.js；参考本轮附件SRC-001/SRC-002和当前设备效果图独立原件，旧ZIP不使用。R67-ASSEMBLY-VIEWS、R67-UI-REVIEW记录多角度与流程检查。R65-NATIVE-CLAMP更新为R67闭合受力静态图；旧首页EA/MA照片原字节保留归档，首页改为可操作分件模型，第一页产品图保持。无CAD，用户已授权内部合理示意。

## 2026-10-27 · 图片打包后的实际主包余量补正（CI65失败已处理，待下一次预览）

CI65的20套检查/图片门禁通过，但微信服务报告未压缩source2062KB超过2MB；gzip上传1867882B不能代替源码体积判断。该次没有二维码，不交付旧码。根据这次实测把源码余量从64KiB提高到96KiB。

只排除经全部当前WXML/JS查证无引用的15个旧通用图标（不涉及NAV43）并将配件区原700×700图片制成同构图JPEG68衍生，原件保留；393px对原图PSNR42.17dB，目检通过。首页EA/MA和选配第一页的四张照片保持上一修复，不再降质。源码主包现139文件/1958095B，70张运行图片及4处产品图、28个技术资源显式include检查通过，20套复测通过。只有打包与该配件图引用改变，模型几何和业务不变；等待对应微信CI实际成功和新码。

## 2026-10-27 · R65原构图JPEG/PNG运行衍生图

30张原件/已渲染静态图的本地格式衍生，parent_ids及hash在ASSETS；旧资源全部原字节保留并排除打包。4张产品照片与28个技术资源显式include；禁止运行图片使用当前编译默认白名单之外的WebP。检查截图与编码PSNR见references/r65及history/PRODUCT-IMAGES-R65-VALIDATION.json；待新微信预览。

## 2026-10-26 · R63 参数独立场景与整机照片纹理

SRC-001/SRC-002为本轮本地附件，已重新实看/核hash，复用既有原件与Library身份，不重传、不重绘。CORP-IMG-015/017/018独立原件补读，当前20文件目录累计15份实看；旧ZIP不使用。新增3张纹理、2张同构图WebP首页衍生图、8张专属场景静态图，15张既有静态图更新；所有旧JPEG与无用screw/screw-ma原字节保留，后两张排除打包。

各资产parent_ids只指向实际职责来源；行业示例为程序化制品，无伪造机器照片血缘。当前渲染、纹理、原图、历史拒绝版本与用户验收状态分开登记。12场景图与320/393手机图已归档references/r63。新版仍待用户扫码，照片匹配不能宣称厂方CAD。

## 2026-10-26 · 3D本轮结构与释义修正

当前独立原图入口不变：`/ENE软件项目/设备效果图`，本轮重读12原件并登记hash；前轮9张目检记录只作历史。TECH3D-R61-*共19张新运行WebP（17同源3D静态图、2同裁切设备图）及1张排除打包的代表图已登记。旧8张TECH3D JPEG保留原字节、仅作preview60历史，不参与新包。应用示意六种制品各自独立，不用机铰动画代替；粉末冶金显示待脱脂烧结坯件。当前模型按照片可见结构改善，未取得CAD，未声称精确尺寸；真机及用户验收待新二维码。

## 2026-10-26 · 素材入口纠正（用户明确说明）

当前高清原图在 `/ENE软件项目/设备效果图` 文件夹，共20个独立文件。旧 `公司设备效果图.zip` 已删除，不再作为恢复或建模入口。`CORP-IMG-*` 的source已逐项更新为对应独立Library文件ID；旧ZIP只保留历史来源。9张本轮结构参考原件已取回，与旧档案SHA256一致，并实际查看。其余11张仅核对现有文件元数据，不声称已再次目检。

五页选配与3D模型使用当前原件作为结构参考；模型为程序化概念几何，非厂方CAD、非逐螺栓精确复制，不按比例。生成渲染图与白边裁切衍生图记入ASSETS，不覆盖公司原图。

> 2026-10-26 新增真机问题截图：FB-R6-HEADER-20261026、FB-R6-PARAMETERS-20261026、FB-R6-INDUSTRY-20261026，复用用户原件身份，已看图并核验字节；preview54被否决，不作为批准设计。

> 2026-10-25 · 用户否决抽象E；R6-SERIES系列字标改为历史保留，顶部已恢复普通可识别文字。参数卡片复用既有11种spec图标，未新增或重压图片；新技术网格/详情为原生组件。

> 2026-10-23 · 手机反馈新增 `FB-R6-HEADER-20261023` / `FB-R6-MA-HERO-20261023`，复用用户两张原件的既有身份。新增 `R6-HERO-MA`（`assets/r6/hero-ma.jpg`）：真实MA主体＋匹配EA的浅色建筑展厅，900×1200，147391B；提示词/来源见 `references/generated/hero-ma-r48.*`。选配重新使用 `RUN-032` 螺杆部位底图，高亮和引导线恢复；`R6-BARREL`仅保留外部组件档案，不能当裸露螺杆。

> 2026-10-23 · V0.0.6 新增 `R6-HERO-EA`（认可的建筑展厅主视觉）、`R6-BARREL`（真实料筒组件外观）、`R6-PELLETS`（材料颗粒示意），均在 `assets/r6/`。运行图片为清晰度与主包预算平衡生成的衍生件；本分支 `assets/images/*.jpg` 已重新优化，ASSETS 记录新哈希和旧运行版本恢复提交。NAV43 全部源码与图标原字节保持。详见 `R6-REBUILD.md`。

> 2026-10-19 新增导航折射对照：`ENE-NAV-RIM-BASE-20261019` 为原始菜单，`ENE-NAV-RIM-OPTICS-20261019` 为用户补发正确折射效果。两原件复用已上传Library身份并核验本地SHA/字节；参考局部弯折与外沿彩色分离，不照搬样片栏目。误发的聊天截图不是设计依据。

> 2026-10-10 preview37候选：`ENE-HOME-HERO-20261010`已改为真实设备原件全新生成的银灰工业棚拍，750×1000/JPEG q90/58,629B；机器全貌使用aspectFit。preview36海滩图被用户明确否决，保留历史恢复记录，不再作为审美基线。

> 2026-10-10 preview36：`ENE-EA-ORIGINAL-LIB-20261010` 为已读取核验的2008×2008设备原件；`ENE-HOME-HERO-20261010` 从此原件全新生成，750×1000/JPEG q78/69,761B，未使用任何旧生成图。原件复用既有Library身份，生成提示与来源在 `references/generated/hero-ea-r36.provenance.json`。旧35版仍可从历史提交恢复，当前图待用户验收。

### 2026-10-10 · 明亮整屏摄影替换

ENE-HOME-HERO-20261010 运行路径不变，更新为59,965字节浅色海岸完整场景，源自SRC-001真实设备和公司EA图。原图通过内置生成工具保留；3轮提示词与哈希登记 `references/generated/ene-ea-daylight-r35.provenance.json`。深蓝V4衍生版由运行提交8cf216e6043ade3877161a2af7377a8952b8477d恢复，历史原件不覆盖。新画面仅候选实现，待扫码验收。

## 2026-10-10 · 小米发布首屏追加参考

- ENE-XIAOMI-CAMPAIGN-REF-3/4：用户两张新参考，职责与稳定身份见ASSETS。
- ENE-HOME-HERO-20261010：V4海岸整机运行图，替换原浅色厂房主图；原厂房图保留历史提交恢复。
- 4轮生成与来源：`references/generated/ene-ea-coast-hero.provenance.json`。

## V0.5 视觉方案

- REQ-005：《要求.txt》，已读取原件，稳定身份 `libfile_90ee5546354c8191b5be358192b3db90`，哈希见 ASSETS。参考材质、版式与青绿工业品牌方向；页面和功能结构以用户补充优先。

## 2026-09-26 选配问题截图（反馈证据）

- FB-015：螺杆主图被压缩，要求恢复 03 高宽比例。原件 `libfile_acc198aeb37881918c13a7edd6128ee9`；哈希见 ASSETS。
- FB-016：行业主图裁切且白色渐变遮挡，要求整图可见。原件 `libfile_af35f5c4e6808191b69de08ca7b59929`；哈希见 ASSETS。
- FB-017：材料文字偏小且与透出的背景冲突，要求提高可读性。原件 `libfile_5a98b1a050208191ba272c7d84a65c3d`；哈希见 ASSETS。

# V0.0.04 视觉参考

- REF-004：图1底部冰蓝玻璃导航，原件身份 libfile_fb77d1255e5881918d2edf4908c8ef9f。
- REF-005：图2全局冰白/浅蓝视觉，原件身份 libfile_b3bbecaf57d4819181eae59f2f704361。
- 两图已本轮打开并校验哈希，复用已存在的持久原件，不放入小程序包；具体职责见ASSETS与DESIGN V04-ICE。

# 素材索引

清单覆盖范围见 [ASSETS.json](ASSETS.json)。原文件不等于聊天描述，已存在代码不等于已验收。

## 2026-09-14 公司设备效果图

- `CORP-PACK-001`：`公司设备效果图.zip`，公司提供的高清来源包，约25.4MB，稳定文件身份为 `libfile_242d1c23856c819181d544f6aafa350a`。原包不进入小程序运行包。
- `CORP-IMG-001`–`020`：压缩包内20张原图，逐项记录原文件名、成员路径、字节数及SHA256。它们包含EA/MA整机角度、机构特写、螺杆、模板、机铰、油路、系统和Logo。
- `RUN-047`–`054`：8张1200×1200运行衍生图，共727,557字节；原图未覆盖。EA与MA各使用3张整机角度＋1张对应机构特写。
- 这些图是**系列级效果图**，不是16个吨位型号逐一对应的实拍。页面可按EA/MA系列复用，但不得写成某台具体型号的独立实拍证据。

| 系列 | 主图 | 轮播补充 | 机构特写 |
| --- | --- | --- | --- |
| EA | `company-ea-overview.jpg` | `company-ea-front.jpg`、`company-ea-left.jpg` | `company-ea-mechanism.jpg` |
| MA | `company-ma-overview.jpg` | `company-ma-front.jpg`、`company-ma-left.jpg` | `company-ma-mechanism.jpg` |

## 原始素材与设计参照

| 编号 | 原文件 | 用途 | 原图 |
| --- | --- | --- | --- |
| SRC-001 | 注塑机白底图.jpg | 生产用设备主体参考；仅EA168外形，衍生图保留真实结构 | [查看](references/SRC-001-machine-original.jpg) |
| SRC-002 | 微信图片_20260308151914_33_97.png | ENE标志原图；透明衍生版本须另编号，不改原标志 | [查看](references/SRC-002-logo-original.png) |
| REF-001 | 3f9199f6ec08bc3556354c22b207f54d.jpg | 图1：只参考微信胶囊左侧标题布局与空间利用 | [查看](references/REF-001-header-layout.jpg) |
| REF-002 | 15d6cdb6f353259ccf18547f3d1a596d.jpg | 图2：参考实体、饱满、有层次的图标质感；不是线稿 | [查看](references/REF-002-solid-icons.jpg) |
| REF-003 | 456468bc33bcd6b16a10b8746de4206a.jpg | 图3：参考产品与环境融合、主视觉层级与文字排版；不照搬汽车/品牌 | [查看](references/REF-003-hero-composition.jpg) |

## 本轮问题反馈原截图（2026-09-12）

以下五图是用户指出问题的证据，**不能作为已批准页面照搬**。修复要求见 DESIGN.md 的 F01–F06。原字节已保存于本轮工作树并校验；远端是否已保存以 ASSETS.json 的 storage_status 和提交回读记录为准。

| 编号 | 原文件 | 指出的问题 | 原图 |
| --- | --- | --- | --- |
| FB-001 | IMG_4850.jpeg | F01：长胶囊标题栏风格不协调，需要调整品牌和标题层次 | [查看](references/FB-001-header-style.jpeg) |
| FB-002 | IMG_4851.jpeg | F02：两张系列卡片内箭头向上漂移、不可见 | [查看](references/FB-002-series-arrows.jpeg) |
| FB-003 | IMG_4852.jpeg | F03：推荐卡片“开始选配”和锁模力文字重叠 | [查看](references/FB-003-recommendation-overlap.jpeg) |
| FB-004 | IMG_4853.jpeg | F04：进入选配前短暂闪出“开始智能选配”的过渡界面 | [查看](references/FB-004-configure-flash.jpeg) |
| FB-005 | IMG_4855.jpeg | F05：配置参数图标和文字起点错位；顶部内容进入状态栏 | [查看](references/FB-005-technical-alignment.jpeg) |

F06 来自同轮用户文字反馈：“选择产品系列点一下的时候，虽然那个图片会高斯模糊消失掉，但是会很突兀，一点都不丝滑”。本轮没有该过程的新录屏，不用静态图推定动效已通过。

## 现有运行时素材

46个文件已按当前远端目录全量登记（图标、图片、字体）。逐项哈希与路径在 ASSETS.json；使用前检查调用代码、实际画面和验收状态。

| 编号 | 文件 | 职责/状态 |
| --- | --- | --- |
| RUN-001 | [EneSans-Bold.otf](../assets/fonts/EneSans-Bold.otf) | 现有字体文件；授权与跨端表现待核验 |
| RUN-002 | [EneSans-Medium.otf](../assets/fonts/EneSans-Medium.otf) | 现有字体文件；授权与跨端表现待核验 |
| RUN-003 | [EneSans-Regular.otf](../assets/fonts/EneSans-Regular.otf) | 现有字体文件；授权与跨端表现待核验 |
| RUN-004 | [arrow-right.png](../assets/icons/arrow-right.png) | 现有运行时资源；使用前读取调用代码及实际预览 |
| RUN-005 | [arrow-up-right.png](../assets/icons/arrow-up-right.png) | 现有运行时资源；使用前读取调用代码及实际预览 |
| RUN-006 | [back.png](../assets/icons/back.png) | 现有运行时资源；使用前读取调用代码及实际预览 |
| RUN-007 | [cart.png](../assets/icons/cart.png) | 现有运行时资源；使用前读取调用代码及实际预览 |
| RUN-008 | [check.png](../assets/icons/check.png) | 现有运行时资源；使用前读取调用代码及实际预览 |
| RUN-009 | [chevron.png](../assets/icons/chevron.png) | 现有运行时资源；使用前读取调用代码及实际预览 |
| RUN-010 | [home.png](../assets/icons/home.png) | 现有运行时资源；使用前读取调用代码及实际预览 |
| RUN-011 | [machines.png](../assets/icons/machines.png) | 现有运行时资源；使用前读取调用代码及实际预览 |
| RUN-012 | [minus.png](../assets/icons/minus.png) | 现有运行时资源；使用前读取调用代码及实际预览 |
| RUN-013 | [order.png](../assets/icons/order.png) | 现有运行时资源；使用前读取调用代码及实际预览 |
| RUN-014 | [plus.png](../assets/icons/plus.png) | 现有运行时资源；使用前读取调用代码及实际预览 |
| RUN-015 | [precision.png](../assets/icons/precision.png) | 现有运行时资源；使用前读取调用代码及实际预览 |
| RUN-016 | [profile.png](../assets/icons/profile.png) | 现有运行时资源；使用前读取调用代码及实际预览 |
| RUN-017 | [save.png](../assets/icons/save.png) | 现有运行时资源；使用前读取调用代码及实际预览 |
| RUN-018 | [service.png](../assets/icons/service.png) | 现有运行时资源；使用前读取调用代码及实际预览 |
| RUN-019 | [settings.png](../assets/icons/settings.png) | 现有运行时资源；使用前读取调用代码及实际预览 |
| RUN-020 | [spec-clamp-stroke.png](../assets/icons/spec-clamp-stroke.png) | 配置参数图标（现有实现，待视觉验收） |
| RUN-021 | [spec-clamp.png](../assets/icons/spec-clamp.png) | 配置参数图标（现有实现，待视觉验收） |
| RUN-022 | [spec-dimension.png](../assets/icons/spec-dimension.png) | 配置参数图标（现有实现，待视觉验收） |
| RUN-023 | [spec-ejector.png](../assets/icons/spec-ejector.png) | 配置参数图标（现有实现，待视觉验收） |
| RUN-024 | [spec-heat.png](../assets/icons/spec-heat.png) | 配置参数图标（现有实现，待视觉验收） |
| RUN-025 | [spec-mold.png](../assets/icons/spec-mold.png) | 配置参数图标（现有实现，待视觉验收） |
| RUN-026 | [spec-power.png](../assets/icons/spec-power.png) | 配置参数图标（现有实现，待视觉验收） |
| RUN-027 | [spec-spacing.png](../assets/icons/spec-spacing.png) | 配置参数图标（现有实现，待视觉验收） |
| RUN-028 | [spec-speed.png](../assets/icons/spec-speed.png) | 配置参数图标（现有实现，待视觉验收） |
| RUN-029 | [spec-stroke.png](../assets/icons/spec-stroke.png) | 配置参数图标（现有实现，待视觉验收） |
| RUN-030 | [spec-weight.png](../assets/icons/spec-weight.png) | 配置参数图标（现有实现，待视觉验收） |
| RUN-031 | [speed.png](../assets/icons/speed.png) | 现有运行时资源；使用前读取调用代码及实际预览 |
| RUN-032 | [config-screw.jpg](../assets/images/config-screw.jpg) | 选配螺杆说明底图（现有实现） |
| RUN-033 | [ene-app-icon.png](../assets/images/ene-app-icon.png) | 现有运行时资源；使用前读取调用代码及实际预览 |
| RUN-034 | [ene-ea168-factory-hero-v2.jpg](../assets/images/ene-ea168-factory-hero-v2.jpg) | 首页工业场景主视觉（现有实现，未定版） |
| RUN-035 | [ene-hero-cinematic.jpg](../assets/images/ene-hero-cinematic.jpg) | 现有运行时资源；使用前读取调用代码及实际预览 |
| RUN-036 | [ene-logo-light.png](../assets/images/ene-logo-light.png) | 运行时ENE标志版本，原始身份以SRC-002为准 |
| RUN-037 | [ene-logo.png](../assets/images/ene-logo.png) | 运行时ENE标志版本，原始身份以SRC-002为准 |
| RUN-038 | [ene-machine-angle.jpg](../assets/images/ene-machine-angle.jpg) | 现有运行时资源；使用前读取调用代码及实际预览 |
| RUN-039 | [ene-machine-front.jpg](../assets/images/ene-machine-front.jpg) | 现有运行时资源；使用前读取调用代码及实际预览 |
| RUN-040 | [ene-machine-side.jpg](../assets/images/ene-machine-side.jpg) | 现有运行时资源；使用前读取调用代码及实际预览 |
| RUN-041 | [industry-3c.jpg](../assets/images/industry-3c.jpg) | 行业场景图（现有实现） |
| RUN-042 | [industry-electronics.jpg](../assets/images/industry-electronics.jpg) | 行业场景图（现有实现） |
| RUN-043 | [industry-eyewear.jpg](../assets/images/industry-eyewear.jpg) | 行业场景图（现有实现） |
| RUN-044 | [industry-general.jpg](../assets/images/industry-general.jpg) | 行业场景图（现有实现） |
| RUN-045 | [industry-powder.jpg](../assets/images/industry-powder.jpg) | 行业场景图（现有实现） |
| RUN-046 | [industry-toys.jpg](../assets/images/industry-toys.jpg) | 行业场景图（现有实现） |

## 待核验的历史原图

- CAND-001：智能工厂中的ENE注塑机.png。已有持久文件定位；尚未读取或确认采用。
- CAND-002：ENE注塑机螺杆剖视图.png。已有持久文件定位；尚未读取或确认采用。
- CAND-003：ENE EA 168工业旗舰主视觉.png。已有持久文件定位；尚未读取或确认采用。
- CAND-004：透明背景上的 ENE 标志.png。已有持久文件定位；尚未读取或确认采用。

- CAND-005：ENE注塑机螺杆料筒特写.png。已有持久文件定位；尚未读取或确认采用。

没有登记或找不到原文件的素材必须标“缺失/待核验”，不能用相似生成图替代后声称已找回。参考截图仅用于项目设计研究，不自动取得第三方图片的商用权。音效/字体/品牌图的授权单独核验。

## 2026-09-13 新反馈（非定稿效果）

- FB-006：[原图](references/FB-006-series-motion.jpeg)。系列过渡反例：不要大矩形内套小卡片；恢复旧卡片展开和文字移动，保留图片模糊。
- FB-007：[原图](references/FB-007-product-arrows.jpeg)。型号图片箭头需删除；系列箭头保留并光学校正居中。
- FB-008：[原图](references/FB-008-screw-anchor.jpeg)。螺杆引导线反例：端点需指向螺杆，路径连续水平垂直带圆角。
- FB-009：[原图](references/FB-009-material-badge.jpeg)。选中材料卡右侧展示免烘干！；预留空间不覆盖名称。
- FB-010：[原图](references/FB-010-spec-details.jpeg)。11项配置参数都可点击查看详细含义及原理演示。

## 2026-09-14 重复问题反馈（不是定稿）

- FB-011：[原图](references/FB-011-series-arrow-repeat.jpg)。S01：系列箭头仍不符合预期；图中可见箭头，重点修复短小、不完整观感，不将问题简单归为未加载
- FB-012：[原图](references/FB-012-featured-arrow-repeat.jpg)。S02：本次推荐开始选配旁箭头显示不完整；与系列入口统一独立组件
- FB-013：[原图](references/FB-013-catalog-stagger.jpg)。S03：全部、单缸、双缸切换统一从上到下依次由左向右快速阶梯滑入；截图不证明动画轨迹

方向箭头现在由components/direction-arrow代码组件绘制，旧RUN-005原件保留用于历史追溯，不再用于首页系列/推荐入口。


## 2026-10-10 · 全新首页运行素材（待用户验收）

旧首页 hero-v2 已退出主包，可由 KF 基线 `8d335e36dc03ad50790a45d233c2ca1cbc4291e1` 恢复。新EA场景图为生成式氛围视觉，近距离机械结构仍使用公司原图。所有运行素材均在 ASSETS.json 登记字节和哈希。

| ID | 路径 | 用途 |
|---|---|---|
| ENE-HOME-EA-INJECTION-20261010 | `assets/showroom/ea-injection.jpg` | EA机械细节模块 |
| ENE-HOME-MA-TWIN-20261010 | `assets/showroom/ma-injection.jpg` | MA机械细节模块 |
| ENE-HOME-BARREL-20261010 | `assets/showroom/screw-barrel.jpg` | 注射单元细节模块 |
| ENE-HOME-TOGGLE-20261010 | `assets/showroom/toggle.jpg` | 锁模机构细节模块 |
| ENE-HOME-LOGO-20261010 | `assets/showroom/logo.png` | 首页及服务页品牌标识 |
| ENE-HOME-HERO-20261010 | `assets/showroom/hero-ea.jpg` | 全新购机首页EA场景主视觉；机器形态参考公司EA168原图，工程细节以公司图为准 |
| NAV-ICON-LUCIDE-LICENSE | `assets/nav-icons/LUCIDE-LICENSE.txt` | NAV-test01导航图标与Lucide许可；心愿单使用同源heart图标 |
| NAV-ICON-HEART-ACTIVE | `assets/nav-icons/heart-active.png` | NAV-test01导航图标与Lucide许可；心愿单使用同源heart图标 |
| NAV-ICON-HEART-IDLE | `assets/nav-icons/heart-idle.png` | NAV-test01导航图标与Lucide许可；心愿单使用同源heart图标 |
| NAV-ICON-HOME-ACTIVE | `assets/nav-icons/home-active.png` | NAV-test01导航图标与Lucide许可；心愿单使用同源heart图标 |
| NAV-ICON-HOME-IDLE | `assets/nav-icons/home-idle.png` | NAV-test01导航图标与Lucide许可；心愿单使用同源heart图标 |
| NAV-ICON-MACHINES-ACTIVE | `assets/nav-icons/machines-active.png` | NAV-test01导航图标与Lucide许可；心愿单使用同源heart图标 |
| NAV-ICON-MACHINES-IDLE | `assets/nav-icons/machines-idle.png` | NAV-test01导航图标与Lucide许可；心愿单使用同源heart图标 |
| NAV-ICON-PROFILE-ACTIVE | `assets/nav-icons/profile-active.png` | NAV-test01导航图标与Lucide许可；心愿单使用同源heart图标 |
| NAV-ICON-PROFILE-IDLE | `assets/nav-icons/profile-idle.png` | NAV-test01导航图标与Lucide许可；心愿单使用同源heart图标 |

### 预览31之后的素材修正

- 首屏改为更宽松取景的EA场景，避免长屏左右裁切机身。
- `assets/showroom/ea-injection.jpg` 与 `ma-injection.jpg` 退出主包；主页分别复用 `company-ea-mechanism.jpg` 与 `company-ma-mechanism.jpg`，选配原资源文件未改。原始候选可从 `933698ad77b0414be634d06a82c4e609f865645b` 恢复。
> 2026-10-23 · preview50新增系列字标：`R6-SERIES-WORDMARKS-SOURCE`为可编辑SVG源，`R6-SERIES-EA/MA/EV`为3倍透明PNG运行衍生件，共3,878B。开放E横轨、平顶断笔A、宽体M及统一切角组成同一家族；只用于系列入口，不替换ENE公司Logo。来源为本轮代码绘制，用户要求设计提升，当前字形仍待扫码验收。应用图沿用既有6张行业原运行图，无再次压缩。


