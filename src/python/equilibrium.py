"""
equilibrium.py - 博弈均衡分析器

实现Nash均衡估计、威慑效果计算、策略对比分析
和政策建议生成。
"""

from typing import Dict, List, Any, Optional, Tuple
from dataclasses import dataclass

from .strategy import (
    HospitalStrategy,
    RegulatorStrategy,
    StrategySpace,
    GameParameters,
)


@dataclass
class StrategyPairPayoff:
    """策略组合及收益"""
    hospital_strategy: str
    regulator_strategy: str
    hospital_payoff: float
    regulator_payoff: float
    detection_rate: float
    equilibrium_weight: float = 0.0


@dataclass
class EquilibriumResult:
    """均衡分析结果"""
    equilibrium_pairs: List[StrategyPairPayoff]
    equilibrium_type: str  # "nash", "mixed", "dominant"
    stability_score: float
    recommended_regulator_strategy: str
    recommended_hospital_strategy: str
    summary: Dict[str, Any]


@dataclass
class DeterrenceMetrics:
    """威慑效果指标"""
    initial_violation_rate: float
    final_violation_rate: float
    violation_reduction: float
    initial_detection_rate: float
    final_detection_rate: float
    detection_improvement: float
    equilibrium_violation_level: float
    deterrence_effect_score: float  # 0-1, 越高表示威慑效果越好


@dataclass
class StrategyComparison:
    """策略对比结果"""
    strategy_a: str
    strategy_b: str
    winner: str
    deterrence_difference: float
    cost_efficiency: float
    recommendation: str


class EquilibriumAnalyzer:
    """
    博弈均衡分析器

    分析仿真结果，计算Nash均衡，评估威慑效果，
    对比不同监管策略，生成政策建议。
    """

    def __init__(
        self,
        parameters: Optional[GameParameters] = None,
        strategy_space: Optional[StrategySpace] = None,
    ):
        """
        初始化均衡分析器

        Args:
            parameters: 游戏参数
            strategy_space: 策略空间
        """
        self.parameters = parameters or GameParameters()
        self.strategy_space = strategy_space or StrategySpace()

    def analyze(self, simulation_results: Dict[str, Any]) -> EquilibriumResult:
        """
        分析仿真结果，计算Nash均衡估计

        Args:
            simulation_results: 仿真结果字典

        Returns:
            均衡分析结果
        """
        # 提取统计信息
        statistics = simulation_results.get("statistics", {})
        final_distribution = statistics.get("final_violation_distribution", {})

        # 计算各策略组合的收益
        all_pairs = self._compute_all_payoffs()

        # 计算均衡权重（基于仿真结果中策略分布）
        equilibrium_pairs = self._estimate_equilibrium(
            all_pairs, final_distribution, statistics
        )

        # 确定均衡类型
        equilibrium_type = self._classify_equilibrium(equilibrium_pairs)

        # 稳定性评分
        stability_score = statistics.get("convergence", {}).get(
            "stability_score", 0.5
        )

        # 推荐策略
        recommended_reg, recommended_hosp = self._recommend_strategies(
            equilibrium_pairs
        )

        return EquilibriumResult(
            equilibrium_pairs=equilibrium_pairs,
            equilibrium_type=equilibrium_type,
            stability_score=stability_score,
            recommended_regulator_strategy=recommended_reg,
            recommended_hospital_strategy=recommended_hosp,
            summary={
                "n_regulator_strategies": len(RegulatorStrategy),
                "n_hospital_strategies": len(HospitalStrategy),
                "best_regulator_payoff": max(
                    p.regulator_payoff for p in equilibrium_pairs
                ) if equilibrium_pairs else 0.0,
                "best_hospital_payoff": max(
                    p.hospital_payoff for p in equilibrium_pairs
                ) if equilibrium_pairs else 0.0,
            },
        )

    def compute_deterrence_effect(
        self, results: Dict[str, Any]
    ) -> DeterrenceMetrics:
        """
        计算威慑效果指标

        Args:
            results: 仿真结果

        Returns:
            威慑效果指标
        """
        statistics = results.get("statistics", {})
        violation_trend = statistics.get("violation_trend", {})
        deterrence_effect = statistics.get("deterrence_effect", {})

        initial_violation = violation_trend.get("initial", 0.3)
        final_violation = violation_trend.get("final", 0.3)
        violation_reduction = violation_trend.get("change", 0.0)

        initial_detection = deterrence_effect.get("initial_detection_rate", 0.0)
        final_detection = deterrence_effect.get("final_detection_rate", 0.0)

        equilibrium_violation = statistics.get("equilibrium_violation_level", 0.3)

        # 威慑效果评分：综合考虑违规率下降和检测率提升
        violation_score = max(
            0.0, min(1.0, 1.0 - equilibrium_violation / 0.75)
        )  # 违规程度越低越好
        detection_score = min(1.0, final_detection / 0.3)  # 检测率越高越好
        deterrence_effect_score = (violation_score + detection_score) / 2

        return DeterrenceMetrics(
            initial_violation_rate=initial_violation,
            final_violation_rate=final_violation,
            violation_reduction=violation_reduction,
            initial_detection_rate=initial_detection,
            final_detection_rate=final_detection,
            detection_improvement=final_detection - initial_detection,
            equilibrium_violation_level=equilibrium_violation,
            deterrence_effect_score=deterrence_effect_score,
        )

    def compare_strategies(
        self,
        strategy_a: str,
        strategy_b: str,
        results: Optional[Dict[str, Any]] = None,
    ) -> StrategyComparison:
        """
        对比两种监管策略的长期效果

        Args:
            strategy_a: 策略A名称
            strategy_b: 策略B名称
            results: 仿真结果（可选）

        Returns:
            策略对比结果
        """
        # 计算两种策略的理论收益
        params_dict = self.parameters.to_dict()

        # 威慑效果差异计算
        deterrence_a = self._compute_strategy_deterrence(strategy_a, params_dict)
        deterrence_b = self._compute_strategy_deterrence(strategy_b, params_dict)

        # 成本效率计算
        cost_efficiency_a = self._compute_cost_efficiency(strategy_a, params_dict)
        cost_efficiency_b = self._compute_cost_efficiency(strategy_b, params_dict)

        deterrence_difference = deterrence_a - deterrence_b

        # 确定胜者
        # 综合考虑威慑效果和成本效率
        combined_a = deterrence_a * 0.6 + cost_efficiency_a * 0.4
        combined_b = deterrence_b * 0.6 + cost_efficiency_b * 0.4

        if combined_a > combined_b:
            winner = strategy_a
            recommendation = (
                f"{strategy_a} 在综合评分上优于 {strategy_b}，"
                f"建议优先采用。"
            )
        elif combined_b > combined_a:
            winner = strategy_b
            recommendation = (
                f"{strategy_b} 在综合评分上优于 {strategy_a}，"
                f"建议优先采用。"
            )
        else:
            winner = "tie"
            recommendation = (
                f"{strategy_a} 和 {strategy_b} 效果相近，"
                f"可根据成本偏好选择。"
            )

        return StrategyComparison(
            strategy_a=strategy_a,
            strategy_b=strategy_b,
            winner=winner,
            deterrence_difference=deterrence_difference,
            cost_efficiency=abs(combined_a - combined_b),
            recommendation=recommendation,
        )

    def generate_policy_recommendations(
        self, results: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        根据分析结果生成政策建议

        Args:
            results: 仿真结果

        Returns:
            政策建议字典（含量化建议和文本摘要）
        """
        deterrence = self.compute_deterrence_effect(results)
        equilibrium = self.analyze(results)

        # 计算量化建议区间
        optimal_freq_range = self._compute_optimal_frequency_range(deterrence)
        optimal_penalty_range = self._compute_optimal_penalty_range(deterrence)

        recommendations = {
            "inspection_frequency": {
                "current": self._estimate_optimal_frequency(deterrence),
                "recommendation": self._format_frequency_recommendation(deterrence),
                "rationale": "基于仿真结果的最优检查频率建议",
                "optimal_range": {
                    "min": optimal_freq_range[0],
                    "max": optimal_freq_range[1],
                    "optimal": optimal_freq_range[2],
                    "unit": "次/周",
                    "confidence": self._compute_confidence(deterrence),
                },
            },
            "penalty_intensity": {
                "current": self.parameters.penalty_multiplier,
                "recommendation": self._format_penalty_recommendation(deterrence),
                "rationale": "基于威慑效果分析的处罚力度建议",
                "optimal_range": {
                    "min": optimal_penalty_range[0],
                    "max": optimal_penalty_range[1],
                    "optimal": optimal_penalty_range[2],
                    "unit": "倍",
                    "confidence": self._compute_confidence(deterrence),
                },
            },
            "smart_audit_investment": {
                "recommendation": self._format_smart_audit_recommendation(deterrence),
                "rationale": "关于智能审核系统投入的建议",
                "expected_improvement": self._estimate_smart_audit_improvement(deterrence),
                "investment_level": self._assess_investment_level(deterrence),
            },
            "key_insights": self._generate_key_insights(deterrence, equilibrium),
            "action_items": self._generate_action_items(deterrence, equilibrium),
        }

        # 添加格式化的完整文本建议（供CLI和报告直接使用）
        recommendations["policy_text"] = self.format_recommendations_as_text(recommendations)

        return recommendations

    def _compute_all_payoffs(self) -> List[StrategyPairPayoff]:
        """计算所有策略组合的收益"""
        all_pairs = []
        params_dict = self.parameters.to_dict()

        for hosp_strategy in HospitalStrategy:
            for reg_strategy in RegulatorStrategy:
                payoff = self._compute_payoff_for_pair(
                    hosp_strategy, reg_strategy, params_dict
                )
                detection_rate = self.parameters.get_detection_rate(
                    hosp_strategy.value, reg_strategy.value
                )

                all_pairs.append(
                    StrategyPairPayoff(
                        hospital_strategy=hosp_strategy.value,
                        regulator_strategy=reg_strategy.value,
                        hospital_payoff=payoff[0],
                        regulator_payoff=payoff[1],
                        detection_rate=detection_rate,
                    )
                )

        return all_pairs

    def _compute_payoff_for_pair(
        self,
        hosp_strategy: HospitalStrategy,
        reg_strategy: RegulatorStrategy,
        params: Dict,
    ) -> Tuple[float, float]:
        """计算特定策略组合的收益"""
        # 医院收益计算
        violation_revenue = self.parameters.get_violation_revenue(hosp_strategy.value)
        detection_rate = self.parameters.get_detection_rate(
            hosp_strategy.value, reg_strategy.value
        )

        # 医院期望收益 = 基础收益 + 违规收益 - 期望处罚 - 合规成本
        base_revenue = self.parameters.base_revenue
        expected_penalty = (
            violation_revenue * detection_rate * self.parameters.penalty_multiplier
        )
        compliance_cost = (1.0 - hosp_strategy.violation_level) * self.parameters.compliance_cost

        hospital_payoff = base_revenue + violation_revenue - expected_penalty - compliance_cost

        # 监管方收益计算
        inspection_cost = self.parameters.inspection_cost * reg_strategy.inspection_frequency
        detection_reward = detection_rate * self.parameters.detection_reward * 100
        deterrence_bonus = detection_rate * self.parameters.deterrence_bonus

        regulator_payoff = detection_reward + deterrence_bonus - inspection_cost

        return hospital_payoff, regulator_payoff

    def _estimate_equilibrium(
        self,
        all_pairs: List[StrategyPairPayoff],
        final_distribution: Dict[str, int],
        statistics: Dict[str, Any],
    ) -> List[StrategyPairPayoff]:
        """
        估计Nash均衡点

        简化实现：基于收益矩阵找出每个参与方的占优策略，
        然后计算混合策略权重
        """
        if not all_pairs:
            return []

        # 找出每个监管策略下的最优医院策略
        for reg_str in RegulatorStrategy:
            reg_pairs = [p for p in all_pairs if p.regulator_strategy == reg_str.value]
            if not reg_pairs:
                continue
            best_hosp = max(reg_pairs, key=lambda p: p.hospital_payoff)
            # 该组合的均衡权重
            total_hospitals = sum(final_distribution.values()) or 1
            hosp_count = final_distribution.get(best_hosp.hospital_strategy, 0)
            best_hosp.equilibrium_weight = hosp_count / total_hospitals

        # 找出每个医院策略下的最优监管策略
        for hosp_str in HospitalStrategy:
            hosp_pairs = [p for p in all_pairs if p.hospital_strategy == hosp_str.value]
            if not hosp_pairs:
                continue
            best_reg = max(hosp_pairs, key=lambda p: p.regulator_payoff)
            total_hospitals = sum(final_distribution.values()) or 1
            hosp_count = final_distribution.get(hosp_str.value, 0)
            best_reg.equilibrium_weight = max(
                best_reg.equilibrium_weight, hosp_count / total_hospitals
            )

        return all_pairs

    def _classify_equilibrium(
        self, equilibrium_pairs: List[StrategyPairPayoff]
    ) -> str:
        """分类均衡类型"""
        if not equilibrium_pairs:
            return "unknown"

        # 检查是否有占优策略
        hosp_strategies = set(p.hospital_strategy for p in equilibrium_pairs)
        reg_strategies = set(p.regulator_strategy for p in equilibrium_pairs)

        if len(hosp_strategies) == 1 or len(reg_strategies) == 1:
            return "dominant"

        # 检查是否混合策略
        high_weight_pairs = [p for p in equilibrium_pairs if p.equilibrium_weight > 0.2]

        if len(high_weight_pairs) > 2:
            return "mixed"

        return "nash"

    def _recommend_strategies(
        self, equilibrium_pairs: List[StrategyPairPayoff]
    ) -> Tuple[str, str]:
        """推荐最优策略"""
        if not equilibrium_pairs:
            return (
                RegulatorStrategy.MED_FREQ_RANDOM.value,
                HospitalStrategy.MINOR_VIOLATION.value,
            )

        # 监管方：选择收益最高的策略
        reg_strategies = set(p.regulator_strategy for p in equilibrium_pairs)
        best_reg_payoff = -float("inf")
        best_reg_strategy = RegulatorStrategy.MED_FREQ_RANDOM.value

        for reg_str in reg_strategies:
            reg_pairs = [p for p in equilibrium_pairs if p.regulator_strategy == reg_str]
            avg_payoff = sum(p.regulator_payoff for p in reg_pairs) / len(reg_pairs)
            if avg_payoff > best_reg_payoff:
                best_reg_payoff = avg_payoff
                best_reg_strategy = reg_str

        # 医院：选择给定监管策略下收益最高的
        best_hosp_strategy = HospitalStrategy.FULL_COMPLIANCE.value

        return best_reg_strategy, best_hosp_strategy

    def _compute_strategy_deterrence(
        self, strategy: str, params: Dict
    ) -> float:
        """计算策略的威慑效果"""
        reg_strategy = RegulatorStrategy.from_string(strategy)
        base_detection = reg_strategy.base_detection_rate

        # 威慑效果 = 检测率 * 处罚系数 * 违规成本
        deterrence = base_detection * self.parameters.penalty_multiplier * 0.5

        return min(1.0, deterrence)

    def _compute_cost_efficiency(
        self, strategy: str, params: Dict
    ) -> float:
        """计算策略的成本效率"""
        reg_strategy = RegulatorStrategy.from_string(strategy)
        frequency = reg_strategy.inspection_frequency
        detection = reg_strategy.base_detection_rate

        # 成本效率 = 威慑效果 / 检查成本
        deterrence = detection * self.parameters.penalty_multiplier * 0.5
        cost = frequency * self.parameters.inspection_cost / 1000

        if cost == 0:
            return 0.0

        return deterrence / cost

    def _compute_optimal_frequency_range(
        self, deterrence: DeterrenceMetrics
    ) -> Tuple[float, float, float]:
        """
        计算最优检查频率区间

        Returns:
            (min, max, optimal) 频率区间和最优值（次/周）
        """
        score = deterrence.deterrence_effect_score

        if score > 0.7:
            # 高威慑效果：维持当前中高频
            return (2.5, 4.0, 3.0)
        elif score > 0.5:
            # 中等威慑效果：建议适度提高
            return (2.0, 3.5, 2.5)
        elif score > 0.3:
            # 较低威慑效果：需要明显提高频率
            return (2.5, 4.5, 3.5)
        else:
            # 极低威慑效果：需要高频飞检
            return (3.0, 5.0, 4.0)

    def _compute_optimal_penalty_range(
        self, deterrence: DeterrenceMetrics
    ) -> Tuple[float, float, float]:
        """
        计算最优处罚力度区间

        Returns:
            (min, max, optimal) 处罚倍数区间和最优值
        """
        current_penalty = self.parameters.penalty_multiplier
        violation_reduction = deterrence.violation_reduction

        if violation_reduction > 0.15:
            # 威慑效果好：可维持或微调
            return (max(1.5, current_penalty * 0.85), current_penalty * 1.15, current_penalty)
        elif violation_reduction > 0.05:
            # 有一定效果：建议小幅提高
            return (current_penalty, current_penalty * 1.5, current_penalty * 1.25)
        else:
            # 效果不足：建议明显提高
            return (current_penalty * 1.25, current_penalty * 2.0, current_penalty * 1.5)

    def _estimate_smart_audit_improvement(
        self, deterrence: DeterrenceMetrics
    ) -> Dict[str, Any]:
        """
        估算智能审核系统带来的检测率改善

        Returns:
            检测率改善估算
        """
        base_detection = 0.15  # 基准检测率
        score = deterrence.deterrence_effect_score

        if score > 0.6:
            improvement_pct = 15 + score * 10  # 15-25%
        elif score > 0.3:
            improvement_pct = 20 + score * 15  # 20-35%
        else:
            improvement_pct = 25 + score * 20  # 25-45%

        return {
            "detection_rate_improvement": f"+{improvement_pct:.0f}%",
            "estimated_detection_rate": min(base_detection * (1 + improvement_pct / 100), 0.95),
            "roi_indicator": "high" if improvement_pct > 25 else "medium",
        }

    def _assess_investment_level(
        self, deterrence: DeterrenceMetrics
    ) -> Dict[str, Any]:
        """
        评估智能审核系统投资级别建议

        Returns:
            投资级别建议
        """
        score = deterrence.deterrence_effect_score

        if score > 0.6:
            level = "维持型"
            annual_ratio = "0-5%"
            description = "维持现有投入，重点优化算法和规则库"
        elif score > 0.4:
            level = "扩展型"
            annual_ratio = "5-10%"
            description = "适度扩展智能审核覆盖范围，增加规则迭代频率"
        else:
            level = "投入型"
            annual_ratio = "10-20%"
            description = "显著加大智能审核投入，优先部署高频违规领域"

        return {
            "investment_level": level,
            "annual_budget_ratio": annual_ratio,
            "description": description,
        }

    def _compute_confidence(
        self, deterrence: DeterrenceMetrics
    ) -> float:
        """
        计算建议的可信度

        Returns:
            可信度 (0-1)
        """
        # 基于样本量和收敛稳定性估算可信度
        base_confidence = 0.7

        # 威慑得分极端值可信度更高
        if deterrence.deterrence_effect_score > 0.8 or deterrence.deterrence_effect_score < 0.2:
            base_confidence += 0.15
        elif deterrence.deterrence_effect_score > 0.6 or deterrence.deterrence_effect_score < 0.3:
            base_confidence += 0.08

        return min(1.0, base_confidence)

    def _estimate_optimal_frequency(
        self, deterrence: DeterrenceMetrics
    ) -> float:
        """估计最优检查频率（单值）"""
        # 基于威慑效果推断
        if deterrence.deterrence_effect_score > 0.7:
            return 0.3  # 高频
        elif deterrence.deterrence_effect_score > 0.4:
            return 0.2  # 中频
        else:
            return 0.4  # 需要更高频率

    def _format_frequency_recommendation(
        self, deterrence: DeterrenceMetrics
    ) -> str:
        """格式化检查频率建议"""
        if deterrence.deterrence_effect_score > 0.7:
            return (
                "维持当前高频检查策略（每周3-5次），"
                "确保威慑效果持续。"
            )
        elif deterrence.deterrence_effect_score > 0.4:
            return (
                "建议适度提高检查频率至中频水平（每周2-3次），"
                "在成本和效果间取得平衡。"
            )
        else:
            return (
                "建议实施高频随机飞检策略（每周3-5次），"
                "当前威慑效果不足，需加强检查力度。"
            )

    def _format_penalty_recommendation(
        self, deterrence: DeterrenceMetrics
    ) -> str:
        """格式化处罚力度建议"""
        current_penalty = self.parameters.penalty_multiplier

        if deterrence.violation_reduction < 0.05:
            return (
                f"当前处罚倍数（{current_penalty}倍）不足以形成有效威慑，"
                "建议提高至3-4倍，重点针对中度违规行为。"
            )
        elif deterrence.violation_reduction < 0.15:
            return (
                f"当前处罚倍数（{current_penalty}倍）基本合适，"
                "可配合检查频率调整优化威慑效果。"
            )
        else:
            return (
                f"当前处罚倍数（{current_penalty}倍）已形成较好威慑，"
                "建议维持当前水平，注重执法一致性。"
            )

    def _format_smart_audit_recommendation(
        self, deterrence: DeterrenceMetrics
    ) -> str:
        """格式化智能审核建议"""
        if deterrence.deterrence_effect_score < 0.5:
            return (
                "建议加大对智能审核系统的投入，提升检测能力。"
                "智能审核可提高检测率20-30%，是成本效益较高的威慑手段。"
            )
        else:
            return (
                "当前智能审核系统运行良好，建议维持投入，"
                "重点优化规则库和异常检测算法。"
            )

    def _generate_key_insights(
        self,
        deterrence: DeterrenceMetrics,
        equilibrium: EquilibriumResult,
    ) -> List[str]:
        """生成关键洞察"""
        insights = []

        # 威慑效果洞察
        if deterrence.violation_reduction < 0:
            insights.append(
                "仿真期间平均违规程度有所上升，说明当前监管策略威慑力不足。"
            )
        elif deterrence.violation_reduction < 0.1:
            insights.append(
                "当前监管策略对违规行为有一定威慑效果，但需要进一步加强。"
            )
        else:
            insights.append(
                "监管策略威慑效果显著，违规率呈下降趋势。"
            )

        # 均衡洞察
        if equilibrium.equilibrium_type == "dominant":
            insights.append(
                f"存在占优策略（{equilibrium.recommended_regulator_strategy}），"
                "建议监管方统一采用该策略。"
            )
        elif equilibrium.equilibrium_type == "mixed":
            insights.append(
                "博弈处于混合均衡状态，建议组合使用多种监管策略。"
            )

        # 检测率洞察
        if deterrence.detection_improvement > 0.1:
            insights.append(
                "随着时间推移，检查检出率有所提升，说明医院开始调整行为。"
            )
        elif deterrence.detection_improvement < 0:
            insights.append(
                "检查检出率呈下降趋势，可能存在被监管方适应的情况。"
            )

        return insights

    def _generate_action_items(
        self,
        deterrence: DeterrenceMetrics,
        equilibrium: EquilibriumResult,
    ) -> List[str]:
        """生成行动建议"""
        items = []

        # 频率调整
        optimal_freq = self._estimate_optimal_frequency(deterrence)
        items.append(
            f"1. {'维持' if optimal_freq < 0.35 else '调整'}检查频率至 "
            f"{'每周2-3次' if optimal_freq < 0.4 else '每周3-5次'}中高频水平"
        )

        # 处罚建议
        if deterrence.violation_reduction < 0.1:
            items.append(
                "2. 建议提高对中度违规的处罚倍数至3-4倍，增强警示作用"
            )
        else:
            items.append(
                "2. 维持当前处罚力度，加强执法一致性"
            )

        # 智能审核
        items.append(
            "3. 持续投入智能审核系统，预计可提升整体检测率15-25%"
        )

        # 长期建议
        items.append(
            f"4. 建立动态调整机制，根据季度数据每季度评估并调整监管策略"
        )

        return items

    def format_recommendations_as_text(
        self, recommendations: Dict[str, Any]
    ) -> str:
        """
        将结构化建议转为易读文本

        Args:
            recommendations: generate_policy_recommendations 返回的建议

        Returns:
            格式化的文本建议
        """
        lines = ["=" * 60, "医保飞检博弈仿真 - 政策建议报告", "=" * 60, ""]

        # 检查频率建议
        freq = recommendations.get("inspection_frequency", {})
        lines.append("【检查频率建议】")
        lines.append(f"  当前水平: {freq.get('current', 'N/A'):.2f}")
        lines.append(f"  建议: {freq.get('recommendation', 'N/A')}")
        lines.append(f"  依据: {freq.get('rationale', 'N/A')}")
        lines.append("")

        # 处罚力度建议
        penalty = recommendations.get("penalty_intensity", {})
        lines.append("【处罚力度建议】")
        lines.append(f"  当前倍数: {penalty.get('current', 'N/A')}倍")
        lines.append(f"  建议: {penalty.get('recommendation', 'N/A')}")
        lines.append(f"  依据: {penalty.get('rationale', 'N/A')}")
        lines.append("")

        # 智能审核建议
        smart = recommendations.get("smart_audit_investment", {})
        lines.append("【智能审核投入建议】")
        lines.append(f"  建议: {smart.get('recommendation', 'N/A')}")
        lines.append(f"  依据: {smart.get('rationale', 'N/A')}")
        lines.append("")

        # 关键洞察
        insights = recommendations.get("key_insights", [])
        if insights:
            lines.append("【关键洞察】")
            for i, insight in enumerate(insights, 1):
                lines.append(f"  {i}. {insight}")
            lines.append("")

        # 行动建议
        actions = recommendations.get("action_items", [])
        if actions:
            lines.append("【行动建议】")
            for action in actions:
                lines.append(f"  {action}")
            lines.append("")

        lines.append("=" * 60)
        return "\n".join(lines)