import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';
import { getApiBaseUrl } from '../constants/api-url';

export type VerificationMethod = 'PhoneOtp' | 'EmailLink' | 'Both';

const METHOD_TO_NUM: Record<VerificationMethod, number> = {
  PhoneOtp: 0,
  EmailLink: 1,
  Both: 2
};

const NUM_TO_METHOD: Record<number, VerificationMethod> = {
  0: 'PhoneOtp',
  1: 'EmailLink',
  2: 'Both'
};

export interface SiteSetting {
  id: number;
  verificationMethod: VerificationMethod;
  defaultEmail: string | null;
  senderEmail: string | null;
  phoneOtpEnabled: boolean;
  emailVerificationEnabled: boolean;
  /** Admin switch: false closes public self-registration. */
  allowRegistration: boolean;
  updatedOn: string | null;
}

@Injectable({ providedIn: 'root' })
export class SiteSettingsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = getApiBaseUrl();

  /** Last loaded settings, so the auth pages can adapt before an admin change. */
  readonly settings = signal<SiteSetting | null>(null);

  private normalize(raw: any): SiteSetting {
    if (!raw) return raw;
    let method: VerificationMethod = 'PhoneOtp';
    if (typeof raw.verificationMethod === 'number') {
      method = NUM_TO_METHOD[raw.verificationMethod] ?? 'PhoneOtp';
    } else if (typeof raw.verificationMethod === 'string') {
      method = (raw.verificationMethod as VerificationMethod) || 'PhoneOtp';
    }
    return {
      ...raw,
      verificationMethod: method,
      // Older payloads predate the switch: treat a missing flag as open.
      allowRegistration: raw.allowRegistration !== false
    };
  }

  load(): Observable<SiteSetting> {
    return this.http.get<any>(`${this.baseUrl}/AdminSettings`).pipe(
      map(raw => this.normalize(raw)),
      tap(res => this.settings.set(res))
    );
  }

  /** Public (anonymous) flag used by the register page to hide the form. */
  registrationStatus(): Observable<boolean> {
    return this.http
      .get<{ allowRegistration: boolean }>(`${this.baseUrl}/OAuth/Registration-Status`)
      .pipe(map(res => res?.allowRegistration !== false));
  }

  update(payload: {
    verificationMethod: VerificationMethod;
    defaultEmail: string | null;
    allowRegistration: boolean;
  }): Observable<SiteSetting> {
    // Send numeric verificationMethod so .NET model binder accepts it natively even without JsonStringEnumConverter
    const numMethod = METHOD_TO_NUM[payload.verificationMethod] ?? 1;
    const body = {
      verificationMethod: numMethod,
      defaultEmail: payload.defaultEmail,
      allowRegistration: payload.allowRegistration
    };

    return this.http.put<any>(`${this.baseUrl}/AdminSettings`, body).pipe(
      map(raw => this.normalize(raw)),
      tap(res => this.settings.set(res))
    );
  }
}