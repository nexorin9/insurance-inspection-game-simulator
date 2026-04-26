/**
 * index.ts - CLI 入口点
 *
 * 提供 Node.js CLI 接口调用 Python 仿真脚本，
 * 支持运行仿真、分析结果、生成报告等命令。
 */

import { Command } from "commander";
import { spawn } from "child_process";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
import { readdirSync, existsSync, mkdirSync } from "fs";
import { loadResults, loadSensitivityResults, getResultSummary } from "./result_loader.js";
import type { SimulationResult } from "./types.js";
import { generateHtmlReport, generateSensitivityReport, generateComparisonReport } from "./report_generator.js";
import { askSimulationParams, printParamsSummary } from "./param_prompts.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const PROJECT_ROOT = resolve(__dirname, "..");

/**
 * 运行 Python 仿真脚本
 */
async function runPythonSimulation(args: {
  rounds: number;
  nHospitals: number;
  output: string;
  paramFile?: string;
  seed?: number;
}): Promise<void> {
  const { rounds, nHospitals, output, paramFile, seed } = args;

  const pythonArgs = [
    "-m",
    "src.python.main",
    "--rounds",
    String(rounds),
    "--n-hospitals",
    String(nHospitals),
    "--output",
    output,
  ];

  if (paramFile) {
    pythonArgs.push("--param-file", paramFile);
  }

  if (seed !== undefined) {
    pythonArgs.push("--seed", String(seed));
  }

  return new Promise((resolve, reject) => {
    const proc = spawn("python", pythonArgs, {
      cwd: PROJECT_ROOT,
      stdio: ["inherit", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";

    proc.stdout?.on("data", (data) => {
      stdout += data.toString();
    });

    proc.stderr?.on("data", (data) => {
      stderr += data.toString();
    });

    proc.on("close", (code) => {
      if (code === 0) {
        // 输出 Python 的 stderr（进度信息）到 console
        if (stderr) {
          console.error(stderr);
        }
        resolve();
      } else {
        console.error("Python simulation failed:");
        console.error(stderr);
        reject(new Error(`Python process exited with code ${code}`));
      }
    });

    proc.on("error", (err) => {
      reject(err);
    });
  });
}

/**
 * 确保输出目录存在
 */
function ensureOutputDir(filePath: string): void {
  const dir = dirname(filePath);
  if (dir) {
    mkdirSync(dir, { recursive: true });
  }
}

/**
 * 解析参数范围字符串 (格式: min:max:step)
 */
function parseParamRange(rangeStr: string): { min: number; max: number; step: number } {
  const parts = rangeStr.split(":").map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) {
    throw new Error(`Invalid range format: ${rangeStr}. Expected min:max:step`);
  }
  return { min: parts[0], max: parts[1], step: parts[2] };
}

/**
 * 运行 Python 敏感性分析
 */
async function runSensitivityAnalysis(args: {
  paramName: string;
  rangeMin: number;
  rangeMax: number;
  rangeStep: number;
  output: string;
  paramFile?: string;
  nRounds?: number;
  nHospitals?: number;
}): Promise<void> {
  const { paramName, rangeMin, rangeMax, rangeStep, output, paramFile, nRounds = 500, nHospitals = 100 } = args;

  // 构建 Python 敏感性分析命令
  // 直接调用 sensitivity 模块的 run_default_sensitivity_analysis
  const sensitivityCode = `
import sys
import json
import os
sys.path.insert(0, os.getcwd())

from src.python.sensitivity import SensitivityAnalyzer
from src.python.parameter_loader import load_from_yaml, load_default_parameters

# 加载参数
if ${paramFile ? JSON.stringify(paramFile) : "None"}:
    params = load_from_yaml(${paramFile ? JSON.stringify(paramFile) : "None"})
else:
    params = load_default_parameters()

# 创建分析器
analyzer = SensitivityAnalyzer(baseline_parameters=params)

# 设置参数范围
param_ranges = {
    ${JSON.stringify(paramName)}: (${rangeMin}, ${rangeMax}, ${rangeStep})
}

# 运行分析
results = analyzer.run_sensitivity_analysis(
    param_ranges=param_ranges,
    n_rounds=${nRounds},
    n_hospitals=${nHospitals}
)

# 保存结果
os.makedirs(os.path.dirname(${JSON.stringify(output)}) or ".", exist_ok=True)
analyzer.save_results(${JSON.stringify(output)})

print("Sensitivity analysis completed. Results saved to: " + ${JSON.stringify(output)}, file=sys.stderr)
`;

  return new Promise((resolve, reject) => {
    const proc = spawn("python", ["-c", sensitivityCode], {
      cwd: PROJECT_ROOT,
      stdio: ["inherit", "pipe", "pipe"],
    });

    let stderr = "";

    proc.stderr?.on("data", (data) => {
      stderr += data.toString();
    });

    proc.on("close", (code) => {
      if (code === 0) {
        if (stderr) {
          console.error(stderr);
        }
        resolve();
      } else {
        console.error("Sensitivity analysis failed:");
        console.error(stderr);
        reject(new Error(`Python process exited with code ${code}`));
      }
    });

    proc.on("error", (err) => {
      reject(err);
    });
  });
}

/**
 * 创建 CLI 程序
 */
function createCLI(): Command {
  const program = new Command();

  program
    .name("insurance-inspection-sim")
    .description("医保飞检威慑力博弈仿真系统 - CLI 工具")
    .version("1.0.0");

  // run-sim 命令
  program
    .command("run-sim")
    .description("运行蒙特卡洛仿真")
    .requiredOption("-o, --output <path>", "输出JSON文件路径")
    .option("-r, --rounds <number>", "仿真轮数", "1000")
    .option("-n, --n-hospitals <number>", "医院数量", "100")
    .option("-p, --param-file <path>", "参数配置文件路径 (YAML)")
    .option("-s, --seed <number>", "随机种子")
    .option("-i, --interactive", "交互式参数设置模式")
    .action(async (options) => {
      try {
        let rounds: number;
        let nHospitals: number;
        let paramFile: string | undefined;
        let seed: number | undefined;

        if (options.interactive) {
          // 交互式参数设置
          const params = await askSimulationParams();
          rounds = params.rounds;
          nHospitals = params.nHospitals;
          paramFile = params.paramFile;
          seed = params.seed;
          printParamsSummary(params);
        } else {
          rounds = parseInt(options.rounds, 10);
          nHospitals = parseInt(options.nHospitals, 10);
          paramFile = options.paramFile || undefined;
          seed = options.seed ? parseInt(options.seed, 10) : undefined;

          console.log("Starting simulation...");
          console.log(`  Rounds: ${rounds}`);
          console.log(`  Hospitals: ${nHospitals}`);
          if (paramFile) {
            console.log(`  Param file: ${paramFile}`);
          }
        }

        await runPythonSimulation({
          rounds,
          nHospitals,
          output: options.output,
          paramFile,
          seed,
        });

        console.log(`\nSimulation complete! Results saved to: ${options.output}`);

        // 显示摘要
        try {
          const results = loadResults(options.output);
          console.log("\n" + getResultSummary(results));
        } catch {
          // 忽略加载错误
        }
      } catch (error) {
        console.error("Error:", error instanceof Error ? error.message : error);
        process.exit(1);
      }
    });

  // analyze-results 命令
  program
    .command("analyze-results")
    .description("分析已有仿真结果")
    .requiredOption("-i, --input <path>", "输入JSON文件路径")
    .action((options) => {
      try {
        const results = loadResults(options.input);
        console.log(getResultSummary(results));

        // 显示政策建议
        const recs = results.policy_recommendations as any;
        if (recs) {
          // 新版 dict 格式（含有 policy_text）
          if (typeof recs === "object" && !Array.isArray(recs) && recs.policy_text) {
            console.log("\n" + recs.policy_text);
          } else if (Array.isArray(recs) && recs.length > 0) {
            // 旧版 array 格式（保持向后兼容）
            console.log("\n政策建议:");
            recs.forEach((rec: any, i: number) => {
              console.log(`  ${i + 1}. [${rec.strategy_type || rec.type}] ${rec.description || rec.recommendation || ""}`);
              if (rec.expected_impact) console.log(`     预期影响: ${rec.expected_impact}`);
              if (rec.confidence !== undefined) console.log(`     置信度: ${(rec.confidence * 100).toFixed(0)}%`);
            });
          } else if (typeof recs === "object" && !Array.isArray(recs)) {
            // dict 格式但无 policy_text，逐条显示
            console.log("\n政策建议:");
            let idx = 1;
            for (const [key, value] of Object.entries(recs)) {
              if (key === "policy_text" || key === "key_insights" || key === "action_items") continue;
              if (value && typeof value === "object" && (value as any).recommendation) {
                console.log(`  ${idx}. [${key}] ${(value as any).recommendation}`);
                idx++;
              }
            }
          }
        }
      } catch (error) {
        console.error("Error:", error instanceof Error ? error.message : error);
        process.exit(1);
      }
    });

  // generate-report 命令
  program
    .command("generate-report")
    .description("生成HTML可视化报告")
    .requiredOption("-i, --input <path>", "输入JSON文件路径")
    .requiredOption("-o, --output <path>", "输出HTML文件路径")
    .action((options) => {
      try {
        const results = loadResults(options.input);
        ensureOutputDir(options.output);
        generateHtmlReport(results, options.output);
        console.log(`HTML report generated: ${options.output}`);
      } catch (error) {
        console.error("Error generating report:", error instanceof Error ? error.message : error);
        process.exit(1);
      }
    });

  // list-outputs 命令
  program
    .command("list-outputs")
    .description("列出 data/ 目录下的仿真结果文件")
    .option("-d, --data-dir <path>", "数据目录路径", "data")
    .action((options) => {
      const dataDir = resolve(PROJECT_ROOT, options.dataDir);

      if (!existsSync(dataDir)) {
        console.log(`Data directory not found: ${dataDir}`);
        return;
      }

      try {
        const files = readdirSync(dataDir).filter((f: string) => f.endsWith(".json"));
        if (files.length === 0) {
          console.log("No result files found in data/ directory.");
        } else {
          console.log("Available result files:");
          files.forEach((f: string) => {
            console.log(`  - ${f}`);
          });
        }
      } catch (error) {
        console.error("Error reading directory:", error);
      }
    });

  // run-sensitivity 命令
  program
    .command("run-sensitivity")
    .description("运行敏感性分析，生成 tornado chart 报告")
    .requiredOption("-o, --output <path>", "输出JSON文件路径")
    .requiredOption("-p, --param <name>", "要分析的参数名称")
    .requiredOption("-r, --range <min:max:step>", "参数扫描范围 (格式: min:max:step)")
    .option("--param-file <path>", "参数配置文件路径 (YAML)")
    .option("--rounds <number>", "每组仿真轮数", "500")
    .option("--n-hospitals <number>", "医院数量", "100")
    .action(async (options) => {
      try {
        const { min, max, step } = parseParamRange(options.range);

        console.log("Starting sensitivity analysis...");
        console.log(`  Parameter: ${options.param}`);
        console.log(`  Range: ${min} ~ ${max} (step: ${step})`);
        console.log(`  Rounds: ${options.rounds}`);
        console.log(`  Hospitals: ${options.nHospitals || options.n_hospitals || 100}`);

        const nRounds = parseInt(options.rounds, 10);
        const nHospitals = parseInt(options.n_hospitals || options.nHospitals || "100", 10);

        await runSensitivityAnalysis({
          paramName: options.param,
          rangeMin: min,
          rangeMax: max,
          rangeStep: step,
          output: options.output,
          paramFile: options.paramFile,
          nRounds,
          nHospitals,
        });

        console.log(`\nSensitivity analysis complete! Results saved to: ${options.output}`);

        // 尝试加载结果并显示摘要
        try {
          const results = loadSensitivityResults(options.output);
          if (results.key_findings && results.key_findings.length > 0) {
            console.log("\nKey findings:");
            results.key_findings.forEach((finding: string, i: number) => {
              console.log(`  ${i + 1}. ${finding}`);
            });
          }
        } catch {
          // 忽略加载错误
        }
      } catch (error) {
        console.error("Error:", error instanceof Error ? error.message : error);
        process.exit(1);
      }
    });

  // generate-sensitivity-report 命令
  program
    .command("generate-sensitivity-report")
    .description("生成敏感性分析 HTML 报告（含 tornado chart）")
    .requiredOption("-i, --input <path>", "输入敏感性分析JSON文件路径")
    .requiredOption("-o, --output <path>", "输出HTML文件路径")
    .action((options) => {
      try {
        const results = loadSensitivityResults(options.input);
        ensureOutputDir(options.output);
        generateSensitivityReport(results, options.output);
        console.log(`Sensitivity report generated: ${options.output}`);
      } catch (error) {
        console.error("Error generating report:", error instanceof Error ? error.message : error);
        process.exit(1);
      }
    });

  // batch-simulate 命令
  program
    .command("batch-simulate")
    .description("批量运行多组参数配置仿真并生成对比报告")
    .requiredOption("-c, --config-dir <path>", "参数配置文件目录（包含多个 YAML 文件）")
    .requiredOption("-o, --output-dir <path>", "输出目录路径（保存各结果 JSON 和对比报告）")
    .option("-r, --rounds <number>", "每组仿真轮数", "1000")
    .option("-n, --n-hospitals <number>", "医院数量", "100")
    .option("--report-name <name>", "对比报告文件名", "comparison_report.html")
    .action(async (options) => {
      try {
        const configDir = resolve(PROJECT_ROOT, options.configDir);
        const outDir = resolve(PROJECT_ROOT, options.outputDir);
        const rounds = parseInt(options.rounds, 10);
        const nHospitals = parseInt(options.nHospitals, 10);

        if (!existsSync(configDir)) {
          console.error(`Config directory not found: ${configDir}`);
          process.exit(1);
        }

        // 确保输出目录存在
        mkdirSync(outDir, { recursive: true });

        // 查找所有 YAML 文件
        const yamlFiles = readdirSync(configDir).filter(
          (f) => f.endsWith(".yaml") || f.endsWith(".yml")
        );

        if (yamlFiles.length === 0) {
          console.log("No YAML config files found in the specified directory.");
          return;
        }

        console.log(`Found ${yamlFiles.length} configuration file(s):`);
        yamlFiles.forEach((f) => console.log(`  - ${f}`));
        console.log(`\nOutput directory: ${outDir}`);
        console.log(`Rounds per simulation: ${rounds}`);
        console.log(`Hospitals per simulation: ${nHospitals}`);
        console.log("\n--- Starting batch simulations (serial) ---\n");

        const results: Array<{ name: string; result: SimulationResult }> = [];

        for (let i = 0; i < yamlFiles.length; i++) {
          const yamlFile = yamlFiles[i];
          const configName = yamlFile.replace(/\.(yaml|yml)$/, "");
          const outputFile = resolve(outDir, `${configName}_result.json`);

          console.log(`[${i + 1}/${yamlFiles.length}] Running simulation for: ${yamlFile}`);

          try {
            await runPythonSimulation({
              rounds,
              nHospitals,
              output: outputFile,
              paramFile: resolve(configDir, yamlFile),
            });

            const loaded = loadResults(outputFile);
            results.push({ name: configName, result: loaded });

            console.log(`  ✓ Saved to: ${outputFile}`);
            console.log(`  Deterrence score: ${loaded.deterrence_metrics.deterrence_effect_score.toFixed(3)}`);
            console.log(`  Recommended strategy: ${loaded.equilibrium.recommended_regulator_strategy}\n`);
          } catch (err) {
            console.error(`  ✗ Failed for ${yamlFile}: ${err instanceof Error ? err.message : err}`);
            // 继续处理下一个配置
          }
        }

        console.log(`\n--- Batch simulations complete: ${results.length}/${yamlFiles.length} succeeded ---\n`);

        if (results.length === 0) {
          console.error("No simulations succeeded. Cannot generate comparison report.");
          process.exit(1);
        }

        // 生成对比报告
        const reportPath = resolve(outDir, options.reportName);
        await generateComparisonReport(results, reportPath);
        console.log(`\nComparison report generated: ${reportPath}`);

        // 显示对比摘要
        const sorted = [...results].sort(
          (a, b) =>
            b.result.deterrence_metrics.deterrence_effect_score -
            a.result.deterrence_metrics.deterrence_effect_score
        );
        console.log("\nRanking by deterrence score:");
        sorted.forEach((r, i) => {
          console.log(
            `  ${i + 1}. ${r.name}: ${r.result.deterrence_metrics.deterrence_effect_score.toFixed(3)}`
          );
        });
      } catch (error) {
        console.error("Error in batch simulation:", error instanceof Error ? error.message : error);
        process.exit(1);
      }
    });

  return program;
}

// 导出 run 命令供外部调用
export { runPythonSimulation };

// 主入口
const program = createCLI();
program.parse();
