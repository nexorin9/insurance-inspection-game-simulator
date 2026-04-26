"""
main.py - 医保飞检威慑力博弈仿真系统主程序入口

提供CLI接口运行蒙特卡洛仿真，支持参数配置、
结果输出到stdout或JSON文件。
"""

import argparse
import json
import sys
import os
from typing import Dict, Any, Optional

from .monte_carlo import MonteCarloEngine
from .equilibrium import EquilibriumAnalyzer
from .parameter_loader import load_from_yaml, load_default_parameters, get_parameter_file_path
from .strategy import GameParameters
from .sim_result import SimulationResult


def load_parameters(param_file: Optional[str]) -> GameParameters:
    """
    加载仿真参数

    Args:
        param_file: 参数文件路径（YAML），为None时使用默认参数

    Returns:
        GameParameters实例
    """
    if param_file:
        # 如果是相对路径，尝试在data目录下查找
        if not os.path.isabs(param_file) and not os.path.exists(param_file):
            data_path = get_parameter_file_path(param_file)
            if os.path.exists(data_path):
                param_file = data_path
        print(f"Loading parameters from: {param_file}", file=sys.stderr)
        return load_from_yaml(param_file)
    else:
        print("Using default parameters", file=sys.stderr)
        return load_default_parameters()


def save_results(results: SimulationResult, output_path: str) -> None:
    """
    将仿真结果保存为JSON文件

    Args:
        results: SimulationResult 实例
        output_path: 输出文件路径，为'-'时输出到stdout
    """
    json_str = results.to_json()

    if output_path == "-":
        print(json_str)
    else:
        os.makedirs(os.path.dirname(output_path) or ".", exist_ok=True)
        with open(output_path, "w", encoding="utf-8") as f:
            f.write(json_str)
        print(f"Results saved to: {output_path}", file=sys.stderr)


def run_simulation(
    n_rounds: int,
    n_hospitals: int,
    parameters: GameParameters,
    seed: Optional[int] = None,
) -> SimulationResult:
    """
    运行完整仿真流程

    Args:
        n_rounds: 仿真轮数
        n_hospitals: 医院数量
        parameters: 游戏参数
        seed: 随机种子

    Returns:
        SimulationResult 实例
    """
    print(f"Initializing simulation: {n_rounds} rounds, {n_hospitals} hospitals", file=sys.stderr)

    # 创建仿真引擎
    engine = MonteCarloEngine(game_parameters=parameters)

    # 运行仿真
    print("Running simulation...", file=sys.stderr)
    sim_results = engine.run_simulation(
        n_rounds=n_rounds,
        n_hospitals=n_hospitals,
        seed=seed,
    )

    # 运行均衡分析
    print("Analyzing equilibrium...", file=sys.stderr)
    analyzer = EquilibriumAnalyzer(parameters=parameters)
    equilibrium_result = analyzer.analyze(sim_results)
    deterrence_metrics = analyzer.compute_deterrence_effect(sim_results)
    policy_recommendations = analyzer.generate_policy_recommendations(sim_results)

    # 构建 SimulationResult
    result = SimulationResult(
        n_rounds=n_rounds,
        n_hospitals=n_hospitals,
        seed=seed,
        simulation_data=sim_results,
        equilibrium={
            "equilibrium_type": equilibrium_result.equilibrium_type,
            "stability_score": equilibrium_result.stability_score,
            "recommended_regulator_strategy": equilibrium_result.recommended_regulator_strategy,
            "recommended_hospital_strategy": equilibrium_result.recommended_hospital_strategy,
            "summary": equilibrium_result.summary,
            "pairs": [
                {
                    "hospital_strategy": p.hospital_strategy,
                    "regulator_strategy": p.regulator_strategy,
                    "hospital_payoff": p.hospital_payoff,
                    "regulator_payoff": p.regulator_payoff,
                    "detection_rate": p.detection_rate,
                    "equilibrium_weight": p.equilibrium_weight,
                }
                for p in equilibrium_result.equilibrium_pairs
            ],
        },
        deterrence_metrics={
            "initial_violation_rate": deterrence_metrics.initial_violation_rate,
            "final_violation_rate": deterrence_metrics.final_violation_rate,
            "violation_reduction": deterrence_metrics.violation_reduction,
            "initial_detection_rate": deterrence_metrics.initial_detection_rate,
            "final_detection_rate": deterrence_metrics.final_detection_rate,
            "detection_improvement": deterrence_metrics.detection_improvement,
            "equilibrium_violation_level": deterrence_metrics.equilibrium_violation_level,
            "deterrence_effect_score": deterrence_metrics.deterrence_effect_score,
        },
        policy_recommendations=policy_recommendations,
        metadata={
            "engine_version": "1.0.0",
            "parameters_hash": hash(str(parameters.to_dict())),
        },
    )

    return result


def main() -> None:
    """主程序入口"""
    parser = argparse.ArgumentParser(
        description="医保飞检威慑力博弈仿真系统",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
示例:
  python -m src.python.main --rounds 500 --n-hospitals 100
  python -m src.python.main --rounds 200 --n-hospitals 50 --output results.json
  python -m src.python.main --rounds 300 --param-file params_default.yaml
        """,
    )

    parser.add_argument(
        "--rounds",
        type=int,
        default=1000,
        help="仿真轮数 (默认: 1000)",
    )

    parser.add_argument(
        "--n-hospitals",
        type=int,
        default=100,
        help="医院数量 (默认: 100)",
    )

    parser.add_argument(
        "--output",
        type=str,
        default="-",
        help="输出文件路径，'-'表示输出到stdout (默认: -)",
    )

    parser.add_argument(
        "--param-file",
        type=str,
        default=None,
        help="参数配置文件路径 (YAML格式)",
    )

    parser.add_argument(
        "--seed",
        type=int,
        default=None,
        help="随机种子 (用于可重复性)",
    )

    args = parser.parse_args()

    # 验证参数
    if args.rounds <= 0:
        print("Error: --rounds must be positive", file=sys.stderr)
        sys.exit(1)

    if args.n_hospitals <= 0:
        print("Error: --n-hospitals must be positive", file=sys.stderr)
        sys.exit(1)

    # 加载参数
    parameters = load_parameters(args.param_file)

    # 运行仿真
    results = run_simulation(
        n_rounds=args.rounds,
        n_hospitals=args.n_hospitals,
        parameters=parameters,
        seed=args.seed,
    )

    # 保存结果
    save_results(results, args.output)


if __name__ == "__main__":
    main()