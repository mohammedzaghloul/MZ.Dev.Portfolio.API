import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { StoredCv } from '../models/cv-data-codec';
import { CvDocument } from '../models/cv-document.model';
import { encodeCv } from '../models/cv-data-codec';
import { serializeTemplateKey } from '../models/cv-document.model';
import { TemplateId } from '../components/templates';

/**
 * Everything the CV Builder sends to and reads from the API.
 *
 * The DTOs here mirror `CreateCvDto` / `CvResponseDto` on the server. They are
 * kept as a flat shape on purpose: that is the storage contract, and the
 * structured document only exists inside the app, where the codec converts
 * between the two.
 */
export interface CvApiRecord extends StoredCv {
  id: string;
  userId: string;
  title: string;
  slug: string;
  isPublic: boolean;
  templateKey: string;
  createdAt: string;
  updatedAt: string;
}

@Injectable({ providedIn: 'root' })
export class CvApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/cv`;

  /** Every CV owned by the signed-in user, newest first. */
  list(): Observable<CvApiRecord[]> {
    return this.http.get<CvApiRecord[]>(`${this.baseUrl}/my-cvs`);
  }

  get(id: string): Observable<CvApiRecord> {
    return this.http.get<CvApiRecord>(`${this.baseUrl}/${id}`);
  }

  create(document: CvDocument): Observable<CvApiRecord> {
    return this.http.post<CvApiRecord>(this.baseUrl, toPayload(document));
  }

  update(id: string, document: CvDocument): Observable<CvApiRecord> {
    return this.http.put<CvApiRecord>(`${this.baseUrl}/${id}`, toPayload(document));
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  /** The read-only view of a CV whose owner published it. */
  publicBySlug(slug: string): Observable<CvApiRecord> {
    return this.http.get<CvApiRecord>(`${environment.apiUrl}/public/resume/${slug}`);
  }

  /**
   * Renders the CV server-side and streams back a one-page A4 PDF.
   *
   * The blob is consumed directly so the browser saves exactly the bytes the
   * server produced — re-encoding it in the page would change the layout.
   */
  pdf(id: string, templateId: string): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/${id}/pdf`, {
      params: new HttpParams().set('template', templateId),
      responseType: 'blob'
    });
  }

  /**
   * Extracts text from an uploaded resume and maps it to CV fields.
   *
   * `size` is enforced client-side too, so an oversized file fails fast with a
   * clear message instead of uploading 10MB and being rejected afterwards.
   */
  parseUpload(file: File): Observable<Record<string, unknown>> {
    const form = new FormData();
    form.append('file', file, file.name);
    return this.http.post<Record<string, unknown>>(`${this.baseUrl}/upload`, form);
  }

  /**
   * Uploads a prepared photo and returns its URL.
   *
   * The photo is a reference, not bytes: the CV document stores only this
   * URL, so the document stays small and the image lives in the same uploads
   * store every other attachment already uses.
   */
  uploadPhoto(file: File): Observable<{ url: string }> {
    const form = new FormData();
    form.append('file', file, file.name);
    return this.http.post<{ url: string }>(`${environment.apiUrl}/attachment/upload`, form, {
      params: new HttpParams().set('kind', 'uploads')
    });
  }
}

/**
 * Builds the flat request body from the structured document.
 *
 * This is the only place the app turns a `CvDocument` into the stored shape,
 * so the codec's empty-slot guarantee has exactly one call site to protect.
 */
export function toPayload(document: CvDocument) {
  const stored = encodeCv(document.data);

  return {
    ...stored,
    title: document.title || 'Untitled CV',
    slug: document.slug || undefined,
    isPublic: document.isPublic,
    templateKey: serializeTemplateKey(document)
  };
}

/** The largest resume the importer will accept. */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** The file types the importer claims to understand. */
export const ACCEPTED_UPLOAD_EXTENSIONS = ['pdf', 'docx', 'doc', 'txt'];

export function acceptedUploadTypes(): string {
  return ACCEPTED_UPLOAD_EXTENSIONS.map((ext) => `.${ext}`).join(',');
}

/** Human-readable reason a file was rejected, or null when it is acceptable. */
export function validateUpload(file: File): string | null {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';

  if (!ACCEPTED_UPLOAD_EXTENSIONS.includes(extension)) {
    return 'Unsupported file type. Upload a PDF, DOCX, DOC or TXT file.';
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return 'That file is larger than 10 MB. Please upload a smaller file.';
  }
  if (file.size === 0) {
    return 'That file is empty.';
  }
  return null;
}

export type { TemplateId };