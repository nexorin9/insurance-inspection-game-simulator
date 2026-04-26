"""
game_model.py - 博弈参与方模型

定义医院(Hospital)和监管方(Regulator)两类参与方的模型，
以及收益函数计算逻辑。
"""

from dataclasses import dataclass, field
from typing import List, Optional
from enum import Enum


class HospitalStrategy(Enum):
    """医院策略枚举"""
    FULL_COMPLIANCE = "full_compliance"          # 完全合规
    MINOR_VIOLATION = "minor_violation"           # 轻度违规
    MODERATE_VIOLATION = "moderate_violation"    # 中度违规
    SEVERE_VIOLATION = "severe_violation"        # 重度违规


class RegulatorStrategy(Enum):
    """监管方策略枚举"""
    LOW_FREQ_RANDOM = "low_freq_random"           # 低频随机飞检
    MED_FREQ_RANDOM = "med_freq_random"          # 中频随机飞检
    HIGH_FREQ_RANDOM = "high_freq_random"        # 高频随机飞检
    FULL_SMART_AUDIT = "full_smart_audit"        # 全量智能审核


class DepartmentType(Enum):
    """科室类型枚举"""
    SURGERY = "surgery"           # 外科
    INTERNAL = "internal"         # 内科
    EMERGENCY = "emergency"       # 急诊
    ICU = "icu"                   # 重症监护
    PEDIATRICS = "pediatrics"     # 儿科
    OBSTETRICS = "obstetrics"     # 产科


@dataclass
class Hospital:
    """
    医院博弈参与方模型

    Attributes:
        hospital_id: 医院唯一标识
        department_type: 科室类型
        violation_level: 违规程度 (0.0-1.0, 0=完全合规, 1=重度违规)
        inspection_history: 历史检查记录列表
        cumulative_payoff: 累积收益
        violation_revenue: 违规额外收益
    """
    hospital_id: str
    department_type: DepartmentType
    violation_level: float = 0.0  # 0.0-1.0
    inspection_history: List[dict] = field(default_factory=list)
    cumulative_payoff: float = 0.0
    violation_revenue: float = 0.0

    def __post_init__(self):
        """验证违规程度范围"""
        if not 0.0 <= self.violation_level <= 1.0:
            raise ValueError(f"violation_level must be between 0.0 and 1.0, got {self.violation_level}")

    def add_inspection_record(self, round_num: int, strategy: RegulatorStrategy, detected: bool, penalty: float):
        """添加检查记录"""
        self.inspection_history.append({
            "round": round_num,
            "regulator_strategy": strategy.value,
            "detected": detected,
            "penalty": penalty
        })

    def get_detection_rate(self) -> float:
        """根据违规程度计算历史检出率"""
        if not self.inspection_history:
            return 0.0
        detected_count = sum(1 for record in self.inspection_history if record["detected"])
        return detected_count / len(self.inspection_history)


@dataclass
class Regulator:
    """
    监管方模型

    Attributes:
        regulator_id: 监管方标识
        inspection_method: 检查方式 (m)
        inspection_frequency: 检查频率 (f, 0.0-1.0)
        smart_audit_capability: 智能审核能力水平 (0.0-1.0)
        inspection_budget: 检查预算
    """
    regulator_id: str
    inspection_method: RegulatorStrategy = RegulatorStrategy.LOW_FREQ_RANDOM
    inspection_frequency: float = 0.1  # 0.0-1.0, 检查频率
    smart_audit_capability: float = 0.5  # 0.0-1.0, 智能审核能力
    inspection_budget: float = 1000000.0  # 检查预算

    def __post_init__(self):
        """验证参数范围"""
        if not 0.0 <= self.inspection_frequency <= 1.0:
            raise ValueError(f"inspection_frequency must be between 0.0 and 1.0, got {self.inspection_frequency}")
        if not 0.0 <= self.smart_audit_capability <= 1.0:
            raise ValueError(f"smart_audit_capability must be between 0.0 and 1.0, got {self.smart_audit_capability}")

    def get_detection_probability(self, hospital: Hospital) -> float:
        """
        计算对特定医院的检测概率

        基于监管策略、频率和智能审核能力计算检测概率

        Args:
            hospital: 被检查的医院

        Returns:
            检测概率 (0.0-1.0)
        """
        base_detection = {
            RegulatorStrategy.LOW_FREQ_RANDOM: 0.05,
            RegulatorStrategy.MED_FREQ_RANDOM: 0.15,
            RegulatorStrategy.HIGH_FREQ_RANDOM: 0.30,
            RegulatorStrategy.FULL_SMART_AUDIT: 0.60,
        }[self.inspection_method]

        # 根据医院违规程度调整检测率
        violation_adjustment = hospital.violation_level * 0.3

        # 智能审核能力加成
        smart_audit_bonus = self.smart_audit_capability * 0.2 if self.inspection_method == RegulatorStrategy.FULL_SMART_AUDIT else 0

        # 检查频率调整
        frequency_multiplier = self.inspection_frequency * 10

        detection_prob = min(1.0, (base_detection + violation_adjustment + smart_audit_bonus) * frequency_multiplier / 10)

        return detection_prob


class PayoffFunctions:
    """
    收益函数计算类

    包含医院和监管方的收益计算逻辑
    """

    def __init__(self, parameters: dict):
        """
        初始化收益函数

        Args:
            parameters: 游戏参数字典，包含:
                - violation_revenue_per_level: 每级违规收益
                - penalty_multiplier: 处罚倍数
                - inspection_cost_per_round: 每轮检查成本
                - compliance_cost: 合规成本
                - adaption_cost: 适应成本
        """
        self.parameters = parameters

    def compute_hospital_payoff(
        self,
        hospital: Hospital,
        regulator: Regulator,
        round_num: int,
        was_inspected: bool,
        was_detected: bool
    ) -> float:
        """
        计算医院在某轮的收益

        收益 = 基础业务收益 + 违规额外收益 - 被检测处罚 - 合规/适应成本

        Args:
            hospital: 医院对象
            regulator: 监管方对象
            round_num: 当前轮次
            was_inspected: 是否被检查
            was_detected: 是否被检出

        Returns:
            医院该轮收益
        """
        # 基础业务收益（假设每轮固定收益）
        base_revenue = 10000.0

        # 违规额外收益（与违规程度成正比）
        violation_revenue = hospital.violation_level * self.parameters.get("violation_revenue_per_level", 5000)

        # 合规成本（完全合规时最高，违规时降低）
        compliance_cost = (1.0 - hospital.violation_level) * self.parameters.get("compliance_cost", 2000)

        # 适应成本（被发现后需要调整策略的成本）
        adaption_cost = 0.0
        if was_inspected and was_detected:
            adaption_cost = self.parameters.get("adaption_cost", 3000) * hospital.violation_level

        # 被检测后的处罚
        penalty = 0.0
        if was_inspected and was_detected:
            penalty = hospital.violation_level * self.parameters.get("penalty_multiplier", 3.0) * violation_revenue

        # 计算总收益
        payoff = base_revenue + violation_revenue - compliance_cost - adaption_cost - penalty

        # 更新医院累积收益
        hospital.cumulative_payoff += payoff

        return payoff

    def compute_regulator_payoff(
        self,
        regulator: Regulator,
        total_hospitals: int,
        inspected_count: int,
        detected_count: int,
        false_positive_count: int = 0
    ) -> float:
        """
        计算监管方在某轮的收益

        收益 = 检查收益 - 检查成本 + 威慑效果收益 - 误报惩罚

        Args:
            regulator: 监管方对象
            total_hospitals: 医院总数
            inspected_count: 被检查医院数
            detected_count: 检出违规数
            false_positive_count: 误报数

        Returns:
            监管方该轮收益
        """
        # 检查成本（与检查频率和医院数成正比）
        inspection_cost = (
            inspected_count * self.parameters.get("inspection_cost_per_hospital", 500)
        )

        # 检查收益（成功检出违规获得的奖励）
        detection_reward = detected_count * self.parameters.get("detection_reward", 2000)

        # 威慑效果收益（威慑效果越好，长期收益越高）
        deterrence_effect = detected_count / max(1, inspected_count)
        deterrence_bonus = deterrence_effect * self.parameters.get("deterrence_bonus", 5000)

        # 误报惩罚
        false_positive_penalty = false_positive_count * self.parameters.get("false_positive_penalty", 1000)

        # 威慑效果长期收益（促使更多医院合规）
        long_term_benefit = deterrence_effect * self.parameters.get("long_term_benefit_factor", 10000)

        payoff = detection_reward + deterrence_bonus + long_term_benefit - inspection_cost - false_positive_penalty

        return payoff

    def compute_equilibrium_payoffs(
        self,
        hospital_strategy: HospitalStrategy,
        regulator_strategy: RegulatorStrategy,
        parameters: dict
    ) -> tuple[float, float]:
        """
        计算特定策略组合下的均衡收益

        Args:
            hospital_strategy: 医院策略
            regulator_strategy: 监管方策略
            parameters: 参数字典

        Returns:
            (医院均衡收益, 监管方均衡收益)
        """
        # 基础收益
        base_revenue = 10000.0

        # 医院违规收益
        violation_revenues = {
            HospitalStrategy.FULL_COMPLIANCE: 0.0,
            HospitalStrategy.MINOR_VIOLATION: 1000.0,
            HospitalStrategy.MODERATE_VIOLATION: 3000.0,
            HospitalStrategy.SEVERE_VIOLATION: 6000.0,
        }

        # 监管检测率
        detection_rates = {
            RegulatorStrategy.LOW_FREQ_RANDOM: 0.05,
            RegulatorStrategy.MED_FREQ_RANDOM: 0.15,
            RegulatorStrategy.HIGH_FREQ_RANDOM: 0.30,
            RegulatorStrategy.FULL_SMART_AUDIT: 0.60,
        }

        v_revenue = violation_revenues[hospital_strategy]
        detection_rate = detection_rates[regulator_strategy]

        # 医院均衡收益 = 基础收益 + 违规收益 - 期望处罚 - 合规成本
        expected_penalty = v_revenue * detection_rate * parameters.get("penalty_multiplier", 3.0)
        compliance_cost = (1.0 - (v_revenue / 6000.0)) * parameters.get("compliance_cost", 2000)

        hospital_payoff = base_revenue + v_revenue - expected_penalty - compliance_cost

        # 监管方均衡收益
        inspection_cost = parameters.get("inspection_cost_per_hospital", 500) * detection_rate * 100
        detection_reward = detection_rate * parameters.get("detection_reward", 2000) * 100

        regulator_payoff = detection_reward - inspection_cost + detection_rate * parameters.get("deterrence_bonus", 5000)

        return hospital_payoff, regulator_payoff
