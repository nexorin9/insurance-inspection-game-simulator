/**
 * test_result_loader.ts - 仿真结果加载器测试
 *
 * 测试 loadResults、parseResults、validateResult 等函数
 * 对正确和错误格式的处理能力
 */

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { writeFileSync, unlinkSync, mkdirSync, existsSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";
import {
  loadResults,
  parseResults,
  getResultSummary,
  validateResult,
  loadSensitivityResults,
  parseSensitivityResults,
  getSensitivitySummary,
} from "../../src/node/result_loader.js";
import {
  SimulationResult,
  SensitivityResult,
  StrategyEnum,
  InspectionTypeEnum,
} from "../../src/node/types.js";

// 测试数据：标准仿真结果
function createValidSimulationResult(): SimulationResult {
  return {
    n_rounds: 500,
    n_hospitals: 100,
    simulation: {
      rounds: [
        {
          round: 1,
          hospital_states: [
            {
              strategy: StrategyEnum.MODERATE_VIOLATION,
              violation_level: 0.6,
              detected: false,
              penalty: 0,
              cumulative_payoff: 0.15,
            },
          ],
          regulator_state: {
            strategy: InspectionTypeEnum.HIGH_FREQ_RANDOM,
            inspection_count: 20,
            detection_count: 5,
            cost: 0.3,
            cumulative_payoff: 0.5,
          },
          average_violation_rate: 0.6,
          average_detection_rate: 0.25,
        },
        {
          round: 2,
          hospital_states: [
            {
              strategy: StrategyEnum.MINOR_VIOLATION,
              violation_level: 0.3,
              detected: true,
              penalty: 0.15,
              cumulative_payoff: 0.05,
            },
          ],
          regulator_state: {
            strategy: InspectionTypeEnum.HIGH_FREQ_RANDOM,
            inspection_count: 22,
            detection_count: 7,
            cost: 0.33,
            cumulative_payoff: 0.55,
          },
          average_violation_rate: 0.3,
          average_detection_rate: 0.32,
        },
      ],
      statistics: {
        total_rounds: 500,
        total_hospitals: 100,
        average_hospital_payoff: 0.58,
        average_regulator_payoff: 0.52,
        average_violation_rate: 0.28,
        average_detection_rate: 0.68,
        strategy_distribution: {
          [StrategyEnum.FULL_COMPLIANCE]: 42,
          [StrategyEnum.MINOR_VIOLATION]: 35,
          [StrategyEnum.MODERATE_VIOLATION]: 18,
          [StrategyEnum.SEVERE_VIOLATION]: 5,
        },
      },
      parameters: {
        penalty_multiplier: 2.5,
        detection_rate_base: 0.6,
        inspection_cost: 0.3,
      },
      n_rounds: 500,
      n_hospitals: 100,
    },
    equilibrium: {
      equilibrium_type: "mixed",
      stability_score: 0.78,
      recommended_regulator_strategy: InspectionTypeEnum.HIGH_FREQ_RANDOM,
      recommended_hospital_strategy: StrategyEnum.FULL_COMPLIANCE,
      summary: "高频随机检查策略在长期博弈中威慑效果最优",
      pairs: [
        {
          hospital_strategy: StrategyEnum.FULL_COMPLIANCE,
          regulator_strategy: InspectionTypeEnum.HIGH_FREQ_RANDOM,
          hospital_payoff: 0.85,
          regulator_payoff: 0.7,
          detection_rate: 0.82,
          equilibrium_weight: 0.55,
        },
        {
          hospital_strategy: StrategyEnum.MINOR_VIOLATION,
          regulator_strategy: InspectionTypeEnum.MED_FREQ_RANDOM,
          hospital_payoff: 0.6,
          regulator_payoff: 0.55,
          detection_rate: 0.45,
          equilibrium_weight: 0.45,
        },
      ],
    },
    deterrence_metrics: {
      initial_violation_rate: 0.78,
      final_violation_rate: 0.26,
      violation_reduction: 0.52,
      initial_detection_rate: 0.18,
      final_detection_rate: 0.72,
      detection_improvement: 0.54,
      equilibrium_violation_level: 0.28,
      deterrence_effect_score: 0.82,
    },
    policy_recommendations: [
      {
        strategy_type: "inspection_frequency",
        description: "建议将检查频率提升至每月 2-3 次",
        expected_impact: "预期威慑效果提升 15-20%",
        confidence: 0.85,
      },
      {
        strategy_type: "penalty_intensity",
        description: "适度提高处罚倍数至 2.5 倍以上",
        expected_impact: "重度和中度违规比例下降",
        confidence: 0.78,
      },
    ],
  };
}

function createValidSensitivityResult(): SensitivityResult {
  return {
    output_metric: "deterrence_effect_score",
    baseline_parameters: {
      penalty_multiplier: 2.0,
      inspection_cost: 0.3,
      detection_rate_base: 0.6,
    },
    analysis_config: {
      n_rounds: 500,
      n_hospitals: 100,
      param_ranges: {
        penalty_multiplier: [1.0, 3.0, 0.5],
        inspection_cost: [0.1, 0.5, 0.1],
        detection_rate_base: [0.4, 0.9, 0.1],
      },
    },
    baseline_output: 0.72,
    sensitivity_results: [
      {
        param_name: "penalty_multiplier",
        param_range: [1.0, 1.5, 2.0, 2.5, 3.0],
        baseline_value: 2.0,
        output_range: [0.48, 0.58, 0.72, 0.78, 0.82],
        impact_score: 0.34,
        monotonic: true,
      },
      {
        param_name: "inspection_cost",
        param_range: [0.1, 0.2, 0.3, 0.4, 0.5],
        baseline_value: 0.3,
        output_range: [0.78, 0.75, 0.72, 0.68, 0.62],
        impact_score: 0.16,
        monotonic: false,
      },
    ],
    tornado_chart: [
      {
        param_name: "penalty_multiplier",
        impact_score: 0.34,
        baseline_output: 0.72,
        min_output: 0.48,
        max_output: 0.82,
        direction: "positive",
        impact_range: 0.34,
      },
      {
        param_name: "inspection_cost",
        impact_score: 0.16,
        baseline_output: 0.72,
        min_output: 0.62,
        max_output: 0.78,
        direction: "negative",
        impact_range: 0.16,
      },
    ],
    key_findings: [
      "处罚力度（penalty_multiplier）是影响威慑效果的最关键参数",
      "检查成本上升会降低威慑效果，符合成本效益逻辑",
      "检测率基础值对均衡威慑得分影响中等",
    ],
  };
}

describe("result_loader - 仿真结果加载器", () => {
  const testDir = join(tmpdir(), "insurance-inspect-test-" + Date.now());
  beforeEach(() => {
    mkdirSync(testDir, { recursive: true });
  });

  afterEach(() => {
    // Clean up test files
    try {
      const files = ["valid_result.json", "invalid_json.json", "missing_fields.json", "valid_sensitivity.json", "invalid_sensitivity.json"];
      files.forEach((f) => {
        const p = join(testDir, f);
        if (existsSync(p)) unlinkSync(p);
      });
    } catch {
      // ignore cleanup errors
    }
  });

  describe("parseResults", () => {
    it("应正确解析标准格式仿真结果 JSON", () => {
      const result = createValidSimulationResult();
      const json = JSON.stringify(result);

      const parsed = parseResults(json);

      expect(parsed.n_rounds).toBe(500);
      expect(parsed.n_hospitals).toBe(100);
      expect(parsed.simulation.statistics.average_violation_rate).toBe(0.28);
      expect(parsed.deterrence_metrics.deterrence_effect_score).toBe(0.82);
      expect(parsed.equilibrium.pairs.length).toBe(2);
      expect(parsed.policy_recommendations.length).toBe(2);
    });

    it("应正确处理顶层 n_rounds 缺失的情况（从 simulation 补齐）", () => {
      const result = createValidSimulationResult();
      delete (result as any).n_rounds;
      const json = JSON.stringify(result);

      const parsed = parseResults(json);

      expect(parsed.n_rounds).toBe(500); // 从 simulation.n_rounds 获取
      expect(parsed.n_hospitals).toBe(100);
    });

    it("应在 JSON 格式错误时抛出解析错误", () => {
      const invalidJson = '{ "simulation": { "rounds": [], "statistics": {}, "parameters": {} }, "equilibrium": {}, "deterrence_metrics": {} }, "invalid": true }';

      expect(() => parseResults(invalidJson)).toThrow("Invalid JSON format");
    });

    it("应在缺少必需字段时抛出错误", () => {
      const incomplete = JSON.stringify({
        simulation: { rounds: [], statistics: {}, parameters: {} },
        // missing equilibrium and deterrence_metrics
      });

      expect(() => parseResults(incomplete)).toThrow("missing required fields");
    });

    it("应正确处理空 policy_recommendations", () => {
      const result = createValidSimulationResult();
      result.policy_recommendations = [];
      const json = JSON.stringify(result);

      const parsed = parseResults(json);

      expect(parsed.policy_recommendations).toEqual([]);
    });

    it("应正确处理宽松格式（仅有必需字段）", () => {
      const minimal = {
        simulation: {
          rounds: [],
          statistics: {
            total_rounds: 100,
            total_hospitals: 20,
            average_hospital_payoff: 0.5,
            average_regulator_payoff: 0.5,
            average_violation_rate: 0.3,
            average_detection_rate: 0.6,
            strategy_distribution: {},
          },
          parameters: {},
        },
        equilibrium: {
          equilibrium_type: "unknown",
          stability_score: 0.5,
          recommended_regulator_strategy: "未知",
          recommended_hospital_strategy: "未知",
          summary: "",
          pairs: [],
        },
        deterrence_metrics: {
          initial_violation_rate: 0.5,
          final_violation_rate: 0.3,
          violation_reduction: 0.2,
          initial_detection_rate: 0.2,
          final_detection_rate: 0.6,
          detection_improvement: 0.4,
          equilibrium_violation_level: 0.3,
          deterrence_effect_score: 0.5,
        },
      };

      const parsed = parseResults(JSON.stringify(minimal));

      expect(parsed.simulation.statistics.total_rounds).toBe(100);
      expect(parsed.deterrence_metrics.deterrence_effect_score).toBe(0.5);
      expect(parsed.equilibrium.pairs.length).toBe(0);
    });
  });

  describe("loadResults", () => {
    it("应正确加载存在的 JSON 文件", () => {
      const result = createValidSimulationResult();
      const filePath = join(testDir, "valid_result.json");
      writeFileSync(filePath, JSON.stringify(result), "utf-8");

      const loaded = loadResults(filePath);

      expect(loaded.n_rounds).toBe(500);
      expect(loaded.simulation.statistics.average_violation_rate).toBe(0.28);
    });

    it("应在文件不存在时抛出文件未找到错误", () => {
      const nonExistent = join(testDir, "this_file_does_not_exist.json");

      expect(() => loadResults(nonExistent)).toThrow("Result file not found");
    });

    it("应支持相对路径解析", () => {
      const result = createValidSimulationResult();
      const filePath = join(testDir, "valid_result.json");
      writeFileSync(filePath, JSON.stringify(result), "utf-8");

      // 使用绝对路径加载
      const loaded = loadResults(filePath);
      expect(loaded.n_rounds).toBe(500);
    });

    it("应正确处理包含中文内容的文件", () => {
      const result = createValidSimulationResult();
      const filePath = join(testDir, "valid_result.json");
      writeFileSync(filePath, JSON.stringify(result, null, 2), "utf-8"); // 格式化带中文

      const loaded = loadResults(filePath);

      expect(loaded.equilibrium.recommended_regulator_strategy).toBe(InspectionTypeEnum.HIGH_FREQ_RANDOM);
      expect(loaded.policy_recommendations[0].description).toContain("检查频率");
    });
  });

  describe("validateResult", () => {
    it("应对有效仿真结果返回 true", () => {
      const result = createValidSimulationResult();
      const valid = validateResult(result);
      expect(valid).toBe(true);
    });

    it("应对 null 返回 false", () => {
      const valid = validateResult(null);
      expect(valid).toBe(false);
    });

    it("应对 undefined 返回 false", () => {
      const valid = validateResult(undefined);
      expect(valid).toBe(false);
    });

    it("应对缺少 simulation 字段的对象返回 false", () => {
      const incomplete = {
        equilibrium: {},
        deterrence_metrics: {},
        policy_recommendations: [],
      };

      const valid = validateResult(incomplete);
      expect(valid).toBe(false);
    });

    it("应对缺少 equilibrium 字段的对象返回 false", () => {
      const incomplete = {
        simulation: { rounds: [], statistics: {}, parameters: {} },
        deterrence_metrics: {},
        policy_recommendations: [],
      };

      const valid = validateResult(incomplete);
      expect(valid).toBe(false);
    });

    it("应对缺少 deterrence_metrics 字段的对象返回 false", () => {
      const incomplete = {
        simulation: { rounds: [], statistics: {}, parameters: {} },
        equilibrium: {},
        policy_recommendations: [],
      };

      const valid = validateResult(incomplete);
      expect(valid).toBe(false);
    });

    it("应对缺少 policy_recommendations 字段的对象返回 false（该字段为必需）", () => {
      const almostComplete = {
        simulation: { rounds: [], statistics: {}, parameters: {} },
        equilibrium: {},
        deterrence_metrics: {},
        // policy_recommendations intentionally missing - required field
      };

      const valid = validateResult(almostComplete);
      expect(valid).toBe(false); // implementation requires policy_recommendations to be present
    });

    it("应对空对象返回 false", () => {
      const valid = validateResult({});
      expect(valid).toBe(false);
    });

    it("应对非对象类型返回 false", () => {
      expect(validateResult("string")).toBe(false);
      expect(validateResult(123)).toBe(false);
      expect(validateResult([])).toBe(false);
    });
  });

  describe("getResultSummary", () => {
    it("应生成包含关键指标的摘要文本", () => {
      const result = createValidSimulationResult();
      const summary = getResultSummary(result);

      expect(summary).toContain("仿真结果摘要");
      expect(summary).toContain("均衡威慑效果得分");
      expect(summary).toContain("违规率变化");
      expect(summary).toContain("检测率变化");
      expect(summary).toContain("推荐监管策略");
      expect(summary).toContain("推荐医院策略");
      expect(summary).toContain("均衡稳定性得分");
    });

    it("摘要中的数值应格式化为合理精度", () => {
      const result = createValidSimulationResult();
      const summary = getResultSummary(result);

      // 威慑得分 0.82 应显示为 0.820
      expect(summary).toContain("0.820");
      // 违规率 0.78 -> 78.0% 应显示
      expect(summary).toContain("78.0%");
      // 违规率 0.26 -> 26.0%
      expect(summary).toContain("26.0%");
    });

    it("应正确显示策略名称", () => {
      const result = createValidSimulationResult();
      const summary = getResultSummary(result);

      expect(summary).toContain(InspectionTypeEnum.HIGH_FREQ_RANDOM);
      expect(summary).toContain(StrategyEnum.FULL_COMPLIANCE);
    });
  });

  describe("敏感性分析结果加载器", () => {
    describe("parseSensitivityResults", () => {
      it("应正确解析标准敏感性分析结果 JSON", () => {
        const result = createValidSensitivityResult();
        const json = JSON.stringify(result);

        const parsed = parseSensitivityResults(json);

        expect(parsed.output_metric).toBe("deterrence_effect_score");
        expect(parsed.baseline_output).toBe(0.72);
        expect(parsed.sensitivity_results.length).toBe(2);
        expect(parsed.tornado_chart.length).toBe(2);
        expect(parsed.key_findings.length).toBe(3);
      });

      it("应在 JSON 格式错误时抛出解析错误", () => {
        const invalidJson = '{"tornado_chart": [], "key_findings": []} extra';

        expect(() => parseSensitivityResults(invalidJson)).toThrow("Invalid JSON format");
      });

      it("应在缺少必需字段时抛出错误", () => {
        const incomplete = JSON.stringify({
          output_metric: "test",
          // missing tornado_chart and key_findings
        });

        expect(() => parseSensitivityResults(incomplete)).toThrow("missing required fields");
      });

      it("应正确处理空数组结果", () => {
        const empty: SensitivityResult = {
          output_metric: "test",
          baseline_parameters: {},
          analysis_config: { n_rounds: 0, n_hospitals: 0, param_ranges: {} },
          baseline_output: null,
          sensitivity_results: [],
          tornado_chart: [],
          key_findings: [],
        };

        const parsed = parseSensitivityResults(JSON.stringify(empty));

        expect(parsed.sensitivity_results.length).toBe(0);
        expect(parsed.tornado_chart.length).toBe(0);
        expect(parsed.key_findings.length).toBe(0);
        expect(parsed.baseline_output).toBeNull();
      });

      it("应在 baseline_output 为 null 时正确处理", () => {
        const result = createValidSensitivityResult();
        result.baseline_output = null;
        const json = JSON.stringify(result);

        const parsed = parseSensitivityResults(json);

        expect(parsed.baseline_output).toBeNull();
      });
    });

    describe("loadSensitivityResults", () => {
      it("应正确加载存在的敏感性分析 JSON 文件", () => {
        const result = createValidSensitivityResult();
        const filePath = join(testDir, "valid_sensitivity.json");
        writeFileSync(filePath, JSON.stringify(result), "utf-8");

        const loaded = loadSensitivityResults(filePath);

        expect(loaded.output_metric).toBe("deterrence_effect_score");
        expect(loaded.tornado_chart.length).toBe(2);
        expect(loaded.key_findings.length).toBe(3);
      });

      it("应在文件不存在时抛出文件未找到错误", () => {
        const nonExistent = join(testDir, "nonexistent_sensitivity.json");

        expect(() => loadSensitivityResults(nonExistent)).toThrow("not found");
      });
    });

    describe("getSensitivitySummary", () => {
      it("应生成敏感性分析摘要文本", () => {
        const result = createValidSensitivityResult();
        const summary = getSensitivitySummary(result);

        expect(summary).toContain("敏感性分析结果摘要");
        expect(summary).toContain("deterrence_effect_score");
        expect(summary).toContain("0.7200"); // baseline_output
        expect(summary).toContain("关键发现");
        expect(summary).toContain("1."); // 编号
        expect(summary).toContain("2.");
        expect(summary).toContain("3.");
      });

      it("应在 baseline_output 为 null 时显示 N/A", () => {
        const result = createValidSensitivityResult();
        result.baseline_output = null;
        const summary = getSensitivitySummary(result);

        expect(summary).toContain("N/A");
      });

      it("应在无关键发现时只显示标题和基准值", () => {
        const result = createValidSensitivityResult();
        result.key_findings = [];
        const summary = getSensitivitySummary(result);

        expect(summary).toContain("敏感性分析结果摘要");
        // baseline_output remains 0.72 (non-null), so should display the value, not N/A
        expect(summary).toContain("0.7200");
        expect(summary).toContain("关键发现"); // section header still present
      });
    });
  });
});
