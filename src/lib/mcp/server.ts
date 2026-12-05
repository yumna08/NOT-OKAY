import { executeMcpTool, listMcpTools } from "./tools";

export interface JsonRpcRequest {
  jsonrpc: "2.0";
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

/**
 * Handles standard MCP JSON-RPC 2.0 messages cleanly for read-only tool inspection
 * and execution (`initialize`, `ping`, `tools/list`, `tools/call`).
 */
export function handleMcpJsonRpcRequest(raw: unknown): JsonRpcResponse | null {
  if (!raw || typeof raw !== "object") {
    return {
      jsonrpc: "2.0",
      id: null,
      error: { code: -32600, message: "Invalid JSON-RPC request." },
    };
  }

  const req = raw as Partial<JsonRpcRequest>;
  const id = req.id ?? null;

  if (req.jsonrpc !== "2.0" || typeof req.method !== "string") {
    return {
      jsonrpc: "2.0",
      id,
      error: { code: -32600, message: "Malformed JSON-RPC 2.0 envelope." },
    };
  }

  // Notifications carry no id and expect no JSON-RPC response.
  if (req.method.startsWith("notifications/") && req.id === undefined) {
    return null;
  }

  switch (req.method) {
    case "initialize":
      return {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: "2024-11-05",
          capabilities: {
            tools: { listChanged: false },
          },
          serverInfo: {
            name: "echo-ctrl-her-mcp",
            version: "1.0.0",
          },
        },
      };

    case "ping":
      return {
        jsonrpc: "2.0",
        id,
        result: {},
      };

    case "tools/list":
      return {
        jsonrpc: "2.0",
        id,
        result: {
          tools: listMcpTools(),
        },
      };

    case "tools/call": {
      const params = req.params ?? {};
      const toolName =
        typeof params.name === "string" ? params.name.trim() : "";
      if (!toolName) {
        return {
          jsonrpc: "2.0",
          id,
          error: {
            code: -32602,
            message: "Missing tool name in tools/call params.",
          },
        };
      }

      const execution = executeMcpTool(toolName, params.arguments ?? {});
      if (!execution.ok) {
        if (execution.code === "TOOL_NOT_FOUND") {
          return {
            jsonrpc: "2.0",
            id,
            error: { code: -32601, message: execution.message },
          };
        }
        return {
          jsonrpc: "2.0",
          id,
          error: { code: -32602, message: execution.message },
        };
      }

      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [
            {
              type: "text",
              text: JSON.stringify(execution.data),
            },
          ],
          isError: false,
        },
      };
    }

    default:
      return {
        jsonrpc: "2.0",
        id,
        error: {
          code: -32601,
          message: `Method "${req.method}" is not supported by this read-only MCP server.`,
        },
      };
  }
}
