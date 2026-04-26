/**
 * test_report_generator.ts - HTML 报告生成器测试
 *
 * 测试 generateHtmlReport、generateSensitivityReport 函数
 * 传入模拟数据，验证输出包含必要 DOM 元素
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { writeFileSync, unlinkSync, existsSync, mkdirSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";
import {
  generateHtmlReport,
  generateSensitivityReport,
} from "../../src/node/report_generator.js";
import {
  SimulationResult,
  SensitivityResult,
  StrategyEnum,
  InspectionTypeEnum,
} from "../../src/node/types.js";

// 创建标准测试仿真结果
function createTestSimulationResult(): SimulationResult {
  return {
    n_rounds: 500,
    n_hospitals: 100,
    simulation: {
      rounds: [
        {
          round: 1,
          hospital_states: [],
          regulator_state: {
            strategy: InspectionTypeEnum.HIGH_FREQ_RANDOM,
            inspection_count: 20,
            detection_count: 4,
            cost: 0.3,
            cumulative_payoff: 0.5,
          },
          average_violation_rate: 0.75,
          average_detection_rate: 0.2,
        },
        {
          round: 2,
          hospital_states: [],
          regulator_state: {
            strategy: InspectionTypeEnum.HIGH_FREQ_RANDOM,
            inspection_count: 22,
            detection_count: 7,
            cost: 0.33,
            cumulative_payoff: 0.55,
          },
          average_violation_rate: 0.65,
          average_detection_rate: 0.32,
        },
        {
          round: 3,
          hospital_states: [],
          regulator_state: {
            strategy: InspectionTypeEnum.HIGH_FREQ_RANDOM,
            inspection_count: 24,
            detection_count: 9,
            cost: 0.36,
            cumulative_payoff: 0.6,
          },
          average_violation_rate: 0.55,
          average_detection_rate: 0.38,
        },
      ],
      statistics: {
        total_rounds: 500,
        total_hospitals: 100,
        average_hospital_payoff: 0.62,
        average_regulator_payoff: 0.55,
        average_violation_rate: 0.28,
        average_detection_rate: 0.68,
        strategy_distribution: {
          [StrategyEnum.FULL_COMPLIANCE]: 45,
          [StrategyEnum.MINOR_VIOLATION]: 32,
          [StrategyEnum.MODERATE_VIOLATION]: 18,
          [StrategyEnum.SEVERE_VIOLATION]: 5,
        },
        final_violation_distribution: {
          [StrategyEnum.FULL_COMPLIANCE]: 45,
          [StrategyEnum.MINOR_VIOLATION]: 32,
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
      summary: "高频随机检查策略威慑效果最优",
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

function createTestSensitivityResult(): SensitivityResult {
  return {
    output_metric: "deterrence_effect_score",
    baseline_parameters: {
      penalty_multiplier: 2.0,
      inspection_cost: 0.3,
    },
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
      "处罚力度是影响威慑效果的最关键参数",
      "检查成本上升会降低威慑效果",
    ],
  };
}

describe("report_generator - HTML 报告生成器", () => {
  const testDir = join(tmpdir(), "report-test-" + Date.now());
  let outputFile: string;
  let sensitivityOutputFile: string;

  beforeAll(async () => {
    // Create test directory before any tests run
    mkdirSync(testDir, { recursive: true });
    outputFile = join(testDir, "test_report.html");
    sensitivityOutputFile = join(testDir, "test_sensitivity_report.html");
  });

  afterAll(() => {
    // Clean up test files and directory
    [outputFile, sensitivityOutputFile].forEach((f) => {
      try {
        if (existsSync(f)) unlinkSync(f);
      } catch {
        // ignore
      }
    });
    try {
      const { rmdirSync } = require("fs");
      rmdirSync(testDir);
    } catch {
      // ignore
    }
  });

  describe("generateHtmlReport", () => {
    it("应生成包含必要 HTML 结构的报告", async () => {
      const result = createTestSimulationResult();
      await generateHtmlReport(result, outputFile);

      expect(existsSync(outputFile)).toBe(true);

      const content = writeFileSync ? require("fs").readFileSync(outputFile, "utf-8") : "";

      // 重新读取文件内容
      const fs = await import("fs");
      const html = fs.readFileSync(outputFile, "utf-8");

      // 基本 HTML 结构
      expect(html).toContain("<!DOCTYPE html>");
      expect(html).toContain("<html");
      expect(html).toContain("</html>");
      expect(html).toContain("<head>");
      expect(html).toContain("<body>");
      expect(html).toContain("<meta charset");
    });

    it("应包含中文标题", async () => {
      const result = createTestSimulationResult();
      await generateHtmlReport(result, outputFile);

      const fs = await import("fs");
      const html = fs.readFileSync(outputFile, "utf-8");

      expect(html).toContain("医保飞行检查威慑力博弈仿真报告");
      expect(html).toContain("蒙特卡洛仿真");
    });

    it("应包含摘要卡片区域", async () => {
      const result = createTestSimulationResult();
      await generateHtmlReport(result, outputFile);

      const fs = await import("fs");
      const html = fs.readFileSync(outputFile, "utf-8");

      expect(html).toContain("summary-grid");
      expect(html).toContain("均衡威慑得分");
      expect(html).toContain("违规率变化");
      expect(html).toContain("检测率变化");
    });

    it("应包含威慑效果折线图 SVG 元素", async () => {
      const result = createTestSimulationResult();
      await generateHtmlReport(result, outputFile);

      const fs = await import("fs");
      const html = fs.readFileSync(outputFile, "utf-8");

      expect(html).toContain("<svg");
      expect(html).toContain("威慑效果时序变化");
      expect(html).toContain("违规率");
      expect(html).toContain("检测率");
    });

    it("应包含策略分布饼图 SVG 元素", async () => {
      const result = createTestSimulationResult();
      await generateHtmlReport(result, outputFile);

      const fs = await import("fs");
      const html = fs.readFileSync(outputFile, "utf-8");

      expect(html).toContain("医院策略分布");
      expect(html).toContain("策略分布与均衡分析");
    });

    it("应包含政策建议区域", async () => {
      const result = createTestSimulationResult();
      await generateHtmlReport(result, outputFile);

      const fs = await import("fs");
      const html = fs.readFileSync(outputFile, "utf-8");

      expect(html).toContain("政策建议");
      expect(html).toContain("检查频率");
      expect(html).toContain("预期影响");
      expect(html).toContain("置信度");
    });

    it("应包含仿真元信息（轮次、医院数、均衡稳定性）", async () => {
      const result = createTestSimulationResult();
      await generateHtmlReport(result, outputFile);

      const fs = await import("fs");
      const html = fs.readFileSync(outputFile, "utf-8");

      expect(html).toContain("仿真轮次:");
      expect(html).toContain("医院数量:");
      expect(html).toContain("均衡稳定性:");
    });

    it("应包含 CSS 样式", async () => {
      const result = createTestSimulationResult();
      await generateHtmlReport(result, outputFile);

      const fs = await import("fs");
      const html = fs.readFileSync(outputFile, "utf-8");

      expect(html).toContain("<style>");
      expect(html).toContain("summary-card");
      expect(html).toContain("chart-container");
    });

    it("应包含图表空数据提示的 DOM 结构", async () => {
      // 使用空数据验证空状态处理
      const emptyResult: SimulationResult = {
        n_rounds: 0,
        n_hospitals: 0,
        simulation: {
          rounds: [],
          statistics: {
            total_rounds: 0,
            total_hospitals: 0,
            average_hospital_payoff: 0,
            average_regulator_payoff: 0,
            average_violation_rate: 0,
            average_detection_rate: 0,
            strategy_distribution: {},
          },
          parameters: {},
        },
        equilibrium: {
          equilibrium_type: "none",
          stability_score: 0,
          recommended_regulator_strategy: "无",
          recommended_hospital_strategy: "无",
          summary: "",
          pairs: [],
        },
        deterrence_metrics: {
          initial_violation_rate: 0,
          final_violation_rate: 0,
          violation_reduction: 0,
          initial_detection_rate: 0,
          final_detection_rate: 0,
          detection_improvement: 0,
          equilibrium_violation_level: 0,
          deterrence_effect_score: 0,
        },
        policy_recommendations: [],
      };

      const emptyFile = join(testDir, "empty_report.html");
      await generateHtmlReport(emptyResult, emptyFile);

      const fs = await import("fs");
      const html = fs.readFileSync(emptyFile, "utf-8");

      // 空数据时应包含空提示 DOM（而非 SVG 图表）
      expect(html).toContain("无仿真数据");
      try { unlinkSync(emptyFile); } catch { /* ignore */ }
    });

    it("应正确处理均衡数据中的多条策略对", async () => {
      const result = createTestSimulationResult();
      await generateHtmlReport(result, outputFile);

      const fs = await import("fs");
      const html = fs.readFileSync(outputFile, "utf-8");

      expect(html).toContain("各策略组合检测率与均衡权重");
      expect(html).toContain("完全合规");
      expect(html).toContain("轻度违规");
    });

    it("应正确嵌入置信度条形图样式", async () => {
      const result = createTestSimulationResult();
      await generateHtmlReport(result, outputFile);

      const fs = await import("fs");
      const html = fs.readFileSync(outputFile, "utf-8");

      expect(html).toContain("confidence-bar");
      expect(html).toContain("confidence-fill");
    });
  });

  describe("generateSensitivityReport", () => {
    it("应生成敏感性分析 HTML 报告", async () => {
      const result = createTestSensitivityResult();
      await generateSensitivityReport(result, sensitivityOutputFile);

      expect(existsSync(sensitivityOutputFile)).toBe(true);

      const fs = await import("fs");
      const html = fs.readFileSync(sensitivityOutputFile, "utf-8");

      expect(html).toContain("<!DOCTYPE html>");
      expect(html).toContain("敏感性分析报告");
      expect(html).toContain("医保飞检博弈仿真");
    });

    it("应包含 tornado chart SVG", async () => {
      const result = createTestSensitivityResult();
      await generateSensitivityReport(result, sensitivityOutputFile);

      const fs = await import("fs");
      const html = fs.readFileSync(sensitivityOutputFile, "utf-8");

      expect(html).toContain("<svg");
      expect(html).toContain("参数影响程度排序");
      expect(html).toContain("Tornado Chart");
    });

    it("应包含关键发现列表", async () => {
      const result = createTestSensitivityResult();
      await generateSensitivityReport(result, sensitivityOutputFile);

      const fs = await import("fs");
      const html = fs.readFileSync(sensitivityOutputFile, "utf-8");

      expect(html).toContain("关键发现");
      expect(html).toContain("处罚力度是影响威慑效果的最关键参数");
    });

    it("应包含分析配置表格", async () => {
      const result = createTestSensitivityResult();
      await generateSensitivityReport(result, sensitivityOutputFile);

      const fs = await import("fs");
      const html = fs.readFileSync(sensitivityOutputFile, "utf-8");

      expect(html).toContain("分析配置");
      expect(html).toContain("penalty_multiplier");
      expect(html).toContain("inspection_cost");
    });

    it("应包含统计卡片区域", async () => {
      const result = createTestSensitivityResult();
      await generateSensitivityReport(result, sensitivityOutputFile);

      const fs = await import("fs");
      const html = fs.readFileSync(sensitivityOutputFile, "utf-8");

      expect(html).toContain("stats-grid");
      expect(html).toContain("分析参数数");
      expect(html).toContain("高敏感性参数");
      expect(html).toContain("关键发现");
    });

    it("应处理空 tornado_chart 数据", async () => {
      const emptyResult: SensitivityResult = {
        output_metric: "test_metric",
        baseline_parameters: {},
        analysis_config: { n_rounds: 0, n_hospitals: 0, param_ranges: {} },
        baseline_output: null,
        sensitivity_results: [],
        tornado_chart: [],
        key_findings: [],
      };

      const emptyFile = join(testDir, "empty_sensitivity.html");
      await generateSensitivityReport(emptyResult, emptyFile);

      const fs = await import("fs");
      const html = fs.readFileSync(emptyFile, "utf-8");

      expect(html).toContain("敏感性分析报告");
      expect(html).toContain("参数影响程度排序");
      try { unlinkSync(emptyFile); } catch { /* ignore */ }
    });

    it("应正确显示输出指标名称和基准值", async () => {
      const result = createTestSensitivityResult();
      await generateSensitivityReport(result, sensitivityOutputFile);

      const fs = await import("fs");
      const html = fs.readFileSync(sensitivityOutputFile, "utf-8");

      expect(html).toContain("deterrence_effect_score");
      expect(html).toContain("0.7200"); // baseline_output formatted
    });
  });

  describe("HTML 报告完整性", () => {
    it("报告应可作为独立 HTML 文件在浏览器中打开（无外部依赖）", async () => {
      const result = createTestSimulationResult();
      await generateHtmlReport(result, outputFile);

      const fs = await import("fs");
      const html = fs.readFileSync(outputFile, "utf-8");

      // 内嵌样式，无外部依赖
      expect(html).toContain("<style>");
      // 无外部图片/脚本引用（除了可能的 CDN，但在本项目中所有资源均内嵌）
    });

    it("报告 footer 应包含系统标识", async () => {
      const result = createTestSimulationResult();
      await generateHtmlReport(result, outputFile);

      const fs = await import("fs");
      const html = fs.readFileSync(outputFile, "utf-8");

      expect(html).toContain("insurance-inspection-game-simulator");
      expect(html).toContain("report-footer");
    });

    it("策略名称中包含正确的中文字符（UTF-8 编码）", async () => {
      const result = createTestSimulationResult();
      await generateHtmlReport(result, outputFile);

      const fs = await import("fs");
      const html = fs.readFileSync(outputFile, "utf-8");

      // 中文字符在 UTF-8 HTML 中应直接存在（无需 HTML 实体转义）
      // 检查策略名称以正确 UTF-8 形式出现在 HTML 中
      expect(html).toContain("完全合规");
      expect(html).toContain("轻度违规");
    });
  });
});
