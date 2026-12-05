import { apiRequest, query } from './http';
import type { PublicArticleView } from './generated';

export type ArticleKind = PublicArticleView['kind'];
export type ArticleTopic = PublicArticleView['topic'];
export type ArticleAudience = PublicArticleView['audience'];

export interface ArticleFilter {
  kind?: ArticleKind;
  topic?: ArticleTopic;
  audience?: ArticleAudience;
  q?: string;
}

/** Published FAQ, guides and announcements (GET /public/help/articles). */
export function listHelpArticles(filter: ArticleFilter = {}, signal?: AbortSignal): Promise<PublicArticleView[]> {
  return apiRequest<PublicArticleView[]>(
    `/public/help/articles${query({ kind: filter.kind, topic: filter.topic, audience: filter.audience, q: filter.q })}`,
    { signal },
  );
}

export function getHelpArticle(slug: string, signal?: AbortSignal): Promise<PublicArticleView> {
  return apiRequest<PublicArticleView>(`/public/help/articles/${encodeURIComponent(slug)}`, { signal });
}
