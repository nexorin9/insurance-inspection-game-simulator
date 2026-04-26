# 使用示例详解

本文档详细介绍 `insurance-inspection-game-simulator` 的各项CLI命令及参数配置。

## 目录

- [快速启动](#快速启动)
- [Python 仿真脚本](#python-仿真脚本)
- [Node.js CLI 命令](#nodejs-cli-命令)
- [敏感性分析](#敏感性分析)
- [批量仿真对比](#批量仿真对比)
- [参数配置说明](#参数配置说明)

---

## 快速启动

### 一键启动（Linux/macOS）

```bash
cd insurance-inspection-game-simulator
bash examples/quickstart.sh
```

### Windows 用户

```powershell
cd insurance-inspection-game-simulator
# 先安装依赖
pip install -r requirements.txt
npm install
npm run build

# 运行仿真
python -m src.python.main --rounds 200 --n-hospitals 50 --output data/sim_results.json

# 生成报告
node dist/index.js generate-report --input data/sim_results.json --output data/report.html
```

---

## Python 仿真脚本

### 基本用法

```bash
python -m src.python.main [选项]
```

### 主要参数

| 参数 | 说明 | 默认值 |
|------|------|--------|
| `--rounds` | 仿真轮数 | 200 |
| `--n-hospitals` | 医院数量 | 50 |
| `--output` | 输出JSON文件路径 | stdout |
| `--param-file` | 参数YAML文件路径 | 内置默认参数 |

### 示例

#### 运行默认仿真（200轮，50家医院）

```bash
python -m src.python.main --output data/sim_results.json
```

#### 自定义仿真规模

```bash
python -m src.python.main --rounds 500 --n-hospitals 100 --output data/sim_results_large.json
```

#### 使用自定义参数文件

```bash
python -m src.python.main --param-file data/params_sensitivity.yaml --output data/sim_results_sensitive.json
```

#### 输出到标准输出（查看结构）

```bash
python -m src.python.main --rounds 10 --n-hospitals 5 | jq .
```

---

## Node.js CLI 命令

### 构建 TypeScript

```bash
npm run build
```

### 主命令概览

```
node dist/index.js <命令> [选项]
```

可用命令：
- `run-sim` - 运行仿真
- `analyze-results` - 分析已有仿真结果
- `generate-report` - 生成HTML报告
- `list-outputs` - 列出已有仿真结果
- `run-sensitivity` - 敏感性分析

---

### run-sim：运行仿真

模拟 `python -m src.python.main`，通过 Node.js 调用 Python 仿真引擎。

```bash
node dist/index.js run-sim [选项]
```

#### 参数

| 参数 | 说明 | 默认值 |
|------|------|--------|
| `--rounds, -r` | 仿真轮数 | 200 |
| `--n-hospitals, -n` | 医院数量 | 50 |
| `--param, -p` | 参数YAML文件路径 | 内置默认参数 |
| `--output, -o` | 输出JSON文件路径 | stdout |

#### 示例

```bash
# 基本用法
node dist/index.js run-sim --rounds 200 --n-hospitals 50

# 指定参数文件和输出路径
node dist/index.js run-sim --param data/params_default.yaml --rounds 300 --n-hospitals 80 --output data/sim_results.json

# 输出到指定文件
node dist/index.js run-sim -r 100 -n 30 -o data/sim_results_small.json
```

---

### analyze-results：分析仿真结果

加载已有仿真结果JSON，进行均衡分析，输出分析摘要到标准输出。

```bash
node dist/index.js analyze-results --input <仿真结果JSON路径>
```

#### 示例

```bash
# 分析默认仿真结果
node dist/index.js analyze-results --input data/sim_results_example.json

# 分析结果并保存
node dist/index.js analyze-results --input data/sim_results.json > data/analysis.txt
```

#### 输出内容

- 各策略组合下的Nash均衡估计
- 威慑效果指标（违规率下降幅度、均衡违规程度）
- 两种监管策略的长期效果对比
- 量化政策建议（最优检查频率区间、处罚力度建议）

---

### generate-report：生成HTML报告

加载仿真结果，生成含ECharts图表的HTML可视化报告。

```bash
node dist/index.js generate-report --input <仿真结果JSON路径> --output <HTML输出路径>
```

#### 示例

```bash
# 基本用法
node dist/index.js generate-report --input data/sim_results_example.json --output data/report.html

# 指定完整路径
node dist/index.js generate-report -i data/sim_results.json -o reports/report_20240101.html
```

#### HTML报告内容

报告包含以下章节：

1. **标题区**：项目名称、仿真参数、生成时间
2. **摘要统计卡**：
   - 平均检测率
   - 平均威慑效果
   - 最优策略推荐
3. **威慑效果折线图**：各策略随时间推移的违规率变化
4. **Nash均衡散点图**：横轴=检查成本，纵轴=均衡违规率
5. **策略分布饼图**：各策略组合的占比分布
6. **敏感性分析Tornado图**（如有）：各参数对结果影响程度排序

---

### list-outputs：列出已有仿真结果

列出 `data/` 目录下已有的仿真结果文件。

```bash
node dist/index.js list-outputs
```

#### 输出示例

```
已有仿真结果:
- data/sim_results_example.json (2024-01-15 10:30)
- data/sim_results_quickstart.json (2024-01-15 14:22)
- data/sim_results_sensitive.json (2024-01-16 09:15)
```

---

### run-sensitivity：敏感性分析

对关键参数进行区间扫描，分析各参数对结果的影响程度。

```bash
node dist/index.js run-sensitivity --param <参数名> --range <起始:结束:步长> [选项]
```

#### 参数

| 参数 | 说明 | 默认值 |
|------|------|--------|
| `--param` | 要分析的参数名 | 必需 |
| `--range` | 参数扫描范围（格式：min:max:step） | 必需 |
| `--output, -o` | 输出JSON文件路径 | data/sensitivity_results.json |

#### 可分析参数

- `penalty_multiplier` - 处罚系数
- `inspection_cost` - 检查成本
- `deterrence_factor` - 威慑系数
- `detection_rate` - 检测率
- `adaption_cost` - 适应成本

#### 示例

```bash
# 分析处罚系数的敏感性（1到6，步长0.5）
node dist/index.js run-sensitivity --param penalty_multiplier --range 1:6:0.5

# 分析检查成本的影响（100到1000，步长100）
node dist/index.js run-sensitivity --param inspection_cost --range 100:1000:100 --output data/sensitivity_cost.json

# 威慑系数敏感性分析
node dist/index.js run-sensitivity --param deterrence_factor --range 0.1:0.9:0.1
```

#### Tornado图解读

敏感性分析生成Tornado图，展示各参数变化对结果的影响程度：

- **横轴**：影响程度（标准化后的参数敏感度）
- **纵轴**：参数名称
- **颜色**：正向影响（蓝色）vs 负向影响（红色）
- **排序**：影响最大的参数在顶部

---

## 批量仿真对比

### 使用方式

```bash
node dist/index.js batch-simulate --config-dir <YAML配置目录> --output-dir <输出目录>
```

### 示例

```bash
# 假设有多个参数配置文件
ls data/configs/
# params_low_penalty.yaml
# params_high_penalty.yaml
# params_moderate_penalty.yaml

# 运行批量仿真
node dist/index.js batch-simulate --config-dir data/configs --output-dir data/batch_results

# 生成本轮对比报告
node dist/index.js generate-comparison --input-dir data/batch_results --output data/comparison.html
```

---

## 参数配置说明

详细参数说明请参考 [data/README.md](../data/README.md)。

### 关键参数速查

| 参数 | 说明 | 建议范围 |
|------|------|----------|
| `penalty_multiplier` | 处罚系数（违规收益倍数） | 2.0 - 5.0 |
| `inspection_cost` | 每次检查成本（元） | 200 - 2000 |
| `deterrence_factor` | 威慑敏感度 | 0.3 - 0.7 |
| `adaption_rate` | 策略适应率 | 0.05 - 0.2 |

### 中国医保场景参考值

基于国家医保局公开文件和典型案例：

- **轻度违规**（分解住院、挂床等）：违规收益约 1000-3000 元/次
- **中度违规**（虚记费用、串换项目等）：违规收益约 3000-8000 元/次
- **重度违规**（虚假住院、伪造病历等）：违规收益约 8000-20000 元/次
- **处罚倍数**：一般为违规收益的 2-5 倍

---

## 故障排除

### Python 模块找不到

```bash
# 确保在项目根目录
cd insurance-inspection-game-simulator

# 或使用完整路径
python -m src.python.main --help
```

### TypeScript 编译错误

```bash
# 清理后重新构建
npm run clean
npm install
npm run build
```

### 仿真结果为空或格式错误

检查参数文件格式：
```bash
python -c "from src.python.parameter_loader import load_from_yaml; print(load_from_yaml('data/params_default.yaml').validate())"
```

### 报告生成失败

确保 ECharts 已正确安装：
```bash
npm list d3  # 检查 d3 是否在依赖中
```