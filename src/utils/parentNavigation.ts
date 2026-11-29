/**
 * Parent Resource View -> Subject Home transition.
 *
 * Keep the child's class and selected academic year intact. Only the
 * subject-specific drill-down is cleared, so a parent can choose a new
 * subject without having to choose the child's class again.
 */
export interface ParentNavigationFilters {
  academicYear: string;
  class: string;
  subject: string;
  chapter: string;
  topic: string;
  type: string;
}

export function returnToSubjectHomeFilters<T extends ParentNavigationFilters>(
  filters: T,
): T {
  return {
    ...filters,
    subject: "All",
    chapter: "All",
    topic: "All",
    type: "All",
  };
}
