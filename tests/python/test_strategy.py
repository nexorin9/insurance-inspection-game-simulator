"""
test_strategy.py - StrategySpace 和 GameParameters 类测试

测试策略空间定义和参数验证的边界条件。
"""
import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "src", "python"))

import pytest
from strategy import (
    HospitalStrategy, RegulatorStrategy, StrategySpace, GameParameters
)


class TestHospitalStrategy:
    """HospitalStrategy 枚举测试"""

    def test_all_strategies_exist(self):
        """测试所有策略枚举值存在"""
        assert HospitalStrategy.FULL_COMPLIANCE.value == "full_compliance"
        assert HospitalStrategy.MINOR_VIOLATION.value == "minor_violation"
        assert HospitalStrategy.MODERATE_VIOLATION.value == "moderate_violation"
        assert HospitalStrategy.SEVERE_VIOLATION.value == "severe_violation"

    def test_from_string_valid(self):
        """测试有效字符串转换"""
        assert HospitalStrategy.from_string("full_compliance") == HospitalStrategy.FULL_COMPLIANCE
        assert HospitalStrategy.from_string("minor_violation") == HospitalStrategy.MINOR_VIOLATION

    def test_from_string_invalid(self):
        """测试无效字符串抛出异常"""
        with pytest.raises(ValueError, match="Unknown hospital strategy"):
            HospitalStrategy.from_string("invalid_strategy")

    def test_violation_level_mapping(self):
        """测试策略到违规程度映射"""
        assert HospitalStrategy.FULL_COMPLIANCE.violation_level == 0.0
        assert HospitalStrategy.MINOR_VIOLATION.violation_level == 0.25
        assert HospitalStrategy.MODERATE_VIOLATION.violation_level == 0.5
        assert HospitalStrategy.SEVERE_VIOLATION.violation_level == 0.75

    def test_description_not_empty(self):
        """测试策略描述非空"""
        for strategy in HospitalStrategy:
            assert len(strategy.description) > 0


class TestRegulatorStrategy:
    """RegulatorStrategy 枚举测试"""

    def test_all_strategies_exist(self):
        """测试所有监管策略枚举值存在"""
        assert RegulatorStrategy.LOW_FREQ_RANDOM.value == "low_freq_random"
        assert RegulatorStrategy.MED_FREQ_RANDOM.value == "med_freq_random"
        assert RegulatorStrategy.HIGH_FREQ_RANDOM.value == "high_freq_random"
        assert RegulatorStrategy.FULL_SMART_AUDIT.value == "full_smart_audit"

    def test_from_string_valid(self):
        """测试有效字符串转换"""
        assert RegulatorStrategy.from_string("low_freq_random") == RegulatorStrategy.LOW_FREQ_RANDOM
        assert RegulatorStrategy.from_string("full_smart_audit") == RegulatorStrategy.FULL_SMART_AUDIT

    def test_from_string_invalid(self):
        """测试无效字符串抛出异常"""
        with pytest.raises(ValueError, match="Unknown regulator strategy"):
            RegulatorStrategy.from_string("super_inspection")

    def test_inspection_frequency_mapping(self):
        """测试策略到检查频率映射"""
        assert RegulatorStrategy.LOW_FREQ_RANDOM.inspection_frequency == 0.1
        assert RegulatorStrategy.MED_FREQ_RANDOM.inspection_frequency == 0.3
        assert RegulatorStrategy.HIGH_FREQ_RANDOM.inspection_frequency == 0.6
        assert RegulatorStrategy.FULL_SMART_AUDIT.inspection_frequency == 1.0

    def test_base_detection_rate_mapping(self):
        """测试策略到基础检测率映射"""
        assert RegulatorStrategy.LOW_FREQ_RANDOM.base_detection_rate == 0.05
        assert RegulatorStrategy.MED_FREQ_RANDOM.base_detection_rate == 0.15
        assert RegulatorStrategy.HIGH_FREQ_RANDOM.base_detection_rate == 0.30
        assert RegulatorStrategy.FULL_SMART_AUDIT.base_detection_rate == 0.60


class TestStrategySpace:
    """StrategySpace 类测试"""

    def test_default_strategies(self, strategy_space):
        """测试默认策略包含所有策略"""
        assert len(strategy_space.hospital_strategies) == 4
        assert len(strategy_space.regulator_strategies) == 4

    def test_custom_strategies(self):
        """测试自定义策略列表"""
        custom_space = StrategySpace(
            hospital_strategies=[HospitalStrategy.FULL_COMPLIANCE],
            regulator_strategies=[RegulatorStrategy.FULL_SMART_AUDIT],
        )
        assert len(custom_space.hospital_strategies) == 1
        assert len(custom_space.regulator_strategies) == 1

    def test_get_hospital_strategy_pairs(self, strategy_space):
        """测试获取医院策略对"""
        pairs = strategy_space.get_hospital_strategy_pairs()
        assert len(pairs) == 4
        assert (HospitalStrategy.FULL_COMPLIANCE,) in pairs

    def test_get_regulator_strategy_pairs(self, strategy_space):
        """测试获取监管方策略对"""
        pairs = strategy_space.get_regulator_strategy_pairs()
        assert len(pairs) == 4

    def test_get_all_strategy_combinations(self, strategy_space):
        """测试获取所有策略组合（笛卡尔积）"""
        combinations = strategy_space.get_all_strategy_combinations()
        # 4 hospital strategies x 4 regulator strategies = 16
        assert len(combinations) == 16
        assert (HospitalStrategy.FULL_COMPLIANCE, RegulatorStrategy.LOW_FREQ_RANDOM) in combinations

    def test_get_random_hospital_strategy(self, strategy_space):
        """测试随机选择医院策略"""
        strategies = [strategy_space.get_random_hospital_strategy() for _ in range(100)]
        unique = set(strategies)
        assert len(unique) >= 1  # 至少有一种策略

    def test_get_random_regulator_strategy(self, strategy_space):
        """测试随机选择监管方策略"""
        strategies = [strategy_space.get_random_regulator_strategy() for _ in range(100)]
        unique = set(strategies)
        assert len(unique) >= 1


class TestGameParameters:
    """GameParameters 类测试"""

    def test_default_parameters(self, game_parameters):
        """测试默认参数创建"""
        assert game_parameters.penalty_multiplier == 3.0
        assert game_parameters.inspection_cost == 500.0
        assert game_parameters.compliance_cost == 2000.0
        assert game_parameters.adaption_cost == 3000.0

    def test_from_dict(self):
        """测试从字典创建参数"""
        data = {
            "penalty_multiplier": 5.0,
            "inspection_cost": 1000.0,
            "compliance_cost": 3000.0,
        }
        params = GameParameters.from_dict(data)
        assert params.penalty_multiplier == 5.0
        assert params.inspection_cost == 1000.0
        assert params.compliance_cost == 3000.0

    def test_to_dict(self, game_parameters):
        """测试参数转字典"""
        d = game_parameters.to_dict()
        assert isinstance(d, dict)
        assert "penalty_multiplier" in d
        assert "inspection_cost" in d

    def test_validate_valid(self, game_parameters):
        """测试有效参数验证通过"""
        errors = game_parameters.validate()
        assert errors == []

    def test_validate_penalty_multiplier_too_high(self, game_parameters):
        """测试处罚系数超出范围"""
        game_parameters.penalty_multiplier = 15.0
        errors = game_parameters.validate()
        assert any("penalty_multiplier" in e for e in errors)

    def test_validate_penalty_multiplier_negative(self, game_parameters):
        """测试负处罚系数"""
        game_parameters.penalty_multiplier = -1.0
        errors = game_parameters.validate()
        assert any("penalty_multiplier" in e for e in errors)

    def test_validate_inspection_cost_too_high(self, game_parameters):
        """测试检查成本超出范围"""
        game_parameters.inspection_cost = 200000.0
        errors = game_parameters.validate()
        assert any("inspection_cost" in e for e in errors)

    def test_validate_compliance_cost_invalid(self, game_parameters):
        """测试合规成本超出范围"""
        game_parameters.compliance_cost = -100.0
        errors = game_parameters.validate()
        assert any("compliance_cost" in e for e in errors)

    def test_validate_adaption_cost_invalid(self, game_parameters):
        """测试适应成本超出范围"""
        game_parameters.adaption_cost = -1.0
        errors = game_parameters.validate()
        assert any("adaption_cost" in e for e in errors)

    def test_validate_smart_audit_bonus_invalid(self, game_parameters):
        """测试智能审核加成超出范围"""
        game_parameters.smart_audit_bonus = 2.0
        errors = game_parameters.validate()
        assert any("smart_audit_bonus" in e for e in errors)

    def test_validate_deterrence_factor_invalid(self, game_parameters):
        """测试威慑系数超出范围"""
        game_parameters.deterrence_factor = -0.1
        errors = game_parameters.validate()
        assert any("deterrence_factor" in e for e in errors)

    def test_validate_adaption_rate_invalid(self, game_parameters):
        """测试适应率超出范围"""
        game_parameters.adaption_rate = 1.5
        errors = game_parameters.validate()
        assert any("adaption_rate" in e for e in errors)

    def test_validate_belief_update_rate_invalid(self, game_parameters):
        """测试信念更新率超出范围"""
        game_parameters.belief_update_rate = -0.01
        errors = game_parameters.validate()
        assert any("belief_update_rate" in e for e in errors)

    def test_validate_missing_detection_rate(self, game_parameters):
        """测试缺失检测率配置"""
        # 删除一个检测率
        del game_parameters.detection_rate_by_strategy["full_compliance:low_freq_random"]
        errors = game_parameters.validate()
        assert any("Missing detection rate" in e for e in errors)

    def test_validate_missing_violation_revenue(self, game_parameters):
        """测试缺失违规收益配置"""
        # 删除一个违规收益
        del game_parameters.violation_revenue["severe_violation"]
        errors = game_parameters.validate()
        assert any("Missing violation revenue" in e for e in errors)

    def test_get_detection_rate_valid(self, game_parameters):
        """测试获取有效策略组合检测率"""
        rate = game_parameters.get_detection_rate("minor_violation", "med_freq_random")
        assert rate == 0.20

    def test_get_detection_rate_invalid(self, game_parameters):
        """测试获取无效策略组合检测率（返回0）"""
        rate = game_parameters.get_detection_rate("invalid", "invalid")
        assert rate == 0.0

    def test_get_violation_revenue_valid(self, game_parameters):
        """测试获取有效策略违规收益"""
        revenue = game_parameters.get_violation_revenue("moderate_violation")
        assert revenue == 3000.0

    def test_get_violation_revenue_invalid(self, game_parameters):
        """测试获取无效策略违规收益（返回0）"""
        revenue = game_parameters.get_violation_revenue("invalid_strategy")
        assert revenue == 0.0

    def test_get_violation_revenue_full_compliance(self, game_parameters):
        """测试完全合规策略违规收益为0"""
        revenue = game_parameters.get_violation_revenue("full_compliance")
        assert revenue == 0.0

    def test_detection_rate_matrix_complete(self, game_parameters):
        """测试检测率矩阵完整性"""
        for h_strategy in HospitalStrategy:
            for r_strategy in RegulatorStrategy:
                key = f"{h_strategy.value}:{r_strategy.value}"
                assert key in game_parameters.detection_rate_by_strategy
                rate = game_parameters.detection_rate_by_strategy[key]
                assert 0.0 <= rate <= 1.0
