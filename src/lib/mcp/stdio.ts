import { createInterface } from "node:readline";
import { handleMcpJsonRpcRequest } from "./server";

/**
 * Standalone stdio transport entrypoint for ECHO: CTRL+HER read-only MCP tools.
 * Compile and invoke via Node: reads newline-delimited JSON-RPC 2.0 requests on stdin.
 */
const rl = createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

rl.on("line", (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;

  try {
    const parsed: unknown = JSON.parse(trimmed);
    const response = handleMcpJsonRpcRequest(parsed);
    if (response) {
      process.stdout.write(`${JSON.stringify(response)}\n`);
    }
  } catch {
    const errRes = {
      jsonrpc: "2.0",
      id: null,
      error: { code: -32700, message: "Parse error" },
    };
    process.stdout.write(`${JSON.stringify(errRes)}\n`);
  }
});
