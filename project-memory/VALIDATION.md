# 接管系统验证记录

## 2026-09-12初建

范围：只建设资料与恢复工作流，不等于小程序视觉/业务验收。

- 基础读取：已核实私有仓库、dev/V0.0.03代码基线及main/历史分支。
- 实物参照：5张核心原图/截图已逐张查看，记录用途和SHA256；原字节随本轮档案提交。
- 运行资源：46项按完整远端树登记，保留Git blob SHA与大小；未声称逐张视觉验收全部运行图片。
- 资料自检：使用脚本检验索引、范围、内容hash、D01–D11和打包排除；运行结果另随提交回执给出。
- 负面用例：重复编号、虚假用户批准、丢失原件、运行资源未登记应失败；pending条目不能冒充已归档。
- 外部保存：只有分支HEAD和原件回读核验成功，才可对用户说已远端保存；文档描述不是保存凭证。
- 新会话：独立只读接管检查及真实Work新会话复验需实际执行；不能把技能存在当作测试通过。
- 未验证：微信开发者工具、真机/iPad、主包实际编译体积、用户最终视觉批准、全部旧会话附件完整性。

## 重跑

完整克隆项目后：

```bash
python3 project-memory/scripts/check_handoff.py --full-local
python3 -m unittest discover -s project-memory/scripts -p 'test_*.py'
```

API工作区没有下载全部运行素材时，可提供当前远程递归树JSON：

```bash
python3 project-memory/scripts/check_handoff.py --runtime-tree /path/to/current-tree.json
```

树模式只能核实目录/哈希记录和已下载原图；不能据此宣称所有运行资源在当前机器已下载或真机显示正常。
