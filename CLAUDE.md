# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Dexter is an autonomous financial research agent built with TypeScript/Bun that uses an agentic loop architecture. It takes natural language queries about financial data, plans research tasks, executes them using tools (financial data APIs, web search), and generates data-backed answers.

## Common Commands

### Development
```bash
# Start interactive CLI
bun start

# Start with watch mode (auto-restart on file changes)
bun dev

# Type checking
bun typecheck

# Run tests
bun test

# Run tests in watch mode
bun test:watch
```

### Environment Setup
Required API keys in `.env`:
- `OPENAI_API_KEY` or `ANTHROPIC_API_KEY` or `GOOGLE_API_KEY` or `XAI_API_KEY` (at least one)
- `FINANCIAL_DATASETS_API_KEY` (required for financial data)
- `EXASEARCH_API_KEY` or `TAVILY_API_KEY` (optional, for web search - Exa preferred)
- `OLLAMA_BASE_URL` (optional, for local Ollama models)

## Architecture

### Agentic Loop (src/agent/)
The core agent architecture follows a ReAct-style loop with context compaction:

**agent.ts**: Main Agent class orchestrates the loop:
1. Receives user query
2. Calls LLM with available tools and system prompt
3. If LLM returns tool calls, executes them and yields events
4. After tool execution, generates LLM summaries for context compaction
5. Builds next iteration prompt with summaries (not full results)
6. Repeats until LLM decides it has sufficient data (no tool calls)
7. Generates final answer using full context from scratchpad

**scratchpad.ts**: Append-only JSONL persistence for agent work:
- Single source of truth for all work done in a query
- Stores: query, tool results (full data), LLM summaries, thinking
- Files persisted to `.dexter/scratchpad/` for debugging
- Provides two views: compact summaries (for iteration) and full data (for final answer)
- Handles skill deduplication (each skill can only run once per query)

**prompts.ts**: System prompt construction:
- Dynamically builds system prompt with tool descriptions and skill metadata
- Iteration prompts use LLM-generated summaries (context compaction)
- Final answer prompt uses full tool results from scratchpad
- Includes CLI-specific formatting rules (compact tables, no headers, abbreviations)

### Tools System (src/tools/)

**registry.ts**: Dynamic tool registration:
- `getToolRegistry()` returns RegisteredTool[] with name, tool instance, and rich description
- Conditionally includes tools based on environment (e.g., web_search only if API keys present)
- `buildToolDescriptions()` formats tool docs for system prompt

**financial-search.ts**: Intelligent financial data router:
- Takes natural language queries and routes to appropriate finance tools
- Uses LLM-native tool calling to select and invoke finance tools
- Executes multiple tool calls in parallel
- Aggregates results from all tools into single response
- All individual finance tools (prices, fundamentals, metrics, etc.) are in `src/tools/finance/`

**skill.ts**: Skills tool for specialized workflows:
- Skills are markdown files with YAML frontmatter (name, description) and instructions
- Discovered from: `src/skills/` (builtin), `~/.dexter/skills/` (user), `.dexter/skills/` (project)
- When invoked, skill instructions are injected into the prompt
- Skills can have associated files (e.g., `dcf/sector-wacc.md`)

### Model Abstraction (src/model/)

**llm.ts**: Unified LLM interface supporting multiple providers:
- Providers: OpenAI (default), Anthropic, Google, xAI, Ollama
- Model detection by prefix (e.g., `claude-` → Anthropic, `gemini-` → Google, `ollama:` → Ollama)
- Fast model variants (`FAST_MODELS`) used for lightweight tasks like summarization
- `callLlm()`: Single interface for all LLM calls with optional tools/structured output
- Auto-retry with exponential backoff
- Tool binding only when tools array provided

### CLI/UI (src/cli.tsx, src/components/, src/hooks/)

**cli.tsx**: Main CLI interface using Ink (React for CLI):
- Real-time streaming display of agent events
- Model selection flow (provider → model → API key confirmation/input)
- Input with history navigation (up/down arrows)
- Escape/Ctrl+C to cancel execution or selection flows
- `/model` command to switch models mid-session

**useAgentRunner.ts**: Hook managing agent execution:
- Creates Agent instance with config (model, provider, maxIterations)
- Runs agent and processes event stream (thinking, tool_start, tool_end, answer_start, done)
- Maintains history of events for display
- Provides cancellation via AbortController

**useModelSelection.ts**: Hook managing model selection flow:
- State machine: idle → provider_select → model_select → api_key_confirm → api_key_input → idle
- Validates API keys on selection, prompts user to enter if missing
- Persists selected model in InMemoryChatHistory for session continuity

### Key Patterns

**Event Streaming**: Agent yields typed events (AgentEvent union type) for real-time UI:
- `thinking`: Agent reasoning (only if followed by tool calls)
- `tool_start`, `tool_end`, `tool_error`: Tool execution progress
- `answer_start`: Final answer generation beginning
- `done`: Completion with final answer, tool call records, iteration count

**Context Compaction**: Manages LLM context window efficiently:
- During loop: Uses LLM-generated summaries (1 sentence per tool call)
- Final answer: Loads full tool results from scratchpad
- Avoids passing full data repeatedly through iteration loop

**Tool Result Format**: All tools return JSON with consistent structure:
```typescript
{
  data: any,           // Tool-specific data
  sourceUrls: string[] // Optional source URLs for citations
}
```

**Skill Deduplication**: Each skill can only execute once per query (tracked in scratchpad)

**Abort Signal Propagation**: CLI passes AbortSignal through Agent → LLM → tools for cancellation

## Testing

- Test framework: Jest with ts-jest for ESM support
- Test pattern: `**/__tests__/**/*.test.ts`
- Coverage: `src/agent/**/*.ts` (excluding tests and index files)
- Run tests: `bun test`

## Important Notes

- Uses Bun runtime (not Node.js) for performance and built-in TypeScript support
- All file paths use `.js` extensions in imports (TypeScript convention for ESM)
- Scratchpad JSONL files in `.dexter/scratchpad/` should not be committed (debugging only)
- Skills discovery happens at startup, cached in memory
- Model names must match provider patterns for correct routing (e.g., `gpt-5.2`, `claude-sonnet-4-20250514`)
