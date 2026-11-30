import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { getApiBaseUrl } from '../constants/api-url';

export interface GeneratedAiTokenResponse {
  id: string;
  name: string;
  token: string;
  createdOn: string;
  expiresOn: string;
  expiresInDays: number;
  apiBaseUrl: string;
  promptTemplate: string;
}

export interface AiTokenItem {
  id: string;
  name: string;
  tokenPreview: string;
  createdOn: string;
  expiresOn: string;
  isExpired: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class AiTokenService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = getApiBaseUrl();

  generateToken(dto: { name?: string; expiresInDays?: number }): Observable<GeneratedAiTokenResponse> {
    return this.http.post<GeneratedAiTokenResponse>(`${this.baseUrl}/AiTokens/generate`, dto);
  }

  listTokens(): Observable<AiTokenItem[]> {
    return this.http.get<AiTokenItem[]>(`${this.baseUrl}/AiTokens`);
  }

  deleteToken(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.baseUrl}/AiTokens/${id}`);
  }
}
