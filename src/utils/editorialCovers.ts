import heroCalligrDesk from '../assets/images/hero_calligr_desk_1796148971566.jpg';
import coverMidnightScriptorium from '../assets/images/cover_midnight_scriptorium_1796148972386.jpg';
import coverGlassMeridian from '../assets/images/cover_glass_meridian_1796148972420.jpg';
import coverBotanicalLetters from '../assets/images/cover_botanical_letters_1796148973009.jpg';
import coverNorthernCartography from '../assets/images/cover_northern_cartography_1796148973945.jpg';

export const HERO_BANNER_IMAGE = heroCalligrDesk;

const PRESET_COVER_MAP: Record<string, string> = {
  calligr_desk: heroCalligrDesk,
  midnight_scriptorium: coverMidnightScriptorium,
  glass_meridian: coverGlassMeridian,
  botanical_letters: coverBotanicalLetters,
  northern_cartography: coverNorthernCartography,
};

export function resolveBookCoverUrl(coverUrl?: string, presetKey?: string): string {
  if (coverUrl && coverUrl.trim().length > 0) {
    return coverUrl;
  }
  if (presetKey && PRESET_COVER_MAP[presetKey]) {
    return PRESET_COVER_MAP[presetKey];
  }
  return coverGlassMeridian;
}
