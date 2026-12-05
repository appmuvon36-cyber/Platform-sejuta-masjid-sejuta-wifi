import { apiRequest, query } from './http';
import type {
  ArticleInput,
  ArticleView,
  SupportSummary,
  TicketCreate,
  TicketDetail,
  TicketView,
} from './generated';

const id = encodeURIComponent;

export function listMyTickets(signal?: AbortSignal): Promise<TicketView[]> {
  return apiRequest('/support/tickets', { signal });
}

export function createTicket(body: TicketCreate): Promise<TicketDetail> {
  return apiRequest('/support/tickets', { method: 'POST', body });
}

export function getTicket(ticketId: string, signal?: AbortSignal): Promise<TicketDetail> {
  return apiRequest(`/support/tickets/${id(ticketId)}`, { signal });
}

export function addTicketMessage(ticketId: string, body: string, internal = false): Promise<TicketDetail> {
  return apiRequest(`/support/tickets/${id(ticketId)}/messages`, { method: 'POST', body: { body, internal } });
}

export type TicketAction = 'reopen' | 'close' | 'assign' | 'unassign';

export function ticketAction(ticketId: string, action: TicketAction): Promise<TicketDetail> {
  return apiRequest(`/support/tickets/${id(ticketId)}/${action}`, { method: 'POST' });
}

export function rateTicket(ticketId: string, rating: number): Promise<TicketDetail> {
  return apiRequest(`/support/tickets/${id(ticketId)}/rating`, { method: 'POST', body: { rating } });
}

export function setTicketStatus(
  ticketId: string,
  status: 'in_progress' | 'waiting_requester' | 'closed',
): Promise<TicketDetail> {
  return apiRequest(`/support/tickets/${id(ticketId)}/status`, { method: 'POST', body: { status } });
}

export function setTicketPriority(ticketId: string, priority: 'low' | 'normal' | 'high' | 'urgent'): Promise<TicketDetail> {
  return apiRequest(`/support/tickets/${id(ticketId)}/priority`, { method: 'POST', body: { priority } });
}

export function resolveTicket(ticketId: string, resolutionSummary: string): Promise<TicketDetail> {
  return apiRequest(`/support/tickets/${id(ticketId)}/resolve`, {
    method: 'POST',
    body: { resolution_summary: resolutionSummary },
  });
}

export interface QueueFilters {
  status?: string;
  priority?: string;
  assignment?: 'any' | 'me' | 'unassigned';
  q?: string;
}

export function listTicketQueue(filters: QueueFilters, signal?: AbortSignal): Promise<TicketView[]> {
  return apiRequest(`/admin/support/tickets${query({ ...filters })}`, { signal });
}

export function getSupportSummary(signal?: AbortSignal): Promise<SupportSummary> {
  return apiRequest('/admin/support/summary', { signal });
}

export function adminListArticles(status?: string, signal?: AbortSignal): Promise<ArticleView[]> {
  return apiRequest(`/admin/support/articles${query({ status })}`, { signal });
}

export function createArticle(body: ArticleInput): Promise<ArticleView> {
  return apiRequest('/admin/support/articles', { method: 'POST', body });
}

export function updateArticle(articleId: string, body: ArticleInput): Promise<ArticleView> {
  return apiRequest(`/admin/support/articles/${id(articleId)}`, { method: 'PUT', body });
}

export function changeArticleStatus(articleId: string, action: 'publish' | 'archive'): Promise<ArticleView> {
  return apiRequest(`/admin/support/articles/${id(articleId)}/${action}`, { method: 'POST' });
}
