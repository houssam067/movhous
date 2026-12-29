/** "Best Picture Winners - The Academy Awards", https://www.themoviedb.org/list/28 */
export const AWARD_LIST_ID = 28;

/** Every list with its own page at /collection/{slug}. */
export const COLLECTION_SLUGS = [
  "popular", "top-rated", "latest-episodes", "recently-released", "upcoming", "coming-soon", "most-anticipated", "award-winning", "action-adventure", "sci-fi-fantasy",
] as const;
export type CollectionSlug = (typeof COLLECTION_SLUGS)[number];
export const isCollection = (slug: string): slug is CollectionSlug => (COLLECTION_SLUGS as readonly string[]).includes(slug);
/** These hold films and series, chosen with a tab. */
export const MIXED_COLLECTIONS: readonly CollectionSlug[] = ["popular", "top-rated"];
