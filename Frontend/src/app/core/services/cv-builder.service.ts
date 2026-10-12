import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { PortfolioService } from './portfolio.service';
import { getApiBaseUrl } from '../constants/api-url';

export interface CvItem {
  id: string;
  userId: string;
  title: string;
  slug: string;
  fullName: string;
  jobTitle: string;
  summary: string;
  email: string;
  phone: string;
  location: string;
  linkedInUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  templateKey: string;
  isPublic: boolean;
  skills: string[];
  experiences: string[];
  educations: string[];
  projects: string[];
  
  // Optional extra sections
  profile?: string;
  languages?: string[];
  certificates?: string[];
  internships?: string[];
  courses?: string[];
  softSkills?: string[];
  organisations?: string[];
  publications?: string[];
  references?: string[];
  declaration?: string;
  about?: string;
  custom?: string[];

  // Optional extra details
  website?: string;
  nationality?: string;
  birthDate?: string;
  visa?: string;
  passportId?: string;
  availability?: string;
  customSectionText?: string;
  customSectionTitle?: string;

  createdAt: string;
  updatedAt: string;
}

export type CvDraft = Omit<CvItem, 'id' | 'userId' | 'createdAt' | 'updatedAt'>;

@Injectable({
  providedIn: 'root'
})
export class CvBuilderService {
  private readonly http = inject(HttpClient);
  private readonly portfolioService = inject(PortfolioService);
  private readonly document = inject(DOCUMENT);
  
  private readonly baseUrl = getApiBaseUrl();

  uploadCv(file: File): Observable<any> {
    return this.portfolioService.uploadCv(file);
  }

  list(): Observable<CvItem[]> {
    return this.http.get<CvItem[]>(`${this.baseUrl}/Cv/my-cvs`);
  }

  get(id: string): Observable<CvItem> {
    return this.http.get<CvItem>(`${this.baseUrl}/Cv/${id}`);
  }

  getPublic(slug: string): Observable<CvItem> {
    return this.http.get<CvItem>(`${this.baseUrl}/public/resume/${slug}`);
  }

  create(draft: CvDraft): Observable<CvItem> {
    return this.http.post<CvItem>(`${this.baseUrl}/Cv`, draft);
  }

  update(id: string, draft: CvDraft): Observable<CvItem> {
    return this.http.put<CvItem>(`${this.baseUrl}/Cv/${id}`, draft);
  }

  delete(id: string): Observable<any> {
    return this.http.delete<any>(`${this.baseUrl}/Cv/${id}`);
  }

  publicUrl(cv: { slug: string }): string {
    const origin = this.document.location?.origin || '';
    return `${origin}/resume/${cv.slug}`;
  }

  emptyDraft(userEmail = ''): CvDraft {
    return {
      title: 'My Backend Developer CV',
      slug: '',
      fullName: '',
      jobTitle: 'Backend .NET Developer',
      summary: '',
      email: userEmail,
      phone: '',
      location: '',
      linkedInUrl: '',
      githubUrl: '',
      portfolioUrl: '',
      templateKey: 'classic',
      isPublic: false,
      skills: ['ASP.NET Core', 'SQL Server', 'Angular'],
      experiences: [],
      educations: [],
      projects: [],
      profile: '',
      languages: [],
      certificates: [],
      internships: [],
      courses: [],
      softSkills: [],
      organisations: [],
      publications: [],
      references: [],
      declaration: '',
      about: '',
      custom: []
    };
  }
}
