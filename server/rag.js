import fs from 'node:fs';

export const SUPPORTED_LANGUAGES = {
  en: { code: 'en', label: 'English', nativeLabel: 'English', scriptRegex: /[A-Za-z]/ },
  hi: { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी (Hindi)', scriptRegex: /[\u0900-\u097F]/ },
  pa: { code: 'pa', label: 'Punjabi', nativeLabel: 'ਪੰਜਾਬੀ (Punjabi)', scriptRegex: /[\u0A00-\u0A7F]/ },
  bn: { code: 'bn', label: 'Bengali', nativeLabel: 'বাংলা (Bengali)', scriptRegex: /[\u0980-\u09FF]/ },
  ta: { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ் (Tamil)', scriptRegex: /[\u0B80-\u0BFF]/ },
  es: { code: 'es', label: 'Spanish', nativeLabel: 'Español (Spanish)', scriptRegex: /[A-Za-zÁÉÍÓÚÑáéíóúñ]/ },
};

export function normalizeLanguage(lang) {
  if (typeof lang !== 'string') return 'en';
  const code = lang.trim().toLowerCase();
  return SUPPORTED_LANGUAGES[code] ? code : 'en';
}

export function getReviewedDefinitionForLanguage(term, langCode) {
  const code = normalizeLanguage(langCode);
  return term?.reviewedTranslations?.[code] || term?.reviewedDefinition || '';
}

export function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

const ADVICE_OR_DIAGNOSIS_PATTERN =
  /\b(diagnos\w*|treat\w*|medication\w*|medicine\w*|prescrib\w*|dosage|cure|consult\w*|doctor\w*|physician\w*|symptom\w*|abnormal|too high|too low|normal range|reference range|what is wrong|am i sick|should i take)\b/i;

const URL_OR_LINK_PATTERN = /(https?:\/\/|www\.|\.gov\b|\.com\b|\.org\b|\.net\b|\]\()/i;

const TERM_VALIDATION_RULES = {
  rbc: {
    requireSelf: /\b(red blood cells?|rbc)\b/i,
    forbidOthers: /\b(white blood cells?|wbc|platelets?|plt|hemoglobin|hgb|hematocrit|hct|mean corpuscular volume|mcv)\b/i,
    conceptGroups: [/\boxygen\b/i, /\b(lungs|body)\b/i],
  },
  wbc: {
    requireSelf: /\b(white blood cells?|wbc)\b/i,
    forbidOthers: /\b(red blood cells?|rbc|platelets?|plt|hemoglobin|hgb|hematocrit|hct|mean corpuscular volume|mcv)\b/i,
    conceptGroups: [/\b(infections?|diseases?)\b/i, /\bfight\w*\b/i],
  },
  plt: {
    requireSelf: /\b(platelets?|plt)\b/i,
    forbidOthers: /\b(red blood cells?|rbc|white blood cells?|wbc|hemoglobin|hgb|hematocrit|hct|mean corpuscular volume|mcv)\b/i,
    conceptGroups: [/\b(bleeding|clot\w*)\b/i],
  },
  hgb: {
    requireSelf: /\b(hemoglobin|hgb)\b/i,
    forbidOthers: /\b(white blood cells?|wbc|platelets?|plt|hematocrit|hct|mean corpuscular volume|mcv)\b/i,
    conceptGroups: [/\bprotein\b/i, /\boxygen\b/i],
  },
  hct: {
    requireSelf: /\b(hematocrit|hct)\b/i,
    forbidOthers: /\b(white blood cells?|wbc|platelets?|plt|hemoglobin|hgb|mean corpuscular volume|mcv)\b/i,
    conceptGroups: [/\b(whole blood|blood)\b/i, /\bred blood cells?\b/i],
  },
  mcv: {
    requireSelf: /\b(mean corpuscular volume|mcv)\b/i,
    forbidOthers: /\b(white blood cells?|wbc|platelets?|plt|hemoglobin|hgb|hematocrit|hct)\b/i,
    conceptGroups: [/\baverage\b/i, /\bsize\b/i, /\bred blood cells?\b/i],
  },
};

export function isDiagnosticOrAdviceQuery(text) {
  if (typeof text !== 'string') return false;
  return ADVICE_OR_DIAGNOSIS_PATTERN.test(text);
}

export function buildRagPrompt(term, language = 'en') {
  const code = normalizeLanguage(language);
  const langLabel = SUPPORTED_LANGUAGES[code].label;

  return [
    `Explain "${term.fullName} (${term.abbreviation})" in one short sentence in ${langLabel} for a college student.`,
    'Use ONLY the verified passage below.',
    'Do not add medical advice, diagnoses, normal ranges, or URLs.',
    `Term: ${term.fullName} (${term.abbreviation})`,
    `Verified passage: "${term.source.passage}"`,
  ].join('\n');
}

export function validateGeneratedExplanation(rawText, term, language = 'en') {
  const code = normalizeLanguage(language);
  if (typeof rawText !== 'string') {
    return { valid: false, reason: 'empty_response' };
  }

  const text = rawText.trim().replace(/\s+/g, ' ');
  if (!text || text.length > 320) {
    return { valid: false, reason: 'length_invalid' };
  }

  const sentenceBreaks = text.match(/[.!?।]+\s+\S/g);
  if (sentenceBreaks && sentenceBreaks.length > 0) {
    return { valid: false, reason: 'multiple_sentences' };
  }

  if (URL_OR_LINK_PATTERN.test(text)) {
    return { valid: false, reason: 'invented_link' };
  }

  if (ADVICE_OR_DIAGNOSIS_PATTERN.test(text)) {
    return { valid: false, reason: 'contains_advice_or_diagnosis' };
  }

  const rules = TERM_VALIDATION_RULES[term.id];
  if (!rules) {
    return { valid: false, reason: 'missing_validation_rules' };
  }

  if (rules.forbidOthers.test(text)) {
    return { valid: false, reason: 'wrong_term_mentioned' };
  }

  if (code === 'en') {
    if (!rules.requireSelf.test(text)) {
      return { valid: false, reason: 'missing_target_term' };
    }
    for (const pattern of rules.conceptGroups) {
      if (!pattern.test(text)) {
        return { valid: false, reason: 'unsupported_or_incomplete_meaning' };
      }
    }
  } else {
    const langMeta = SUPPORTED_LANGUAGES[code];
    if (!langMeta.scriptRegex.test(text)) {
      return { valid: false, reason: 'wrong_language_script' };
    }
  }

  return { valid: true, text };
}

function isUsableKey(val) {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  return Boolean(trimmed && !trimmed.startsWith('your_'));
}

export function getProviderCandidates(env = process.env) {
  const timeoutMs = Math.min(Number(env.LLM_TIMEOUT_MS) || 6000, 6000);
  const preferred = (env.LLM_PROVIDER || '').trim().toLowerCase();

  const geminiModel = (env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
  const geminiCandidates = ['GEMINI_API_KEY', 'GEMINI_API_KEY_2', 'GEMINI_API_KEY_3']
    .map((k) => (env[k] || '').trim())
    .filter(isUsableKey)
    .map((apiKey) => ({
      provider: 'gemini',
      apiKey,
      model: geminiModel,
      timeoutMs,
    }));

  const groqKey = (env.GROQ_API_KEY || '').trim();
  const groqCandidates = isUsableKey(groqKey)
    ? [
        {
          provider: 'groq',
          endpoint: 'https://api.groq.com/openai/v1/chat/completions',
          apiKey: groqKey,
          model: (env.GROQ_MODEL || 'openai/gpt-oss-20b').trim(),
          timeoutMs,
        },
      ]
    : [];

  const openRouterKey = (env.OPENROUTER_API_KEY || '').trim();
  const openRouterCandidates = isUsableKey(openRouterKey)
    ? [
        {
          provider: 'openrouter',
          endpoint: 'https://openrouter.ai/api/v1/chat/completions',
          apiKey: openRouterKey,
          model: (env.OPENROUTER_MODEL || 'openrouter/free').trim(),
          timeoutMs,
        },
      ]
    : [];

  const openAiKey = (env.OPENAI_API_KEY || '').trim();
  const openAiCandidates = isUsableKey(openAiKey)
    ? [
        {
          provider: 'openai',
          endpoint: 'https://api.openai.com/v1/chat/completions',
          apiKey: openAiKey,
          model: (env.OPENAI_MODEL || 'gpt-4o-mini').trim(),
          timeoutMs,
        },
      ]
    : [];

  if (preferred === 'openai') {
    return [...openAiCandidates, ...geminiCandidates, ...groqCandidates, ...openRouterCandidates];
  }
  if (preferred === 'groq') {
    return [...groqCandidates, ...geminiCandidates, ...openRouterCandidates, ...openAiCandidates];
  }
  if (preferred === 'openrouter') {
    return [...openRouterCandidates, ...geminiCandidates, ...groqCandidates, ...openAiCandidates];
  }
  return [...geminiCandidates, ...groqCandidates, ...openRouterCandidates, ...openAiCandidates];
}

export function getConfiguredProvidersSummary(env = process.env) {
  const candidates = getProviderCandidates(env);
  return {
    liveModelConfigured: candidates.length > 0,
    activeProvider: candidates[0]?.provider || 'source-only',
    configuredProviders: [...new Set(candidates.map((c) => c.provider))],
  };
}

async function callSingleCandidate(config, prompt, fetchImpl) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs);

  try {
    if (config.provider === 'gemini') {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:generateContent?key=${encodeURIComponent(config.apiKey)}`;
      const response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 110,
          },
        }),
        signal: controller.signal,
      });

      if (response.status === 429) {
        return { ok: false, reason: 'rate_limited' };
      }
      if (!response.ok) {
        return { ok: false, reason: 'provider_unavailable' };
      }
      const data = await response.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      return { ok: true, text };
    }

    const response = await fetchImpl(config.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        temperature: 0.2,
        max_tokens: 110,
        messages: [{ role: 'user', content: prompt }],
      }),
      signal: controller.signal,
    });

    if (response.status === 429) {
      return { ok: false, reason: 'rate_limited' };
    }
    if (!response.ok) {
      return { ok: false, reason: 'provider_unavailable' };
    }
    const data = await response.json();
    const text = data?.choices?.[0]?.message?.content || '';
    return { ok: true, text };
  } catch (err) {
    if (err?.name === 'AbortError') {
      return { ok: false, reason: 'provider_timeout' };
    }
    return { ok: false, reason: 'provider_unavailable' };
  } finally {
    clearTimeout(timer);
  }
}

export async function generateGroundedExplanation(term, options = {}) {
  const { fetchImpl = fetch, env = process.env, language = 'en', sourceOnly = false } = options;
  const langCode = normalizeLanguage(language);

  if (!term || !term.source || !term.source.passage) {
    return {
      status: 404,
      payload: {
        error: 'No verified source available',
        mode: 'No verified source available',
      },
    };
  }

  const reviewedExplanation = getReviewedDefinitionForLanguage(term, langCode);
  if (sourceOnly) {
    return {
      status: 200,
      payload: {
        termId: term.id,
        abbreviation: term.abbreviation,
        fullName: term.fullName,
        language: langCode,
        explanation: reviewedExplanation,
        mode: 'Source definition',
        fallbackReason: 'source_only_requested',
        source: term.source,
      },
    };
  }

  const candidates = getProviderCandidates(env);

  if (candidates.length === 0) {
    return {
      status: 200,
      payload: {
        termId: term.id,
        abbreviation: term.abbreviation,
        fullName: term.fullName,
        language: langCode,
        explanation: reviewedExplanation,
        mode: 'Source definition',
        fallbackReason: 'missing_credentials',
        source: term.source,
      },
    };
  }

  const prompt = buildRagPrompt(term, langCode);
  let lastFailureReason = 'provider_unavailable';

  for (const candidate of candidates) {
    const providerResult = await callSingleCandidate(candidate, prompt, fetchImpl);
    if (!providerResult.ok) {
      lastFailureReason = providerResult.reason;
      continue;
    }

    const validation = validateGeneratedExplanation(providerResult.text, term, langCode);
    if (!validation.valid) {
      lastFailureReason = `validation_failed:${validation.reason}`;
      continue;
    }

    return {
      status: 200,
      payload: {
        termId: term.id,
        abbreviation: term.abbreviation,
        fullName: term.fullName,
        language: langCode,
        provider: candidate.provider,
        explanation: validation.text,
        mode: 'AI explanation',
        source: term.source,
      },
    };
  }

  return {
    status: 200,
    payload: {
      termId: term.id,
      abbreviation: term.abbreviation,
      fullName: term.fullName,
      language: langCode,
      explanation: reviewedExplanation,
      mode: 'Source definition',
      fallbackReason: lastFailureReason,
      source: term.source,
    },
  };
}

export async function extractLabReportWithGemini({
  fileDataBase64,
  mimeType,
  fetchImpl = fetch,
  env = process.env,
}) {
  const geminiCandidates = getProviderCandidates(env).filter((c) => c.provider === 'gemini');
  if (geminiCandidates.length === 0) {
    return { ok: false, reason: 'missing_credentials' };
  }

  const prompt = [
    'Extract all laboratory test items visible in this sample medical report.',
    'Return ONLY a JSON object with this exact shape: {"rows":[{"symbol":"HGB","name":"Hemoglobin","value":"14.2","unit":"g/dL"}]}.',
    'STRICT SAFETY RULES:',
    '- Do NOT include any patient name, age, DOB, phone, address, ID, doctor name, or clinic name.',
    '- Do NOT add any diagnosis, clinical flags (High/Low/Normal), or treatment advice.',
    '- If a value or unit is unclear, use "—".',
  ].join('\n');

  let lastReason = 'provider_unavailable';

  for (const candidate of geminiCandidates) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.max(candidate.timeoutMs, 15000));
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(candidate.model)}:generateContent?key=${encodeURIComponent(candidate.apiKey)}`;
      const response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inlineData: { mimeType, data: fileDataBase64 } },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 1024,
          },
        }),
        signal: controller.signal,
      });

      if (response.status === 429) {
        lastReason = 'rate_limited';
        continue;
      }
      if (!response.ok) {
        lastReason = 'provider_unavailable';
        continue;
      }

      const data = await response.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const cleaned = rawText
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      const parsed = JSON.parse(cleaned);
      if (Array.isArray(parsed?.rows) && parsed.rows.length > 0) {
        return { ok: true, rows: parsed.rows };
      }
      lastReason = 'empty_extraction';
    } catch (err) {
      lastReason = err?.name === 'AbortError' ? 'provider_timeout' : 'extraction_failed';
    } finally {
      clearTimeout(timer);
    }
  }

  return { ok: false, reason: lastReason };
}

const EASY_GUIDE_FALLBACKS = {
  en: {
    whatItSays:
      'This is a Complete Blood Count (CBC) report. In simple words, it checks three main jobs in your blood: carrying oxygen for energy, fighting off germs and infections, and helping small cuts stop bleeding.',
    whomToConsult:
      'Share this report with your Family Doctor / General Physician (or a Pediatrician if the report is for a child). If specialized follow-up is ever needed, your doctor may refer you to a Hematologist (a blood specialist).',
    whatToAvoid: [
      'Avoid diagnosing yourself or worrying over a single lab number without a doctor looking at your full health picture.',
      'Avoid taking iron pills, vitamins, or medicines on your own before speaking with a doctor.',
      'Avoid skipping meals or stopping any regular prescribed medicine unless your doctor advises it.',
    ],
    questionsForDoctor: [
      'Are all of these blood counts healthy for my age?',
      'Do any of these numbers need a follow-up test or simple diet changes?',
      'Should I continue my current routine or medicines as usual?',
    ],
  },
  hi: {
    whatItSays:
      'यह एक कम्प्लीट ब्लड काउंट (CBC) रिपोर्ट है। आसान शब्दों में, यह आपके खून के तीन मुख्य कामों की जांच करती है: शरीर को ऊर्जा देने के लिए ऑक्सीजन पहुंचाना, संक्रमण से लड़ना, और चोट लगने पर खून बहने से रोकना।',
    whomToConsult:
      'इस रिपोर्ट को अपने फैमिली डॉक्टर या जनरल फिजिशियन (बच्चों के लिए पीडियाट्रिशियन) को दिखाएं। जरूरत पड़ने पर डॉक्टर आपको ब्लड स्पेशलिस्ट (हेमेटोलॉजिस्ट) के पास भेज सकते हैं।',
    whatToAvoid: [
      'किसी एक नंबर को देखकर खुद से बीमारी का अंदाजा न लगाएं और न ही घबराएं।',
      'डॉक्टर की सलाह के बिना खुद से आयरन की गोलियां, विटामिन या कोई दवा शुरू न करें।',
      'बिना डॉक्टर से पूछे अपनी नियमित दवाइयां बंद न करें।',
    ],
    questionsForDoctor: [
      'क्या मेरी उम्र के हिसाब से ये सभी ब्लड काउंट सामान्य और स्वस्थ हैं?',
      'क्या खान-पान में किसी बदलाव या दोबारा जांच की जरूरत है?',
      'क्या मुझे अपनी मौजूदा दिनचर्या या दवाइयां जारी रखनी चाहिए?',
    ],
  },
  pa: {
    whatItSays:
      'ਇਹ ਇੱਕ ਕੰਪਲੀਟ ਬਲੱਡ ਕਾਊਂਟ (CBC) ਰਿਪੋਰਟ ਹੈ। ਸੌਖੇ ਸ਼ਬਦਾਂ ਵਿੱਚ, ਇਹ ਤੁਹਾਡੇ ਖੂਨ ਦੇ ਤਿੰਨ ਮੁੱਖ ਕੰਮਾਂ ਦੀ ਜਾਂਚ ਕਰਦੀ ਹੈ: ਸਰੀਰ ਵਿੱਚ ਆਕਸੀਜਨ ਪਹੁੰਚਾਉਣਾ, ਇਨਫੈਕਸ਼ਨ ਨਾਲ ਲੜਨਾ, ਅਤੇ ਸੱਟ ਲੱਗਣ ਤੇ ਖੂਨ ਵਗਣ ਤੋਂ ਰੋਕਣਾ।',
    whomToConsult:
      'ਇਹ ਰਿਪੋਰਟ ਆਪਣੇ ਫੈਮਿਲੀ ਡਾਕਟਰ ਜਾਂ ਜਨਰਲ ਫਿਜ਼ੀਸ਼ੀਅਨ (ਬੱਚਿਆਂ ਲਈ ਬੱਚਿਆਂ ਦੇ ਡਾਕਟਰ) ਨੂੰ ਦਿਖਾਓ। ਲੋੜ ਪੈਣ ਤੇ ਉਹ ਖੂਨ ਦੇ ਮਾਹਰ (ਹੀਮਾਟੋਲੋਜਿਸਟ) ਕੋਲ ਭੇਜ ਸਕਦੇ ਹਨ।',
    whatToAvoid: [
      'ਸਿਰਫ਼ ਇੱਕ ਨੰਬਰ ਦੇਖ ਕੇ ਖੁਦ ਬਿਮਾਰੀ ਦਾ ਅੰਦਾਜ਼ਾ ਨਾ ਲਗਾਓ।',
      'ਡਾਕਟਰ ਦੀ ਸਲਾਹ ਤੋਂ ਬਿਨਾਂ ਆਪਣੇ ਆਪ ਆਇਰਨ, ਵਿਟਾਮਿਨ ਜਾਂ ਕੋਈ ਦਵਾਈ ਨਾ ਲਓ।',
      'ਡਾਕਟਰ ਨੂੰ ਪੁੱਛੇ ਬਿਨਾਂ ਆਪਣੀਆਂ ਚੱਲ ਰਹੀਆਂ ਦਵਾਈਆਂ ਬੰਦ ਨਾ ਕਰੋ।',
    ],
    questionsForDoctor: [
      'ਕੀ ਮੇਰੀ ਉਮਰ ਦੇ ਹਿਸਾਬ ਨਾਲ ਇਹ ਸਾਰੇ ਬਲੱਡ ਨੰਬਰ ਠੀਕ ਹਨ?',
      'ਕੀ ਮੈਨੂੰ ਖਾਣ-ਪੀਣ ਵਿੱਚ ਕੋਈ ਬਦਲਾਅ ਜਾਂ ਦੁਬਾਰਾ ਟੈਸਟ ਕਰਵਾਉਣ ਦੀ ਲੋੜ ਹੈ?',
      'ਕੀ ਮੈਂ ਆਪਣੀਆਂ ਮੌਜੂਦਾ ਦਵਾਈਆਂ ਅਤੇ ਰੁਟੀਨ ਜਾਰੀ ਰੱਖਾਂ?',
    ],
  },
  bn: {
    whatItSays:
      'এটি একটি কমপ্লিট ব্লাড কাউন্ট (CBC) রিপোর্ট। সহজ কথায়, এটি আপনার রক্তের তিনটি প্রধান কাজ পরীক্ষা করে: শরীরে অক্সিজেন পৌঁছে দেওয়া, সংক্রমণের বিরুদ্ধে লড়াই করা এবং রক্ত জমাট বাঁধতে সাহায্য করা।',
    whomToConsult:
      'এই রিপোর্টটি আপনার ফ্যামিলি ডাক্তার বা জেনারেল ফিজিশিয়ানের (শিশুদের ক্ষেত্রে শিশু বিশেষজ্ঞ) সাথে আলোচনা করুন। প্রয়োজনে তিনি রক্তরোগ বিশেষজ্ঞের (হেমাটোলজিস্ট) পরামর্শ নিতে বলতে পারেন।',
    whatToAvoid: [
      'শুধুমাত্র একটি সংখ্যা দেখে নিজে থেকে কোনো রোগের অনুমান করবেন না।',
      'ডাক্তারের পরামর্শ ছাড়া নিজে থেকে আয়রন ট্যাবলেট, ভিটামিন বা কোনো ওষুধ খাবেন না।',
      'ডাক্তার না বললে আপনার নিয়মিত ওষুধ খাওয়া বন্ধ করবেন না।',
    ],
    questionsForDoctor: [
      'আমার বয়স অনুযায়ী এই রক্তের রিপোর্ট কি স্বাভাবিক ও সুস্থ?',
      'খাবারের কোনো পরিবর্তন বা পরবর্তী পরীক্ষার কি প্রয়োজন আছে?',
      'আমি কি আমার বর্তমান জীবনযাত্রা ও ওষুধ আগের মতোই চালিয়ে যাব?',
    ],
  },
  ta: {
    whatItSays:
      'இது ஒரு முழு இரத்த எண்ணிக்கை (CBC) அறிக்கை ஆகும். எளிய வார்த்தைகளில், இது உங்கள் இரத்தத்தின் மூன்று முக்கிய பணிகளைப் பரிசோதிக்கிறது: ஆக்ஸிஜனை எடுத்துச் செல்லுதல், நோய்த்தொற்றுகளை எதிர்த்துப் போராடுதல் மற்றும் இரத்தப்போக்கை நிறுத்துதல்.',
    whomToConsult:
      'இந்த அறிக்கையை உங்கள் குடும்ப மருத்துவர் அல்லது பொது மருத்துவரிடம் (குழந்தைகளுக்கு குழந்தைகள் நல மருத்துவரிடம்) காட்டுங்கள். தேவைப்பட்டால் அவர்கள் இரத்தவியல் நிபுணரிடம் (Hematologist) பரிந்துரைப்பார்கள்.',
    whatToAvoid: [
      'ஒரு எண்ணை மட்டும் பார்த்து நீங்களாகவே நோயைக் கணிக்க வேண்டாம்.',
      'மருத்துவர் ஆலோசனை இல்லாமல் இரும்புச்சத்து மாத்திரைகள் அல்லது மருந்துகளை நீங்களாக எடுக்க வேண்டாம்.',
      'மருத்துவரிடம் கேட்காமல் வழக்கமான மருந்துகளை நிறுத்த வேண்டாம்.',
    ],
    questionsForDoctor: [
      'என் வயதுக்கு ஏற்ப இந்த இரத்த அளவுகள் அனைத்தும் நலமாக உள்ளனவா?',
      'உணவு மாற்றமோ அல்லது மீண்டும் பரிசோதனையோ தேவையா?',
      'எனது வழக்கமான மருந்துகளையும் உணவு முறையையும் தொடரலாமா?',
    ],
  },
  es: {
    whatItSays:
      'Este es un informe de Hemograma Completo (CBC). En palabras sencillas, revisa tres funciones clave de la sangre: llevar oxígeno para darte energía, defender el cuerpo contra infecciones y ayudar a detener el sangrado.',
    whomToConsult:
      'Comparte este informe con tu médico de cabecera o médico general (o pediatra si es para un niño). Si hiciera falta una revisión más especializada, tu médico puede derivarte a un hematólogo.',
    whatToAvoid: [
      'Evita autodiagnosticarte o preocuparte por un solo número aislado sin valoración médica.',
      'Evita tomar suplementos de hierro, vitaminas o medicamentos por tu cuenta sin consultar antes.',
      'No suspendas tus medicamentos habituales a menos que tu médico te lo indique.',
    ],
    questionsForDoctor: [
      '¿Están saludables todos estos valores para mi edad?',
      '¿Necesito algún ajuste sencillo en la alimentación o repetir algún examen?',
      '¿Debo continuar con mi rutina y medicamentos actuales?',
    ],
  },
};

function buildFallbackSimpleTakeaways(rows, langCode) {
  if (!Array.isArray(rows) || rows.length === 0) return [];
  const labelMap = {
    en: {
      rbc: 'Red Blood Cells (RBC)',
      wbc: 'White Blood Cells (WBC)',
      plt: 'Platelets (PLT)',
      hgb: 'Hemoglobin (HGB)',
      hct: 'Hematocrit (HCT)',
      mcv: 'Red Cell Size (MCV)',
    },
  };
  return rows.map((r) => {
    const valStr = r.value && r.value !== '—' ? `${r.value}${r.unit && r.unit !== '—' ? ` ${r.unit}` : ''}` : 'recorded';
    const friendlyName = labelMap.en[r.termId] || r.name || r.symbol;
    if (langCode === 'hi') {
      return `${r.symbol} (${r.name || r.symbol}): रिपोर्ट में मान ${valStr} दर्ज है।`;
    }
    return `${friendlyName}: Reported at ${valStr} in this report.`;
  });
}

export async function generateEasyReportGuide({
  rows = [],
  language = 'en',
  fetchImpl = fetch,
  env = process.env,
  sourceOnly = false,
}) {
  const langCode = normalizeLanguage(language);
  const langLabel = SUPPORTED_LANGUAGES[langCode].label;
  const fallbackBase = EASY_GUIDE_FALLBACKS[langCode] || EASY_GUIDE_FALLBACKS.en;
  const fallbackGuide = {
    mode: 'Source guide',
    language: langCode,
    whatItSays: fallbackBase.whatItSays,
    simpleTakeaways: buildFallbackSimpleTakeaways(rows, langCode),
    whomToConsult: fallbackBase.whomToConsult,
    whatToAvoid: fallbackBase.whatToAvoid,
    questionsForDoctor: fallbackBase.questionsForDoctor,
  };

  if (sourceOnly || rows.length === 0) {
    return fallbackGuide;
  }

  const candidates = getProviderCandidates(env);
  if (candidates.length === 0) {
    return fallbackGuide;
  }

  const reportSummaryLines = rows
    .map((r) => `- ${r.symbol} (${r.name}): ${r.value} ${r.unit}`)
    .join('\n');

  const prompt = [
    `You are explaining a full medical lab report to someone with zero medical background (such as an elderly grandparent, parent, or young student) in ${langLabel}.`,
    'Do NOT use complicated unit explanations as the focus—explain what the overall report says in warm, crystal-clear everyday words.',
    'STRICT SAFETY RULES: Never diagnose a disease, never prescribe drugs, and always advise consulting a qualified doctor.',
    'Return ONLY valid JSON matching this exact structure:',
    '{',
    '  "whatItSays": "2-3 very simple sentences explaining what this whole report shows about the body",',
    '  "simpleTakeaways": ["3-6 short everyday bullet points covering the listed report items in plain words"],',
    '  "whomToConsult": "1-2 clear sentences naming which type of doctor to consult (e.g. Family Doctor / General Physician, Pediatrician for children, Hematologist if referred)",',
    '  "whatToAvoid": ["3 practical things to avoid such as self-medicating, taking unprescribed supplements, or worrying over a single number alone"],',
    '  "questionsForDoctor": ["3 short helpful questions to ask the doctor during the visit"]',
    '}',
    '',
    'Report data:',
    reportSummaryLines,
  ].join('\n');

  for (const candidate of candidates) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.max(candidate.timeoutMs, 12000));
    try {
      let rawText = '';
      if (candidate.provider === 'gemini') {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(candidate.model)}:generateContent?key=${encodeURIComponent(candidate.apiKey)}`;
        const response = await fetchImpl(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.2, maxOutputTokens: 700 },
          }),
          signal: controller.signal,
        });
        if (!response.ok) continue;
        const data = await response.json();
        rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      } else {
        const response = await fetchImpl(candidate.endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${candidate.apiKey}`,
          },
          body: JSON.stringify({
            model: candidate.model,
            temperature: 0.2,
            max_tokens: 700,
            messages: [{ role: 'user', content: prompt }],
          }),
          signal: controller.signal,
        });
        if (!response.ok) continue;
        const data = await response.json();
        rawText = data?.choices?.[0]?.message?.content || '';
      }

      const cleaned = rawText
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      const parsed = JSON.parse(cleaned);
      if (
        typeof parsed?.whatItSays === 'string' &&
        parsed.whatItSays.trim() &&
        Array.isArray(parsed?.simpleTakeaways) &&
        typeof parsed?.whomToConsult === 'string' &&
        Array.isArray(parsed?.whatToAvoid) &&
        !URL_OR_LINK_PATTERN.test(cleaned)
      ) {
        return {
          mode: 'AI explanation',
          provider: candidate.provider,
          language: langCode,
          whatItSays: parsed.whatItSays.trim(),
          simpleTakeaways: parsed.simpleTakeaways.slice(0, 6).map((s) => String(s)),
          whomToConsult: parsed.whomToConsult.trim(),
          whatToAvoid: parsed.whatToAvoid.slice(0, 4).map((s) => String(s)),
          questionsForDoctor: Array.isArray(parsed.questionsForDoctor)
            ? parsed.questionsForDoctor.slice(0, 4).map((s) => String(s))
            : fallbackBase.questionsForDoctor,
        };
      }
    } catch {
      // Try next candidate
    } finally {
      clearTimeout(timer);
    }
  }

  return fallbackGuide;
}
