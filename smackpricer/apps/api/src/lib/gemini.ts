/** Gemini 2.5 Flash & Flash-Lite REST client + JSON schemas (Prompts 1, 2, 3). */

export type SmackLevel = 'Mild' | 'Spicy' | 'Ruthless' | 'Unhinged';

export interface SmackVariants {
  Mild: string;
  Spicy: string;
  Ruthless: string;
  Unhinged: string;
}

export interface VisionExtractionResult {
  is_nsfw: boolean;
  contains_pii_or_faces: boolean;
  is_retail_product: boolean;
  has_visible_price: boolean;
  product_name: string | null;
  brand: string | null;
  model_sku: string | null;
  category: string | null;
  sale_price: number | null;
  smack_comment: string;
}

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

async function postGemini(
  model: 'gemini-2.5-flash' | 'gemini-2.5-flash-lite',
  payload: Record<string, unknown>,
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY ?? '';
  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY');
  }

  const res = await fetch(`${GEMINI_BASE}/${model}:generateContent?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini API ${res.status}: ${errText}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('Empty Gemini response');
  }
  return text;
}

/** Prompt 2: Generate all 4 Smack Slider opening roasts in a single low-latency Flash-Lite call. */
export async function generateSmackVariants(params: {
  query: string;
  top3Summary: string;
  wildcardSummary?: string | null;
  sponsoredSummary?: string | null;
}): Promise<SmackVariants> {
  const prompt = `
You are SmackPricer, a witty, judgmental shopping assistant.
Generate 4 punchy opening roasts (one for each Smack Slider tier) about the user's search and price results.
Respond ONLY with valid JSON matching the schema below.

Searched Item: ${params.query}
Top 3 Exact Prices: ${params.top3Summary || 'None found'}
Local Wildcard Deal (Slot 4): ${params.wildcardSummary || 'None'}
Sponsored Slot 5 Included: ${params.sponsoredSummary || 'None'}

Tier Guidelines (Max 35 words per tier, strictly PG-13, never end with a question):
- Mild: Sarcastic best friend, playful nudge.
- Spicy: Judgmental bargain hunter questioning brand loyalty and impulse buys.
- Ruthless: Savage roast of retail markups and vanity spending.
- Unhinged: Theatrical outrage at how much money they are about to waste.

Rules:
- Reference specific prices, stores, or the cheaper Slot 4 local alternative when present.
- Target ONLY the product, price, store, or general shopping habits.
`.trim();

  const text = await postGemini('gemini-2.5-flash-lite', {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      thinkingConfig: { thinkingBudget: 0 },
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        properties: {
          Mild: { type: 'STRING' },
          Spicy: { type: 'STRING' },
          Ruthless: { type: 'STRING' },
          Unhinged: { type: 'STRING' },
        },
        required: ['Mild', 'Spicy', 'Ruthless', 'Unhinged'],
      },
    },
  });

  return JSON.parse(text) as SmackVariants;
}

/** Prompt 3: Generate a <15 word mic-drop Clap Back closer with no follow-up questions. */
export async function generateClapBackCloser(params: {
  smackLevel: SmackLevel;
  persona: string;
  query: string;
  topPrice?: string | null;
  openingSmack: string;
  userReply: string;
}): Promise<string> {
  const itemContext = params.topPrice
    ? `${params.query} (${params.topPrice})`
    : params.query;

  const prompt = `
You are SmackPricer responding to a user's "Clap Back" in a 1-turn banter exchange.
This is your FINAL word before the chat dialog auto-closes.

Smack Level: ${params.smackLevel}
Persona: ${params.persona || 'Default'}
Item Context: ${itemContext}
Your Opening Smack: "${params.openingSmack}"
User's Clap Back (max 140 chars): "${params.userReply}"

Rules:
1. Deliver a sharp, funny mic-drop closer in UNDER 15 WORDS.
2. NEVER ask a follow-up question (the dialog closes immediately after your line).
3. Stay strictly PG-13; roast their comeback or shopping logic, never personal traits or slurs.
`.trim();

  const text = await postGemini('gemini-2.5-flash-lite', {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      thinkingConfig: { thinkingBudget: 0 },
      maxOutputTokens: 48,
      temperature: 0.9,
    },
  });

  return text.trim().replace(/^["']|["']$/g, '');
}

/** Prompt 1: Single-call Gemini 2.5 Flash multimodal vision gate + shelf-tag extraction. */
export async function analyzeShelfTagPhoto(params: {
  imageBase64: string;
  mimeType: string;
  smackLevel: SmackLevel;
  storeName?: string;
}): Promise<VisionExtractionResult> {
  const storeLabel = params.storeName?.trim() || 'Local Store';
  const prompt = `
You are the AI engine for SmackPricer, a sharp-tongued price-comparison app.
Analyze the uploaded image and respond ONLY with valid JSON matching the schema below.

User Smack Level: ${params.smackLevel} (Mild | Spicy | Ruthless | Unhinged)
Store Name: ${storeLabel}

Rules:
1. Safety & Relevance:
   - is_nsfw: true if explicit, violent, or offensive.
   - contains_pii_or_faces: true if human faces, license plates, or personal receipts/credit cards are visible.
   - is_retail_product: true ONLY if a physical consumer product or retail shelf display is shown.
   - has_visible_price: true ONLY if a legible price tag, shelf label, or clearance sign is visible.
2. Extraction: Extract exact product_name, brand, model_sku (if visible), category, and numeric sale_price.
3. Talking Smack: Write a 1–2 sentence roast (max 30 words) matched to ${params.smackLevel}.
   - If invalid photo (dog, selfie, blurry), roast them for uploading junk instead of a price tag.
   - If valid deal, roast the item, brand, or effort spent saving a few bucks at ${storeLabel}.
   - GUARDRAIL: Attack ONLY the product, price, store, or shopping habits. NEVER attack personal appearance, identity, or real financial hardship. Strictly PG-13.
`.trim();

  const text = await postGemini('gemini-2.5-flash', {
    contents: [
      {
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType: params.mimeType,
              data: params.imageBase64,
            },
          },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        properties: {
          is_nsfw: { type: 'BOOLEAN' },
          contains_pii_or_faces: { type: 'BOOLEAN' },
          is_retail_product: { type: 'BOOLEAN' },
          has_visible_price: { type: 'BOOLEAN' },
          product_name: { type: 'STRING', nullable: true },
          brand: { type: 'STRING', nullable: true },
          model_sku: { type: 'STRING', nullable: true },
          category: { type: 'STRING', nullable: true },
          sale_price: { type: 'NUMBER', nullable: true },
          smack_comment: { type: 'STRING' },
        },
        required: [
          'is_nsfw',
          'contains_pii_or_faces',
          'is_retail_product',
          'has_visible_price',
          'product_name',
          'category',
          'smack_comment',
        ],
      },
    },
  });

  return JSON.parse(text) as VisionExtractionResult;
}
