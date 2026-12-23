import { GoogleGenAI } from '@google/genai';

export const ai = new GoogleGenAI({
  apiKey: process.env['GEMINI_API_KEY'],
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

export const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const MODEL_FAILOVER_CHAIN = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen', 'gemini-helium'] as const;

export interface GroundingSource {
  url: string;
  title?: string;
}

export function extractCitations(interaction: {
  steps?: Array<{
    type?: string;
    content?: Array<{
      type?: string;
      annotations?: Array<{ type?: string; url?: string; title?: string }>;
    }>;
  }>;
}): GroundingSource[] {
  const seen = new Set<string>();
  const sources: GroundingSource[] = [];
  for (const step of interaction.steps ?? []) {
    if (step.type === 'model_output') {
      for (const block of step.content ?? []) {
        if (block.type === 'text') {
          for (const ann of block.annotations ?? []) {
            if (ann.type === 'url_citation' && ann.url && !seen.has(ann.url)) {
              seen.add(ann.url);
              sources.push({ url: ann.url, title: ann.title });
            }
          }
        }
      }
    }
  }
  return sources;
}

function getHttpStatus(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const rec = error as { status?: number; statusCode?: number; cause?: { statusCode?: number } };
  return rec.status ?? rec.statusCode ?? rec.cause?.statusCode;
}

function isDailyQuotaError(rawMsg: string): boolean {
  const lower = rawMsg.toLowerCase();
  return (
    lower.includes('per day') ||
    lower.includes('requests per day') ||
    lower.includes('daily') ||
    lower.includes('limit: 0')
  );
}

export function formatGeminiError(error: unknown): { status: number; message: string } {
  const code = getHttpStatus(error);
  const rawMsg = error instanceof Error ? error.message : String(error ?? '');

  if (code === 429 || rawMsg.includes('quota') || rawMsg.includes('429') || rawMsg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'AI request limit reached right now. Please wait a moment and try again, or select a billing-enabled API key in Settings > Secrets to increase your quota.',
    };
  }
  if (code === 403 || code === 401 || rawMsg.includes('API_KEY_INVALID') || rawMsg.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: 'Please check your Gemini API key configuration in Settings > Secrets.',
    };
  }
  return {
    status: 500,
    message: 'Unable to complete the AI request right now. Please try again.',
  };
}

export async function runGeminiText(params: {
  input: string;
  systemInstruction?: string;
  thinkingLevel?: 'minimal' | 'low' | 'medium' | 'high';
  jsonMode?: boolean;
}): Promise<{ text: string; citations: GroundingSource[] }> {
  let lastError: unknown;

  for (const model of MODEL_FAILOVER_CHAIN) {
    // gemini-4-hydrogen does not support 'minimal' thinking_level
    const requestedLevel = params.thinkingLevel ?? 'low';
    const effectiveThinkingLevel =
      model === 'gemini-4-hydrogen' && requestedLevel === 'minimal' ? 'low' : requestedLevel;

    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const interaction = await ai.interactions.create({
          model,
          input: params.input,
          system_instruction: params.systemInstruction,
          generation_config: {
            thinking_level: effectiveThinkingLevel,
          },
          ...(params.jsonMode
            ? { response_format: { type: 'text' as const, mime_type: 'application/json' } }
            : {}),
          store: false,
        });

        return {
          text: interaction.output_text ?? '',
          citations: extractCitations(interaction),
        };
      } catch (error) {
        lastError = error;
        const code = getHttpStatus(error);
        const rawMsg = error instanceof Error ? error.message : String(error ?? '');
        const isRateLimit =
          code === 429 ||
          rawMsg.includes('429') ||
          rawMsg.includes('too_many_requests') ||
          rawMsg.includes('RESOURCE_EXHAUSTED') ||
          rawMsg.includes('quota');

        if (!isRateLimit) {
          throw error;
        }

        // Daily quota exhaustion won't clear on short retry: fail over to next model immediately
        if (isDailyQuotaError(rawMsg) || attempt === 2) {
          console.warn(`Gemini model ${model} rate-limited; failing over if another model is available.`);
          break;
        }

        const waitMs = 1200 + Math.floor(Math.random() * 400);
        await new Promise((resolve) => setTimeout(resolve, waitMs));
      }
    }
  }

  throw lastError;
}

export function safeParseJson<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const startObj = trimmed.indexOf('{');
    const startArr = trimmed.indexOf('[');
    const start =
      startObj === -1 ? startArr : startArr === -1 ? startObj : Math.min(startObj, startArr);
    if (start === -1) return fallback;
    const isArr = trimmed[start] === '[';
    const end = trimmed.lastIndexOf(isArr ? ']' : '}');
    if (end <= start) return fallback;
    try {
      return JSON.parse(trimmed.slice(start, end + 1)) as T;
    } catch {
      return fallback;
    }
  }
}
