# Eval Studio · Consumer AI Judge Calibration

双击 public/index.html 即可离线使用。单独保存 index.html 同样可用。也可在仓库根目录启动本地服务。

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory public
```

打开 http://127.0.0.1:8080 。无需密钥或安装前端依赖。

![基线截图，左侧为一致率，中间显示混淆矩阵，右侧模式可以筛选下方的错判](report.png)

## 可复算结果

20 条合成问答，客服、陪聊、购物助手、学习辅导各 5 条。初始分数和理由由 AI 编写，人工标注初始为 0 条。两版 Judge 都是本地规则模拟。1–3 分为差，4–5 分为好。以好为正类，标签一致率 = (TP + TN) / N。

|模拟规则 vs AI 参考|同好|误拒|误放|同差|一致率|
|---|---:|---:|---:|---:|---:|
|v1|9|2|3|6|15/20 = 75%|
|v2|9|2|0|9|18/20 = 90%|

点击错判查看依据。CS01 和 SH01 把客气的无依据承诺当成指引，CH01 只看到共情开头，忽略后文贬低。切换复评规则 v2 会在原样本上增加这两类检查。CH02 和 ED01 仍因回答短被误拒。没有直接取消长度限制，因为 ED03 的短答确实算错了。下一步应按提示要求验证简答的内容。模式为规则假设，未做独立留出集验证。二分类一致也不保证 1–5 分或理由一致。

## 人工与模型

将 http://127.0.0.1:8080/#blind 直接交给未看过报告的评审，在独立浏览器中打开，逐条输入分数及理由。仅人工标注视图只统计已保存条目。导出报告保留分数、理由、错判和建议，列表筛选不改变分母。浏览器存储按来源隔离，换设备或清理缓存前先导出。避免把含私人备注的导出文件推送到公开仓库。

本地 JSON 嵌入 public/index.html 的 dataset 节点，行依次为编号、场景、提问、回答、参考分和理由。修改数据时更新 version。可在 Node 20+ 的本地终端配置 JUDGE_URL（受信任的 HTTPS Chat Completions 完整地址）、JUDGE_KEY、JUDGE_MODEL 后运行以下命令。仅在允许发送样本并承担 20 次请求费用后执行。

```sh
node judge.mjs --run
```

脚本和页面共享评分标准。请求不带参考答案或人工评分。服务需支持 JSON 对象和 temperature=0。失败时不回退到模拟分。通过评分标准窗口选择 results-*.json。仅本次页面使用导入分数，来源需自行核验。密钥不放入网页或 Git。真模型尚未联网验证。

## 复现测试与部署

```sh
python3 -m pip install playwright
python3 -m playwright install chromium
python3 test.py
```

在根目录运行。设置 ARTIFACTS=artifacts 可保存截图和两份模拟报告。可用 CHROME 环境变量指定 Chromium 路径。测试使用独立浏览器上下文，输入的测试标注不进入交付数据。

[Cloudflare Pages 静态部署说明](https://developers.cloudflare.com/pages/framework-guides/deploy-anything/)。连接 GitHub 仓库，选择 main，构建命令填 `exit 0`，输出目录填 `public`。发布后使用控制台分配的 https://<项目名>.pages.dev 地址。仅发布静态页，不上传密钥或本地标注。

## Paired calibration audit · 2026-12-22

**Research preview · HOLD.** Start at [the audit record](AUDIT.md) for scope and limitations. [Per-case evidence](evidence/synthetic-pair.json) contains only synthetic observations. No customer data or live model measurements were used.

Use Node 20+ and Python 3.12. Install Playwright as above. Inspect AI is optional for the independent scorer check.

```sh
node --test core.test.mjs
ARTIFACTS=artifacts python3 test.py
python3 -m pip install inspect-ai==0.3.298
python3 verify_inspect.py artifacts/baseline.json artifacts/candidate.json
node compare.mjs artifacts/baseline.json artifacts/candidate.json > artifacts/audit.json
```

The last command intentionally exits **2** on this dataset. Exit 1 means BLOCK for a new error or any false acceptance. Exit 2 means HOLD for review. Exit 3 means invalid or incompatible evidence. There is no automatic approval. Persist the JSON even when the exit status is nonzero.

For two model runs, import each results file separately into the same browser profile and export both reports with the same frozen reference labels. Pass those exports to compare.mjs. Keep exports outside Git. Imports now require a matching input and rubric snapshot. Old results without that snapshot must be regenerated. No credentials belong in the browser. The CLI defaults to zero retries. Only set JUDGE_RETRIES to 1 or 2 after authorizing the additional requests. Token counts cover successful responses only. Cost stays unknown without billing evidence.
