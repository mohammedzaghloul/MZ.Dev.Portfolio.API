import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { getApiBaseUrl } from '../constants/api-url';

export interface CvExtractedData {
  fullName: string;
  email: string;
  phone: string;
  about: string;
  skills: string[];
  education: string[];
  experience: string[];
  projects: string[];
}

@Injectable({
  providedIn: 'root'
})
export class CvParserService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = getApiBaseUrl();

  /**
   * Parse a CV file and extract structured data
   * @param file - The CV file to parse (PDF, DOCX, etc.)
   * @returns Observable with extracted CV data
   */
  parseCv(file: File): Observable<CvExtractedData> {
    const formData = new FormData();
    formData.append('file', file);

    return this.http.post<CvExtractedData>(
      // apiBaseUrl already ends with /api — adding another produced /api/api/...
      `${this.apiBaseUrl}/CvParser/parse`,
      formData
    );
  }
}
