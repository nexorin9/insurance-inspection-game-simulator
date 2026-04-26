"""
conftest.py - pytest 配置与共享 fixture

提供测试所需的共享 fixture，包括示例 game_model 和 parameters。
"""
import sys
import os

# 确保 src/python 在路径中
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "src", "python"))

import pytest
from game_model import Hospital, Regulator, RegulatorStrategy, DepartmentType, PayoffFunctions
from strategy import GameParameters, StrategySpace, HospitalStrategy, RegulatorStrategy as RegStrat


@pytest.fixture
def sample_parameters():
    """示例参数字典"""
    return {
        "violation_revenue_per_level": 5000,
        "penalty_multiplier": 3.0,
        "inspection_cost_per_round": 500,
        "compliance_cost": 2000,
        "adaption_cost": 3000,
        "detection_reward": 2000,
        "deterrence_bonus": 5000,
        "false_positive_penalty": 1000,
        "long_term_benefit_factor": 10000,
        "inspection_cost_per_hospital": 500,
    }


@pytest.fixture
def sample_hospital():
    """示例医院对象"""
    return Hospital(
        hospital_id="H001",
        department_type=DepartmentType.SURGERY,
        violation_level=0.3,
    )


@pytest.fixture
def sample_regulator():
    """示例监管方对象"""
    return Regulator(
        regulator_id="R001",
        inspection_method=RegulatorStrategy.MED_FREQ_RANDOM,
        inspection_frequency=0.3,
        smart_audit_capability=0.5,
    )


@pytest.fixture
def payoff_functions(sample_parameters):
    """示例收益函数对象"""
    return PayoffFunctions(sample_parameters)


@pytest.fixture
def game_parameters():
    """示例游戏参数对象"""
    return GameParameters()


@pytest.fixture
def strategy_space():
    """示例策略空间对象"""
    return StrategySpace()
