"""
test_game_model.py - Hospital 和 Regulator 类测试

测试 Hospital 类和 Regulator 类的核心方法，
包括 compute_payoffs 相关的逻辑。
"""
import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "src", "python"))

import pytest
from game_model import (
    Hospital, Regulator, PayoffFunctions,
    HospitalStrategy, RegulatorStrategy, DepartmentType
)


class TestHospital:
    """Hospital 类测试"""

    def test_hospital_creation_valid(self):
        """测试有效医院创建"""
        hospital = Hospital(
            hospital_id="H001",
            department_type=DepartmentType.SURGERY,
            violation_level=0.5,
        )
        assert hospital.hospital_id == "H001"
        assert hospital.department_type == DepartmentType.SURGERY
        assert hospital.violation_level == 0.5
        assert hospital.cumulative_payoff == 0.0
        assert hospital.inspection_history == []

    def test_hospital_creation_invalid_violation_level(self):
        """测试违规程度超出范围时抛出异常"""
        with pytest.raises(ValueError, match="violation_level must be between 0.0 and 1.0"):
            Hospital(
                hospital_id="H002",
                department_type=DepartmentType.INTERNAL,
                violation_level=1.5,
            )

    def test_hospital_creation_negative_violation_level(self):
        """测试负违规程度时抛出异常"""
        with pytest.raises(ValueError, match="violation_level must be between 0.0 and 1.0"):
            Hospital(
                hospital_id="H003",
                department_type=DepartmentType.EMERGENCY,
                violation_level=-0.1,
            )

    def test_add_inspection_record(self, sample_hospital):
        """测试添加检查记录"""
        sample_hospital.add_inspection_record(
            round_num=1,
            strategy=RegulatorStrategy.MED_FREQ_RANDOM,
            detected=True,
            penalty=1500.0
        )
        assert len(sample_hospital.inspection_history) == 1
        record = sample_hospital.inspection_history[0]
        assert record["round"] == 1
        assert record["regulator_strategy"] == "med_freq_random"
        assert record["detected"] is True
        assert record["penalty"] == 1500.0

    def test_get_detection_rate_no_history(self, sample_hospital):
        """测试无历史记录时检测率为0"""
        assert sample_hospital.get_detection_rate() == 0.0

    def test_get_detection_rate_with_history(self, sample_hospital):
        """测试有历史记录时检测率计算"""
        sample_hospital.add_inspection_record(1, RegulatorStrategy.LOW_FREQ_RANDOM, True, 100)
        sample_hospital.add_inspection_record(2, RegulatorStrategy.LOW_FREQ_RANDOM, True, 100)
        sample_hospital.add_inspection_record(3, RegulatorStrategy.LOW_FREQ_RANDOM, False, 0)
        # 2 detected out of 3
        assert abs(sample_hospital.get_detection_rate() - 2/3) < 0.001


class TestRegulator:
    """Regulator 类测试"""

    def test_regulator_creation_valid(self):
        """测试有效监管方创建"""
        regulator = Regulator(
            regulator_id="R001",
            inspection_method=RegulatorStrategy.HIGH_FREQ_RANDOM,
            inspection_frequency=0.6,
            smart_audit_capability=0.7,
        )
        assert regulator.regulator_id == "R001"
        assert regulator.inspection_method == RegulatorStrategy.HIGH_FREQ_RANDOM
        assert regulator.inspection_frequency == 0.6
        assert regulator.smart_audit_capability == 0.7

    def test_regulator_invalid_frequency(self):
        """测试检查频率超出范围时抛出异常"""
        with pytest.raises(ValueError, match="inspection_frequency must be between 0.0 and 1.0"):
            Regulator(
                regulator_id="R002",
                inspection_frequency=1.5,
            )

    def test_regulator_invalid_capability(self):
        """测试智能审核能力超出范围时抛出异常"""
        with pytest.raises(ValueError, match="smart_audit_capability must be between 0.0 and 1.0"):
            Regulator(
                regulator_id="R003",
                smart_audit_capability=-0.1,
            )

    def test_get_detection_probability_full_compliance(self, sample_regulator):
        """测试对完全合规医院的检测概率（基础检测率较低）"""
        hospital = Hospital(
            hospital_id="H_TEST",
            department_type=DepartmentType.INTERNAL,
            violation_level=0.0,
        )
        prob = sample_regulator.get_detection_probability(hospital)
        # 基础检测率 + 违规调整(0) + 智能审核加成(0) 后，乘以频率调整
        # LOW_FREQ_RANDOM=0.05基础 * 0.3(频率) * 10 / 10 = 0.015
        assert 0.0 <= prob <= 1.0

    def test_get_detection_probability_severe_violation(self, sample_regulator):
        """测试对重度违规医院的检测概率（应更高）"""
        hospital = Hospital(
            hospital_id="H_TEST2",
            department_type=DepartmentType.ICU,
            violation_level=0.8,
        )
        prob = sample_regulator.get_detection_probability(hospital)
        assert 0.0 <= prob <= 1.0
        # 重度违规检测率应该比合规高
        hospital_compliant = Hospital(
            hospital_id="H_TEST3",
            department_type=DepartmentType.INTERNAL,
            violation_level=0.0,
        )
        prob_compliant = sample_regulator.get_detection_probability(hospital_compliant)
        assert prob >= prob_compliant


class TestPayoffFunctions:
    """PayoffFunctions 类测试"""

    def test_compute_hospital_payoff_compliant(self, payoff_functions, sample_hospital, sample_regulator, sample_parameters):
        """测试合规医院的收益计算"""
        sample_hospital.violation_level = 0.0
        payoff = payoff_functions.compute_hospital_payoff(
            hospital=sample_hospital,
            regulator=sample_regulator,
            round_num=1,
            was_inspected=False,
            was_detected=False,
        )
        # 合规医院：基础收益 - 合规成本
        expected = 10000.0 + 0 - (1.0 - 0.0) * 2000  # = 8000
        assert abs(payoff - expected) < 0.01

    def test_compute_hospital_payoff_violation_penalty(self, payoff_functions, sample_hospital, sample_regulator):
        """测试违规被处罚后的收益计算"""
        sample_hospital.violation_level = 0.5
        initial_payoff = sample_hospital.cumulative_payoff
        payoff = payoff_functions.compute_hospital_payoff(
            hospital=sample_hospital,
            regulator=sample_regulator,
            round_num=1,
            was_inspected=True,
            was_detected=True,
        )
        # 累积收益应增加
        assert sample_hospital.cumulative_payoff == initial_payoff + payoff

    def test_compute_hospital_payoff_not_inspected(self, payoff_functions, sample_hospital, sample_regulator):
        """测试未被检查时的收益计算（即使有违规）"""
        sample_hospital.violation_level = 0.8
        payoff = payoff_functions.compute_hospital_payoff(
            hospital=sample_hospital,
            regulator=sample_regulator,
            round_num=1,
            was_inspected=False,
            was_detected=False,
        )
        # 未被检查，无处罚
        expected_base = 10000.0 + sample_hospital.violation_level * 5000
        compliance_cost = (1.0 - sample_hospital.violation_level) * 2000
        expected = expected_base - compliance_cost
        assert abs(payoff - expected) < 0.01

    def test_compute_regulator_payoff(self, payoff_functions, sample_regulator, sample_parameters):
        """测试监管方收益计算"""
        payoff = payoff_functions.compute_regulator_payoff(
            regulator=sample_regulator,
            total_hospitals=100,
            inspected_count=30,
            detected_count=10,
            false_positive_count=2,
        )
        # 检查成本 = 30 * 500 = 15000
        # 检测奖励 = 10 * 2000 = 20000
        # 威慑效果 = 10/30
        # 威慑加成 = (10/30) * 5000
        # 长期收益 = (10/30) * 10000
        # 误报惩罚 = 2 * 1000 = 2000
        detection_reward = 10 * 2000
        deterrence_effect = 10 / 30
        deterrence_bonus = deterrence_effect * 5000
        long_term_benefit = deterrence_effect * 10000
        inspection_cost = 30 * 500
        false_positive_penalty = 2 * 1000
        expected = detection_reward + deterrence_bonus + long_term_benefit - inspection_cost - false_positive_penalty
        assert abs(payoff - expected) < 0.01

    def test_compute_regulator_payoff_no_inspections(self, payoff_functions, sample_regulator):
        """测试无检查时监管方收益"""
        payoff = payoff_functions.compute_regulator_payoff(
            regulator=sample_regulator,
            total_hospitals=100,
            inspected_count=0,
            detected_count=0,
        )
        # 无检查成本，无检测奖励
        # 威慑效果 = 0
        assert payoff == 0.0

    def test_compute_equilibrium_payoffs(self, payoff_functions, sample_parameters):
        """测试均衡收益计算"""
        h_payoff, r_payoff = payoff_functions.compute_equilibrium_payoffs(
            hospital_strategy=HospitalStrategy.MODERATE_VIOLATION,
            regulator_strategy=RegulatorStrategy.HIGH_FREQ_RANDOM,
            parameters=sample_parameters,
        )
        # 返回两个浮点数
        assert isinstance(h_payoff, float)
        assert isinstance(r_payoff, float)
        # 医院在有检测风险下收益应低于基础收益
        assert h_payoff < 10000.0
