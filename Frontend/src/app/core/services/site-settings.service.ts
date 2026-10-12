import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { getApiBaseUrl } from '../constants/api-url';

export type VerificationMethod = 'PhoneOtp' | 'EmailLink' | 'Both';

export interface SiteSetting {
  id: number;
  verificationMethod: VerificationMethod;
  defaultEmail: string | null;
  senderEmail: string | null;
  phoneOtpEnabled: boolean;
  emailVerificationEnabled: boolean;
  updatedOn: string | null;
}

@Injectable({ providedIn: 'root' })
export class SiteSettingsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = getApiBaseUrl();

  /** Last loaded settings, so the auth pages can adapt before an admin change. */
  readonly settings = signal<SiteSetting | null>(null);

  load(): Observable<SiteSetting> {
    return this.http.get<SiteSetting>(`${this.baseUrl}/AdminSettings`).pipe(
      tap(res => this.settings.set(res))
    );
  }

  update(payload: { verificationMethod: VerificationMethod; defaultEmail: string | null }): Observable<SiteSetting> {
    return this.http.put<SiteSetting>(`${this.baseUrl}/AdminSettings`, payload).pipe(
      tap(res => this.settings.set(res))
    );
  }
}