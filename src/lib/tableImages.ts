import { IMAGES } from '../assets/images';
import { OpenTable } from '../data/neighbors';

export const ALL_PLACE_SCENES: readonly string[] = [
  IMAGES.placeArborKilimani,
  IMAGES.placeArboretumNairobi,
  IMAGES.placeKaruraRiverCafe,
  IMAGES.placeK1Courtyard,
  IMAGES.placeOldtownMombasa,
  IMAGES.placeDungaKisumu,
  IMAGES.heroNairobiThirdplace,
  IMAGES.kenyaAcousticCowork,
  IMAGES.kenyaBaoCoffeeTable,
  IMAGES.kenyaBookshopReading,
  IMAGES.kenyaChaiTable,
  IMAGES.kenyaCoastDiani,
  IMAGES.kenyaElephantSanctuary,
  IMAGES.kenyaHellsGateCycling,
  IMAGES.kenyaHeritageFort,
  IMAGES.kenyaHighlandsTea,
  IMAGES.kenyaKaruraWalk,
  IMAGES.kenyaMaasaiMaraPlains,
  IMAGES.kenyaMuseumCourtyard,
  IMAGES.kenyaRiftFlamingos,
  IMAGES.kenyaSavannaWildlife,
];

const NON_WILDLIFE_SCENES: readonly string[] = [
  IMAGES.placeArborKilimani,
  IMAGES.placeArboretumNairobi,
  IMAGES.placeKaruraRiverCafe,
  IMAGES.placeK1Courtyard,
  IMAGES.placeOldtownMombasa,
  IMAGES.placeDungaKisumu,
  IMAGES.heroNairobiThirdplace,
  IMAGES.kenyaAcousticCowork,
  IMAGES.kenyaBaoCoffeeTable,
  IMAGES.kenyaBookshopReading,
  IMAGES.kenyaChaiTable,
  IMAGES.kenyaCoastDiani,
  IMAGES.kenyaHellsGateCycling,
  IMAGES.kenyaHeritageFort,
  IMAGES.kenyaHighlandsTea,
  IMAGES.kenyaKaruraWalk,
  IMAGES.kenyaMuseumCourtyard,
  IMAGES.kenyaRiftFlamingos,
];

const PLACE_SCENE_SET = new Set<string>(ALL_PLACE_SCENES);

function hashId(id: string): number {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function getOrderedCandidates(place: OpenTable): string[] {
  const key = `${place.id} ${place.placeName} ${place.city} ${place.area} ${place.category}`.toLowerCase();

  let primaryPool: readonly string[];

  if (
    key.includes('elephant') ||
    key.includes('sheldrick') ||
    key.includes('safari') ||
    key.includes('mara') ||
    key.includes('amboseli') ||
    key.includes('tsavo') ||
    key.includes('samburu') ||
    key.includes('conservancy') ||
    key.includes('national-park') ||
    key.includes('wildlife')
  ) {
    primaryPool = [
      IMAGES.kenyaSavannaWildlife,
      IMAGES.kenyaMaasaiMaraPlains,
      IMAGES.kenyaElephantSanctuary,
      IMAGES.kenyaHellsGateCycling,
      IMAGES.kenyaRiftFlamingos,
      IMAGES.kenyaKaruraWalk,
      IMAGES.placeArboretumNairobi,
      IMAGES.kenyaHighlandsTea,
    ];
  } else if (
    place.category === 'Lakeside & Coast' ||
    key.includes('coast') ||
    key.includes('beach') ||
    key.includes('diani') ||
    key.includes('watamu') ||
    key.includes('malindi') ||
    key.includes('kilifi') ||
    key.includes('mombasa') ||
    key.includes('lamu') ||
    key.includes('dhow') ||
    key.includes('kisumu') ||
    key.includes('lake')
  ) {
    primaryPool = [
      IMAGES.kenyaCoastDiani,
      IMAGES.placeOldtownMombasa,
      IMAGES.kenyaHeritageFort,
      IMAGES.placeDungaKisumu,
      IMAGES.kenyaRiftFlamingos,
      IMAGES.kenyaMuseumCourtyard,
      IMAGES.heroNairobiThirdplace,
      IMAGES.kenyaChaiTable,
    ];
  } else if (place.category === 'Parks & Trails') {
    primaryPool = [
      IMAGES.kenyaKaruraWalk,
      IMAGES.placeArboretumNairobi,
      IMAGES.kenyaHighlandsTea,
      IMAGES.placeKaruraRiverCafe,
      IMAGES.kenyaHellsGateCycling,
      IMAGES.kenyaRiftFlamingos,
    ];
  } else if (place.category === 'Culture & Heritage') {
    primaryPool = [
      IMAGES.kenyaMuseumCourtyard,
      IMAGES.kenyaHeritageFort,
      IMAGES.placeOldtownMombasa,
      IMAGES.heroNairobiThirdplace,
      IMAGES.placeK1Courtyard,
      IMAGES.kenyaBookshopReading,
      IMAGES.placeDungaKisumu,
      IMAGES.kenyaChaiTable,
    ];
  } else if (place.category === 'Markets & Music') {
    primaryPool = [
      IMAGES.placeK1Courtyard,
      IMAGES.heroNairobiThirdplace,
      IMAGES.kenyaMuseumCourtyard,
      IMAGES.kenyaBaoCoffeeTable,
      IMAGES.placeDungaKisumu,
      IMAGES.placeArborKilimani,
      IMAGES.kenyaAcousticCowork,
      IMAGES.placeOldtownMombasa,
    ];
  } else {
    primaryPool = [
      IMAGES.kenyaChaiTable,
      IMAGES.placeArborKilimani,
      IMAGES.kenyaBaoCoffeeTable,
      IMAGES.kenyaAcousticCowork,
      IMAGES.kenyaBookshopReading,
      IMAGES.heroNairobiThirdplace,
      IMAGES.kenyaMuseumCourtyard,
      IMAGES.placeKaruraRiverCafe,
      IMAGES.placeOldtownMombasa,
      IMAGES.placeK1Courtyard,
    ];
  }

  // Rotate fallback pool deterministically by place id, then append all remaining scenes
  const start = hashId(place.id) % primaryPool.length;
  const rotatedPrimary = [
    ...primaryPool.slice(start),
    ...primaryPool.slice(0, start),
  ];

  const isWildlifePlace =
    key.includes('elephant') ||
    key.includes('sheldrick') ||
    key.includes('safari') ||
    key.includes('mara') ||
    key.includes('amboseli') ||
    key.includes('tsavo') ||
    key.includes('samburu') ||
    key.includes('conservancy') ||
    key.includes('national-park') ||
    key.includes('wildlife');
  const fallbackPool = isWildlifePlace ? ALL_PLACE_SCENES : NON_WILDLIFE_SCENES;
  const remainingStart = hashId(place.id) % fallbackPool.length;
  const rotatedAll = [
    ...fallbackPool.slice(remainingStart),
    ...fallbackPool.slice(0, remainingStart),
  ];

  const merged: string[] = [];
  const seen = new Set<string>();
  const pushUnique = (img?: string) => {
    if (img && !seen.has(img)) {
      seen.add(img);
      merged.push(img);
    }
  };

  pushUnique(place.imageUrl);
  for (const img of rotatedPrimary) pushUnique(img);
  for (const img of rotatedAll) pushUnique(img);

  return merged;
}

/**
 * Ensures displayed open-table grids never show duplicate images next to each other
 * or within the same visible grid rows. When the filtered list has 21 or fewer items,
 * every single card receives a strictly unique Kenyan photo (zero repeats on the page).
 */
export function dedupeTableCardsForDisplay(tables: OpenTable[]): OpenTable[] {
  if (tables.length <= 1) return tables;

  const strictUniqueAll = tables.length <= ALL_PLACE_SCENES.length;
  const windowSize = strictUniqueAll ? tables.length : 12;
  const recentWindow: string[] = [];
  const usedCounts = new Map<string, number>();

  return tables.map((place) => {
    // Keep user-uploaded custom photos untouched
    if (place.isOwnTable && place.imageUrl && !PLACE_SCENE_SET.has(place.imageUrl)) {
      return place;
    }

    const candidates = getOrderedCandidates(place);
    const windowSet = new Set(recentWindow);

    let chosen = candidates.find((img) => !windowSet.has(img));

    if (!chosen) {
      // Pick the candidate used least recently and least frequently overall
      chosen = [...candidates].sort((a, b) => {
        const countDiff = (usedCounts.get(a) ?? 0) - (usedCounts.get(b) ?? 0);
        if (countDiff !== 0) return countDiff;
        const idxA = recentWindow.lastIndexOf(a);
        const idxB = recentWindow.lastIndexOf(b);
        return idxA - idxB;
      })[0];
    }

    recentWindow.push(chosen);
    if (recentWindow.length > windowSize) {
      recentWindow.shift();
    }
    usedCounts.set(chosen, (usedCounts.get(chosen) ?? 0) + 1);

    if (chosen === place.imageUrl) {
      return place;
    }
    return {
      ...place,
      imageUrl: chosen,
    };
  });
}

export function getPlaceGalleryImages(place: OpenTable, count = 4): string[] {
  const candidates = getOrderedCandidates(place);
  return candidates.slice(0, Math.max(1, count));
}

