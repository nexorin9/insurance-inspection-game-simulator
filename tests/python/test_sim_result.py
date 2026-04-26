"""
test_sim_result.py - SimulationResult 序列化/反序列化测试

测试 SimulationResult 类的字典序列化、JSON序列化与反序列化方法。
"""
import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "src", "python"))

import pytest
import json
import tempfile
from sim_result import SimulationResult


class TestSimulationResult:
    """SimulationResult 类测试"""

    def test_creation_minimal(self):
        """测试最小参数创建"""
        result = SimulationResult(n_rounds=100, n_hospitals=50)
        assert result.n_rounds == 100
        assert result.n_hospitals == 50
        assert result.seed is None
        assert result.simulation_data == {}
        assert result.equilibrium == {}

    def test_creation_full(self):
        """测试完整参数创建"""
        result = SimulationResult(
            n_rounds=200,
            n_hospitals=100,
            seed=42,
            simulation_data={"rounds": []},
            equilibrium={"equilibrium_type": "mixed"},
            deterrence_metrics={"deterrence_effect_score": 0.75},
            policy_recommendations={"recommended_frequency": 0.3},
            metadata={"version": "1.0"},
        )
        assert result.n_rounds == 200
        assert result.n_hospitals == 100
        assert result.seed == 42
        assert result.equilibrium["equilibrium_type"] == "mixed"
        assert result.deterrence_metrics["deterrence_effect_score"] == 0.75

    def test_to_dict(self):
        """测试转换为字典"""
        result = SimulationResult(
            n_rounds=100,
            n_hospitals=50,
            seed=123,
            simulation_data={"statistics": {"mean": 0.5}},
            equilibrium={"equilibrium_type": "pure"},
            deterrence_metrics={"score": 0.8},
            policy_recommendations={"rec": "test"},
            metadata={"tag": "v1"},
        )
        d = result.to_dict()
        assert isinstance(d, dict)
        assert d["n_rounds"] == 100
        assert d["n_hospitals"] == 50
        assert d["seed"] == 123
        assert d["simulation"]["statistics"]["mean"] == 0.5
        assert d["equilibrium"]["equilibrium_type"] == "pure"
        assert d["deterrence_metrics"]["score"] == 0.8
        assert d["policy_recommendations"]["rec"] == "test"
        assert d["metadata"]["tag"] == "v1"

    def test_to_json(self):
        """测试转换为JSON字符串"""
        result = SimulationResult(n_rounds=100, n_hospitals=50)
        json_str = result.to_json()
        assert isinstance(json_str, str)
        # 应为有效JSON
        parsed = json.loads(json_str)
        assert parsed["n_rounds"] == 100

    def test_to_json_indent(self):
        """测试JSON格式化输出"""
        result = SimulationResult(n_rounds=100, n_hospitals=50)
        json_str = result.to_json(indent=4)
        # 包含4空格缩进
        assert "    " in json_str

    def test_to_json_ensure_ascii(self):
        """测试JSON ASCII转义"""
        result = SimulationResult(
            n_rounds=100,
            n_hospitals=50,
            metadata={"chinese": "测试"},
        )
        json_str = result.to_json(ensure_ascii=True)
        # 中文字符应被转义
        assert "\\u" in json_str

    def test_from_dict(self):
        """测试从字典创建"""
        data = {
            "n_rounds": 150,
            "n_hospitals": 75,
            "seed": 999,
            "simulation": {"data": "test"},
            "equilibrium": {"type": "mixed"},
            "deterrence_metrics": {"effect": 0.6},
            "policy_recommendations": {"rec": "value"},
            "metadata": {"info": "details"},
        }
        result = SimulationResult.from_dict(data)
        assert result.n_rounds == 150
        assert result.n_hospitals == 75
        assert result.seed == 999
        assert result.simulation_data["data"] == "test"
        assert result.equilibrium["type"] == "mixed"
        assert result.deterrence_metrics["effect"] == 0.6

    def test_from_dict_missing_fields(self):
        """测试从缺省字段的字典创建（使用默认值）"""
        data = {"n_rounds": 100, "n_hospitals": 50}
        result = SimulationResult.from_dict(data)
        assert result.n_rounds == 100
        assert result.n_hospitals == 50
        assert result.seed is None
        assert result.simulation_data == {}
        assert result.equilibrium == {}

    def test_from_dict_empty(self):
        """测试从空字典创建（全部使用默认值）"""
        result = SimulationResult.from_dict({})
        assert result.n_rounds == 0
        assert result.n_hospitals == 0
        assert result.seed is None

    def test_from_json(self):
        """测试从JSON字符串创建"""
        json_str = '{"n_rounds": 200, "n_hospitals": 100, "seed": 555}'
        result = SimulationResult.from_json(json_str)
        assert result.n_rounds == 200
        assert result.n_hospitals == 100
        assert result.seed == 555

    def test_from_json_invalid(self):
        """测试从无效JSON字符串创建抛出异常"""
        with pytest.raises(json.JSONDecodeError):
            SimulationResult.from_json("not valid json")

    def test_roundtrip_dict(self):
        """测试字典序列化/反序列化往返"""
        original = SimulationResult(
            n_rounds=300,
            n_hospitals=150,
            seed=42,
            simulation_data={"rounds": list(range(10))},
            equilibrium={"equilibrium_type": "mixed", "stability_score": 0.85},
            deterrence_metrics={"deterrence_effect_score": 0.72},
            policy_recommendations={"optimal_frequency": 0.4},
            metadata={"generated_by": "test"},
        )
        d = original.to_dict()
        restored = SimulationResult.from_dict(d)
        assert restored.n_rounds == original.n_rounds
        assert restored.n_hospitals == original.n_hospitals
        assert restored.seed == original.seed
        assert restored.simulation_data == original.simulation_data
        assert restored.equilibrium == original.equilibrium
        assert restored.deterrence_metrics == original.deterrence_metrics
        assert restored.policy_recommendations == original.policy_recommendations
        assert restored.metadata == original.metadata

    def test_roundtrip_json(self):
        """测试JSON序列化/反序列化往返"""
        original = SimulationResult(
            n_rounds=250,
            n_hospitals=80,
            seed=12345,
            equilibrium={"type": "pure"},
        )
        json_str = original.to_json()
        restored = SimulationResult.from_json(json_str)
        assert restored.n_rounds == original.n_rounds
        assert restored.n_hospitals == original.n_hospitals
        assert restored.seed == original.seed
        assert restored.equilibrium == original.equilibrium

    def test_save_and_load_file(self):
        """测试保存到文件并加载"""
        result = SimulationResult(
            n_rounds=180,
            n_hospitals=90,
            seed=777,
            equilibrium={"eq_type": "mixed"},
        )
        with tempfile.NamedTemporaryFile(mode="w", suffix=".json", delete=False, encoding="utf-8") as f:
            temp_path = f.name

        try:
            result.save_to_file(temp_path)
            restored = SimulationResult.from_file(temp_path)
            assert restored.n_rounds == 180
            assert restored.n_hospitals == 90
            assert restored.seed == 777
            assert restored.equilibrium["eq_type"] == "mixed"
        finally:
            if os.path.exists(temp_path):
                os.unlink(temp_path)

    def test_save_to_file_creates_directory(self):
        """测试保存文件时自动创建目录"""
        result = SimulationResult(n_rounds=100, n_hospitals=50)
        # 使用不存在的子目录
        with tempfile.TemporaryDirectory() as tmpdir:
            subdir = os.path.join(tmpdir, "sub", "nested")
            temp_path = os.path.join(subdir, "result.json")
            result.save_to_file(temp_path)
            assert os.path.exists(temp_path)
            restored = SimulationResult.from_file(temp_path)
            assert restored.n_rounds == 100

    def test_get_summary(self):
        """测试获取摘要"""
        result = SimulationResult(
            n_rounds=500,
            n_hospitals=200,
            equilibrium={
                "equilibrium_type": "mixed",
                "stability_score": 0.88,
                "recommended_regulator_strategy": "high_freq_random",
            },
            deterrence_metrics={"deterrence_effect_score": 0.75},
            simulation_data={
                "statistics": {"equilibrium_violation_level": 0.23},
            },
        )
        summary = result.get_summary()
        assert summary["n_rounds"] == 500
        assert summary["n_hospitals"] == 200
        assert summary["equilibrium_type"] == "mixed"
        assert summary["stability_score"] == 0.88
        assert summary["deterrence_effect_score"] == 0.75
        assert summary["final_violation_rate"] == 0.23
        assert summary["recommended_regulator_strategy"] == "high_freq_random"

    def test_get_summary_missing_fields(self):
        """测试获取摘要时缺省字段使用默认值"""
        result = SimulationResult(n_rounds=100, n_hospitals=50)
        summary = result.get_summary()
        assert summary["equilibrium_type"] == "unknown"
        assert summary["stability_score"] == 0.0
        assert summary["deterrence_effect_score"] == 0.0
        assert summary["final_violation_rate"] == 0.0
        assert summary["recommended_regulator_strategy"] == "unknown"
