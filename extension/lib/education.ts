import data from '../../security-lab/education-data/warning-explanations.json' with { type: 'json' };

/** A simple lesson about one warning code, written in security-lab. */
export interface Lesson {
  title: string;
  whatItMeans: string;
  howToCheck: string;
  example: string;
}

const lessons: Readonly<Record<string, Lesson>> = data;

/** Returns the lesson for a warning code, or null if there is none. */
export function getLesson(code: string): Lesson | null {
  return Object.hasOwn(lessons, code) ? (lessons[code] ?? null) : null;
}
