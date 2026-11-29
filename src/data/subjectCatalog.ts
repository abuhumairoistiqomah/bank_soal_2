/**
 * Optional OFFICIAL school-subject catalog for each canonical class.
 *
 * When a subject has never appeared in MASTER for a class, the frontend
 * cannot infer that subject from resource records. Add the school's verified
 * subject names here when available (e.g. from an official timetable).
 *
 * The catalog is supplementary, not restrictive: historical and current
 * subjects from MASTER are always included, so updates remain data-driven.
 *
 * Example only (do not uncomment without verifying the school catalog):
 *   "2 Inter": ["MATH", "SCIENCE"],
 */
export const SUBJECT_CATALOG_BY_CLASS: Readonly<
  Record<string, readonly string[]>
> = {};
