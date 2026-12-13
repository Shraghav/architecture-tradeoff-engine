import type { WeightItem } from "@/interfaces/WeightApproval";

/**
 * Parse criterion lines and percentage weights from brief markdown content.
 */
export function parseWeightsFromContent(content: string): WeightItem[] {
  try {
    const items: WeightItem[] = [];
    content.split("\n").forEach((line, idx) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#") || /^\|?[\s:-]+\|/.test(trimmed)) return;
      const match = trimmed.match(
        /^(?:[-*]|\d+\.|\|)?\s*\*{0,2}([^:*|\n(—–-]+?)\*{0,2}\s*(?:\(|:|\||—|–|-)\s*\*{0,2}(\d{1,3})\s*%/
      );
      if (!match) return;
      const label = match[1].replaceAll("*", "").trim();
      const weight = Number.parseInt(match[2], 10);
      if (
        label &&
        !/^(total(\s+weights?)?|sum|criterion|criteria)$/i.test(label) &&
        weight >= 0 &&
        weight <= 100
      ) {
        items.push({ id: idx, label, weight, originalLabel: label });
      }
    });
    return items;
  } catch {
    return [];
  }
}

/**
 * Apply edited criterion names, weights, additions, and removals back into the brief markdown.
 */
export function applyCriteriaToContent(content: string, items: WeightItem[]): string {
  try {
    const parsedIds = new Set(parseWeightsFromContent(content).map((p) => p.id));
    const activeById = new Map(items.map((item) => [item.id, item]));
    const updatedLines: string[] = [];

    content.split("\n").forEach((line, idx) => {
      if (!parsedIds.has(idx)) {
        updatedLines.push(line);
        return;
      }
      const edited = activeById.get(idx);
      if (!edited) return;
      updatedLines.push(
        line
          .replace(edited.originalLabel, edited.label.trim() || edited.originalLabel)
          .replace(/(\d{1,3})\s*%/, `${edited.weight}%`)
      );
    });

    for (const item of items) {
      if (!parsedIds.has(item.id) && item.label.trim()) {
        updatedLines.push(`- **${item.label.trim()} (${item.weight}%):** User-added evaluation criterion.`);
      }
    }
    return updatedLines.join("\n");
  } catch {
    return content;
  }
}
