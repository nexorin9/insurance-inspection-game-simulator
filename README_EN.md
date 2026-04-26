# Medical Insurance Inspection Deterrence Game Simulation System

**insurance-inspection-game-simulator** — A game-theoretic Monte Carlo simulation system for evaluating the deterrent effects of random medical insurance inspections vs. full smart audits.

## Background and Motivation

### Medical Insurance Unannounced Inspection Background

Since the establishment of the National Healthcare Security Administration in 2018, unannounced inspections (飞检) have become one of the core means of medical insurance fund supervision. Conducted using the "four-nos-two-directs" approach — no advance notice, no打招呼, no need to listen to reports, no accompanying, arriving directly at grassroots level and entering the scene directly — inspections have formed a strong deterrent for designated medical institutions.

However, with the widespread adoption of smart audit systems, supervision methods are transitioning from "selective sampling" to "full-volume review." Both supervision strategies have their advantages and disadvantages:

| Supervision Method | Advantages | Disadvantages |
|-------------------|------------|--------------|
| Random Unannounced Inspection | Strong deterrent effect, relatively controllable cost | Low coverage, room for luck-based non-compliance |
| Full-Volume Smart Audit | Complete coverage, no blind spots | High construction cost, possible privacy concerns |

### Why Game Theory?

There is a typical **dynamic game relationship** between hospitals and medical insurance regulators:

- **Hospitals**: Weighing the benefits of violations against the risk of being investigated
- **Regulators**: Weighing inspection costs against deterrent effectiveness
- **Equilibrium State**: Both parties' strategies influence each other, forming a long-term stable state

Traditional evaluation methods can only statically analyze data at a single point in time, failing to capture this **strategic interaction and evolution**. Game theory + Monte Carlo simulation enables:

1. Simulating strategy evolution under multi-round repeated games
2. Calculating Nash equilibrium points for different strategy combinations
3. Evaluating policy parameter sensitivity
4. Predicting long-term deterrent effects

## Project Overview

**insurance-inspection-game-simulator** is a game-theoretic and Monte Carlo simulation-based tool for evaluating the deterrence of medical insurance unannounced inspections. The system simulates the dynamic game process between hospitals and medical insurance regulators, evaluates the long-term equilibrium of two supervision strategies — random inspection deterrence vs. full-volume smart audit — and provides scientific supervision strategy recommendations for policymakers.

## Features

### Core Simulation Capabilities

- **Four Hospital Strategies**: Full compliance, minor violations, moderate violations, severe violations
- **Four Supervision Strategies**: Low-frequency random, medium-frequency random, high-frequency random, full-volume smart audit
- **Multi-round Repeated Games**: Supports customizable simulation rounds and number of hospitals
- **Belief Update Mechanism**: Simulates hospitals dynamically adjusting strategies based on inspection results

### Analysis and Visualization

- **Nash Equilibrium Solver**: Calculates game equilibrium points under different strategy combinations
- **Deterrence Effect Evaluation**: Quantifies long-term violation rates, detection rates, and deterrence coefficients for each strategy
- **Sensitivity Analysis**: Tornado chart showing the ranking of each parameter's impact on results
- **HTML Visualization Reports**: ECharts interactive charts, supporting export and embedding

### CLI and Toolchain

- **Interactive Parameter Configuration**: CLI interactive Q&A mode, no YAML editing required
- **Batch Simulation Comparison**: Supports multi-parameter-group parallel simulations and generates comparison reports
- **Jupyter Notebook Support**: Python API can be used directly in notebooks
- **Docker Deployment**: Two-stage image, one-click run simulation environment

## Tech Stack

- **Python**: Game models, simulation engine, optimization solving (NumPy, SciPy, OR-Tools)
- **Node.js/TypeScript**: CLI tools, HTML report generation
- **ECharts**: Data visualization

## Quick Start

### One-Click Startup (Recommended)

```bash
# Linux/macOS
bash examples/quickstart.sh

# Windows (PowerShell)
.\examples\quickstart.sh
```

### Manual Dependency Installation

```bash
# Python dependencies
pip install -r requirements.txt

# Node.js dependencies
npm install

# Build TypeScript
npm run build
```

### Running Simulations

```bash
# Run default simulation
python -m src.python.main --rounds 200 --n-hospitals 50 --output data/sim_results.json

# Run using CLI
node dist/index.js run-sim --rounds 200 --n-hospitals 50
```

### Generating Reports

```bash
node dist/index.js generate-report --input data/sim_results.json --output data/report.html
```

### Batch Simulation and Comparison

Put multiple parameter configuration files (multiple YAML files) into the same directory, and run batch simulations with one click to generate comparison reports:

```bash
node dist/index.js batch-simulate \
  --config-dir data/batch_configs/ \
  --output-dir data/batch_results/ \
  --rounds 500 \
  --n-hospitals 100 \
  --report-name comparison.html
```

**Parameter Description:**

| Parameter | Description |
|-----------|-------------|
| `--config-dir, -c` | Directory containing multiple YAML parameter configuration files |
| `--output-dir, -o` | Output directory (saves each simulation result JSON and comparison report) |
| `--rounds, -r` | Number of rounds per simulation group (default 1000) |
| `--n-hospitals, -n` | Number of hospitals per simulation group (default 100) |
| `--report-name` | Comparison report filename (default comparison_report.html) |

**Output Contents:**

- `config_name_result.json` — Simulation result for each configuration group
- `comparison_report.html` — Horizontal comparison report for multiple configurations (including metric rankings, bar charts, trend line charts)

**Example Directory Structure:**

```
data/batch_configs/
├── params_default.yaml
├── params_high_penalty.yaml    # High penalty scenario
├── params_low_freq.yaml       # Low-frequency inspection scenario
└── params_smart_audit.yaml    # Full-volume smart audit scenario
```

After running, `data/batch_results/` will generate:

```
data/batch_results/
├── params_default_result.json
├── params_high_penalty_result.json
├── params_low_freq_result.json
├── params_smart_audit_result.json
└── comparison_report.html
```

The comparison report automatically ranks by deterrence effect score, highlights optimal and improvement-needed configurations, and displays side-by-side bar charts and overlaid time-series trend charts for each group's metrics.

### Docker Deployment

```bash
# Build image
docker build -t insurance-inspection-game-simulator .

# Run default simulation
docker run --rm insurance-inspection-game-simulator run-sim --rounds 200 --n-hospitals 50

# Generate HTML report (first create data directory and mount)
docker run --rm -v $(pwd)/data:/app/data insurance-inspection-game-simulator generate-report --input data/sim_results_example.json --output data/report.html

# Interactive run
docker run --rm -it insurance-inspection-game-simulator --interactive
```

### Viewing Detailed Usage Examples

For complete CLI command documentation, parameter configuration details, and troubleshooting, please refer to:
- [Quick Start Script](examples/quickstart.sh) - One-click running of the complete process
- [Detailed Usage Documentation](examples/example_usage.md) - Contains all command options and examples

## Project Structure

```
insurance-inspection-game-simulator/
├── src/
│   ├── python/          # Python simulation core modules
│   │   ├── game_model.py
│   │   ├── strategy.py
│   │   ├── monte_carlo.py
│   │   ├── equilibrium.py
│   │   └── ...
│   └── node/            # Node.js CLI and report generation
│       ├── cli.ts
│       ├── report_generator.ts
│       └── ...
├── data/                # Parameter configurations and simulation results
│   ├── params_default.yaml
│   └── params_sensitivity.yaml
├── tests/               # Unit tests
├── notebooks/           # Jupyter notebook analysis examples
└── examples/            # Usage examples
    ├── quickstart.sh    # One-click quick start script
    └── example_usage.md # Detailed CLI command documentation
```

## Jupyter Notebook Analysis

The project provides a Jupyter notebook example (`notebooks/analysis_example.ipynb`) demonstrating how to:
- Load and parse simulation result data
- Customize statistical indicator analysis
- Generate Matplotlib visualization charts
- Interpret game equilibria and deterrence effects

Usage:
```bash
# Start Jupyter
jupyter notebook

# Or use JupyterLab
jupyter lab
```

Then open `notebooks/analysis_example.ipynb` in your browser to run the analysis code.

## Chart Interpretation Guide

### Deterrence Effect Line Chart

The horizontal axis represents simulation rounds (time), and the vertical axis represents violation rate or average revenue.

**How to Interpret:**
- **Convergence Judgment**: A curve trending toward stability indicates the system has reached equilibrium; sustained fluctuation indicates the game has not converged
- **Deterrence Effect Comparison**: Different colors represent different supervision strategies — the lower the curve, the lower the violation rate under that strategy
- **Strategy Selection Recommendation**: Choose the strategy combination with the lowest long-term equilibrium violation rate

### Nash Equilibrium Scatter Plot

The horizontal axis represents inspection cost, and the vertical axis represents equilibrium violation level.

**How to Interpret:**
- **Cost-Benefit Analysis**: The lower-left region (low cost + low violation rate) is the optimal region
- **Strategy Comparison**: Different colors represent different supervision strategies, helping identify the most cost-effective solution
- **Inflection Point Identification**: Points where curvature changes sharply may indicate the optimal inspection frequency critical point

### Sensitivity Tornado Chart

The horizontal axis represents the degree of parameter impact (positive/negative), and the vertical axis represents each parameter name.

**How to Interpret:**
- **Key Parameter Identification**: The longer the horizontal bar, the greater the parameter's impact on results
- **Policy Leverage**: Select parameters with high impact and easy adjustment as policy tools
- **Red Line Reference**: Parameters exceeding thresholds require focused attention

## Detailed Parameter Configuration

The parameter file is located at `data/params_default.yaml`, designed based on Chinese medical insurance scenarios and referencing policy documents such as the "Medical Security Fund Use Supervision and Management Regulations" and DRG/DIP payment supervision measures.

### Detection Rate Matrix

```
detection_rate_by_strategy:
  Hospital Strategy: [Low-frequency Random, Medium-frequency Random, High-frequency Random, Full-volume Smart Audit]
```

| Hospital Strategy | Low-frequency Random | Medium-frequency Random | High-frequency Random | Full-volume Smart Audit |
|-------------------|---------------------|------------------------|----------------------|------------------------|
| Full Compliance | 0.00 | 0.00 | 0.00 | 0.00 |
| Minor Violation | 0.10 | 0.20 | 0.35 | 0.65 |
| Moderate Violation | 0.15 | 0.30 | 0.50 | 0.80 |
| Severe Violation | 0.25 | 0.45 | 0.65 | 0.95 |

### Core Parameter Description

| Parameter Name | Default Value | Description |
|---------------|---------------|-------------|
| `penalty_multiplier` | 3.0 | Violation penalty multiplier (penalty after detection = violation revenue × this value) |
| `inspection_cost` | 500 yuan | Administrative cost per unannounced inspection |
| `violation_revenue` | 0-6000 yuan | Additional violation revenue for hospital strategies at each level |
| `compliance_cost` | 2000 yuan | Operating cost for hospitals to maintain full compliance |
| `adaption_cost` | 3000 yuan | Cost for hospitals to adjust strategy after being penalized |
| `smart_audit_bonus` | 0.2 | Additional detection capability bonus of full-volume smart audit relative to random sampling |
| `deterrence_factor` | 0.5 | Deterrence sensitivity (0-1); higher values indicate hospitals are more easily deterred |
| `deterrence_bonus` | 5000 yuan | Expected revenue from choosing compliance due to fear of penalties |
| `base_revenue` | 10000 yuan | Base revenue for normal hospital operations |
| `detection_reward` | 2000 yuan | Reward for regulators for successfully detecting violations |
| `false_positive_penalty` | 1000 yuan | False positive penalty (penalty for misjudging fully compliant hospitals) |
| `adaption_rate` | 0.1 | Hospital strategy adaptation rate (higher value means faster adjustment) |
| `belief_update_rate` | 0.05 | Belief update rate |

### Parameter Adjustment Recommendations

**To Improve Deterrence Effect:**
- Increase `penalty_multiplier` (penalty multiplier)
- Increase `deterrence_factor` (deterrence sensitivity)
- Decrease `deterrence_bonus` (deterrence revenue)

**To Reduce Supervision Costs:**
- Decrease `inspection_cost`
- Prioritize random sampling over full-volume smart audit (unless necessary)

## Policy Implications

### Reference Value for Medical Insurance Management Departments

1. **Optimal Inspection Frequency Recommendation**: Based on simulation results, provide recommended inspection frequency intervals that "both ensure deterrence effect and control administrative costs"
2. **Penalty Design**: Simulations can evaluate the marginal benefit of different penalty multiples on deterrence effect
3. **Smart Audit Investment Decision**: Evaluate whether the additional deterrent value of full-volume smart audit is worth the investment

### Reference Value for Hospital Managers

1. **Compliance Cost Calculation**: Understand expected revenue and risk at different compliance levels
2. **Violation Cost Assessment**: Quantify the probability and loss of being investigated for violations
3. **Strategic Selection Basis**: Evaluate your own optimal strategy choices

### Limitations

- This simulation is based on a simplified game model; actual hospital behavior may be more complex
- Parameter calibration relies on published policy documents and industry experience, which may have deviations
- Simulation results are for reference only; policy development requires actual research

## Applicable Scenarios

- Medical insurance management departments evaluating unannounced inspection policy effects
- Hospital managers evaluating compliance costs and risks
- Academic research on medical insurance supervision game equilibria

---

## Support the Author

If you find this project helpful, feel free to buy me a coffee! ☕

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Chain | Address |
|-------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
