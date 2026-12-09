import React from 'react';

export function BloodComponentIllustration({ termId, className = 'w-full h-36' }) {
  switch (termId) {
    case 'rbc':
      return (
        <svg viewBox="0 0 280 140" className={className} role="img" aria-label="Red blood cells carrying oxygen">
          <rect width="280" height="140" rx="10" className="fill-slate-100 dark:fill-slate-800/60" />
          <g transform="translate(76, 70)">
            <ellipse cx="0" cy="0" rx="34" ry="22" className="fill-rose-500/85 stroke-rose-700" strokeWidth="2" />
            <ellipse cx="0" cy="0" rx="16" ry="9" className="fill-rose-700/45" />
          </g>
          <g transform="translate(155, 52)">
            <ellipse cx="0" cy="0" rx="28" ry="18" className="fill-rose-400/90 stroke-rose-700" strokeWidth="2" />
            <ellipse cx="0" cy="0" rx="13" ry="7" className="fill-rose-700/40" />
          </g>
          <circle cx="218" cy="46" r="10" className="fill-sky-500/20 stroke-sky-600" strokeWidth="1.5" />
          <text x="218" y="50" textAnchor="middle" className="fill-sky-700 dark:fill-sky-300 text-[10px] font-mono font-semibold">O2</text>
          <path d="M188 52 L203 48" className="stroke-sky-600" strokeWidth="1.5" strokeDasharray="3 2" />
          <text x="140" y="122" textAnchor="middle" className="fill-slate-600 dark:fill-slate-300 text-[11px] font-mono">
            Biconcave Disc · Oxygen Transport
          </text>
        </svg>
      );
    case 'wbc':
      return (
        <svg viewBox="0 0 280 140" className={className} role="img" aria-label="White blood cell immune defense">
          <rect width="280" height="140" rx="10" className="fill-slate-100 dark:fill-slate-800/60" />
          <g transform="translate(140, 62)">
            <circle cx="0" cy="0" r="34" className="fill-teal-500/20 stroke-teal-600 dark:stroke-teal-400" strokeWidth="2" />
            <path d="M-12,-14 C-4,-20 12,-16 14,-4 C16,8 4,18 -8,14 C-18,10 -20,-6 -12,-14 Z" className="fill-teal-600/75 dark:fill-teal-400/75" />
            <circle cx="-18" cy="14" r="4" className="fill-sky-600/70" />
            <circle cx="20" cy="-12" r="3.5" className="fill-sky-600/70" />
          </g>
          <text x="140" y="122" textAnchor="middle" className="fill-slate-600 dark:fill-slate-300 text-[11px] font-mono">
            Immune Defense · Fights Infection
          </text>
        </svg>
      );
    case 'plt':
      return (
        <svg viewBox="0 0 280 140" className={className} role="img" aria-label="Platelets helping blood to clot">
          <rect width="280" height="140" rx="10" className="fill-slate-100 dark:fill-slate-800/60" />
          <line x1="48" y1="64" x2="232" y2="64" className="stroke-slate-400 dark:stroke-slate-600" strokeWidth="1.5" strokeDasharray="4 4" />
          <line x1="70" y1="42" x2="205" y2="86" className="stroke-amber-500/60" strokeWidth="1.5" />
          <line x1="85" y1="88" x2="200" y2="40" className="stroke-amber-500/60" strokeWidth="1.5" />
          <polygon points="95,58 108,52 114,66 100,72" className="fill-amber-500/80 stroke-amber-700" strokeWidth="1.5" />
          <polygon points="134,54 148,50 152,64 138,70" className="fill-amber-400/90 stroke-amber-700" strokeWidth="1.5" />
          <polygon points="168,60 182,55 184,70 170,74" className="fill-amber-500/80 stroke-amber-700" strokeWidth="1.5" />
          <text x="140" y="122" textAnchor="middle" className="fill-slate-600 dark:fill-slate-300 text-[11px] font-mono">
            Clotting Aid · Stops Bleeding
          </text>
        </svg>
      );
    case 'hgb':
      return (
        <svg viewBox="0 0 280 140" className={className} role="img" aria-label="Hemoglobin protein inside red blood cells">
          <rect width="280" height="140" rx="10" className="fill-slate-100 dark:fill-slate-800/60" />
          <circle cx="140" cy="64" r="42" className="fill-rose-500/10 stroke-rose-400" strokeWidth="1.5" strokeDasharray="4 3" />
          <circle cx="125" cy="52" r="13" className="fill-sky-600/80" />
          <circle cx="155" cy="52" r="13" className="fill-teal-600/80" />
          <circle cx="125" cy="76" r="13" className="fill-teal-600/80" />
          <circle cx="155" cy="76" r="13" className="fill-sky-600/80" />
          <circle cx="125" cy="52" r="4" className="fill-amber-300" />
          <circle cx="155" cy="52" r="4" className="fill-amber-300" />
          <circle cx="125" cy="76" r="4" className="fill-amber-300" />
          <circle cx="155" cy="76" r="4" className="fill-amber-300" />
          <text x="140" y="122" textAnchor="middle" className="fill-slate-600 dark:fill-slate-300 text-[11px] font-mono">
            Iron-Rich Protein Inside RBCs
          </text>
        </svg>
      );
    case 'hct':
      return (
        <svg viewBox="0 0 280 140" className={className} role="img" aria-label="Hematocrit proportion of red blood cells in whole blood">
          <rect width="280" height="140" rx="10" className="fill-slate-100 dark:fill-slate-800/60" />
          <rect x="115" y="18" width="50" height="86" rx="14" className="fill-sky-100 dark:fill-slate-900 stroke-slate-400" strokeWidth="2" />
          <rect x="117" y="64" width="46" height="38" rx="10" className="fill-rose-600/85" />
          <rect x="117" y="60" width="46" height="5" className="fill-slate-200 dark:fill-slate-500" />
          <text x="64" y="42" textAnchor="end" className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono">Plasma</text>
          <line x1="70" y1="39" x2="112" y2="39" className="stroke-slate-400" strokeWidth="1" />
          <text x="218" y="84" textAnchor="start" className="fill-rose-700 dark:fill-rose-400 text-[10px] font-mono font-semibold">RBC Fraction</text>
          <line x1="168" y1="81" x2="212" y2="81" className="stroke-rose-500" strokeWidth="1" />
          <text x="140" y="124" textAnchor="middle" className="fill-slate-600 dark:fill-slate-300 text-[11px] font-mono">
            Whole Blood RBC Proportion (%)
          </text>
        </svg>
      );
    case 'mcv':
    default:
      return (
        <svg viewBox="0 0 280 140" className={className} role="img" aria-label="Mean corpuscular volume average red blood cell size">
          <rect width="280" height="140" rx="10" className="fill-slate-100 dark:fill-slate-800/60" />
          <ellipse cx="140" cy="60" rx="34" ry="22" className="fill-rose-500/80 stroke-rose-700" strokeWidth="2" />
          <ellipse cx="140" cy="60" rx="14" ry="8" className="fill-rose-700/40" />
          <line x1="106" y1="92" x2="174" y2="92" className="stroke-sky-600 dark:stroke-sky-400" strokeWidth="2" />
          <line x1="106" y1="86" x2="106" y2="98" className="stroke-sky-600 dark:stroke-sky-400" strokeWidth="2" />
          <line x1="174" y1="86" x2="174" y2="98" className="stroke-sky-600 dark:stroke-sky-400" strokeWidth="2" />
          <text x="140" y="122" textAnchor="middle" className="fill-slate-600 dark:fill-slate-300 text-[11px] font-mono">
            Average Red Cell Size (fL)
          </text>
        </svg>
      );
  }
}

export function RagArchitectureDiagram() {
  return (
    <svg viewBox="0 0 820 180" className="w-full h-auto" role="img" aria-label="MedExplain AI RAG architecture diagram">
      <rect width="820" height="180" rx="12" className="fill-slate-50 dark:fill-slate-900 stroke-slate-200 dark:stroke-slate-800" strokeWidth="1" />
      {[
        { x: 18, title: '1. Term Selection', sub: 'Stable ID Only' },
        { x: 132, title: '2. Normalization', sub: 'Case & Aliases' },
        { x: 246, title: '3. Evidence Lookup', sub: 'MedlinePlus JSON' },
        { x: 360, title: '4. AI Generation', sub: 'Multi-Key + Vision' },
        { x: 474, title: '5. Safety Validator', sub: 'Term & URL Guard' },
        { x: 588, title: '6. Citation Attach', sub: 'Local Source Record' },
        { x: 702, title: '7. Final Output', sub: 'AI / Fallback Mode' },
      ].map((node, i) => (
        <g key={node.title} transform={`translate(${node.x}, 46)`}>
          <rect width="100" height="84" rx="8" className="fill-white dark:fill-slate-800 stroke-teal-600/50 dark:stroke-teal-400/50" strokeWidth="1.5" />
          <text x="50" y="34" textAnchor="middle" className="fill-slate-900 dark:fill-slate-100 text-[10px] font-semibold">
            {node.title}
          </text>
          <text x="50" y="54" textAnchor="middle" className="fill-slate-500 dark:fill-slate-400 text-[9px] font-mono">
            {node.sub}
          </text>
          {i < 6 && (
            <path d="M102 42 L112 42" className="stroke-teal-600 dark:stroke-teal-400" strokeWidth="2" markerEnd="url(#arrow)" />
          )}
        </g>
      ))}
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" className="fill-teal-600 dark:fill-teal-400" />
        </marker>
      </defs>
    </svg>
  );
}
