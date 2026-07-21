import { analyzeText } from "../src/browser.js";
import type { EnvParityReport, Finding } from "../src/core/types.js";
import "./styles.css";

interface Scenario {
  sourceFile: string;
  source: string;
  example: string;
}

const scenarios: Record<string, Scenario> = {
  "broken-ts": {
    sourceFile: "src/config.ts",
    example: [
      "# Safe placeholders only",
      "VITE_API_URL=https://example.invalid",
      "LEGACY_API_KEY=",
      "VITE_SECRET_TOKEN=",
    ].join("\n"),
    source: [
      "export const apiUrl = import.meta.env.VITE_API_URL;",
      "export const databaseUrl = process.env.DATABASE_URL;",
      "export const region = process.env[regionKey];",
    ].join("\n"),
  },
  "clean-ts": {
    sourceFile: "src/config.ts",
    example: ["DATABASE_URL=", "VITE_API_URL=", "PORT=3000"].join("\n"),
    source: [
      "export const databaseUrl = process.env.DATABASE_URL;",
      "export const apiUrl = import.meta.env.VITE_API_URL;",
      'export const port = process.env["PORT"];',
    ].join("\n"),
  },
  "python-drift": {
    sourceFile: "app/settings.py",
    example: ["DATABASE_URL=", "OLD_CACHE_URL=", "PUBLIC_API_TOKEN="].join(
      "\n",
    ),
    source: [
      "import os",
      "",
      'database_url = os.getenv("DATABASE_URL")',
      'queue_url = os.environ.get("QUEUE_URL")',
      "region = os.environ[region_key]",
    ].join("\n"),
  },
};

function requiredElement(selector: string): Element {
  const element = document.querySelector(selector);
  if (!element) throw new Error(`Missing demo element: ${selector}`);
  return element;
}

const scenarioSelect = requiredElement("#scenario") as HTMLSelectElement;
const exampleEditor = requiredElement("#example-editor") as HTMLTextAreaElement;
const sourceEditor = requiredElement("#source-editor") as HTMLTextAreaElement;
const sourceFilename = requiredElement("#source-filename") as HTMLElement;
const exampleLines = requiredElement("#example-lines") as HTMLElement;
const sourceLines = requiredElement("#source-lines") as HTMLElement;
const strictUnused = requiredElement("#strict-unused") as HTMLInputElement;
const runButton = requiredElement("#run-check") as HTMLButtonElement;
const copyJsonButton = requiredElement("#copy-json") as HTMLButtonElement;
const resultState = requiredElement("#result-state") as HTMLElement;
const resultIcon = requiredElement("#result-state .state-icon") as HTMLElement;
const resultLabel = requiredElement("#result-state p") as HTMLElement;
const resultTitle = requiredElement("#result-state h3") as HTMLElement;
const findingsContainer = requiredElement("#findings") as HTMLElement;
const errorCount = requiredElement("#error-count") as HTMLElement;
const warningCount = requiredElement("#warning-count") as HTMLElement;
const verifiedCount = requiredElement("#verified-count") as HTMLElement;
const dynamicCount = requiredElement("#dynamic-count") as HTMLElement;
let currentReport: EnvParityReport | undefined;

function lineLabel(value: string): string {
  const count = value.split("\n").length;
  return `${String(count)} line${count === 1 ? "" : "s"}`;
}

function updateLineCounts(): void {
  exampleLines.textContent = lineLabel(exampleEditor.value);
  sourceLines.textContent = lineLabel(sourceEditor.value);
}

function markDirty(): void {
  updateLineCounts();
  resultState.className = "result-state pending";
  resultIcon.textContent = "…";
  resultLabel.textContent = "Inputs changed";
  resultTitle.textContent = "Run the check to refresh";
}

function findingElement(finding: Finding): HTMLElement {
  const article = document.createElement("article");
  article.className = `finding finding-${finding.severity}`;

  const marker = document.createElement("span");
  marker.className = "finding-marker";
  marker.textContent = finding.severity === "error" ? "×" : "!";

  const content = document.createElement("div");
  const heading = document.createElement("div");
  heading.className = "finding-heading";
  const variable = document.createElement("strong");
  variable.textContent = finding.variable ?? finding.code;
  const level = document.createElement("span");
  level.textContent = finding.severity;
  heading.append(variable, level);

  const message = document.createElement("p");
  message.textContent = finding.message;
  content.append(heading, message);

  const location = finding.locations[0];
  if (location) {
    const source = document.createElement("code");
    source.textContent = `${location.file}:${String(location.line)}`;
    content.append(source);
  }

  article.append(marker, content);
  return article;
}

function renderReport(report: EnvParityReport): void {
  currentReport = report;
  copyJsonButton.disabled = false;
  errorCount.textContent = String(report.summary.errorCount);
  warningCount.textContent = String(report.summary.warningCount);
  verifiedCount.textContent = String(report.summary.verifiedCount);
  dynamicCount.textContent = String(report.dynamicReferenceCount);

  const passed = report.summary.errorCount === 0;
  resultState.className = `result-state ${passed ? "passed" : "failed"}`;
  resultIcon.textContent = passed ? "✓" : "×";
  resultLabel.textContent = passed ? "Parity check passed" : "Review required";
  resultTitle.textContent = passed
    ? `${String(report.summary.verifiedCount)} variables verified`
    : `${String(report.summary.errorCount)} errors found`;

  if (report.findings.length === 0) {
    const success = document.createElement("div");
    success.className = "success-state";
    const icon = document.createElement("span");
    icon.textContent = "✓";
    const copy = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = "Everything lines up.";
    const detail = document.createElement("p");
    detail.textContent = "Every detected variable is documented exactly once.";
    copy.append(title, detail);
    success.append(icon, copy);
    findingsContainer.replaceChildren(success);
  } else {
    findingsContainer.replaceChildren(...report.findings.map(findingElement));
  }

  if (report.dynamicReferenceCount > 0) {
    const notice = document.createElement("p");
    notice.className = "dynamic-notice";
    notice.textContent = `${String(report.dynamicReferenceCount)} dynamic reference${report.dynamicReferenceCount === 1 ? "" : "s"} could not be resolved statically.`;
    findingsContainer.append(notice);
  }
}

function runCheck(): void {
  runButton.classList.add("running");
  const report = analyzeText({
    exampleContent: exampleEditor.value,
    sourceContent: sourceEditor.value,
    sourceFile: sourceFilename.textContent || "src/config.ts",
    strictUnused: strictUnused.checked,
  });
  renderReport(report);
  window.setTimeout(() => runButton.classList.remove("running"), 220);
}

function loadScenario(key: string): void {
  const scenario = scenarios[key] ?? scenarios["broken-ts"];
  if (!scenario) return;
  exampleEditor.value = scenario.example;
  sourceEditor.value = scenario.source;
  sourceFilename.textContent = scenario.sourceFile;
  updateLineCounts();
  runCheck();
}

async function copyText(
  value: string,
  button: HTMLButtonElement,
  successLabel: string,
): Promise<void> {
  await navigator.clipboard.writeText(value);
  const original = button.textContent || "Copy";
  button.textContent = successLabel;
  window.setTimeout(() => {
    button.textContent = original;
  }, 1400);
}

scenarioSelect.addEventListener("change", () =>
  loadScenario(scenarioSelect.value),
);
exampleEditor.addEventListener("input", markDirty);
sourceEditor.addEventListener("input", markDirty);
strictUnused.addEventListener("change", runCheck);
runButton.addEventListener("click", runCheck);
copyJsonButton.addEventListener("click", () => {
  if (currentReport)
    void copyText(
      JSON.stringify(currentReport, undefined, 2),
      copyJsonButton,
      "Copied",
    );
});
requiredElement("[data-copy-command]").addEventListener("click", (event) => {
  void copyText(
    "npx @aminhanifm/envparity check",
    event.currentTarget as HTMLButtonElement,
    "Copied",
  );
});
document.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    event.preventDefault();
    runCheck();
  }
});

loadScenario("broken-ts");
