import type { UngradedTerm } from "@/lib/ungradedCourses";

/** "Fall 2026", or "Spring 2026 and Fall 2026", oldest first. */
export function termList(terms: UngradedTerm[]): string {
  const names = terms.map((t) => t.name).reverse();
  if (names.length < 2) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}
