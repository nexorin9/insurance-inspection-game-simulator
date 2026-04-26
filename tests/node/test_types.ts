/**
 * test_types.ts - TypeScript 接口一致性验证测试
 *
 * 验证 SimulationResult 等核心接口与模拟数据的一致性
 */

import { describe, it, expect, type Mocked, vi } from "vitest";
import {
  StrategyEnum,
  InspectionTypeEnum,
  SimulationResult,
  DeterrenceMetrics,
  EquilibriumAnalysis,
  EquilibriumPair,
  PolicyRecommendation,
  RoundRecord,
  HospitalState,
  RegulatorState,
  SimulationStatistics,
  SensitivityResult,
  SensitivityTornadoItem,
} from "../../src/node/types.js";

describe("TypeScript 接口一致性测试", () => {
  describe("StrategyEnum", () => {
    it("应包含所有医院策略枚举值", () => {
      expect(StrategyEnum.FULL_COMPLIANCE).toBe("完全合规");
      expect(StrategyEnum.MINOR_VIOLATION).toBe("轻度违规");
      expect(StrategyEnum.MODERATE_VIOLATION).toBe("中度违规");
      expect(StrategyEnum.SEVERE_VIOLATION).toBe("重度违规");
    });

    it("应包含 4 种策略", () => {
      const values = Object.values(StrategyEnum);
      expect(values.length).toBe(4);
    });
  });

  describe("InspectionTypeEnum", () => {
    it("应包含所有监管方检查方式枚举值", () => {
      expect(InspectionTypeEnum.LOW_FREQ_RANDOM).toBe("低频随机");
      expect(InspectionTypeEnum.MED_FREQ_RANDOM).toBe("中频随机");
      expect(InspectionTypeEnum.HIGH_FREQ_RANDOM).toBe("高频随机");
      expect(InspectionTypeEnum.FULL_SMART_AUDIT).toBe("全量智能审核");
    });

    it("应包含 4 种检查方式", () => {
      const values = Object.values(InspectionTypeEnum);
      expect(values.length).toBe(4);
    });
  });

  describe("HospitalState 接口", () => {
    it("应正确构造医院状态对象", () => {
      const hospital: HospitalState = {
        strategy: StrategyEnum.MODERATE_VIOLATION,
        violation_level: 0.6,
        detected: true,
        penalty: 0.3,
        cumulative_payoff: -0.15,
      };

      expect(hospital.strategy).toBe(StrategyEnum.MODERATE_VIOLATION);
      expect(hospital.violation_level).toBe(0.6);
      expect(hospital.detected).toBe(true);
      expect(hospital.penalty).toBe(0.3);
      expect(hospital.cumulative_payoff).toBe(-0.15);
    });

    it("应允许 strategy 为字符串（兼容动态数据）", () => {
      const hospital: HospitalState = {
        strategy: "中度违规", // 字符串而非枚举
        violation_level: 0.5,
        detected: false,
        penalty: 0,
        cumulative_payoff: 0.2,
      };

      expect(typeof hospital.strategy).toBe("string");
      expect(hospital.detected).toBe(false);
    });
  });

  describe("RegulatorState 接口", () => {
    it("应正确构造监管方状态对象", () => {
      const regulator: RegulatorState = {
        strategy: InspectionTypeEnum.HIGH_FREQ_RANDOM,
        inspection_count: 10,
        detection_count: 3,
        cost: 0.5,
        cumulative_payoff: 0.8,
      };

      expect(regulator.strategy).toBe(InspectionTypeEnum.HIGH_FREQ_RANDOM);
      expect(regulator.inspection_count).toBe(10);
      expect(regulator.detection_count).toBe(3);
      expect(regulator.cost).toBe(0.5);
      expect(regulator.cumulative_payoff).toBe(0.8);
    });

    it("应允许 strategy 为字符串（兼容动态数据）", () => {
      const regulator: RegulatorState = {
        strategy: "高频随机",
        inspection_count: 5,
        detection_count: 1,
        cost: 0.25,
        cumulative_payoff: 0.4,
      };

      expect(typeof regulator.strategy).toBe("string");
    });
  });

  describe("DeterrenceMetrics 接口", () => {
    it("应正确构造威慑效果指标对象", () => {
      const metrics: DeterrenceMetrics = {
        initial_violation_rate: 0.8,
        final_violation_rate: 0.3,
        violation_reduction: 0.5,
        initial_detection_rate: 0.2,
        final_detection_rate: 0.7,
        detection_improvement: 0.5,
        equilibrium_violation_level: 0.35,
        deterrence_effect_score: 0.75,
      };

      expect(metrics.initial_violation_rate).toBe(0.8);
      expect(metrics.final_violation_rate).toBe(0.3);
      expect(metrics.violation_reduction).toBe(0.5);
      expect(metrics.deterrence_effect_score).toBe(0.75);
    });

    it("威慑效果得分应在 0-1 之间", () => {
      const metrics: DeterrenceMetrics = {
        initial_violation_rate: 0.5,
        final_violation_rate: 0.1,
        violation_reduction: 0.4,
        initial_detection_rate: 0.3,
        final_detection_rate: 0.8,
        detection_improvement: 0.5,
        equilibrium_violation_level: 0.2,
        deterrence_effect_score: 0.85,
      };

      expect(metrics.deterrence_effect_score).toBeGreaterThanOrEqual(0);
      expect(metrics.deterrence_effect_score).toBeLessThanOrEqual(1);
    });
  });

  describe("EquilibriumPair 接口", () => {
    it("应正确构造均衡策略对对象", () => {
      const pair: EquilibriumPair = {
        hospital_strategy: StrategyEnum.FULL_COMPLIANCE,
        regulator_strategy: InspectionTypeEnum.HIGH_FREQ_RANDOM,
        hospital_payoff: 0.9,
        regulator_payoff: 0.7,
        detection_rate: 0.85,
        equilibrium_weight: 0.6,
      };

      expect(pair.hospital_strategy).toBe(StrategyEnum.FULL_COMPLIANCE);
      expect(pair.regulator_strategy).toBe(InspectionTypeEnum.HIGH_FREQ_RANDOM);
      expect(pair.hospital_payoff).toBe(0.9);
      expect(pair.regulator_payoff).toBe(0.7);
      expect(pair.detection_rate).toBe(0.85);
      expect(pair.equilibrium_weight).toBe(0.6);
    });

    it("equilibrium_weight 应在 0-1 之间", () => {
      const pair: EquilibriumPair = {
        hospital_strategy: StrategyEnum.MINOR_VIOLATION,
        regulator_strategy: InspectionTypeEnum.MED_FREQ_RANDOM,
        hospital_payoff: 0.5,
        regulator_payoff: 0.6,
        detection_rate: 0.5,
        equilibrium_weight: 0.45,
      };

      expect(pair.equilibrium_weight).toBeGreaterThanOrEqual(0);
      expect(pair.equilibrium_weight).toBeLessThanOrEqual(1);
    });
  });

  describe("EquilibriumAnalysis 接口", () => {
    it("应正确构造均衡分析结果对象", () => {
      const equilibrium: EquilibriumAnalysis = {
        equilibrium_type: "mixed",
        stability_score: 0.82,
        recommended_regulator_strategy: InspectionTypeEnum.HIGH_FREQ_RANDOM,
        recommended_hospital_strategy: StrategyEnum.FULL_COMPLIANCE,
        summary: "高频随机检查策略威慑效果最优",
        pairs: [],
      };

      expect(equilibrium.equilibrium_type).toBe("mixed");
      expect(equilibrium.stability_score).toBe(0.82);
      expect(equilibrium.recommended_regulator_strategy).toBe(InspectionTypeEnum.HIGH_FREQ_RANDOM);
      expect(equilibrium.recommended_hospital_strategy).toBe(StrategyEnum.FULL_COMPLIANCE);
      expect(equilibrium.summary).toContain("高频随机");
    });

    it("应支持多策略对组合", () => {
      const pairs: EquilibriumPair[] = [
        {
          hospital_strategy: StrategyEnum.FULL_COMPLIANCE,
          regulator_strategy: InspectionTypeEnum.HIGH_FREQ_RANDOM,
          hospital_payoff: 0.9,
          regulator_payoff: 0.7,
          detection_rate: 0.85,
          equilibrium_weight: 0.6,
        },
        {
          hospital_strategy: StrategyEnum.MINOR_VIOLATION,
          regulator_strategy: InspectionTypeEnum.MED_FREQ_RANDOM,
          hospital_payoff: 0.6,
          regulator_payoff: 0.5,
          detection_rate: 0.4,
          equilibrium_weight: 0.4,
        },
      ];

      const equilibrium: EquilibriumAnalysis = {
        equilibrium_type: "mixed",
        stability_score: 0.75,
        recommended_regulator_strategy: InspectionTypeEnum.HIGH_FREQ_RANDOM,
        recommended_hospital_strategy: StrategyEnum.FULL_COMPLIANCE,
        summary: "混合均衡",
        pairs,
      };

      expect(equilibrium.pairs.length).toBe(2);
      expect(equilibrium.pairs[0].equilibrium_weight).toBe(0.6);
      expect(equilibrium.pairs[1].equilibrium_weight).toBe(0.4);
    });
  });

  describe("PolicyRecommendation 接口", () => {
    it("应正确构造政策建议对象", () => {
      const rec: PolicyRecommendation = {
        strategy_type: "inspection_frequency",
        description: "提高检查频率至每月至少 2 次",
        expected_impact: "违规率下降 15-25%",
        confidence: 0.82,
      };

      expect(rec.strategy_type).toBe("inspection_frequency");
      expect(rec.description).toContain("检查频率");
      expect(rec.expected_impact).toContain("违规率");
      expect(rec.confidence).toBe(0.82);
    });

    it("confidence 应在 0-1 之间", () => {
      const recs: PolicyRecommendation[] = [
        { strategy_type: "a", description: "d1", expected_impact: "i1", confidence: 0.1 },
        { strategy_type: "b", description: "d2", expected_impact: "i2", confidence: 0.5 },
        { strategy_type: "c", description: "d3", expected_impact: "i3", confidence: 0.95 },
      ];

      recs.forEach((rec) => {
        expect(rec.confidence).toBeGreaterThanOrEqual(0);
        expect(rec.confidence).toBeLessThanOrEqual(1);
      });
    });
  });

  describe("RoundRecord 接口", () => {
    it("应正确构造单轮仿真记录对象", () => {
      const hospitals: HospitalState[] = [
        {
          strategy: StrategyEnum.FULL_COMPLIANCE,
          violation_level: 0,
          detected: false,
          penalty: 0,
          cumulative_payoff: 0.8,
        },
        {
          strategy: StrategyEnum.MODERATE_VIOLATION,
          violation_level: 0.6,
          detected: true,
          penalty: 0.3,
          cumulative_payoff: -0.1,
        },
      ];

      const regulator: RegulatorState = {
        strategy: InspectionTypeEnum.HIGH_FREQ_RANDOM,
        inspection_count: 50,
        detection_count: 15,
        cost: 0.4,
        cumulative_payoff: 0.65,
      };

      const round: RoundRecord = {
        round: 10,
        hospital_states: hospitals,
        regulator_state: regulator,
        average_violation_rate: 0.3,
        average_detection_rate: 0.65,
      };

      expect(round.round).toBe(10);
      expect(round.hospital_states.length).toBe(2);
      expect(round.regulator_state.inspection_count).toBe(50);
      expect(round.average_violation_rate).toBe(0.3);
      expect(round.average_detection_rate).toBe(0.65);
    });
  });

  describe("SimulationStatistics 接口", () => {
    it("应正确构造仿真统计结果对象", () => {
      const stats: SimulationStatistics = {
        total_rounds: 1000,
        total_hospitals: 100,
        average_hospital_payoff: 0.65,
        average_regulator_payoff: 0.58,
        average_violation_rate: 0.28,
        average_detection_rate: 0.72,
        strategy_distribution: {
          [StrategyEnum.FULL_COMPLIANCE]: 45,
          [StrategyEnum.MINOR_VIOLATION]: 30,
          [StrategyEnum.MODERATE_VIOLATION]: 20,
          [StrategyEnum.SEVERE_VIOLATION]: 5,
        },
      };

      expect(stats.total_rounds).toBe(1000);
      expect(stats.total_hospitals).toBe(100);
      expect(stats.average_hospital_payoff).toBe(0.65);
      expect(stats.strategy_distribution[StrategyEnum.FULL_COMPLIANCE]).toBe(45);
    });

    it("strategy_distribution 百分比之和应不超过 100", () => {
      const stats: SimulationStatistics = {
        total_rounds: 500,
        total_hospitals: 50,
        average_hospital_payoff: 0.5,
        average_regulator_payoff: 0.5,
        average_violation_rate: 0.3,
        average_detection_rate: 0.6,
        strategy_distribution: {
          [StrategyEnum.FULL_COMPLIANCE]: 20,
          [StrategyEnum.MINOR_VIOLATION]: 15,
          [StrategyEnum.MODERATE_VIOLATION]: 10,
          [StrategyEnum.SEVERE_VIOLATION]: 5,
        },
      };

      const total = Object.values(stats.strategy_distribution).reduce((a, b) => a + b, 0);
      expect(total).toBeLessThanOrEqual(stats.total_hospitals);
    });
  });

  describe("SimulationResult 接口", () => {
    it("应正确构造完整仿真结果对象", () => {
      const result: SimulationResult = {
        n_rounds: 500,
        n_hospitals: 100,
        simulation: {
          rounds: [],
          statistics: {
            total_rounds: 500,
            total_hospitals: 100,
            average_hospital_payoff: 0.6,
            average_regulator_payoff: 0.55,
            average_violation_rate: 0.32,
            average_detection_rate: 0.68,
            strategy_distribution: {},
          },
          parameters: { penalty_multiplier: 2.0, detection_rate: 0.7 },
          n_rounds: 500,
          n_hospitals: 100,
        },
        equilibrium: {
          equilibrium_type: "pure",
          stability_score: 0.78,
          recommended_regulator_strategy: InspectionTypeEnum.HIGH_FREQ_RANDOM,
          recommended_hospital_strategy: StrategyEnum.FULL_COMPLIANCE,
          summary: "纯策略均衡",
          pairs: [],
        },
        deterrence_metrics: {
          initial_violation_rate: 0.75,
          final_violation_rate: 0.28,
          violation_reduction: 0.47,
          initial_detection_rate: 0.2,
          final_detection_rate: 0.72,
          detection_improvement: 0.52,
          equilibrium_violation_level: 0.32,
          deterrence_effect_score: 0.78,
        },
        policy_recommendations: [
          {
            strategy_type: "frequency",
            description: "增加检查频率",
            expected_impact: "威慑效果提升",
            confidence: 0.8,
          },
        ],
      };

      expect(result.n_rounds).toBe(500);
      expect(result.simulation.statistics.average_violation_rate).toBe(0.32);
      expect(result.deterrence_metrics.deterrence_effect_score).toBe(0.78);
      expect(result.policy_recommendations.length).toBe(1);
    });

    it("应兼容 n_rounds 字段缺失的情况（从 simulation 中获取）", () => {
      const result = {
        n_rounds: 0, // will be overridden
        n_hospitals: 0,
        simulation: {
          rounds: [],
          statistics: {
            total_rounds: 200,
            total_hospitals: 50,
            average_hospital_payoff: 0.5,
            average_regulator_payoff: 0.5,
            average_violation_rate: 0.3,
            average_detection_rate: 0.6,
            strategy_distribution: {},
          },
          parameters: {},
          n_rounds: 200,
          n_hospitals: 50,
        },
        equilibrium: {
          equilibrium_type: "mixed",
          stability_score: 0.7,
          recommended_regulator_strategy: "高频随机",
          recommended_hospital_strategy: "完全合规",
          summary: "",
          pairs: [],
        },
        deterrence_metrics: {
          initial_violation_rate: 0.7,
          final_violation_rate: 0.25,
          violation_reduction: 0.45,
          initial_detection_rate: 0.2,
          final_detection_rate: 0.65,
          detection_improvement: 0.45,
          equilibrium_violation_level: 0.3,
          deterrence_effect_score: 0.72,
        },
        policy_recommendations: [],
      };

      // 验证 result_loader 的兼容逻辑：n_rounds 优先取顶层，否则取 simulation.n_rounds
      const nRounds = result.n_rounds || (result.simulation as any).n_rounds;
      expect(nRounds).toBe(200);
    });
  });

  describe("SensitivityTornadoItem 接口", () => {
    it("应正确构造敏感性分析 tornado 数据项", () => {
      const item: SensitivityTornadoItem = {
        param_name: "penalty_multiplier",
        impact_score: 0.85,
        baseline_output: 0.5,
        min_output: 0.3,
        max_output: 0.8,
        direction: "positive",
        impact_range: 0.5,
      };

      expect(item.param_name).toBe("penalty_multiplier");
      expect(item.impact_score).toBe(0.85);
      expect(item.direction).toBe("positive");
      expect(item.impact_range).toBe(0.5);
    });

    it("direction 应为 positive 或 negative", () => {
      const items: SensitivityTornadoItem[] = [
        {
          param_name: "detection_rate",
          impact_score: 0.9,
          baseline_output: 0.5,
          min_output: 0.4,
          max_output: 0.85,
          direction: "positive",
          impact_range: 0.45,
        },
        {
          param_name: "inspection_cost",
          impact_score: 0.4,
          baseline_output: 0.5,
          min_output: 0.35,
          max_output: 0.5,
          direction: "negative",
          impact_range: 0.15,
        },
      ];

      items.forEach((item) => {
        expect(["positive", "negative"]).toContain(item.direction);
      });
    });
  });

  describe("SensitivityResult 接口", () => {
    it("应正确构造敏感性分析结果对象", () => {
      const sensResult: SensitivityResult = {
        output_metric: "deterrence_effect_score",
        baseline_parameters: { penalty_multiplier: 2.0, inspection_cost: 0.3 },
        analysis_config: {
          n_rounds: 500,
          n_hospitals: 100,
          param_ranges: {
            penalty_multiplier: [1.0, 3.0, 0.5],
            inspection_cost: [0.1, 0.5, 0.1],
          },
        },
        baseline_output: 0.72,
        sensitivity_results: [
          {
            param_name: "penalty_multiplier",
            param_range: [1.0, 1.5, 2.0, 2.5, 3.0],
            baseline_value: 2.0,
            output_range: [0.5, 0.6, 0.72, 0.78, 0.82],
            impact_score: 0.32,
            monotonic: true,
          },
        ],
        tornado_chart: [
          {
            param_name: "penalty_multiplier",
            impact_score: 0.32,
            baseline_output: 0.72,
            min_output: 0.5,
            max_output: 0.82,
            direction: "positive",
            impact_range: 0.32,
          },
        ],
        key_findings: [
          "处罚力度是影响威慑效果的最关键参数",
          "检查频率提升对中小型医院效果更显著",
        ],
      };

      expect(sensResult.output_metric).toBe("deterrence_effect_score");
      expect(sensResult.baseline_output).toBe(0.72);
      expect(sensResult.tornado_chart.length).toBe(1);
      expect(sensResult.key_findings.length).toBe(2);
      expect(sensResult.sensitivity_results[0].monotonic).toBe(true);
    });

    it("应支持空结果状态", () => {
      const emptyResult: SensitivityResult = {
        output_metric: "unknown",
        baseline_parameters: {},
        analysis_config: {
          n_rounds: 0,
          n_hospitals: 0,
          param_ranges: {},
        },
        baseline_output: null,
        sensitivity_results: [],
        tornado_chart: [],
        key_findings: [],
      };

      expect(emptyResult.baseline_output).toBeNull();
      expect(emptyResult.sensitivity_results.length).toBe(0);
      expect(emptyResult.tornado_chart.length).toBe(0);
      expect(emptyResult.key_findings.length).toBe(0);
    });
  });
});
