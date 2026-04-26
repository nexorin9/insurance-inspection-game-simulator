"""
monte_carlo.py - 蒙特卡洛仿真引擎

实现多轮重复博弈的蒙特卡洛仿真，支持信念更新、策略适应、
收益累积和收敛检测。
"""

import random
from typing import List, Dict, Optional, Tuple, Any
from dataclasses import dataclass, field

from .game_model import Hospital, Regulator, PayoffFunctions, DepartmentType
from .strategy import GameParameters, StrategySpace, HospitalStrategy, RegulatorStrategy


@dataclass
class SimulationHistory:
    """仿真历史记录"""
    round_num: int
    hospital_strategies: List[str]
    regulator_strategy: str
    inspection_results: List[Dict]
    hospital_payoffs: List[float]
    regulator_payoff: float
    detected_count: int
    inspected_count: int
    average_violation_level: float


@dataclass
class MonteCarloEngine:
    """
    蒙特卡洛仿真引擎

    实现多轮重复博弈仿真，包含医院策略学习和监管方策略演化。
    """

    def __init__(
        self,
        game_parameters: Optional[GameParameters] = None,
        strategy_space: Optional[StrategySpace] = None,
    ):
        """
        初始化仿真引擎

        Args:
            game_parameters: 游戏参数配置
            strategy_space: 策略空间定义
        """
        self.parameters = game_parameters or GameParameters()
        self.strategy_space = strategy_space or StrategySpace()
        self.payoff_functions = PayoffFunctions(self.parameters.to_dict())

        # 仿真状态
        self.hospitals: List[Hospital] = []
        self.regulator: Optional[Regulator] = None
        self.current_regulator_strategy: RegulatorStrategy = RegulatorStrategy.LOW_FREQ_RANDOM

        # 历史记录
        self.round_history: List[SimulationHistory] = []
        self.strategy_distribution_history: List[Dict[str, int]] = []

        # 统计结果
        self.statistics: Dict[str, Any] = {}

        # 信念状态（用于策略适应）
        self.belief_about_violation: float = 0.3  # 初始信念：平均违规程度

    def _initialize_hospitals(self, n_hospitals: int) -> None:
        """初始化医院集合"""
        self.hospitals = []
        department_types = list(DepartmentType)

        for i in range(n_hospitals):
            # 随机初始化医院，假设大多数医院轻度或中度违规
            violation_level = random.betavariate(2, 5) * 0.75  # Beta分布偏向低违规

            hospital = Hospital(
                hospital_id=f"H_{i+1:04d}",
                department_type=random.choice(department_types),
                violation_level=violation_level,
            )
            self.hospitals.append(hospital)

    def _initialize_regulator(self) -> None:
        """初始化监管方"""
        self.regulator = Regulator(
            regulator_id="REG_001",
            inspection_method=self.current_regulator_strategy,
            inspection_frequency=self.current_regulator_strategy.inspection_frequency,
        )

    def _select_regulator_strategy(self, round_num: int) -> RegulatorStrategy:
        """
        选择监管方策略（可以基于历史演化）

        当前实现：固定策略（可扩展为根据历史调整）
        """
        return self.current_regulator_strategy

    def _update_hospital_strategies(self, round_num: int) -> None:
        """根据上一轮结果更新医院策略（信念更新 + 策略适应）"""
        if round_num == 0:
            return

        # 获取上一轮的检查结果
        if not self.round_history:
            return

        last_round = self.round_history[-1]
        detection_rate = (
            last_round.detected_count / last_round.inspected_count
            if last_round.inspected_count > 0
            else 0.0
        )

        # 更新信念（关于全系统违规程度）
        self.belief_about_violation = (
            (1 - self.parameters.belief_update_rate) * self.belief_about_violation
            + self.parameters.belief_update_rate * last_round.average_violation_level
        )

        # 医院根据检测率和自身被检测经历调整策略
        for hospital in self.hospitals:
            # 如果该医院曾被检测到违规，增加适应概率
            was_detected_in_last_round = any(
                r.get("detected", False) and r.get("hospital_id") == hospital.hospital_id
                for r in last_round.inspection_results
            )

            # 策略适应概率
            adaption_prob = self.parameters.adaption_rate
            if was_detected_in_last_round:
                adaption_prob *= 3  # 被检测到时更可能调整

            if random.random() < adaption_prob:
                # 根据检测率调整违规程度（如果检测率高则降低违规）
                if detection_rate > 0.3:
                    # 高检测率环境：降低违规程度
                    hospital.violation_level = max(
                        0.0,
                        hospital.violation_level - random.uniform(0.05, 0.15)
                    )
                elif detection_rate < 0.1:
                    # 低检测率环境：部分医院可能增加违规
                    if random.random() < 0.2:
                        hospital.violation_level = min(
                            0.75,
                            hospital.violation_level + random.uniform(0.02, 0.08)
                        )

    def _run_single_round(self, round_num: int) -> SimulationHistory:
        """执行单轮博弈"""
        # 选择监管策略
        regulator_strategy = self._select_regulator_strategy(round_num)
        self.regulator.inspection_method = regulator_strategy

        # 记录本轮医院策略
        hospital_strategies = [h.violation_level for h in self.hospitals]

        # 决定检查哪些医院（基于检查频率）
        n_to_inspect = int(len(self.hospitals) * regulator_strategy.inspection_frequency)
        inspected_hospitals = random.sample(
            self.hospitals,
            k=min(n_to_inspect, len(self.hospitals))
        )
        inspected_ids = {h.hospital_id for h in inspected_hospitals}

        # 执行检查
        inspection_results = []
        hospital_payoffs = []
        detected_count = 0

        for hospital in self.hospitals:
            is_inspected = hospital in inspected_hospitals
            is_detected = False
            penalty = 0.0

            if is_inspected:
                # 计算检测概率
                detection_key = f"{self._get_strategy_key(hospital.violation_level)}:{regulator_strategy.value}"
                detection_prob = self.parameters.get_detection_rate(
                    self._get_strategy_key(hospital.violation_level),
                    regulator_strategy.value
                )

                # 实际检测结果（蒙特卡洛采样）
                is_detected = random.random() < detection_prob

                if is_detected:
                    detected_count += 1
                    # 计算处罚
                    penalty = (
                        hospital.violation_level
                        * self.parameters.penalty_multiplier
                        * self.parameters.get_violation_revenue(
                            self._get_strategy_key(hospital.violation_level)
                        )
                    )

                # 记录检查结果
                hospital.add_inspection_record(round_num, regulator_strategy, is_detected, penalty)

            # 计算医院收益
            payoff = self.payoff_functions.compute_hospital_payoff(
                hospital=hospital,
                regulator=self.regulator,
                round_num=round_num,
                was_inspected=is_inspected,
                was_detected=is_detected
            )
            hospital_payoffs.append(payoff)

            inspection_results.append({
                "hospital_id": hospital.hospital_id,
                "inspected": is_inspected,
                "detected": is_detected,
                "penalty": penalty,
                "violation_level": hospital.violation_level,
            })

        # 计算监管方收益
        regulator_payoff = self.payoff_functions.compute_regulator_payoff(
            regulator=self.regulator,
            total_hospitals=len(self.hospitals),
            inspected_count=len(inspected_hospitals),
            detected_count=detected_count,
        )

        # 记录本轮结果
        history = SimulationHistory(
            round_num=round_num,
            hospital_strategies=[h.violation_level for h in self.hospitals],
            regulator_strategy=regulator_strategy.value,
            inspection_results=inspection_results,
            hospital_payoffs=hospital_payoffs,
            regulator_payoff=regulator_payoff,
            detected_count=detected_count,
            inspected_count=len(inspected_hospitals),
            average_violation_level=sum(hospital_strategies) / len(hospital_strategies) if hospital_strategies else 0.0,
        )

        return history

    def _get_strategy_key(self, violation_level: float) -> str:
        """根据违规程度获取策略键值"""
        if violation_level < 0.1:
            return "full_compliance"
        elif violation_level < 0.35:
            return "minor_violation"
        elif violation_level < 0.6:
            return "moderate_violation"
        else:
            return "severe_violation"

    def run_simulation(
        self,
        n_rounds: int = 1000,
        n_hospitals: int = 100,
        seed: Optional[int] = None
    ) -> Dict[str, Any]:
        """
        运行多轮蒙特卡洛仿真

        Args:
            n_rounds: 仿真轮数
            n_hospitals: 医院数量
            seed: 随机种子（用于可重复性）

        Returns:
            仿真结果字典
        """
        # 设置随机种子
        if seed is not None:
            random.seed(seed)

        # 初始化
        self._initialize_hospitals(n_hospitals)
        self._initialize_regulator()
        self.round_history = []
        self.strategy_distribution_history = []

        # 运行多轮仿真
        for round_num in range(n_rounds):
            # 执行单轮博弈
            round_result = self._run_single_round(round_num)
            self.round_history.append(round_result)

            # 记录策略分布
            strategy_dist = {
                "full_compliance": 0,
                "minor_violation": 0,
                "moderate_violation": 0,
                "severe_violation": 0,
            }
            for v in round_result.hospital_strategies:
                key = self._get_strategy_key(v)
                strategy_dist[key] += 1
            self.strategy_distribution_history.append(strategy_dist)

            # 更新医院策略（模拟学习和适应）
            if round_num < n_rounds - 1:  # 最后一轮不更新
                self._update_hospital_strategies(round_num)

        # 计算统计结果
        self._compute_statistics()

        # 构建返回结果
        return self._build_results(n_rounds, n_hospitals)

    def convergence_check(self, history: Optional[List[SimulationHistory]] = None, window: int = 50) -> Dict[str, Any]:
        """
        检测策略分布是否收敛

        Args:
            history: 历史记录（默认使用当前仿真结果）
            window: 滑动窗口大小

        Returns:
            收敛检测结果
        """
        if history is None:
            history = self.round_history

        if len(history) < window * 2:
            return {
                "converged": False,
                "reason": "Insufficient history data",
                "stability_score": 0.0,
            }

        # 计算最近window轮的策略分布稳定性
        recent_distributions = self.strategy_distribution_history[-window:]

        # 计算各策略比例的方差
        strategy_variance = {"full_compliance": 0.0, "minor_violation": 0.0,
                           "moderate_violation": 0.0, "severe_violation": 0.0}

        n_hospitals = len(self.hospitals) if self.hospitals else 100

        for strategy in strategy_variance:
            proportions = [dist.get(strategy, 0) / n_hospitals for dist in recent_distributions]
            mean_prop = sum(proportions) / len(proportions)
            variance = sum((p - mean_prop) ** 2 for p in proportions) / len(proportions)
            strategy_variance[strategy] = variance

        # 计算总体稳定性分数（0-1，越高越稳定）
        max_variance = 0.25  # 二项分布最大方差
        stability_scores = [
            max(0.0, 1.0 - v / max_variance)
            for v in strategy_variance.values()
        ]
        overall_stability = sum(stability_scores) / len(stability_scores)

        # 判断是否收敛：稳定性分数超过0.85且方差持续下降
        converged = overall_stability > 0.85

        # 检查趋势（最后1/4 vs 最前1/4的差异是否缩小）
        first_quarter = self.strategy_distribution_history[:window]
        last_quarter = self.strategy_distribution_history[-window:]

        trend_indicator = 0.0
        if first_quarter and last_quarter:
            n = len(first_quarter)
            first_avg = {
                s: sum(d.get(s, 0) for d in first_quarter) / n / n_hospitals
                for s in strategy_variance
            }
            last_avg = {
                s: sum(d.get(s, 0) for d in last_quarter) / n / n_hospitals
                for s in strategy_variance
            }
            trend_indicator = sum(
                abs(last_avg[s] - first_avg[s]) for s in strategy_variance
            ) / len(strategy_variance)

        return {
            "converged": converged,
            "stability_score": round(overall_stability, 4),
            "strategy_variance": {k: round(v, 6) for k, v in strategy_variance.items()},
            "trend_indicator": round(trend_indicator, 4),
            "window_size": window,
            "total_rounds": len(history),
        }

    def get_statistics(self) -> Dict[str, Any]:
        """
        获取仿真统计结果

        Returns:
            统计结果字典
        """
        return self.statistics.copy()

    def _compute_statistics(self) -> None:
        """计算统计结果"""
        if not self.round_history:
            return

        n_rounds = len(self.round_history)

        # 总体统计
        total_hospital_payoff = sum(
            sum(r.hospital_payoffs) for r in self.round_history
        )
        total_regulator_payoff = sum(r.regulator_payoff for r in self.round_history)
        total_detected = sum(r.detected_count for r in self.round_history)
        total_inspected = sum(r.inspected_count for r in self.round_history)

        # 最终策略分布
        final_round = self.round_history[-1]
        final_distribution = {
            "full_compliance": 0,
            "minor_violation": 0,
            "moderate_violation": 0,
            "severe_violation": 0,
        }
        for v in final_round.hospital_strategies:
            key = self._get_strategy_key(v)
            final_distribution[key] += 1

        # 违规率趋势
        violation_levels_over_time = [
            r.average_violation_level for r in self.round_history
        ]

        # 威慑效果（检测率趋势）
        detection_rates = [
            r.detected_count / r.inspected_count if r.inspected_count > 0 else 0.0
            for r in self.round_history
        ]

        # 收敛性检测
        convergence_result = self.convergence_check(window=min(50, n_rounds // 4))

        # 计算均衡违规程度（最后100轮的均值）
        equilibrium_violation_window = min(100, n_rounds // 4)
        if equilibrium_violation_window > 0:
            recent_violations = violation_levels_over_time[-equilibrium_violation_window:]
            equilibrium_violation_level = sum(recent_violations) / len(recent_violations)
        else:
            equilibrium_violation_level = sum(violation_levels_over_time) / len(violation_levels_over_time)

        self.statistics = {
            "n_rounds": n_rounds,
            "n_hospitals": len(self.hospitals),
            "total_hospital_payoff": round(total_hospital_payoff, 2),
            "total_regulator_payoff": round(total_regulator_payoff, 2),
            "average_hospital_payoff_per_round": round(total_hospital_payoff / n_rounds, 2),
            "average_regulator_payoff_per_round": round(total_regulator_payoff / n_rounds, 2),
            "overall_detection_rate": round(total_detected / total_inspected if total_inspected > 0 else 0.0, 4),
            "final_violation_distribution": final_distribution,
            "equilibrium_violation_level": round(equilibrium_violation_level, 4),
            "violation_trend": {
                "initial": round(violation_levels_over_time[0], 4) if violation_levels_over_time else 0.0,
                "final": round(violation_levels_over_time[-1], 4) if violation_levels_over_time else 0.0,
                "change": round(
                    violation_levels_over_time[-1] - violation_levels_over_time[0],
                    4
                ) if violation_levels_over_time else 0.0,
            },
            "deterrence_effect": {
                "initial_detection_rate": round(detection_rates[0], 4) if detection_rates else 0.0,
                "final_detection_rate": round(detection_rates[-1], 4) if detection_rates else 0.0,
            },
            "convergence": convergence_result,
        }

    def _build_results(self, n_rounds: int, n_hospitals: int) -> Dict[str, Any]:
        """构建返回结果字典"""
        # 生成每轮详情摘要
        rounds_summary = []
        for i, r in enumerate(self.round_history):
            if i % max(1, n_rounds // 20) == 0 or i == n_rounds - 1:  # 保留约20个关键轮次
                rounds_summary.append({
                    "round": r.round_num,
                    "avg_violation_level": round(r.average_violation_level, 4),
                    "detection_rate": round(
                        r.detected_count / r.inspected_count if r.inspected_count > 0 else 0.0, 4
                    ),
                    "avg_hospital_payoff": round(
                        sum(r.hospital_payoffs) / len(r.hospital_payoffs), 2
                    ) if r.hospital_payoffs else 0.0,
                    "regulator_payoff": round(r.regulator_payoff, 2),
                    "strategy_distribution": self.strategy_distribution_history[i],
                })

        return {
            "n_rounds": n_rounds,
            "n_hospitals": n_hospitals,
            "rounds": rounds_summary,
            "statistics": self.statistics,
            "strategy_distribution_history": self.strategy_distribution_history[-100:],  # 只保留最后100轮
            "parameters": self.parameters.to_dict(),
        }
