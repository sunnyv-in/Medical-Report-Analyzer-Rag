const PII_LINE_PATTERN = /^\s*(patient(\s*name)?|name|dob|date\s*of\s*birth|age|sex|gender|phone|mobile|email|address|mrn|doctor|physician|hospital|clinic)\s*[:=-]/i;

const KNOWN_UNSUPPORTED_LAB_NAMES = [
  'glucose',
  'cholesterol',
  'creatinine',
  'ferritin',
  'tsh',
  'alt',
  'ast',
  'bilirubin',
  'sodium',
  'potassium',
  'calcium',
  'hba1c',
  'triglycerides',
];

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractValueAndUnit(fragment) {
  if (!fragment) return { value: '—', unit: '—' };
  const match = fragment.match(
    /(\d+(?:\.\d+)?)\s*([x×*]?\s*10\^?\d+(?:\/[A-Za-zµuL0-9.]+)?|[A-Za-z%µu]+(?:\/[A-Za-zµuL0-9.]+)*)?/i
  );
  if (!match) return { value: '—', unit: '—' };
  let unit = (match[2] || '').trim();
  if (/^[x×*]$/i.test(unit)) {
    unit = '';
  }
  return {
    value: match[1],
    unit: unit || '—',
  };
}

function findMatchingTermInLine(line, terms) {
  const lower = line.toLowerCase().replace(/\s+/g, ' ');
  // Check longer aliases/full names first so "red blood cells" matches cleanly before short tokens
  const candidates = [];
  for (const term of terms) {
    const aliases = [term.fullName, term.abbreviation, ...(term.aliases || [])];
    for (const alias of aliases) {
      candidates.push({ term, alias: alias.toLowerCase() });
    }
  }
  candidates.sort((a, b) => b.alias.length - a.alias.length);

  for (const { term, alias } of candidates) {
    const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegExp(alias)}([^a-z0-9]|$)`, 'i');
    if (pattern.test(lower)) {
      return term;
    }
  }
  return null;
}

function findUnsupportedTermInLine(line) {
  for (const name of KNOWN_UNSUPPORTED_LAB_NAMES) {
    const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegExp(name)}([^a-z0-9]|$)`, 'i');
    if (pattern.test(line)) {
      return {
        termId: name,
        symbol: name.toUpperCase(),
        name: name.charAt(0).toUpperCase() + name.slice(1),
        verified: false,
      };
    }
  }
  return null;
}

export function parseUploadedReport({ content, filename = 'uploaded-report.txt', terms = [] }) {
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('Report content is empty.');
  }

  const trimmed = content.trim();
  const rows = [];
  const seenIds = new Set();
  let strippedPiiLines = 0;

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      const rawRows = Array.isArray(parsed) ? parsed : Array.isArray(parsed.rows) ? parsed.rows : [];
      for (const item of rawRows) {
        const label = String(item.termId || item.symbol || item.name || item.term || '').trim();
        if (!label) continue;
        const matched = findMatchingTermInLine(label, terms);
        if (matched && !seenIds.has(matched.id)) {
          seenIds.add(matched.id);
          rows.push({
            termId: matched.id,
            symbol: matched.abbreviation,
            name: matched.fullName,
            value: String(item.value ?? '—'),
            unit: String(item.unit ?? '—'),
            verified: true,
          });
        } else if (!matched && !seenIds.has(label.toLowerCase())) {
          seenIds.add(label.toLowerCase());
          rows.push({
            termId: label.toLowerCase(),
            symbol: label.toUpperCase().slice(0, 12),
            name: label,
            value: String(item.value ?? '—'),
            unit: String(item.unit ?? '—'),
            verified: false,
          });
        }
      }
    } catch {
      throw new Error('Invalid JSON report format.');
    }
  } else {
    const lines = trimmed.split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;

      if (PII_LINE_PATTERN.test(line)) {
        strippedPiiLines += 1;
        continue;
      }

      // Skip CSV header row
      if (/^(term|test|name)\s*,\s*value/i.test(line)) continue;

      const matched = findMatchingTermInLine(line, terms);
      if (matched) {
        if (seenIds.has(matched.id)) continue;
        seenIds.add(matched.id);

        // Extract numeric value from remainder after alias or CSV columns
        const csvParts = line.includes(',') ? line.split(',').map((s) => s.trim()) : null;
        let value = '—';
        let unit = '—';
        if (csvParts && csvParts.length >= 2) {
          const parsedCsv = extractValueAndUnit(`${csvParts[1]} ${csvParts[2] || ''}`);
          value = parsedCsv.value;
          unit = csvParts[2] || parsedCsv.unit;
        } else {
          const cleanedForNum = line.replace(
            new RegExp(escapeRegExp(matched.fullName), 'i'),
            ''
          ).replace(new RegExp(`\\b${escapeRegExp(matched.abbreviation)}\\b`, 'i'), '');
          const extracted = extractValueAndUnit(cleanedForNum);
          value = extracted.value;
          unit = extracted.unit;
        }

        rows.push({
          termId: matched.id,
          symbol: matched.abbreviation,
          name: matched.fullName,
          value,
          unit,
          verified: true,
        });
        continue;
      }

      const unsupported = findUnsupportedTermInLine(line);
      if (unsupported && !seenIds.has(unsupported.termId)) {
        seenIds.add(unsupported.termId);
        const extracted = extractValueAndUnit(line.replace(new RegExp(unsupported.name, 'i'), ''));
        rows.push({
          ...unsupported,
          value: extracted.value,
          unit: extracted.unit,
        });
      }
    }
  }

  if (rows.length === 0) {
    throw new Error(
      'No recognizable lab terms found. Try including terms such as RBC, WBC, PLT, HGB, HCT, or MCV.'
    );
  }

  return {
    reportTitle: `Uploaded Sample Report (${filename})`,
    reportBadge: 'Uploaded Sample • Research Only',
    disclaimer:
      'Synthetic/sample upload for educational term explanation only. Personal identifiers are ignored; no diagnoses or clinical flags are generated.',
    isUploaded: true,
    strippedPiiLines,
    rows,
  };
}
