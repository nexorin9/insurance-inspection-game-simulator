# 医保飞检威慑力博弈仿真系统

**insurance-inspection-game-simulator** — A game-theoretic Monte Carlo simulation system for evaluating the deterrent effects of random medical insurance inspections vs. full smart audits.

## 背景与动机

### 医保飞行检查背景

自2018年国家医保局成立以来，飞行检查（飞检）已成为医保基金监管的核心手段之一。飞检以"不发通知、不打招呼、不听汇报、不用陪同、直奔基层、直插现场"的四不两直方式开展，对定点医疗机构形成了强力威慑。

然而，随着智能审核系统的普及，监管方式正在从"抽查"向"全量审查"转型。两种监管策略各有优劣：

| 监管方式 | 优势 | 劣势 |
|---------|------|------|
| 随机飞检 | 威慑力强、成本相对可控 | 覆盖率低、存在侥幸空间 |
| 全量智能审核 | 全覆盖、无死角 | 建设成本高、可能侵犯隐私 |

### 为什么用博弈论？

医院与医保监管方之间存在典型的**动态博弈关系**：

- **医院**：在违规收益与被查处风险之间权衡
- **监管方**：在检查成本与威慑效果之间权衡
- **均衡状态**：双方策略相互影响，形成长期稳定状态

传统评估方法只能静态分析某一时点的数据，无法捕捉这种**策略互动与演化**。博弈论 + 蒙特卡洛仿真可以：

1. 模拟多轮重复博弈下的策略演化
2. 计算不同策略组合的Nash均衡点
3. 评估政策参数的敏感性
4. 预测长期威慑效果

## 项目简介

**insurance-inspection-game-simulator** 是一个基于博弈论与蒙特卡洛仿真的医保飞行检查威慑力评估工具。系统模拟医院与医保监管方之间的动态博弈过程，评估随机飞检威慑 vs 全量智能审核两种监管策略的长期均衡，为政策制定者提供科学的监管策略建议。

## 功能特性

### 核心仿真能力

- **四种医院策略**：完全合规、轻度违规、中度违规、重度违规
- **四种监管策略**：低频随机、中频随机、高频随机、全量智能审核
- **多轮重复博弈**：支持自定义仿真轮数和医院数量
- **信念更新机制**：模拟医院根据检查结果动态调整策略

### 分析与可视化

- **Nash均衡求解**：计算不同策略组合下的博弈均衡点
- **威慑效果评估**：量化各策略的长期违规率、检测率、威慑系数
- **敏感性分析**：Tornado图展示各参数对结果的影响程度排序
- **HTML可视化报告**：ECharts交互图表，支持导出和嵌入

### CLI与工具链

- **交互式参数配置**：CLI交互问答模式，无需编辑YAML
- **批量仿真对比**：支持多组参数并行仿真并生成对比报告
- **Jupyter Notebook支持**：Python API可直接在notebook中使用
- **Docker部署**：双阶段镜像，一键运行仿真环境

## 技术栈

- **Python**：博弈模型、仿真引擎、优化求解（NumPy, SciPy, OR-Tools）
- **Node.js/TypeScript**：CLI工具、HTML报告生成
- **ECharts**：数据可视化

## 快速开始

### 一键启动（推荐）

```bash
# Linux/macOS
bash examples/quickstart.sh

# Windows (PowerShell)
.\examples\quickstart.sh
```

### 手动安装依赖

```bash
# Python 依赖
pip install -r requirements.txt

# Node.js 依赖
npm install

# 构建 TypeScript
npm run build
```

### 运行仿真

```bash
# 运行默认仿真
python -m src.python.main --rounds 200 --n-hospitals 50 --output data/sim_results.json

# 使用 CLI 运行
node dist/index.js run-sim --rounds 200 --n-hospitals 50
```

### 生成报告

```bash
node dist/index.js generate-report --input data/sim_results.json --output data/report.html
```

### 批量仿真与对比

将多组参数配置（多个 YAML 文件）放入同一目录，一键运行批量仿真并生成对比报告：

```bash
node dist/index.js batch-simulate \
  --config-dir data/batch_configs/ \
  --output-dir data/batch_results/ \
  --rounds 500 \
  --n-hospitals 100 \
  --report-name comparison.html
```

**参数说明：**

| 参数 | 说明 |
|------|------|
| `--config-dir, -c` | 包含多个 YAML 参数配置文件的目录 |
| `--output-dir, -o` | 输出目录（保存各仿真结果 JSON 和对比报告） |
| `--rounds, -r` | 每组仿真的轮数（默认 1000） |
| `--n-hospitals, -n` | 每组仿真的医院数量（默认 100） |
| `--report-name` | 对比报告文件名（默认 comparison_report.html） |

**输出内容：**

- `config_name_result.json` — 每组配置对应的仿真结果
- `comparison_report.html` — 多配置横向对比报告（含指标排名、柱状图、趋势线图）

**示例目录结构：**

```
data/batch_configs/
├── params_default.yaml
├── params_high_penalty.yaml    # 高罚款场景
├── params_low_freq.yaml       # 低频检查场景
└── params_smart_audit.yaml    # 全量智能审核场景
```

运行后 `data/batch_results/` 下将生成：

```
data/batch_results/
├── params_default_result.json
├── params_high_penalty_result.json
├── params_low_freq_result.json
├── params_smart_audit_result.json
└── comparison_report.html
```

对比报告自动按威慑效果得分排名，突出最优和待改进配置，并展示各组指标的并列柱状图和时序趋势叠加图。

### Docker 部署

```bash
# 构建镜像
docker build -t insurance-inspection-game-simulator .

# 运行默认仿真
docker run --rm insurance-inspection-game-simulator run-sim --rounds 200 --n-hospitals 50

# 生成 HTML 报告（需先创建数据目录并挂载）
docker run --rm -v $(pwd)/data:/app/data insurance-inspection-game-simulator generate-report --input data/sim_results_example.json --output data/report.html

# 交互式运行
docker run --rm -it insurance-inspection-game-simulator --interactive
```

### 查看详细使用示例

完整CLI命令说明、参数配置详解、故障排除请参考：
- [快速启动脚本](examples/quickstart.sh) - 一键运行完整流程
- [详细使用文档](examples/example_usage.md) - 包含所有命令选项和示例

## 项目结构

```
insurance-inspection-game-simulator/
├── src/
│   ├── python/          # Python 仿真核心模块
│   │   ├── game_model.py
│   │   ├── strategy.py
│   │   ├── monte_carlo.py
│   │   ├── equilibrium.py
│   │   └── ...
│   └── node/            # Node.js CLI 与报告生成
│       ├── cli.ts
│       ├── report_generator.ts
│       └── ...
├── data/                # 参数配置与仿真结果
│   ├── params_default.yaml
│   └── params_sensitivity.yaml
├── tests/               # 单元测试
├── notebooks/           # Jupyter notebook 分析示例
└── examples/            # 使用示例
    ├── quickstart.sh    # 一键快速启动脚本
    └── example_usage.md # 详细CLI命令文档
```

## Jupyter Notebook 分析

项目提供 Jupyter notebook 示例（`notebooks/analysis_example.ipynb`），展示如何：
- 加载并解析仿真结果数据
- 自定义统计指标分析
- 生成 Matplotlib 可视化图表
- 解读博弈均衡与威慑效果

使用方式：
```bash
# 启动 Jupyter
jupyter notebook

# 或使用 JupyterLab
jupyter lab
```

然后在浏览器中打开 `notebooks/analysis_example.ipynb` 即可运行分析代码。

## 图表解读指南

### 威慑效果折线图

横轴为仿真轮次（时间），纵轴为违规率或平均收益。

**如何解读：**
- **收敛性判断**：曲线趋于平稳表示系统达到均衡；若持续波动说明博弈未收敛
- **威慑效果对比**：不同颜色代表不同监管策略，曲线越低表示该策略下违规率越低
- **策略选择建议**：选择长期均衡违规率最低的策略组合

### Nash均衡散点图

横轴为检查成本，纵轴为均衡违规程度。

**如何解读：**
- **成本效益分析**：左下角区域（低成本+低违规率）是最优区域
- **策略对比**：不同颜色代表不同监管策略，帮助识别成本效益最优方案
- **拐点识别**：曲率突变处可能是最优检查频率临界点

### 敏感性Tornado图

横轴为参数影响程度（正负），纵轴为各参数名称。

**如何解读：**
- **关键参数识别**：横轴越长，该参数对结果影响越大
- **政策杠杆**：选择影响大且易调整的参数作为政策工具
- **红线参考**：超过阈值的参数需重点关注

## 参数配置详解

参数文件位于 `data/params_default.yaml`，基于中国医保场景设计，参考《医疗保障基金使用监督管理条例》、DRG/DIP付费监管办法等政策文件。

### 检测率矩阵

```
detection_rate_by_strategy:
  医院策略: [低频随机, 中频随机, 高频随机, 全量智能审核]
```

| 医院策略 | 低频随机 | 中频随机 | 高频随机 | 全量智能审核 |
|---------|---------|---------|---------|-------------|
| 完全合规 | 0.00 | 0.00 | 0.00 | 0.00 |
| 轻度违规 | 0.10 | 0.20 | 0.35 | 0.65 |
| 中度违规 | 0.15 | 0.30 | 0.50 | 0.80 |
| 重度违规 | 0.25 | 0.45 | 0.65 | 0.95 |

### 核心参数说明

| 参数名 | 默认值 | 说明 |
|-------|-------|------|
| `penalty_multiplier` | 3.0 | 违规罚款倍数（被检测后罚款 = 违规收益 × 该值） |
| `inspection_cost` | 500元 | 每次飞检的行政成本 |
| `violation_revenue` | 0-6000元 | 各策略级别医院的违规额外收益 |
| `compliance_cost` | 2000元 | 医院保持完全合规的运营成本 |
| `adaption_cost` | 3000元 | 医院被查处后调整策略的成本 |
| `smart_audit_bonus` | 0.2 | 全量智能审核相对随机抽查的额外检测能力加成 |
| `deterrence_factor` | 0.5 | 威慑敏感度（0-1），越高表示医院越容易被威慑 |
| `deterrence_bonus` | 5000元 | 因担心被处罚而选择合规的预期收益 |
| `base_revenue` | 10000元 | 医院正常运营的基础收入 |
| `detection_reward` | 2000元 | 监管方成功检测到违规的奖励 |
| `false_positive_penalty` | 1000元 | 误报惩罚（对完全合规医院的误判惩罚） |
| `adaption_rate` | 0.1 | 医院策略适应率（值越高调整越快） |
| `belief_update_rate` | 0.05 | 信念更新速率 |

### 参数调整建议

**提高威慑效果：**
- 提高 `penalty_multiplier`（罚款倍数）
- 提高 `deterrence_factor`（威慑敏感度）
- 降低 `deterrence_bonus`（威慑收益）

**降低监管成本：**
- 降低 `inspection_cost`
- 优先使用随机抽查而非全量智能审核（除非必要）

## 政策含义解读

### 对医保管理部门的参考价值

1. **最优检查频率建议**：基于仿真结果，可给出"既保证威慑效果、又控制行政成本"的推荐检查频率区间
2. **处罚力度设计**：仿真可评估不同罚款倍数对威慑效果的边际效益
3. **智能审核投入决策**：评估全量智能审核的额外威慑价值是否值得投入

### 对医院管理者的参考价值

1. **合规成本测算**：了解不同合规水平下的预期收益与风险
2. **违规代价评估**：量化违规被查处的概率与损失
3. **战略选择依据**：评估自身最優策略选择

### 局限性说明

- 本仿真基于简化博弈模型，实际医院行为可能更复杂
- 参数标定依赖公开政策文件和行业经验，可能存在偏差
- 仿真结果仅供参考，政策制定需结合实际调研

## 适用场景

- 医保管理部门评估飞检政策效果
- 医院管理者评估合规成本与风险
- 学术研究医保监管博弈均衡

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！
Wechat:gdgdmp
![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
