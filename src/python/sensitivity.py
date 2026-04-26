"""
sensitivity.py - 敏感性分析模块

对关键参数（处罚力度、检查频率、威慑系数等）在参数区间内扫描，
分析各参数对仿真结果的影响程度，输出敏感性报告和tornado chart数据。
"""

import json
import os
from typing import Dict, List, Any, Optional, Tuple
from dataclasses import dataclass, field
import copy

from .strategy import GameParameters
from .monte_carlo import MonteCarloEngine
from .equilibrium import EquilibriumAnalyzer


@dataclass
class SensitivityResult:
    """敏感性分析结果"""
    param_name: str
    param_range: List[Any]
    baseline_value: Any
    baseline_output: float
    output_range: List[float]
    impact_score: float  # 影响程度评分 (0-1)
    monotonic: bool  # 是否单调关系


@dataclass
class TornadoChartData:
    """Tornado chart 数据"""
    param_name: str
    impact_score: float
    baseline_output: float
    min_output: float
    max_output: float
    direction: str  # "positive" or "negative"


class SensitivityAnalyzer:
    """
    敏感性分析器

    对关键参数进行敏感性分析，计算各参数对仿真结果的影响程度，
    生成 tornado chart 数据，支持识别关键参数。
    """

    # 默认敏感性分析参数范围
    DEFAULT_PARAM_RANGES: Dict[str, Tuple[Any, Any, float]] = {
        "penalty_multiplier": (1.0, 5.0, 0.5),      # 处罚系数范围
        "inspection_cost": (200.0, 1000.0, 100.0),   # 检查成本范围
        "deterrence_factor": (0.2, 0.8, 0.1),        # 威慑系数范围
        "adaption_rate": (0.05, 0.3, 0.05),         # 适应率范围
        "belief_update_rate": (0.02, 0.15, 0.02),   # 信念更新率范围
    }

    # 关键结果指标
    KEY_METRICS = [
        "equilibrium_violation_level",      # 均衡违规程度
        "overall_detection_rate",            # 总体检测率
        "deterrence_effect_score",           # 威慑效果评分
    ]

    def __init__(
        self,
        baseline_parameters: Optional[GameParameters] = None,
        output_metric: str = "equilibrium_violation_level",
    ):
        """
        初始化敏感性分析器

        Args:
            baseline_parameters: 基准参数配置（默认使用GameParameters默认配置）
            output_metric: 输出指标名称（用于敏感性评估）
        """
        self.baseline_parameters = baseline_parameters or GameParameters()
        self.output_metric = output_metric
        self.results: List[SensitivityResult] = []
        self.tornado_data: List[TornadoChartData] = []
        self.baseline_output: Optional[float] = None

    def run_sensitivity_analysis(
        self,
        param_ranges: Optional[Dict[str, Tuple[Any, Any, float]]] = None,
        n_rounds: int = 500,
        n_hospitals: int = 100,
        seed: int = 42,
    ) -> Dict[str, Any]:
        """
        运行敏感性分析

        对指定参数范围进行扫描，分析每个参数变化对输出的影响。

        Args:
            param_ranges: 参数范围字典，格式 {param_name: (min, max, step)}
                         若为None，使用DEFAULT_PARAM_RANGES
            n_rounds: 每组仿真的轮数
            n_hospitals: 医院数量
            seed: 随机种子

        Returns:
            敏感性分析结果字典
        """
        ranges = param_ranges or self.DEFAULT_PARAM_RANGES
        self.results = []
        self.tornado_data = []

        # 首先运行基准仿真
        self.baseline_output = self._run_single_simulation(
            self.baseline_parameters, n_rounds, n_hospitals, seed
        )
        baseline_value_for_metric = self._extract_metric(
            self.baseline_output, self.output_metric
        )

        # 对每个参数进行敏感性扫描
        for param_name, (min_val, max_val, step) in ranges.items():
            param_result = self._analyze_single_param(
                param_name, min_val, max_val, step,
                n_rounds, n_hospitals, seed
            )
            self.results.append(param_result)

        # 生成 tornado chart 数据
        self.tornado_data = self.generate_tornado_data(self.results)

        # 构建返回结果
        return self._build_sensitivity_results(param_ranges, n_rounds, n_hospitals)

    def _run_single_simulation(
        self,
        parameters: GameParameters,
        n_rounds: int,
        n_hospitals: int,
        seed: int,
    ) -> Dict[str, Any]:
        """运行单次仿真"""
        engine = MonteCarloEngine(
            game_parameters=parameters,
        )
        results = engine.run_simulation(
            n_rounds=n_rounds,
            n_hospitals=n_hospitals,
            seed=seed,
        )

        # 添加均衡分析和威慑效果
        analyzer = EquilibriumAnalyzer(parameters=parameters)
        equilibrium_result = analyzer.analyze(results)
        deterrence_metrics = analyzer.compute_deterrence_effect(results)
        policy_recs = analyzer.generate_policy_recommendations(results)

        # 将分析结果添加到仿真结果中
        results["equilibrium_analysis"] = {
            "equilibrium_type": equilibrium_result.equilibrium_type,
            "stability_score": equilibrium_result.stability_score,
            "recommended_regulator_strategy": equilibrium_result.recommended_regulator_strategy,
        }
        results["deterrence_metrics"] = {
            "deterrence_effect_score": deterrence_metrics.deterrence_effect_score,
            "equilibrium_violation_level": deterrence_metrics.equilibrium_violation_level,
            "final_detection_rate": deterrence_metrics.final_detection_rate,
        }
        results["policy_recommendations"] = policy_recs

        return results

    def _analyze_single_param(
        self,
        param_name: str,
        min_val: float,
        max_val: float,
        step: float,
        n_rounds: int,
        n_hospitals: int,
        seed: int,
    ) -> SensitivityResult:
        """对单个参数进行敏感性分析"""
        param_values = []
        output_values = []

        current_val = min_val
        while current_val <= max_val + 1e-9:
            param_values.append(current_val)

            # 创建修改后的参数
            modified_params = self._modify_parameter(
                self.baseline_parameters, param_name, current_val
            )

            # 运行仿真
            sim_result = self._run_single_simulation(
                modified_params, n_rounds, n_hospitals, seed
            )

            # 提取关键指标
            metric_value = self._extract_metric(sim_result, self.output_metric)
            output_values.append(metric_value)

            current_val += step

        # 计算影响分数
        impact_score = self._compute_impact_score(output_values)

        # 判断单调性
        monotonic = self._check_monotonicity(output_values)

        # 获取基准值
        baseline_val = getattr(self.baseline_parameters, param_name, min_val)

        return SensitivityResult(
            param_name=param_name,
            param_range=param_values,
            baseline_value=baseline_val,
            baseline_output=self._extract_metric(
                self.baseline_output, self.output_metric
            ) if self.baseline_output else output_values[0],
            output_range=output_values,
            impact_score=impact_score,
            monotonic=monotonic,
        )

    def _modify_parameter(
        self,
        base_params: GameParameters,
        param_name: str,
        new_value: Any,
    ) -> GameParameters:
        """创建修改了特定参数的参数副本"""
        params_dict = base_params.to_dict()
        params_dict[param_name] = new_value
        return GameParameters.from_dict(params_dict)

    def _extract_metric(
        self,
        sim_result: Dict[str, Any],
        metric_name: str,
    ) -> float:
        """从仿真结果中提取指定指标"""
        # 威慑效果指标直接位于顶层
        if metric_name == "deterrence_effect_score":
            return sim_result.get("deterrence_metrics", {}).get(
                "deterrence_effect_score", 0.0
            )

        if metric_name == "equilibrium_violation_level":
            return sim_result.get("deterrence_metrics", {}).get(
                "equilibrium_violation_level",
                sim_result.get("statistics", {}).get("equilibrium_violation_level", 0.0)
            )

        if metric_name == "overall_detection_rate":
            return sim_result.get("statistics", {}).get(
                "overall_detection_rate", 0.0
            )

        # 默认从statistics中获取
        return sim_result.get("statistics", {}).get(metric_name, 0.0)

    def _compute_impact_score(self, output_values: List[float]) -> float:
        """
        计算影响分数

        基于输出值的变化范围和方差计算影响程度
        """
        if not output_values or len(output_values) < 2:
            return 0.0

        # 计算变化范围
        output_range = max(output_values) - min(output_values)

        # 计算平均值
        mean_output = sum(output_values) / len(output_values)

        # 归一化影响分数（相对于基准值）
        if abs(mean_output) > 1e-9:
            normalized_impact = output_range / abs(mean_output)
        else:
            normalized_impact = output_range

        # 限制在0-1范围内
        impact_score = min(1.0, normalized_impact / 2.0)

        return round(impact_score, 4)

    def _check_monotonicity(self, output_values: List[float]) -> bool:
        """检查输出是否随输入单调变化"""
        if len(output_values) < 2:
            return True

        # 检查单调递增
        is_increasing = all(
            output_values[i] <= output_values[i + 1]
            for i in range(len(output_values) - 1)
        )

        # 检查单调递减
        is_decreasing = all(
            output_values[i] >= output_values[i + 1]
            for i in range(len(output_values) - 1)
        )

        return is_increasing or is_decreasing

    def generate_tornado_data(
        self,
        results: Optional[List[SensitivityResult]] = None,
    ) -> List[TornadoChartData]:
        """
        生成 tornado chart 数据

        按影响程度排序，生成用于可视化 tornado chart 的数据。

        Args:
            results: 敏感性分析结果列表，若为None使用当前分析结果

        Returns:
            Tornado chart 数据列表
        """
        if results is None:
            results = self.results

        tornado_data = []
        baseline_output = self.baseline_output
        if baseline_output:
            baseline_metric = self._extract_metric(baseline_output, self.output_metric)
        else:
            baseline_metric = 0.0

        for result in results:
            min_output = min(result.output_range) if result.output_range else 0.0
            max_output = max(result.output_range) if result.output_range else 0.0

            # 确定影响方向
            if abs(max_output - baseline_metric) > abs(min_output - baseline_metric):
                direction = "positive"
            else:
                direction = "negative"

            tornado_data.append(
                TornadoChartData(
                    param_name=result.param_name,
                    impact_score=result.impact_score,
                    baseline_output=baseline_metric,
                    min_output=min_output,
                    max_output=max_output,
                    direction=direction,
                )
            )

        # 按影响程度降序排序
        tornado_data.sort(key=lambda x: x.impact_score, reverse=True)

        self.tornado_data = tornado_data
        return tornado_data

    def _build_sensitivity_results(
        self,
        param_ranges: Optional[Dict[str, Tuple[Any, Any, float]]],
        n_rounds: int,
        n_hospitals: int,
    ) -> Dict[str, Any]:
        """构建敏感性分析结果字典"""
        # 按影响程度排序的结果
        sorted_results = sorted(
            self.results, key=lambda x: x.impact_score, reverse=True
        )

        return {
            "output_metric": self.output_metric,
            "baseline_parameters": self.baseline_parameters.to_dict(),
            "analysis_config": {
                "n_rounds": n_rounds,
                "n_hospitals": n_hospitals,
                "param_ranges": param_ranges or self.DEFAULT_PARAM_RANGES,
            },
            "baseline_output": (
                self._extract_metric(self.baseline_output, self.output_metric)
                if self.baseline_output else None
            ),
            "sensitivity_results": [
                {
                    "param_name": r.param_name,
                    "param_range": r.param_range,
                    "baseline_value": r.baseline_value,
                    "output_range": r.output_range,
                    "impact_score": r.impact_score,
                    "monotonic": r.monotonic,
                }
                for r in sorted_results
            ],
            "tornado_chart": [
                {
                    "param_name": t.param_name,
                    "impact_score": t.impact_score,
                    "baseline_output": t.baseline_output,
                    "min_output": t.min_output,
                    "max_output": t.max_output,
                    "direction": t.direction,
                    "impact_range": t.max_output - t.min_output,
                }
                for t in self.tornado_data
            ],
            "key_findings": self._generate_key_findings(sorted_results),
        }

    def _generate_key_findings(
        self,
        sorted_results: List[SensitivityResult],
    ) -> List[str]:
        """生成关键发现"""
        findings = []

        if not sorted_results:
            return findings

        # 找出影响最大的参数
        top_param = sorted_results[0]
        findings.append(
            f"参数 '{top_param.param_name}' 对结果影响最大（影响分数：{top_param.impact_score:.4f}），"
            f"在其范围内变化时，输出指标变化了 {max(top_param.output_range) - min(top_param.output_range):.4f}。"
        )

        # 分析单调性
        non_monotonic = [r for r in sorted_results if not r.monotonic]
        if non_monotonic:
            findings.append(
                f"发现 {len(non_monotonic)} 个参数呈现非单调关系："
                f"{', '.join(r.param_name for r in non_monotonic)}。"
                f"这些参数可能存在最优值区间。"
            )

        # 高敏感性参数
        high_impact = [r for r in sorted_results if r.impact_score > 0.3]
        if high_impact:
            findings.append(
                f"高敏感性参数（影响分数>0.3）："
                f"{', '.join(r.param_name for r in high_impact)}。"
                f"政策调整时应重点关注这些参数。"
            )

        return findings

    def save_results(self, output_path: str) -> None:
        """
        将敏感性分析结果保存到JSON文件

        Args:
            output_path: 输出文件路径
        """
        os.makedirs(os.path.dirname(output_path) or ".", exist_ok=True)

        sensitivity_data = self._build_sensitivity_results(
            None, 500, 100
        )

        with open(output_path, "w", encoding="utf-8") as f:
            json.dump(sensitivity_data, f, indent=2, ensure_ascii=False)

    @classmethod
    def from_file(cls, file_path: str) -> "SensitivityAnalyzer":
        """
        从JSON文件加载敏感性分析结果

        Args:
            file_path: 结果文件路径

        Returns:
            包含分析结果的SensitivityAnalyzer实例
        """
        with open(file_path, "r", encoding="utf-8") as f:
            data = json.load(f)

        analyzer = cls()
        if "baseline_parameters" in data:
            analyzer.baseline_parameters = GameParameters.from_dict(
                data["baseline_parameters"]
            )
        if "tornado_chart" in data:
            tornado_data = []
            for item in data["tornado_chart"]:
                tornado_data.append(
                    TornadoChartData(
                        param_name=item["param_name"],
                        impact_score=item["impact_score"],
                        baseline_output=item["baseline_output"],
                        min_output=item["min_output"],
                        max_output=item["max_output"],
                        direction=item["direction"],
                    )
                )
            analyzer.tornado_data = tornado_data

        return analyzer


def run_default_sensitivity_analysis(
    output_path: str = "data/sensitivity_results.json",
    n_rounds: int = 500,
    n_hospitals: int = 100,
) -> Dict[str, Any]:
    """
    运行默认敏感性分析并保存结果

    Args:
        output_path: 结果输出路径
        n_rounds: 每组仿真轮数
        n_hospitals: 医院数量

    Returns:
        敏感性分析结果
    """
    analyzer = SensitivityAnalyzer()
    results = analyzer.run_sensitivity_analysis(
        n_rounds=n_rounds,
        n_hospitals=n_hospitals,
    )
    analyzer.save_results(output_path)
    return results


if __name__ == "__main__":
    # 运行默认敏感性分析
    results = run_default_sensitivity_analysis()
    print(f"Sensitivity analysis completed.")
    print(f"Output saved to: data/sensitivity_results.json")
    print(f"Key findings:")
    for finding in results.get("key_findings", []):
        print(f"  - {finding}")