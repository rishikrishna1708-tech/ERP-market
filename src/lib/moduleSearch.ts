export interface ModuleSuggestion {
  key: string;
  label: string;
}

export function filterModuleSuggestions<T extends ModuleSuggestion>(modules: T[], query: string): T[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return modules.slice(0, 8);

  return modules
    .map((module, originalIndex) => {
      const haystack = `${module.label} ${module.label.replace(/management|&/gi, ' ')}`.toLowerCase();
      const label = module.label.toLowerCase();
      if (!haystack.includes(normalized)) return null;

      const startsAtWord = label.split(/[\s&-]+/).some((word) => word.startsWith(normalized));
      const score = label.startsWith(normalized) ? 0 : startsAtWord ? 1 : 2;
      return { module, score, originalIndex };
    })
    .filter((match): match is { module: T; score: number; originalIndex: number } => match !== null)
    .sort((left, right) => left.score - right.score || left.originalIndex - right.originalIndex)
    .map(({ module }) => module)
    .slice(0, 8);
}
