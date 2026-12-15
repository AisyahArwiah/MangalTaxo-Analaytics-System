import type { SpeciesAbundance } from '../src/types.ts';

export interface EcologicalSummary {
  shannon_index_h: number;
  simpson_index_d: number;
  pielou_evenness_j: number;
  total_specimens: number;
  species_richness: number;
  abundance_summary: SpeciesAbundance[];
}

export function computeEcologicalIndices(
  scans: Array<{ species_id: number; scientific_name: string; common_name: string }>
): EcologicalSummary {
  const total = scans.length;
  if (total === 0) {
    return {
      shannon_index_h: 0,
      simpson_index_d: 0,
      pielou_evenness_j: 0,
      total_specimens: 0,
      species_richness: 0,
      abundance_summary: [],
    };
  }

  const counts = new Map<number, { species_id: number; scientific_name: string; common_name: string; count: number }>();
  for (const s of scans) {
    const existing = counts.get(s.species_id);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(s.species_id, {
        species_id: s.species_id,
        scientific_name: s.scientific_name,
        common_name: s.common_name,
        count: 1,
      });
    }
  }

  const S = counts.size;
  let shannonH = 0;
  let simpsonSumNumerator = 0;
  let simpsonP2 = 0;

  const abundanceSummary: SpeciesAbundance[] = [];
  for (const entry of counts.values()) {
    const pi = entry.count / total;
    shannonH -= pi * Math.log(pi);
    simpsonSumNumerator += entry.count * (entry.count - 1);
    simpsonP2 += pi * pi;
    abundanceSummary.push({
      species_id: entry.species_id,
      scientific_name: entry.scientific_name,
      common_name: entry.common_name,
      count: entry.count,
      relative_abundance_pct: Number(((entry.count / total) * 100).toFixed(2)),
    });
  }

  abundanceSummary.sort((a, b) => b.count - a.count);

  const simpsonD = total > 1
    ? 1 - simpsonSumNumerator / (total * (total - 1))
    : 1 - simpsonP2;

  const pielouJ = S > 1 ? shannonH / Math.log(S) : 1;

  return {
    shannon_index_h: Number(shannonH.toFixed(4)),
    simpson_index_d: Number(simpsonD.toFixed(4)),
    pielou_evenness_j: Number(pielouJ.toFixed(4)),
    total_specimens: total,
    species_richness: S,
    abundance_summary: abundanceSummary,
  };
}
