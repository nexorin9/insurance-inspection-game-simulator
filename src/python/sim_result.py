"""
sim_result.py - 仿真结果序列化模块

定义 SimulationResult 数据类，统一仿真输出格式，
支持字典序列化、JSON序列化与反序列化。
"""

import json
from dataclasses import dataclass, field, asdict
from typing import Dict, Any, Optional, List


@dataclass
class SimulationResult:
    """
    仿真结果数据类

    统一封装仿真输出格式，包含仿真基础信息、
    均衡分析结果、威慑效果指标和政策建议。
    """

    # 仿真基础信息
    n_rounds: int
    n_hospitals: int
    seed: Optional[int] = None

    # 仿真原始数据（来自 MonteCarloEngine）
    simulation_data: Dict[str, Any] = field(default_factory=dict)

    # 均衡分析结果
    equilibrium: Dict[str, Any] = field(default_factory=dict)

    # 威慑效果指标
    deterrence_metrics: Dict[str, Any] = field(default_factory=dict)

    # 政策建议
    policy_recommendations: Dict[str, Any] = field(default_factory=dict)

    # 额外元数据
    metadata: Dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> Dict[str, Any]:
        """
        将仿真结果转换为字典

        Returns:
            包含所有字段的字典
        """
        return {
            "n_rounds": self.n_rounds,
            "n_hospitals": self.n_hospitals,
            "seed": self.seed,
            "simulation": self.simulation_data,
            "equilibrium": self.equilibrium,
            "deterrence_metrics": self.deterrence_metrics,
            "policy_recommendations": self.policy_recommendations,
            "metadata": self.metadata,
        }

    def to_json(self, indent: int = 2, ensure_ascii: bool = False) -> str:
        """
        将仿真结果序列化为 JSON 字符串

        Args:
            indent: JSON 缩进空格数
            ensure_ascii: 是否转义非 ASCII 字符

        Returns:
            JSON 格式字符串
        """
        return json.dumps(
            self.to_dict(),
            indent=indent,
            ensure_ascii=ensure_ascii,
        )

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "SimulationResult":
        """
        从字典创建 SimulationResult 实例

        Args:
            data: 包含仿真结果的字典

        Returns:
            SimulationResult 实例
        """
        return cls(
            n_rounds=data.get("n_rounds", 0),
            n_hospitals=data.get("n_hospitals", 0),
            seed=data.get("seed"),
            simulation_data=data.get("simulation", {}),
            equilibrium=data.get("equilibrium", {}),
            deterrence_metrics=data.get("deterrence_metrics", {}),
            policy_recommendations=data.get("policy_recommendations", {}),
            metadata=data.get("metadata", {}),
        )

    @classmethod
    def from_json(cls, json_str: str) -> "SimulationResult":
        """
        从 JSON 字符串创建 SimulationResult 实例

        Args:
            json_str: JSON 格式字符串

        Returns:
            SimulationResult 实例
        """
        data = json.loads(json_str)
        return cls.from_dict(data)

    @classmethod
    def from_file(cls, file_path: str) -> "SimulationResult":
        """
        从 JSON 文件加载 SimulationResult

        Args:
            file_path: JSON 文件路径

        Returns:
            SimulationResult 实例
        """
        with open(file_path, "r", encoding="utf-8") as f:
            data = json.load(f)
        return cls.from_dict(data)

    def save_to_file(self, file_path: str) -> None:
        """
        将仿真结果保存到 JSON 文件

        Args:
            file_path: 输出文件路径
        """
        import os
        os.makedirs(os.path.dirname(file_path) or ".", exist_ok=True)
        with open(file_path, "w", encoding="utf-8") as f:
            f.write(self.to_json())

    def get_summary(self) -> Dict[str, Any]:
        """
        获取仿真结果摘要

        Returns:
            包含关键指标的摘要字典
        """
        stats = self.simulation_data.get("statistics", {})
        equilibrium = self.equilibrium

        return {
            "n_rounds": self.n_rounds,
            "n_hospitals": self.n_hospitals,
            "equilibrium_type": equilibrium.get("equilibrium_type", "unknown"),
            "stability_score": equilibrium.get("stability_score", 0.0),
            "deterrence_effect_score": self.deterrence_metrics.get(
                "deterrence_effect_score", 0.0
            ),
            "final_violation_rate": stats.get(
                "equilibrium_violation_level", 0.0
            ),
            "recommended_regulator_strategy": equilibrium.get(
                "recommended_regulator_strategy", "unknown"
            ),
        }
