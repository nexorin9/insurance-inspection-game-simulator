/**
 * result_loader.ts - 仿真结果加载与解析工具
 *
 * 从 Python 仿真脚本输出的 JSON 文件加载结果，
 * 提供类型化的数据结构访问接口。
 */

import { readFileSync, existsSync } from "fs";
import { dirname, resolve } from "path";
import { SimulationResult, EquilibriumAnalysis, DeterrenceMetrics, SensitivityResult } from "./types.js";

/**
 * 加载仿真结果JSON文件
 * @param path JSON文件路径（绝对或相对路径）
 * @returns 解析后的仿真结果对象
 * @throws 如果文件不存在或JSON格式错误
 */
export function loadResults(path: string): SimulationResult {
  const absolutePath = resolve(path);

  if (!existsSync(absolutePath)) {
    throw new Error(`Result file not found: ${absolutePath}`);
  }

  try {
    const content = readFileSync(absolutePath, "utf-8");
    return parseResults(content);
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Failed to load results from ${absolutePath}: ${error.message}`);
    }
    throw error;
  }
}

/**
 * 解析JSON字符串为仿真结果对象
 * @param json JSON字符串
 * @returns 解析后的仿真结果对象
 */
export function parseResults(json: string): SimulationResult {
  try {
    const raw = JSON.parse(json);

    // 验证必需字段
    if (!raw.simulation || !raw.equilibrium || !raw.deterrence_metrics) {
      throw new Error("Invalid result format: missing required fields (simulation, equilibrium, deterrence_metrics)");
    }

    const result: SimulationResult = {
      n_rounds: raw.n_rounds ?? raw.simulation?.n_rounds ?? 0,
      n_hospitals: raw.n_hospitals ?? raw.simulation?.n_hospitals ?? 0,
      simulation: raw.simulation,
      equilibrium: raw.equilibrium as EquilibriumAnalysis,
      deterrence_metrics: raw.deterrence_metrics as DeterrenceMetrics,
      policy_recommendations: raw.policy_recommendations || [],
    };

    return result;
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error(`Invalid JSON format: ${error.message}`);
    }
    throw error;
  }
}

/**
 * 获取仿真结果文件的摘要信息
 * @param result 仿真结果对象
 * @returns 摘要信息字符串
 */
export function getResultSummary(result: SimulationResult): string {
  const { deterrence_metrics, equilibrium } = result;

  const lines = [
    "=".repeat(50),
    "仿真结果摘要",
    "=".repeat(50),
    "",
    `均衡威慑效果得分: ${deterrence_metrics.deterrence_effect_score.toFixed(3)}`,
    `违规率变化: ${(deterrence_metrics.initial_violation_rate * 100).toFixed(1)}% → ${(deterrence_metrics.final_violation_rate * 100).toFixed(1)}%`,
    `检测率变化: ${(deterrence_metrics.initial_detection_rate * 100).toFixed(1)}% → ${(deterrence_metrics.final_detection_rate * 100).toFixed(1)}%`,
    "",
    `推荐监管策略: ${equilibrium.recommended_regulator_strategy}`,
    `推荐医院策略: ${equilibrium.recommended_hospital_strategy}`,
    `均衡稳定性得分: ${equilibrium.stability_score.toFixed(3)}`,
    "",
    "=".repeat(50),
  ];

  return lines.join("\n");
}

/**
 * 验证仿真结果是否包含必要字段
 * @param result 仿真结果对象
 * @returns 验证是否通过
 */
export function validateResult(result: unknown): result is SimulationResult {
  if (!result || typeof result !== "object") {
    return false;
  }

  const r = result as Record<string, unknown>;

  return (
    !!r.simulation &&
    !!r.equilibrium &&
    !!r.deterrence_metrics &&
    typeof r.policy_recommendations !== "undefined"
  );
}

/**
 * 加载敏感性分析结果JSON文件
 * @param path JSON文件路径（绝对或相对路径）
 * @returns 解析后的敏感性分析结果对象
 * @throws 如果文件不存在或JSON格式错误
 */
export function loadSensitivityResults(path: string): SensitivityResult {
  const absolutePath = resolve(path);

  if (!existsSync(absolutePath)) {
    throw new Error(`Sensitivity result file not found: ${absolutePath}`);
  }

  try {
    const content = readFileSync(absolutePath, "utf-8");
    return parseSensitivityResults(content);
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Failed to load sensitivity results from ${absolutePath}: ${error.message}`);
    }
    throw error;
  }
}

/**
 * 解析JSON字符串为敏感性分析结果对象
 * @param json JSON字符串
 * @returns 解析后的敏感性分析结果对象
 */
export function parseSensitivityResults(json: string): SensitivityResult {
  try {
    const raw = JSON.parse(json);

    // 验证必需字段
    if (!raw.tornado_chart || !raw.key_findings) {
      throw new Error("Invalid sensitivity result format: missing required fields (tornado_chart, key_findings)");
    }

    const result: SensitivityResult = {
      output_metric: raw.output_metric || "unknown",
      baseline_parameters: raw.baseline_parameters || {},
      analysis_config: raw.analysis_config || { n_rounds: 0, n_hospitals: 0, param_ranges: {} },
      baseline_output: raw.baseline_output,
      sensitivity_results: raw.sensitivity_results || [],
      tornado_chart: raw.tornado_chart || [],
      key_findings: raw.key_findings || [],
    };

    return result;
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error(`Invalid JSON format: ${error.message}`);
    }
    throw error;
  }
}

/**
 * 获取敏感性分析结果的摘要信息
 * @param result 敏感性分析结果对象
 * @returns 摘要信息字符串
 */
export function getSensitivitySummary(result: SensitivityResult): string {
  const lines = [
    "=".repeat(50),
    "敏感性分析结果摘要",
    "=".repeat(50),
    "",
    `输出指标: ${result.output_metric}`,
    `基准输出: ${result.baseline_output !== null ? result.baseline_output.toFixed(4) : "N/A"}`,
    `分析参数数: ${result.sensitivity_results.length}`,
    "",
    "关键发现:",
    ...result.key_findings.map((f, i) => `  ${i + 1}. ${f}`),
    "",
    "=".repeat(50),
  ];

  return lines.join("\n");
}
