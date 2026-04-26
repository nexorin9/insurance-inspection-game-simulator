#!/bin/bash
# 医保飞检博弈仿真系统 - 快速启动脚本
# 用法: bash quickstart.sh

set -e

echo "=========================================="
echo "医保飞检威慑力博弈仿真系统 - 快速启动"
echo "=========================================="

# 检查Python依赖
echo "[1/5] 检查Python依赖..."
if ! python -c "import numpy, scipy" 2>/dev/null; then
    echo "安装Python依赖..."
    pip install -r requirements.txt
fi

# 检查Node.js依赖
echo "[2/5] 检查Node.js依赖..."
if [ ! -d "node_modules" ]; then
    echo "安装Node.js依赖..."
    npm install
fi

# 构建TypeScript
echo "[3/5] 构建TypeScript..."
npm run build

# 运行默认仿真
echo "[4/5] 运行仿真..."
python -m src.python.main --rounds 200 --n-hospitals 50 --output data/sim_results_quickstart.json

# 生成HTML报告
echo "[5/5] 生成报告..."
node dist/index.js generate-report --input data/sim_results_quickstart.json --output data/report_quickstart.html

echo ""
echo "=========================================="
echo "仿真完成！"
echo "=========================================="
echo "仿真结果: data/sim_results_quickstart.json"
echo "HTML报告: data/report_quickstart.html"
echo ""
echo "查看HTML报告: open data/report_quickstart.html (macOS)"
echo "             xdg-open data/report_quickstart.html (Linux)"
echo "             start data/report_quickstart.html (Windows)"
echo ""
echo "更多示例见: examples/example_usage.md"