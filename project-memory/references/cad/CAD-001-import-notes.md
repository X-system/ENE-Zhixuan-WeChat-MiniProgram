# CAD-001 导入检查与下一步

原件：ENE-EA0180T 整机.x_t，180370846字节；SHA256 1b2756ed3aa0353710485eec2ff63eaa3435241a08b061eabb366a200bfedfca。复用已上传原件身份libfile_1f0fc0256b6481918b21588af4f7c538；不重复上传、不把180MB原数模写入Git或小程序。

头部识别为Parasolid text 35.1 build210，由SOLIDWORKS2024导出。已读头尾并校验hash，尚不能确认实体/零件完整性。安装环境cadquery2.7.0/cadquery-ocp7.8.1.1.post1无Parasolid读取扩展。实际调用OCCT DE_Wrapper读取返回False，Shape为空。自建简单STEP实体的写入/读取对照通过，仅证明STEP导入路径可用，不冒充此整机已转换。未生成CAD网格/渲染图、未替换当前页面。

阻塞：需要完整整机STEP AP214(.step/.stp)，保留已有颜色、零件/子装配名称与结构。SolidWorks官方说明AP214可交换实体/面/曲线颜色，STEP支持装配。原始.x_t继续保留。未把工程文件发给外部转换服务，未申请试用/购买商业SDK，未尝试绕过只读软件的导出限制。

文件名标注EA0180T，尾部有ENE168-EA字符串；真实型号对应关系待确认，不据此改业务技术参数，也不先把它混作现有EA168/MA138的全部机型CAD。

资料：
- https://occt3d.com/components/parasolid-import/
- https://www.opencascade.com/products/cad-assistant/
- https://help.solidworks.com/2026/english/SolidWorks/sldworks/c_Step_Files.htm

后续：收到STEP后先检查可读实体/装配/单位/颜色，再网格化、渲染与预算评估；成功前不宣称原工程已完整读取或100%结构还原。当前小程序继续R72/preview72源码7552a71089de19474f6f27c30f642421292620cf；此轮只有素材与交接记录，不新编译/不发旧二维码冒充新结果。
