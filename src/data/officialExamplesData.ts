import { OFFICIAL_EXAMPLE_CODES } from './officialExamplesCode';
import { OFFICIAL_EXAMPLES_PART_1 } from './officialExamplesPart1';
import { OFFICIAL_EXAMPLES_PART_2 } from './officialExamplesPart2';
import { OFFICIAL_EXAMPLES_PART_3 } from './officialExamplesPart3';
import type { OfficialExampleGuide } from './officialExamplesTypes';

export * from './officialExamplesTypes';

export interface OfficialExampleFull extends OfficialExampleGuide {
  code: string;
}

const ALL_GUIDES: OfficialExampleGuide[] = [
  ...OFFICIAL_EXAMPLES_PART_1,
  ...OFFICIAL_EXAMPLES_PART_2,
  ...OFFICIAL_EXAMPLES_PART_3,
];

export const OFFICIAL_EXAMPLES: OfficialExampleFull[] = ALL_GUIDES.map((guide) => ({
  ...guide,
  code: OFFICIAL_EXAMPLE_CODES[guide.id] ?? '',
}));

export function getOfficialExampleById(id: string): OfficialExampleFull | undefined {
  return OFFICIAL_EXAMPLES.find((ex) => ex.id === id);
}

export function getOfficialExamplesForLesson(lessonIndex: number): OfficialExampleFull[] {
  return OFFICIAL_EXAMPLES.filter((ex) => ex.relatedLessons.includes(lessonIndex));
}
