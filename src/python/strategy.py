"""
strategy.py - 博弈策略空间与参数类

定义医院策略空间、监管方策略空间枚举，
以及游戏参数配置类和参数验证逻辑。
"""

from dataclasses import dataclass, field
from typing import Dict, List, Optional, Any
from enum import Enum
import yaml


class HospitalStrategy(Enum):
    """医院策略枚举"""
    FULL_COMPLIANCE = "full_compliance"          # 完全合规
    MINOR_VIOLATION = "minor_violation"           # 轻度违规
    MODERATE_VIOLATION = "moderate_violation"    # 中度违规
    SEVERE_VIOLATION = "severe_violation"        # 重度违规

    @classmethod
    def from_string(cls, value: str) -> "HospitalStrategy":
        """从字符串转换为枚举值"""
        for strategy in cls:
            if strategy.value == value:
                return strategy
        raise ValueError(f"Unknown hospital strategy: {value}")

    @property
    def violation_level(self) -> float:
        """获取该策略对应的违规程度值"""
        mapping = {
            HospitalStrategy.FULL_COMPLIANCE: 0.0,
            HospitalStrategy.MINOR_VIOLATION: 0.25,
            HospitalStrategy.MODERATE_VIOLATION: 0.5,
            HospitalStrategy.SEVERE_VIOLATION: 0.75,
        }
        return mapping[self]

    @property
    def description(self) -> str:
        """获取策略描述"""
        descriptions = {
            HospitalStrategy.FULL_COMPLIANCE: "完全合规：不进行任何违规行为",
            HospitalStrategy.MINOR_VIOLATION: "轻度违规：轻微违反医保政策，如分解处方、串换药品",
            HospitalStrategy.MODERATE_VIOLATION: "中度违规：中等程度违规，如虚假住院、挂床住院",
            HospitalStrategy.SEVERE_VIOLATION: "重度违规：严重骗保行为，如伪造病历、虚构医疗服务",
        }
        return descriptions[self]


class RegulatorStrategy(Enum):
    """监管方策略枚举"""
    LOW_FREQ_RANDOM = "low_freq_random"           # 低频随机飞检
    MED_FREQ_RANDOM = "med_freq_random"          # 中频随机飞检
    HIGH_FREQ_RANDOM = "high_freq_random"        # 高频随机飞检
    FULL_SMART_AUDIT = "full_smart_audit"        # 全量智能审核

    @classmethod
    def from_string(cls, value: str) -> "RegulatorStrategy":
        """从字符串转换为枚举值"""
        for strategy in cls:
            if strategy.value == value:
                return strategy
        raise ValueError(f"Unknown regulator strategy: {value}")

    @property
    def inspection_frequency(self) -> float:
        """获取该策略的检查频率"""
        mapping = {
            RegulatorStrategy.LOW_FREQ_RANDOM: 0.1,
            RegulatorStrategy.MED_FREQ_RANDOM: 0.3,
            RegulatorStrategy.HIGH_FREQ_RANDOM: 0.6,
            RegulatorStrategy.FULL_SMART_AUDIT: 1.0,
        }
        return mapping[self]

    @property
    def base_detection_rate(self) -> float:
        """获取该策略的基础检测率"""
        mapping = {
            RegulatorStrategy.LOW_FREQ_RANDOM: 0.05,
            RegulatorStrategy.MED_FREQ_RANDOM: 0.15,
            RegulatorStrategy.HIGH_FREQ_RANDOM: 0.30,
            RegulatorStrategy.FULL_SMART_AUDIT: 0.60,
        }
        return mapping[self]

    @property
    def description(self) -> str:
        """获取策略描述"""
        descriptions = {
            RegulatorStrategy.LOW_FREQ_RANDOM: "低频随机飞检：每月1-2次随机抽查，威慑效果有限",
            RegulatorStrategy.MED_FREQ_RANDOM: "中频随机飞检：每周1-2次随机抽查，形成一定威慑",
            RegulatorStrategy.HIGH_FREQ_RANDOM: "高频随机飞检：每周3-5次随机抽查，形成较强威慑",
            RegulatorStrategy.FULL_SMART_AUDIT: "全量智能审核：对所有结算数据进行100%智能审核",
        }
        return descriptions[self]


class StrategySpace:
    """
    策略空间定义

    包含医院策略空间和监管方策略空间的定义与操作
    """

    def __init__(
        self,
        hospital_strategies: Optional[List[HospitalStrategy]] = None,
        regulator_strategies: Optional[List[RegulatorStrategy]] = None,
    ):
        """
        初始化策略空间

        Args:
            hospital_strategies: 医院策略列表，默认包含所有策略
            regulator_strategies: 监管方策略列表，默认包含所有策略
        """
        self.hospital_strategies = (
            hospital_strategies
            if hospital_strategies is not None
            else list(HospitalStrategy)
        )
        self.regulator_strategies = (
            regulator_strategies
            if regulator_strategies is not None
            else list(RegulatorStrategy)
        )

    def get_hospital_strategy_pairs(self) -> List[tuple]:
        """获取所有医院策略对（用于Nash均衡计算）"""
        return [(s,) for s in self.hospital_strategies]

    def get_regulator_strategy_pairs(self) -> List[tuple]:
        """获取所有监管方策略对"""
        return [(s,) for s in self.regulator_strategies]

    def get_all_strategy_combinations(self) -> List[tuple]:
        """获取所有策略组合（医院策略 x 监管方策略）"""
        combinations = []
        for h_strategy in self.hospital_strategies:
            for r_strategy in self.regulator_strategies:
                combinations.append((h_strategy, r_strategy))
        return combinations

    def get_random_hospital_strategy(self) -> HospitalStrategy:
        """随机选择一个医院策略"""
        import random
        return random.choice(self.hospital_strategies)

    def get_random_regulator_strategy(self) -> RegulatorStrategy:
        """随机选择一个监管方策略"""
        import random
        return random.choice(self.regulator_strategies)


@dataclass
class GameParameters:
    """
    游戏参数配置类

    包含所有仿真所需的参数配置，支持从字典加载和验证
    """

    # 检测率参数（按医院策略 x 监管策略）
    detection_rate_by_strategy: Dict[str, float] = field(default_factory=lambda: {
        "full_compliance:low_freq_random": 0.00,
        "full_compliance:med_freq_random": 0.00,
        "full_compliance:high_freq_random": 0.00,
        "full_compliance:full_smart_audit": 0.00,
        "minor_violation:low_freq_random": 0.10,
        "minor_violation:med_freq_random": 0.20,
        "minor_violation:high_freq_random": 0.35,
        "minor_violation:full_smart_audit": 0.65,
        "moderate_violation:low_freq_random": 0.15,
        "moderate_violation:med_freq_random": 0.30,
        "moderate_violation:high_freq_random": 0.50,
        "moderate_violation:full_smart_audit": 0.80,
        "severe_violation:low_freq_random": 0.25,
        "severe_violation:med_freq_random": 0.45,
        "severe_violation:high_freq_random": 0.65,
        "severe_violation:full_smart_audit": 0.95,
    })

    # 处罚系数
    penalty_multiplier: float = 3.0

    # 检查成本
    inspection_cost: float = 500.0

    # 违规收益（按策略级别）
    violation_revenue: Dict[str, float] = field(default_factory=lambda: {
        "full_compliance": 0.0,
        "minor_violation": 1000.0,
        "moderate_violation": 3000.0,
        "severe_violation": 6000.0,
    })

    # 合规成本
    compliance_cost: float = 2000.0

    # 适应成本（被发现后调整策略）
    adaption_cost: float = 3000.0

    # 智能审核加成
    smart_audit_bonus: float = 0.2

    # 威慑系数
    deterrence_factor: float = 0.5

    # 威慑收益
    deterrence_bonus: float = 5000.0

    # 基础业务收益
    base_revenue: float = 10000.0

    # 检查奖励
    detection_reward: float = 2000.0

    # 误报惩罚
    false_positive_penalty: float = 1000.0

    # 长期收益因子
    long_term_benefit_factor: float = 10000.0

    # 策略适应率（医院根据检查结果调整策略的概率）
    adaption_rate: float = 0.1

    # 信念更新率
    belief_update_rate: float = 0.05

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "GameParameters":
        """
        从字典创建参数实例

        Args:
            data:参数字典

        Returns:
            GameParameters实例
        """
        valid_fields = {f.name for f in cls.__dataclass_fields__.values()}
        filtered_data = {k: v for k, v in data.items() if k in valid_fields}
        return cls(**filtered_data)

    def to_dict(self) -> Dict[str, Any]:
        """将参数转换为字典"""
        return {
            "detection_rate_by_strategy": self.detection_rate_by_strategy,
            "penalty_multiplier": self.penalty_multiplier,
            "inspection_cost": self.inspection_cost,
            "violation_revenue": self.violation_revenue,
            "compliance_cost": self.compliance_cost,
            "adaption_cost": self.adaption_cost,
            "smart_audit_bonus": self.smart_audit_bonus,
            "deterrence_factor": self.deterrence_factor,
            "deterrence_bonus": self.deterrence_bonus,
            "base_revenue": self.base_revenue,
            "detection_reward": self.detection_reward,
            "false_positive_penalty": self.false_positive_penalty,
            "long_term_benefit_factor": self.long_term_benefit_factor,
            "adaption_rate": self.adaption_rate,
            "belief_update_rate": self.belief_update_rate,
        }

    def validate(self) -> List[str]:
        """
        验证参数合法性

        Returns:
            错误信息列表，空列表表示验证通过
        """
        errors = []

        if not 0.0 <= self.penalty_multiplier <= 10.0:
            errors.append(f"penalty_multiplier must be between 0.0 and 10.0, got {self.penalty_multiplier}")

        if not 0.0 <= self.inspection_cost <= 100000.0:
            errors.append(f"inspection_cost must be between 0.0 and 100000.0, got {self.inspection_cost}")

        if not 0.0 <= self.compliance_cost <= 100000.0:
            errors.append(f"compliance_cost must be between 0.0 and 100000.0, got {self.compliance_cost}")

        if not 0.0 <= self.adaption_cost <= 100000.0:
            errors.append(f"adaption_cost must be between 0.0 and 100000.0, got {self.adaption_cost}")

        if not 0.0 <= self.smart_audit_bonus <= 1.0:
            errors.append(f"smart_audit_bonus must be between 0.0 and 1.0, got {self.smart_audit_bonus}")

        if not 0.0 <= self.deterrence_factor <= 1.0:
            errors.append(f"deterrence_factor must be between 0.0 and 1.0, got {self.deterrence_factor}")

        if not 0.0 <= self.adaption_rate <= 1.0:
            errors.append(f"adaption_rate must be between 0.0 and 1.0, got {self.adaption_rate}")

        if not 0.0 <= self.belief_update_rate <= 1.0:
            errors.append(f"belief_update_rate must be between 0.0 and 1.0, got {self.belief_update_rate}")

        # 验证检测率矩阵完整性
        for h_strategy in HospitalStrategy:
            for r_strategy in RegulatorStrategy:
                key = f"{h_strategy.value}:{r_strategy.value}"
                if key not in self.detection_rate_by_strategy:
                    errors.append(f"Missing detection rate for strategy pair: {key}")

        # 验证违规收益完整性
        for strategy in HospitalStrategy:
            if strategy.value not in self.violation_revenue:
                errors.append(f"Missing violation revenue for strategy: {strategy.value}")

        return errors

    def get_detection_rate(self, hospital_strategy: str, regulator_strategy: str) -> float:
        """
        获取特定策略组合的检测率

        Args:
            hospital_strategy: 医院策略值
            regulator_strategy: 监管方策略值

        Returns:
            检测率 (0.0-1.0)
        """
        key = f"{hospital_strategy}:{regulator_strategy}"
        return self.detection_rate_by_strategy.get(key, 0.0)

    def get_violation_revenue(self, strategy: str) -> float:
        """
        获取特定策略的违规收益

        Args:
            strategy: 策略值

        Returns:
            违规收益金额
        """
        return self.violation_revenue.get(strategy, 0.0)
