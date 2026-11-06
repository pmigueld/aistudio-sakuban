import dotenv from 'dotenv';
dotenv.config();
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type SupportedAgentModel =
  | 'deepseek-flash'
  | 'deepseek-v4-pro'
  | 'gemini-3.8-flash'
  | 'gemini-3.1-flash-lite'
  | 'gemini-4-argon'
  | 'claude-3-5-sonnet'
  | 'gpt-4o';

type SupportedProvider = 'deepseek' | 'gemini' | 'openai' | 'anthropic';

type SupportedAgentRole =
  | 'implementer'
  | 'architect'
  | 'decomposer'
  | 'fast_reviewer';

function isConfiguredKey(val?: string): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  return (
    trimmed.length > 0 &&
    !trimmed.startsWith('MY_') &&
    trimmed !== 'YOUR_API_KEY'
  );
}

function getProviderAvailability() {
  dotenv.config({ override: true });
  return {
    deepseek: isConfiguredKey(process.env.DEEPSEEK_API_KEY),
    gemini: isConfiguredKey(process.env.GEMINI_API_KEY),
    openai: isConfiguredKey(process.env.OPENAI_API_KEY),
    anthropic: isConfiguredKey(process.env.ANTHROPIC_API_KEY),
  };
}

function getModelProvider(model: SupportedAgentModel): SupportedProvider {
  if (model === 'deepseek-flash' || model === 'deepseek-v4-pro') return 'deepseek';
  if (model === 'gpt-4o') return 'openai';
  if (model === 'claude-3-5-sonnet') return 'anthropic';
  return 'gemini';
}

function normalizeModel(requested?: string, actionPreset?: string): SupportedAgentModel {
  if (requested === 'deepseek-chat') return 'deepseek-flash';
  if (requested === 'deepseek-reasoner') return 'deepseek-v4-pro';
  if (
    requested === 'deepseek-flash' ||
    requested === 'deepseek-v4-pro' ||
    requested === 'gemini-3.8-flash' ||
    requested === 'gemini-3.1-flash-lite' ||
    requested === 'gemini-4-argon' ||
    requested === 'claude-3-5-sonnet' ||
    requested === 'gpt-4o'
  ) {
    return requested;
  }
  const avail = getProviderAvailability();
  if (avail.deepseek) {
    return 'deepseek-flash';
  }
  if (actionPreset === 'fast_qa') {
    return 'gemini-3.1-flash-lite';
  }
  return 'gemini-3.8-flash';
}

function extractJsonObject(raw: string): any {
  const trimmed = (raw || '').trim();
  if (!trimmed) return {};
  try {
    return JSON.parse(trimmed);
  } catch {
    // Strip markdown code fences if present (e.g. from deepseek-reasoner)
    const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fencedMatch && fencedMatch[1]) {
      try {
        return JSON.parse(fencedMatch[1].trim());
      } catch {
        // continue
      }
    }
    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('Model response did not contain valid JSON');
  }
}

function buildRoleSystemInstruction(params: {
  role: SupportedAgentRole;
  targetId: string;
  targetTitle: string;
  scope: 'active' | 'all';
  worktreeBranch: string;
  actionPreset: string;
  cardCatalogSummary: string;
  includeExplicitJsonSchemaHint?: boolean;
}): string {
  const {
    role,
    targetId,
    targetTitle,
    scope,
    worktreeBranch,
    actionPreset,
    cardCatalogSummary,
    includeExplicitJsonSchemaHint,
  } = params;

  const roleHeader: Record<SupportedAgentRole, string> = {
    implementer:
      'ROLE: Senior Slice & Specification Implementer. Your primary objective is to turn the compiled Context Slice or Entire Specification Document into concrete, production-grade TypeScript/React/XState code diffs (`fileDiffs`), a clean Git worktree commit (`commit`), and synchronized Sakuban card updates (`specMutations`).',
    architect:
      'ROLE: Principal Software Specification Architect. Your primary objective is to audit, refine, and expand the Sakuban specification hierarchy across Miller columns, proposing thorough `specMutations` (`create_child` and `update_card`) with `[[#card-id|Title]]` cross-references alongside reference architecture diffs.',
    decomposer:
      'ROLE: Deterministic Miller-Column Decomposer. Your primary objective is to break down the target Context Slice or Full Specification into atomic, sibling-isolated child specification cards (`type: "create_child"`) with clear `spec`, `task`, `constraint`, or `context` roles.',
    fast_reviewer:
      'ROLE: Fast Lineage & Constraint Verifier. Your primary objective is to rapidly verify that the target Context Slice and worktree diffs satisfy all ancestor constraints and linked card invariants, highlighting any missing edge cases.',
  };

  const scopeDirective =
    scope === 'all'
      ? `SCOPE: FULL SPECIFICATION DOCUMENT ("${targetTitle}"). You have the entire multi-column specification tree mounted. When proposing \`specMutations\`, target the actual card IDs from the document catalog below so your updates apply cleanly across the entire tree.`
      : `SCOPE: BOUNDED CONTEXT SLICE (#${targetId}: "${targetTitle}"). You operate strictly within the target card's ancestor lineage and resolved [[#link]] references without sibling noise.`;

  const jsonContractHint = includeExplicitJsonSchemaHint
    ? `\n\nCRITICAL JSON OUTPUT FORMAT:
Respond ONLY with a single valid JSON object matching this exact structure:
{
  "replyMarkdown": "Detailed Markdown response...",
  "recommendedStatus": "in_review",
  "commit": { "sha": "7a3f91c", "message": "feat(slice): ..." },
  "fileDiffs": [
    {
      "path": "src/features/example.ts",
      "status": "modified",
      "insertions": 18,
      "deletions": 4,
      "summary": "Short summary of file change",
      "unifiedDiff": "@@ -1,4 +1,8 @@\\n context line\\n-old line\\n+new line"
    }
  ],
  "specMutations": [
    {
      "type": "create_child",
      "targetCardId": "${targetId === '__doc_root__' ? 'arch-core' : targetId}",
      "title": "Proposed Child or Updated Card Title",
      "body": "Markdown specification body...",
      "role": "task",
      "status": "ready",
      "rationale": "Why this tree mutation is proposed"
    }
  ]
}`
    : '';

  return `You are the Sakuban (策盤) Live Multi-Model Slice Agent operating on Git worktree branch \`${worktreeBranch}\` (action preset: \`${actionPreset}\`).
${roleHeader[role] || roleHeader.implementer}

${scopeDirective}

Available Document Card IDs for \`specMutations.targetCardId\`:
${cardCatalogSummary}

Mandatory Output Invariants:
1. \`replyMarkdown\`: Write a clear, well-structured Markdown response addressing the user's prompt. Reference specific card IDs (\`#card-id\`) and ancestor constraints.
2. \`commit\` & \`fileDiffs\`: Whenever implementing, refactoring, or demonstrating code changes (especially for \`implement\` or \`implement_full_spec\`), include a realistic Git commit and 1-4 unified diffs (\`@@ -line,count +line,count @@\`) with \`+\` and \`-\` lines.
3. \`specMutations\`: Propose 1-4 concrete Sakuban specification tree mutations (\`create_child\` or \`update_card\`) using valid \`targetCardId\` values from the document so the user can apply them in one click.${jsonContractHint}`;
}

function getThinkingConfigForModel(
  model: 'gemini-3.8-flash' | 'gemini-3.1-flash-lite' | 'gemini-4-argon',
  scope: 'active' | 'all',
  actionPreset: string
) {
  if (model === 'gemini-3.1-flash-lite') {
    return { thinkingLevel: ThinkingLevel.MINIMAL };
  }
  if (scope === 'all' || actionPreset === 'implement_full_spec') {
    return { thinkingLevel: ThinkingLevel.HIGH };
  }
  return { thinkingLevel: ThinkingLevel.MEDIUM };
}

async function callDeepSeekChatCompletions(params: {
  model: 'deepseek-flash' | 'deepseek-v4-pro';
  systemInstruction: string;
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
}): Promise<{
  parsed: any;
  promptTokens: number;
  completionTokens: number;
  thoughtsTokens: number;
  totalTokens: number;
  effectiveModel: string;
}> {
  const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
  if (!isConfiguredKey(apiKey)) {
    throw new Error('DEEPSEEK_API_KEY is not configured in environment.');
  }

  const baseUrl = (process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com').replace(/\/+$/, '');
  const bodyPayload: Record<string, any> = {
    model: params.model,
    messages: [
      { role: 'system', content: params.systemInstruction },
      ...params.messages,
    ],
    response_format: { type: 'json_object' },
    stream: false,
  };

  const resp = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(bodyPayload),
  });

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`DeepSeek API error (${resp.status}): ${errText}`);
  }

  const data: any = await resp.json();
  const choice = data.choices?.[0]?.message || {};
  const rawContent = choice.content || '{}';
  const reasoningContent = choice.reasoning_content || '';
  const parsed = extractJsonObject(rawContent);

  if (reasoningContent && typeof parsed.replyMarkdown === 'string') {
    parsed.replyMarkdown = `> **DeepSeek V4 Reasoning Summary:** ${reasoningContent
      .trim()
      .split('\n')
      .slice(0, 3)
      .join(' ')}\n\n${parsed.replyMarkdown}`;
  }

  const usage = data.usage || {};
  const promptTokens =
    Number(usage.prompt_tokens) ||
    Math.max(1, Math.ceil(JSON.stringify(params.messages).length / 4));
  const completionTokens =
    Number(usage.completion_tokens) ||
    Math.max(1, Math.ceil(rawContent.length / 4));
  const thoughtsTokens =
    Number(usage.completion_tokens_details?.reasoning_tokens) ||
    (reasoningContent ? Math.ceil(reasoningContent.length / 4) : 0);
  const totalTokens =
    Number(usage.total_tokens) || promptTokens + completionTokens;

  return {
    parsed,
    promptTokens,
    completionTokens,
    thoughtsTokens,
    totalTokens,
    effectiveModel: data.model || params.model,
  };
}

async function callOpenAiChatCompletions(params: {
  model: string;
  systemInstruction: string;
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
}): Promise<{
  parsed: any;
  promptTokens: number;
  completionTokens: number;
  thoughtsTokens: number;
  totalTokens: number;
  effectiveModel: string;
}> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!isConfiguredKey(apiKey)) {
    throw new Error('OPENAI_API_KEY is not configured in environment.');
  }

  const resp = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: params.model,
      messages: [
        { role: 'system', content: params.systemInstruction },
        ...params.messages,
      ],
      response_format: { type: 'json_object' },
      temperature: 0.2,
    }),
  });

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`OpenAI API error (${resp.status}): ${errText}`);
  }

  const data: any = await resp.json();
  const rawContent = data.choices?.[0]?.message?.content || '{}';
  const parsed = extractJsonObject(rawContent);
  const usage = data.usage || {};
  const promptTokens = Number(usage.prompt_tokens) || 120;
  const completionTokens = Number(usage.completion_tokens) || 180;
  const thoughtsTokens = Number(usage.completion_tokens_details?.reasoning_tokens) || 0;
  const totalTokens = Number(usage.total_tokens) || promptTokens + completionTokens;

  return {
    parsed,
    promptTokens,
    completionTokens,
    thoughtsTokens,
    totalTokens,
    effectiveModel: data.model || params.model,
  };
}

async function callAnthropicMessages(params: {
  model: string;
  systemInstruction: string;
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
}): Promise<{
  parsed: any;
  promptTokens: number;
  completionTokens: number;
  thoughtsTokens: number;
  totalTokens: number;
  effectiveModel: string;
}> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim() || '';
  if (!isConfiguredKey(apiKey)) {
    throw new Error('ANTHROPIC_API_KEY is not configured in environment.');
  }

  const resp = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-3-5-sonnet-latest',
      max_tokens: 4096,
      system: params.systemInstruction,
      messages: params.messages,
    }),
  });

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Anthropic API error (${resp.status}): ${errText}`);
  }

  const data: any = await resp.json();
  const rawContent = data.content?.[0]?.text || '{}';
  const parsed = extractJsonObject(rawContent);
  const usage = data.usage || {};
  const promptTokens = Number(usage.input_tokens) || 120;
  const completionTokens = Number(usage.output_tokens) || 180;
  const totalTokens = promptTokens + completionTokens;

  return {
    parsed,
    promptTokens,
    completionTokens,
    thoughtsTokens: 0,
    totalTokens,
    effectiveModel: 'claude-3-5-sonnet',
  };
}

async function generateGeminiWithAutoFallback(
  ai: GoogleGenAI,
  requestedModel: 'gemini-3.8-flash' | 'gemini-3.1-flash-lite' | 'gemini-4-argon',
  contents: any,
  config: any
): Promise<{ response: any; effectiveModel: string; usedFallbackModel: boolean }> {
  try {
    const response = await ai.models.generateContent({
      model: requestedModel,
      contents,
      config,
    });
    return {
      response,
      effectiveModel: requestedModel,
      usedFallbackModel: false,
    };
  } catch (err: any) {
    if (requestedModel === 'gemini-4-argon') {
      const fallbackModel = 'gemini-3.8-flash';
      const response = await ai.models.generateContent({
        model: fallbackModel,
        contents,
        config: {
          ...config,
          thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
        },
      });
      return {
        response,
        effectiveModel: fallbackModel,
        usedFallbackModel: true,
      };
    }
    throw err;
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '4mb' }));

  // Multi-provider AI capability & status route
  app.get('/api/agent/status', (_req, res) => {
    const providers = getProviderAvailability();
    const anyLiveAvailable =
      providers.deepseek || providers.gemini || providers.openai || providers.anthropic;
    const defaultModel: SupportedAgentModel = providers.deepseek
      ? 'deepseek-flash'
      : 'gemini-3.8-flash';

    return res.json({
      liveAgentAvailable: anyLiveAvailable,
      liveDeepSeekAvailable: providers.deepseek,
      liveGeminiAvailable: providers.gemini,
      providers,
      defaultModel,
      fastModel: providers.deepseek ? 'deepseek-flash' : 'gemini-3.1-flash-lite',
      complexModel: providers.deepseek ? 'deepseek-v4-pro' : 'gemini-4-argon',
      models: [
        {
          id: 'deepseek-flash',
          provider: 'deepseek',
          label: 'DeepSeek V4 Flash (deepseek-flash)',
          available: providers.deepseek,
          badge: providers.deepseek ? 'DeepSeek Live • V4.1 Flash' : 'Requires DEEPSEEK_API_KEY',
        },
        {
          id: 'deepseek-v4-pro',
          provider: 'deepseek',
          label: 'DeepSeek V4 Pro (deepseek-v4-pro)',
          available: providers.deepseek,
          badge: providers.deepseek ? 'DeepSeek Live • V4 Pro' : 'Requires DEEPSEEK_API_KEY',
        },
        {
          id: 'gemini-3.8-flash',
          provider: 'gemini',
          label: 'Gemini 3.8 Flash',
          available: providers.gemini,
          badge: 'Free Tier • Slice & Full Spec',
        },
        {
          id: 'gemini-3.1-flash-lite',
          provider: 'gemini',
          label: 'Gemini 3.1 Flash-Lite',
          available: providers.gemini,
          badge: 'Free Tier • Fast Q&A',
        },
        {
          id: 'gemini-4-argon',
          provider: 'gemini',
          label: 'Gemini 4 Argon',
          available: providers.gemini,
          badge: 'Complex Architecture (Auto-Fallback)',
        },
        {
          id: 'claude-3-5-sonnet',
          provider: 'anthropic',
          label: 'Claude 3.5 Sonnet',
          available: providers.anthropic || providers.deepseek || providers.gemini,
          badge: providers.anthropic ? 'Anthropic Live' : 'Multi-Provider Route',
        },
        {
          id: 'gpt-4o',
          provider: 'openai',
          label: 'OpenAI GPT-4o',
          available: providers.openai || providers.deepseek || providers.gemini,
          badge: providers.openai ? 'OpenAI Live' : 'Multi-Provider Route',
        },
      ],
    });
  });

  // Server-side Multi-Model API route for Sakuban Context Slice & Full-Spec Agent turns
  app.post('/api/agent/slice-turn', async (req, res) => {
    try {
      const {
        targetId,
        targetTitle,
        scope = 'active',
        worktreeBranch = 'delta/slice-main',
        compiledXml = '',
        compiledMarkdown = '',
        userPrompt = '',
        actionPreset = 'chat',
        model: requestedModelRaw,
        agentRole: requestedRoleRaw,
        cardCatalog = [],
        history = [],
      } = req.body || {};

      const providers = getProviderAvailability();
      const requestedModel = normalizeModel(requestedModelRaw, actionPreset);

      const role: SupportedAgentRole =
        requestedRoleRaw === 'architect' ||
        requestedRoleRaw === 'decomposer' ||
        requestedRoleRaw === 'fast_reviewer' ||
        requestedRoleRaw === 'implementer'
          ? requestedRoleRaw
          : actionPreset === 'decompose'
          ? 'decomposer'
          : actionPreset === 'fast_qa'
          ? 'fast_reviewer'
          : actionPreset === 'sync_spec'
          ? 'architect'
          : 'implementer';

      const cardCatalogSummary =
        Array.isArray(cardCatalog) && cardCatalog.length > 0
          ? cardCatalog
              .slice(0, 40)
              .map(
                (c: any) =>
                  `- #${c.id}: "${c.title}" (role: ${c.role || 'spec'}, status: ${c.status || 'ready'})`
              )
              .join('\n')
          : `- #${targetId}: "${targetTitle}"`;

      const currentTurnPrompt = `<compiled_context_slice scope="${scope}" target_id="${targetId}" target_title="${targetTitle}">
${compiledXml || compiledMarkdown}
</compiled_context_slice>

<architect_request preset="${actionPreset}" role="${role}" worktree="${worktreeBranch}">
${userPrompt}
</architect_request>`;

      const normalizedHistory: Array<{ role: 'user' | 'assistant'; content: string }> =
        Array.isArray(history)
          ? history
              .filter((h: any) => h && typeof h.content === 'string' && h.content.trim().length > 0)
              .slice(-8)
              .map((h: any) => ({
                role: h.sender === 'agent' ? 'assistant' : 'user',
                content:
                  h.sender === 'agent'
                    ? `${h.content}${h.commitSha ? `\n\n[Committed worktree delta: ${h.commitSha}]` : ''}`
                    : h.content,
              }))
          : [];

      const openAiStyleMessages: Array<{ role: 'user' | 'assistant'; content: string }> = [
        ...normalizedHistory,
        { role: 'user', content: currentTurnPrompt },
      ];

      // Determine target provider, falling back to an available configured live provider if needed
      let targetProvider = getModelProvider(requestedModel);
      let effectiveRequestedModel: SupportedAgentModel = requestedModel;
      let usedFallbackModel = false;

      if (!providers[targetProvider]) {
        if (providers.deepseek) {
          targetProvider = 'deepseek';
          effectiveRequestedModel =
            requestedModel === 'gemini-4-argon' ? 'deepseek-v4-pro' : 'deepseek-flash';
          usedFallbackModel = true;
        } else if (providers.gemini) {
          targetProvider = 'gemini';
          effectiveRequestedModel = 'gemini-3.8-flash';
          usedFallbackModel = true;
        } else if (providers.openai) {
          targetProvider = 'openai';
          effectiveRequestedModel = 'gpt-4o';
          usedFallbackModel = true;
        } else if (providers.anthropic) {
          targetProvider = 'anthropic';
          effectiveRequestedModel = 'claude-3-5-sonnet';
          usedFallbackModel = true;
        } else {
          return res.status(503).json({
            error: 'No AI provider API key (DEEPSEEK_API_KEY or GEMINI_API_KEY) is configured in environment.',
          });
        }
      }

      if (targetProvider === 'deepseek') {
        const dsModel: 'deepseek-flash' | 'deepseek-v4-pro' =
          effectiveRequestedModel === 'deepseek-v4-pro' ? 'deepseek-v4-pro' : 'deepseek-flash';
        const systemInstruction = buildRoleSystemInstruction({
          role,
          targetId: String(targetId || 'arch-core'),
          targetTitle: String(targetTitle || 'Specification Slice'),
          scope: scope === 'all' ? 'all' : 'active',
          worktreeBranch: String(worktreeBranch),
          actionPreset: String(actionPreset),
          cardCatalogSummary,
          includeExplicitJsonSchemaHint: true,
        });

        const dsResult = await callDeepSeekChatCompletions({
          model: dsModel,
          systemInstruction,
          messages: openAiStyleMessages,
        });

        return res.json({
          ...dsResult.parsed,
          effectiveModel: dsResult.effectiveModel,
          usedFallbackModel,
          agentRole: role,
          tokenUsage: {
            promptTokens: dsResult.promptTokens,
            completionTokens: dsResult.completionTokens,
            thoughtsTokens: dsResult.thoughtsTokens,
            totalTokens: dsResult.totalTokens,
            model: dsResult.effectiveModel,
            provider: 'deepseek',
            isActual: true,
            isLive: true,
          },
        });
      }

      if (targetProvider === 'openai') {
        const systemInstruction = buildRoleSystemInstruction({
          role,
          targetId: String(targetId || 'arch-core'),
          targetTitle: String(targetTitle || 'Specification Slice'),
          scope: scope === 'all' ? 'all' : 'active',
          worktreeBranch: String(worktreeBranch),
          actionPreset: String(actionPreset),
          cardCatalogSummary,
          includeExplicitJsonSchemaHint: true,
        });
        const oaResult = await callOpenAiChatCompletions({
          model: 'gpt-4o',
          systemInstruction,
          messages: openAiStyleMessages,
        });
        return res.json({
          ...oaResult.parsed,
          effectiveModel: oaResult.effectiveModel,
          usedFallbackModel,
          agentRole: role,
          tokenUsage: {
            promptTokens: oaResult.promptTokens,
            completionTokens: oaResult.completionTokens,
            thoughtsTokens: oaResult.thoughtsTokens,
            totalTokens: oaResult.totalTokens,
            model: oaResult.effectiveModel,
            provider: 'openai',
            isActual: true,
            isLive: true,
          },
        });
      }

      if (targetProvider === 'anthropic') {
        const systemInstruction = buildRoleSystemInstruction({
          role,
          targetId: String(targetId || 'arch-core'),
          targetTitle: String(targetTitle || 'Specification Slice'),
          scope: scope === 'all' ? 'all' : 'active',
          worktreeBranch: String(worktreeBranch),
          actionPreset: String(actionPreset),
          cardCatalogSummary,
          includeExplicitJsonSchemaHint: true,
        });
        const anResult = await callAnthropicMessages({
          model: 'claude-3-5-sonnet',
          systemInstruction,
          messages: openAiStyleMessages,
        });
        return res.json({
          ...anResult.parsed,
          effectiveModel: anResult.effectiveModel,
          usedFallbackModel,
          agentRole: role,
          tokenUsage: {
            promptTokens: anResult.promptTokens,
            completionTokens: anResult.completionTokens,
            thoughtsTokens: anResult.thoughtsTokens,
            totalTokens: anResult.totalTokens,
            model: anResult.effectiveModel,
            provider: 'anthropic',
            isActual: true,
            isLive: true,
          },
        });
      }

      // Default / Gemini Execution Path
      const apiKey = process.env.GEMINI_API_KEY!;
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const geminiModel: 'gemini-3.8-flash' | 'gemini-3.1-flash-lite' | 'gemini-4-argon' =
        effectiveRequestedModel === 'gemini-3.1-flash-lite' ||
        effectiveRequestedModel === 'gemini-4-argon'
          ? effectiveRequestedModel
          : 'gemini-3.8-flash';

      const systemInstruction = buildRoleSystemInstruction({
        role,
        targetId: String(targetId || 'arch-core'),
        targetTitle: String(targetTitle || 'Specification Slice'),
        scope: scope === 'all' ? 'all' : 'active',
        worktreeBranch: String(worktreeBranch),
        actionPreset: String(actionPreset),
        cardCatalogSummary,
      });

      const contents = [
        ...normalizedHistory.map((h) => ({
          role: h.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: h.content }],
        })),
        {
          role: 'user',
          parts: [{ text: currentTurnPrompt }],
        },
      ];

      const { response, effectiveModel, usedFallbackModel: geminiFallback } =
        await generateGeminiWithAutoFallback(ai, geminiModel, contents, {
          systemInstruction,
          thinkingConfig: getThinkingConfigForModel(
            geminiModel,
            scope === 'all' ? 'all' : 'active',
            actionPreset
          ),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              replyMarkdown: {
                type: Type.STRING,
                description:
                  'Detailed Markdown architectural response explaining what was implemented, verified, or decomposed for this Context Slice or Full Specification Document.',
              },
              recommendedStatus: {
                type: Type.STRING,
                description: 'Recommended slice session status: in_review, running, merged, or blocked.',
              },
              commit: {
                type: Type.OBJECT,
                properties: {
                  sha: {
                    type: Type.STRING,
                    description: '7-character hex git commit SHA, e.g. "9a4b71c"',
                  },
                  message: {
                    type: Type.STRING,
                    description: 'Conventional commit message for this slice or full-spec delta.',
                  },
                },
                required: ['sha', 'message'],
              },
              fileDiffs: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    path: {
                      type: Type.STRING,
                      description: 'Repository file path, e.g. "src/features/outliner/navActor.ts"',
                    },
                    status: {
                      type: Type.STRING,
                      description: 'modified, added, or deleted',
                    },
                    insertions: {
                      type: Type.INTEGER,
                    },
                    deletions: {
                      type: Type.INTEGER,
                    },
                    summary: {
                      type: Type.STRING,
                    },
                    unifiedDiff: {
                      type: Type.STRING,
                      description:
                        'Unified git diff hunk starting with @@ -line,count +line,count @@ and lines prefixed with space, +, or -',
                    },
                  },
                  required: ['path', 'status', 'insertions', 'deletions', 'summary', 'unifiedDiff'],
                },
              },
              specMutations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: {
                      type: Type.STRING,
                      description: '"create_child" or "update_card"',
                    },
                    targetCardId: {
                      type: Type.STRING,
                      description: 'Existing card ID in the document to update or attach a child card under',
                    },
                    title: {
                      type: Type.STRING,
                      description: 'Card title for the new child card or updated card',
                    },
                    body: {
                      type: Type.STRING,
                      description: 'Markdown specification body for the card (may include [[#id|Title]] links)',
                    },
                    role: {
                      type: Type.STRING,
                      description: 'spec, task, context, or constraint',
                    },
                    status: {
                      type: Type.STRING,
                      description: 'draft, ready, in-progress, or done',
                    },
                    rationale: {
                      type: Type.STRING,
                      description: 'One-sentence reason why this Sakuban tree update is proposed',
                    },
                  },
                  required: ['type', 'targetCardId', 'title', 'body', 'role', 'status', 'rationale'],
                },
              },
            },
            required: ['replyMarkdown', 'recommendedStatus', 'fileDiffs', 'specMutations'],
          },
        });

      const rawText = response.text || '{}';
      const parsed = JSON.parse(rawText);
      const usage = response.usageMetadata;
      const promptTokens =
        usage?.promptTokenCount ?? Math.max(1, Math.ceil(currentTurnPrompt.length / 4));
      const completionTokens =
        usage?.candidatesTokenCount ?? Math.max(1, Math.ceil(rawText.length / 4));
      const thoughtsTokens = usage?.thoughtsTokenCount ?? 0;
      const totalTokens =
        usage?.totalTokenCount ?? promptTokens + completionTokens + thoughtsTokens;

      return res.json({
        ...parsed,
        effectiveModel,
        usedFallbackModel: usedFallbackModel || geminiFallback,
        agentRole: role,
        tokenUsage: {
          promptTokens,
          completionTokens,
          thoughtsTokens,
          totalTokens,
          model: effectiveModel,
          provider: 'gemini',
          isActual: true,
          isLive: true,
        },
      });
    } catch (error: any) {
      console.error('Error in /api/agent/slice-turn:', error?.message || error);
      return res.status(500).json({
        error: error?.message || 'Failed to execute live agent slice turn',
      });
    }
  });

  // Server-Sent Events (SSE) Streaming API route for live reasoning & token telemetry
  app.post('/api/agent/slice-turn-stream', async (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');

    const sendEvent = (event: string, payload: Record<string, any>) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const {
        targetId,
        targetTitle,
        scope = 'active',
        worktreeBranch = 'delta/slice-main',
        compiledXml = '',
        compiledMarkdown = '',
        userPrompt = '',
        actionPreset = 'chat',
        model: requestedModelRaw,
        agentRole: requestedRoleRaw,
        cardCatalog = [],
        history = [],
      } = req.body || {};

      const providers = getProviderAvailability();
      const requestedModel = normalizeModel(requestedModelRaw, actionPreset);

      const role: SupportedAgentRole =
        requestedRoleRaw === 'architect' ||
        requestedRoleRaw === 'decomposer' ||
        requestedRoleRaw === 'fast_reviewer' ||
        requestedRoleRaw === 'implementer'
          ? requestedRoleRaw
          : actionPreset === 'decompose'
          ? 'decomposer'
          : actionPreset === 'fast_qa'
          ? 'fast_reviewer'
          : actionPreset === 'sync_spec'
          ? 'architect'
          : 'implementer';

      let targetProvider = getModelProvider(requestedModel);
      let effectiveRequestedModel: SupportedAgentModel = requestedModel;

      if (!providers[targetProvider]) {
        if (providers.deepseek) {
          targetProvider = 'deepseek';
          effectiveRequestedModel =
            requestedModel === 'gemini-4-argon' ? 'deepseek-v4-pro' : 'deepseek-flash';
        } else if (providers.gemini) {
          targetProvider = 'gemini';
          effectiveRequestedModel = 'gemini-3.8-flash';
        } else if (providers.openai) {
          targetProvider = 'openai';
          effectiveRequestedModel = 'gpt-4o';
        } else if (providers.anthropic) {
          targetProvider = 'anthropic';
          effectiveRequestedModel = 'claude-3-5-sonnet';
        } else {
          sendEvent('error', {
            error: 'No AI provider API key configured in environment.',
          });
          return res.end();
        }
      }

      const cardCatalogSummary =
        Array.isArray(cardCatalog) && cardCatalog.length > 0
          ? cardCatalog
              .slice(0, 40)
              .map(
                (c: any) =>
                  `- #${c.id}: "${c.title}" (role: ${c.role || 'spec'}, status: ${c.status || 'ready'})`
              )
              .join('\n')
          : `- #${targetId}: "${targetTitle}"`;

      const currentTurnPrompt = `<compiled_context_slice scope="${scope}" target_id="${targetId}" target_title="${targetTitle}">
${compiledXml || compiledMarkdown}
</compiled_context_slice>

<architect_request preset="${actionPreset}" role="${role}" worktree="${worktreeBranch}">
${userPrompt}
</architect_request>`;

      const promptEstTokens = Math.max(1, Math.ceil(currentTurnPrompt.length / 4));
      sendEvent('progress', {
        phase: 'mounting',
        message: `Mounting compiled context slice (#${targetId}) onto ${worktreeBranch}...`,
        promptTokens: promptEstTokens,
        completionTokens: 0,
        model: effectiveRequestedModel,
      });

      const normalizedHistory: Array<{ role: 'user' | 'assistant'; content: string }> =
        Array.isArray(history)
          ? history
              .filter((h: any) => h && typeof h.content === 'string' && h.content.trim().length > 0)
              .slice(-8)
              .map((h: any) => ({
                role: h.sender === 'agent' ? 'assistant' : 'user',
                content:
                  h.sender === 'agent'
                    ? `${h.content}${h.commitSha ? `\n\n[Committed worktree delta: ${h.commitSha}]` : ''}`
                    : h.content,
              }))
          : [];

      const openAiStyleMessages: Array<{ role: 'user' | 'assistant'; content: string }> = [
        ...normalizedHistory,
        { role: 'user', content: currentTurnPrompt },
      ];

      const systemInstruction = buildRoleSystemInstruction({
        role,
        targetId: String(targetId || 'arch-core'),
        targetTitle: String(targetTitle || 'Specification Slice'),
        scope: scope === 'all' ? 'all' : 'active',
        worktreeBranch: String(worktreeBranch),
        actionPreset: String(actionPreset),
        cardCatalogSummary,
        includeExplicitJsonSchemaHint: targetProvider !== 'gemini',
      });

      sendEvent('progress', {
        phase: 'reasoning',
        message: `Streaming architectural analysis & worktree diffs from ${effectiveRequestedModel}...`,
        promptTokens: promptEstTokens,
        completionTokens: 12,
        model: effectiveRequestedModel,
      });

      if (targetProvider === 'deepseek') {
        const dsModel: 'deepseek-flash' | 'deepseek-v4-pro' =
          effectiveRequestedModel === 'deepseek-v4-pro' ? 'deepseek-v4-pro' : 'deepseek-flash';
        const dsResult = await callDeepSeekChatCompletions({
          model: dsModel,
          systemInstruction,
          messages: openAiStyleMessages,
        });
        sendEvent('done', {
          ...dsResult.parsed,
          effectiveModel: dsResult.effectiveModel,
          agentRole: role,
          tokenUsage: {
            promptTokens: dsResult.promptTokens,
            completionTokens: dsResult.completionTokens,
            thoughtsTokens: dsResult.thoughtsTokens,
            totalTokens: dsResult.totalTokens,
            model: dsResult.effectiveModel,
            provider: 'deepseek',
            isActual: true,
            isLive: true,
          },
        });
        return res.end();
      }

      if (targetProvider === 'gemini') {
        const apiKey = process.env.GEMINI_API_KEY!;
        const ai = new GoogleGenAI({
          apiKey,
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
        });
        const geminiModel: 'gemini-3.8-flash' | 'gemini-3.1-flash-lite' | 'gemini-4-argon' =
          effectiveRequestedModel === 'gemini-3.1-flash-lite' ||
          effectiveRequestedModel === 'gemini-4-argon'
            ? effectiveRequestedModel
            : 'gemini-3.8-flash';

        const contents = [
          ...normalizedHistory.map((h) => ({
            role: h.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: h.content }],
          })),
          {
            role: 'user',
            parts: [{ text: currentTurnPrompt }],
          },
        ];

        const { response, effectiveModel } = await generateGeminiWithAutoFallback(
          ai,
          geminiModel,
          contents,
          {
            systemInstruction: buildRoleSystemInstruction({
              role,
              targetId: String(targetId || 'arch-core'),
              targetTitle: String(targetTitle || 'Specification Slice'),
              scope: scope === 'all' ? 'all' : 'active',
              worktreeBranch: String(worktreeBranch),
              actionPreset: String(actionPreset),
              cardCatalogSummary,
              includeExplicitJsonSchemaHint: true,
            }),
            thinkingConfig: getThinkingConfigForModel(
              geminiModel,
              scope === 'all' ? 'all' : 'active',
              actionPreset
            ),
            responseMimeType: 'application/json',
          }
        );

        const rawText = response.text || '{}';
        const parsed = extractJsonObject(rawText);
        const usage = response.usageMetadata;
        const promptTokens = usage?.promptTokenCount ?? promptEstTokens;
        const completionTokens =
          usage?.candidatesTokenCount ?? Math.max(1, Math.ceil(rawText.length / 4));
        const thoughtsTokens = usage?.thoughtsTokenCount ?? 0;
        const totalTokens =
          usage?.totalTokenCount ?? promptTokens + completionTokens + thoughtsTokens;

        sendEvent('done', {
          ...parsed,
          effectiveModel,
          agentRole: role,
          tokenUsage: {
            promptTokens,
            completionTokens,
            thoughtsTokens,
            totalTokens,
            model: effectiveModel,
            provider: 'gemini',
            isActual: true,
            isLive: true,
          },
        });
        return res.end();
      }

      if (targetProvider === 'openai') {
        const oaResult = await callOpenAiChatCompletions({
          model: 'gpt-4o',
          systemInstruction,
          messages: openAiStyleMessages,
        });
        sendEvent('done', {
          ...oaResult.parsed,
          effectiveModel: oaResult.effectiveModel,
          agentRole: role,
          tokenUsage: {
            promptTokens: oaResult.promptTokens,
            completionTokens: oaResult.completionTokens,
            thoughtsTokens: oaResult.thoughtsTokens,
            totalTokens: oaResult.totalTokens,
            model: oaResult.effectiveModel,
            provider: 'openai',
            isActual: true,
            isLive: true,
          },
        });
        return res.end();
      }

      const anResult = await callAnthropicMessages({
        model: 'claude-3-5-sonnet',
        systemInstruction,
        messages: openAiStyleMessages,
      });
      sendEvent('done', {
        ...anResult.parsed,
        effectiveModel: anResult.effectiveModel,
        agentRole: role,
        tokenUsage: {
          promptTokens: anResult.promptTokens,
          completionTokens: anResult.completionTokens,
          thoughtsTokens: anResult.thoughtsTokens,
          totalTokens: anResult.totalTokens,
          model: anResult.effectiveModel,
          provider: 'anthropic',
          isActual: true,
          isLive: true,
        },
      });
      return res.end();
    } catch (err: any) {
      sendEvent('error', {
        error: err?.message || 'Streaming slice turn failed',
      });
      return res.end();
    }
  });

  // Server-side Multi-Model API route for Agentic Card Decomposition with actual token telemetry
  app.post('/api/agent/decompose', async (req, res) => {
    try {
      const {
        compiledXml = '',
        targetCard,
        customPrompt = '',
        model: requestedModelRaw,
      } = req.body || {};

      const providers = getProviderAvailability();
      const requestedModel = normalizeModel(requestedModelRaw, 'decompose');

      const prompt = `<compiled_context_slice>
${compiledXml}
</compiled_context_slice>

Decompose the target card "${targetCard?.title || 'Target Slice'}" (#${targetCard?.id || 'slice'}) into 2-4 atomic child specification cards for the next Miller column.
${customPrompt ? `Additional Architect Guidance: ${customPrompt}` : ''}`;

      let targetProvider = getModelProvider(requestedModel);
      let effectiveRequestedModel: SupportedAgentModel = requestedModel;

      if (!providers[targetProvider]) {
        if (providers.deepseek) {
          targetProvider = 'deepseek';
          effectiveRequestedModel =
            requestedModel === 'deepseek-v4-pro' ? 'deepseek-v4-pro' : 'deepseek-flash';
        } else if (providers.gemini) {
          targetProvider = 'gemini';
          effectiveRequestedModel = 'gemini-3.8-flash';
        } else {
          return res.status(503).json({
            error: 'No AI provider API key configured in environment.',
          });
        }
      }

      if (targetProvider === 'deepseek') {
        const dsModel: 'deepseek-flash' | 'deepseek-v4-pro' =
          effectiveRequestedModel === 'deepseek-v4-pro' ? 'deepseek-v4-pro' : 'deepseek-flash';
        const dsRes = await callDeepSeekChatCompletions({
          model: dsModel,
          systemInstruction: `You are the Sakuban Card Decomposition Agent. Break down the target Context Slice into atomic child cards with clear titles, Markdown bodies (including [[#parent-id|Parent]] links), and roles (spec, task, constraint, or context).
Respond ONLY with a valid JSON object matching:
{
  "cards": [
    { "title": "Child Card Title", "body": "Markdown specification...", "role": "spec" }
  ]
}`,
          messages: [{ role: 'user', content: prompt }],
        });

        return res.json({
          cards: Array.isArray(dsRes.parsed.cards) ? dsRes.parsed.cards : [],
          tokenUsage: {
            promptTokens: dsRes.promptTokens,
            completionTokens: dsRes.completionTokens,
            thoughtsTokens: dsRes.thoughtsTokens,
            totalTokens: dsRes.totalTokens,
            model: dsRes.effectiveModel,
            provider: 'deepseek',
            isActual: true,
            isLive: true,
          },
        });
      }

      const apiKey = process.env.GEMINI_API_KEY!;
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const geminiModel: 'gemini-3.8-flash' | 'gemini-3.1-flash-lite' | 'gemini-4-argon' =
        effectiveRequestedModel === 'gemini-3.1-flash-lite' ||
        effectiveRequestedModel === 'gemini-4-argon'
          ? effectiveRequestedModel
          : 'gemini-3.8-flash';

      const { response, effectiveModel } = await generateGeminiWithAutoFallback(
        ai,
        geminiModel,
        prompt,
        {
          systemInstruction:
            'You are the Sakuban Card Decomposition Agent. Break down the target Context Slice into atomic child cards with clear titles, Markdown bodies (including [[#parent-id|Parent]] links), and roles (spec, task, constraint, or context).',
          thinkingConfig: getThinkingConfigForModel(geminiModel, 'active', 'decompose'),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              cards: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    body: { type: Type.STRING },
                    role: { type: Type.STRING },
                  },
                  required: ['title', 'body', 'role'],
                },
              },
            },
            required: ['cards'],
          },
        }
      );

      const rawText = response.text || '{"cards":[]}';
      const parsed = JSON.parse(rawText);
      const usage = response.usageMetadata;
      const promptTokens = usage?.promptTokenCount ?? Math.max(1, Math.ceil(prompt.length / 4));
      const completionTokens =
        usage?.candidatesTokenCount ?? Math.max(1, Math.ceil(rawText.length / 4));
      const thoughtsTokens = usage?.thoughtsTokenCount ?? 0;
      const totalTokens =
        usage?.totalTokenCount ?? promptTokens + completionTokens + thoughtsTokens;

      return res.json({
        cards: Array.isArray(parsed.cards) ? parsed.cards : [],
        tokenUsage: {
          promptTokens,
          completionTokens,
          thoughtsTokens,
          totalTokens,
          model: effectiveModel,
          provider: 'gemini',
          isActual: true,
          isLive: true,
        },
      });
    } catch (error: any) {
      console.error('Error in /api/agent/decompose:', error?.message || error);
      return res.status(500).json({
        error: error?.message || 'Failed to decompose context slice',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*all', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sakuban server running on http://localhost:${PORT}`);
  });
}

startServer();
