# wgblas-mcp

An [MCP](https://modelcontextprotocol.io) server for the
[wgblas](https://github.com/manit2004/wgblas) docs — the API reference and the
developer docs — so an AI assistant can search and read them while it helps
you write wgblas code.

## Install

**Claude Code**

```bash
claude mcp add wgblas-docs -- npx -y wgblas-mcp
```

**Claude Desktop, Cursor, VS Code, or any MCP client** — add to its MCP config:

```json
{
  "mcpServers": {
    "wgblas-docs": {
      "command": "npx",
      "args": ["-y", "wgblas-mcp"]
    }
  }
}
```

Requires Node.js 18 or later.

## Tools

| Tool | What it does |
|---|---|
| `search_docs(query, limit?)` | Finds symbols by name, module path, or summary text — e.g. `sgemm`, `triangular solve`. |
| `get_doc(name)` | Full docs for one symbol: every signature with parameter types, parameter descriptions, `@returns`/`@throws`/`@see`/`@example`, members, and a link to the source. |
| `list_modules()` | The docs' module tree: `docs` (the public API), `devdocs` (how wgblas is built), tests, benchmarks, examples. |

## License

Apache-2.0
