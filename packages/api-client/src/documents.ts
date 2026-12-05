import { apiRequest, query } from './http';
import type { DownloadLink, MosqueDocumentView } from './generated';

export type MosqueDocumentType = MosqueDocumentView['document_type'];

/** Accepted verification document types (max 10 MB). */
export const DOCUMENT_UPLOAD_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'] as const;
export const DOCUMENT_UPLOAD_MAX_BYTES = 10 * 1024 * 1024;

export function listMosqueDocuments(mosqueId: string, signal?: AbortSignal): Promise<MosqueDocumentView[]> {
  return apiRequest<MosqueDocumentView[]>(`/mosques/${encodeURIComponent(mosqueId)}/documents`, { signal });
}

export function uploadMosqueDocument(
  mosqueId: string,
  documentType: MosqueDocumentType,
  file: File,
): Promise<MosqueDocumentView> {
  return apiRequest<MosqueDocumentView>(
    `/mosques/${encodeURIComponent(mosqueId)}/documents${query({ document_type: documentType, filename: file.name })}`,
    { method: 'POST', file },
  );
}

/** A two-minute signed URL for one document. */
export function getMosqueDocumentLink(mosqueId: string, documentId: string): Promise<DownloadLink> {
  return apiRequest<DownloadLink>(
    `/mosques/${encodeURIComponent(mosqueId)}/documents/${encodeURIComponent(documentId)}/download`,
    { method: 'POST' },
  );
}
