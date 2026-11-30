import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { getPortfolioApiBaseUrl } from '../constants/api-url';

@Injectable({
  providedIn: 'root'
})
export class PortfolioService {
  private readonly http = inject(HttpClient);

  private readonly baseUrl = getPortfolioApiBaseUrl();

  readonly apiHost = this.baseUrl.replace('/api', '');

  // ── User Profile ──

  /** Authenticated endpoint — resolves profile from JWT, never gets 404 due to stale userId */
  getMyProfile(): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/UserProfile/me`);
  }

  /** Public endpoint to load any user's profile by ID */
  getUserProfile(userId: string): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/UserProfile/${userId}`);
  }

  /** Public endpoint that accepts a raw id, userName, or profile slug */
  getUserProfileByIdentifier(identifier: string): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/UserProfile/identifier/${encodeURIComponent(identifier)}`);
  }

  /** The showcase profile, used when /profile or /portfolio is opened without an id */
  getDefaultProfile(): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/UserProfile/default`);
  }

  updateUserProfile(formData: FormData): Observable<any> {
    return this.http.put<any>(`${this.baseUrl}/UserProfile/me`, formData);
  }

  // ── Projects ──
  getProjects(userId: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.baseUrl}/Project/user/${userId}`);
  }

  createProject(formData: FormData): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/Project`, formData);
  }

  updateProject(id: number, formData: FormData): Observable<any> {
    return this.http.put<any>(`${this.baseUrl}/Project/${id}`, formData);
  }

  deleteProject(id: number): Observable<any> {
    return this.http.delete<any>(`${this.baseUrl}/Project/${id}`);
  }

  // ── Skills ──
  getSkills(userId: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.baseUrl}/Skill/user/${userId}`);
  }

  createSkill(skill: any): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/Skill`, skill);
  }

  updateSkill(id: number, skill: any): Observable<any> {
    return this.http.put<any>(`${this.baseUrl}/Skill/${id}`, skill);
  }

  deleteSkill(id: number): Observable<any> {
    return this.http.delete<any>(`${this.baseUrl}/Skill/${id}`);
  }

  // ── Experiences ──
  getExperiences(userId: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.baseUrl}/Experience/user/${userId}`);
  }

  createExperience(exp: any): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/Experience`, exp);
  }

  updateExperience(id: number, exp: any): Observable<any> {
    return this.http.put<any>(`${this.baseUrl}/Experience/${id}`, exp);
  }

  deleteExperience(id: number): Observable<any> {
    return this.http.delete<any>(`${this.baseUrl}/Experience/${id}`);
  }

  suggestExperience(title: string, company?: string): Observable<{ description: string }> {
    return this.http.post<{ description: string }>(`${this.baseUrl}/Cv/suggest-experience`, { title, company });
  }

  // ── Contacts ──
  getContact(userId: string): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/Contact/user/${userId}`);
  }

  createContact(contact: any): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/Contact`, contact);
  }

  updateContact(id: number, contact: any): Observable<any> {
    return this.http.put<any>(`${this.baseUrl}/Contact/${id}`, contact);
  }

  deleteContact(id: number): Observable<any> {
    return this.http.delete<any>(`${this.baseUrl}/Contact/${id}`);
  }

  // ── Attachment / Uploads ──
  uploadAttachment(formData: FormData): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/Attachment/upload`, formData);
  }

  // ── Visitor Messages (public contact form) ──
  sendVisitorMessage(dto: { userId: string | null; name: string; email: string; subject: string; message: string }): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/Message`, dto);
  }

  getMyVisitorMessages(): Observable<any[]> {
    return this.http.get<any[]>(`${this.baseUrl}/Message/mine`);
  }

  uploadCv(file: File): Observable<any> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<any>(`${this.baseUrl}/Cv/upload`, formData);
  }
}
