import type { AiSettings, AiTaskMode } from '../types';

export interface AiCompletionResult {
  text: string;
  flashcards?: Array<{ question: string; answer: string }>;
}

const MODE_PROMPTS: Record<AiTaskMode, string> = {
  explain:
    'Explain this passage clearly and concisely in plain prose. Keep fidelity to the quoted text and avoid inventing facts beyond it.',
  'first-principles':
    'Break this passage down from first principles: identify the core assumption, underlying mechanism, and a concrete mental model or analogy.',
  vocabulary:
    'Identify key terms, nuanced words, or technical concepts in this passage. Give brief definitions and etymology or usage context in Markdown bullets.',
  summary:
    'Summarize the main argument and key takeaways of this passage in 3–5 crisp bullets, anchored strictly to the text provided.',
  quiz:
    'Write 3 thoughtful comprehension questions based strictly on this passage, with brief model answers hidden below a divider.',
  flashcards:
    'Generate 3 spaced-repetition flashcards from this passage. Respond strictly as JSON array: [{"question":"...","answer":"..."}]. No extra prose.',
};

export async function runConsentedAiRequest(
  settings: AiSettings,
  mode: AiTaskMode,
  passage: string,
  bookTitle: string,
  signal?: AbortSignal,
): Promise<AiCompletionResult> {
  if (!settings.enabled) {
    throw new Error('Optional AI tools are disabled. Enable them in Settings → Optional AI.');
  }
  if (!settings.endpoint.trim()) {
    throw new Error('Configure a local or custom endpoint URL first (e.g. Ollama / Qwen on Ubuntu).');
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (settings.apiKey.trim()) {
    headers.Authorization = `Bearer ${settings.apiKey.trim()}`;
  }

  const body = {
    model: settings.model.trim() || 'qwen2.5:7b',
    temperature: 0.3,
    messages: [
      {
        role: 'system',
        content:
          'You are a careful, concise reading companion inside Folio, a private book reader. Answer strictly using the passage the reader consented to share.',
      },
      {
        role: 'user',
        content: `Book: ${bookTitle}\nTask: ${MODE_PROMPTS[mode]}\n\nPassage:\n"""\n${passage}\n"""`,
      },
    ],
  };

  const res = await fetch(settings.endpoint.trim(), {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Endpoint returned ${res.status}${errText ? `: ${errText.slice(0, 140)}` : ''}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    message?: { content?: string };
    response?: string;
  };

  const text =
    data.choices?.[0]?.message?.content ?? data.message?.content ?? data.response ?? '';
  if (!text.trim()) {
    throw new Error('The endpoint responded with an empty message.');
  }

  if (mode === 'flashcards') {
    try {
      const jsonMatch = text.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]) as Array<{ question?: string; answer?: string }>;
        const cards = parsed
          .filter((c) => c.question && c.answer)
          .map((c) => ({ question: String(c.question), answer: String(c.answer) }));
        if (cards.length > 0) {
          return { text, flashcards: cards };
        }
      }
    } catch {
      // fall back to showing raw text
    }
  }

  return { text };
}
