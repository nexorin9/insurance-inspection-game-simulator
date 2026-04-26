/**
 * cli.ts - CLI 命令模块
 *
 * 提供 analyze-results、generate-report、list-outputs 命令实现。
 * 主入口在 index.ts，此文件用于模块化组织 CLI 命令。
 */

import { Command } from "commander";
import { readdirSync, existsSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
import { loadResults, getResultSummary } from "./result_loader.js";
import { generateHtmlReport } from "./report_generator.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

/**
 * 确保输出目录存在
 */
export function ensureOutputDir(filePath: string): void {
  const dir = dirname(filePath);
  if (dir) {
    const { mkdirSync } = require("fs");
    mkdirSync(dir, { recursive: true });
  }
}

/**
 * 添加 analyze-results 命令
 */
export function addAnalyzeResultsCommand(program: Command): Command {
  return program
    .command("analyze-results")
    .description("分析已有仿真结果")
    .requiredOption("-i, --input <path>", "输入JSON文件路径")
    .action((options) => {
      try {
        const results = loadResults(options.input);
        console.log(getResultSummary(results));

        // 显示政策建议
        const recs = results.policy_recommendations;
        if (recs) {
          // 新版 dict 格式（含有 policy_text）
          if (typeof recs === "object" && !Array.isArray(recs) && (recs as any).policy_text) {
            console.log("\n" + (recs as any).policy_text);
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
              if (key === "key_insights" || key === "action_items") continue;
              if (value && typeof value === "object" && (value as any).recommendation) {
                console.log(`  ${idx}. [${key}] ${(value as any).recommendation}`);
                idx++;
              }
            }
            // 显示关键洞察
            const insights = (recs as any).key_insights;
            if (insights && Array.isArray(insights) && insights.length > 0) {
              console.log("\n关键洞察:");
              insights.forEach((insight: string, i: number) => {
                console.log(`  ${i + 1}. ${insight}`);
              });
            }
            // 显示行动建议
            const actions = (recs as any).action_items;
            if (actions && Array.isArray(actions) && actions.length > 0) {
              console.log("\n行动建议:");
              actions.forEach((action: string) => {
                console.log(`  ${action}`);
              });
            }
          }
        }
      } catch (error) {
        console.error("Error:", error instanceof Error ? error.message : error);
        process.exit(1);
      }
    });
}

/**
 * 添加 generate-report 命令
 */
export function addGenerateReportCommand(program: Command): Command {
  return program
    .command("generate-report")
    .description("生成HTML可视化报告")
    .requiredOption("-i, --input <path>", "输入JSON文件路径")
    .requiredOption("-o, --output <path>", "输出HTML文件路径")
    .action(async (options) => {
      try {
        const results = loadResults(options.input);
        ensureOutputDir(options.output);
        await generateHtmlReport(results, options.output);
        console.log(`HTML report generated: ${options.output}`);
      } catch (error) {
        console.error("Error generating report:", error instanceof Error ? error.message : error);
        process.exit(1);
      }
    });
}

/**
 * 添加 list-outputs 命令
 */
export function addListOutputsCommand(program: Command, projectRoot: string): Command {
  return program
    .command("list-outputs")
    .description("列出 data/ 目录下的仿真结果文件")
    .option("-d, --data-dir <path>", "数据目录路径", "data")
    .action((options) => {
      const dataDir = resolve(projectRoot, options.dataDir);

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
}
