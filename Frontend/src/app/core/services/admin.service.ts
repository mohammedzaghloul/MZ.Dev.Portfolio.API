import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { getApiBaseUrl } from '../constants/api-url';

export interface AdminStats {
  totalUsers: number;
  activeUsers: number;
  inactiveUsers: number;
  totalProjects: number;
  totalCvs: number;
  totalSkills: number;
  totalMessages: number;
  recentUsers: AdminUser[];
}

export interface AdminUser {
  id: string;
  userName: string | null;
  email: string | null;
  phoneNumber: string | null;
  title: string | null;
  isActive: boolean;
  emailConfirmed: boolean;
  phoneNumberConfirmed: boolean;
  views: number;
  image: string | null;
  roles: string[];
  projectsCount: number;
  cvsCount: number;
}

export interface AdminProject {
  id: number;
  name: string;
  description: string | null;
  image: string | null;
  link: string | null;
  githubLink: string | null;
  techStack: string | null;
  createdOn: string;
  userId: string;
  ownerName: string | null;
  ownerEmail: string | null;
}

export interface AdminMessage {
  id: number;
  name: string;
  email: string;
  subject: string;
  message: string;
  isRead: boolean;
  createdOn: string;
  userId: string;
  recipientName: string | null;
}

@Injectable({
  providedIn: 'root'
})
export class AdminService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = getApiBaseUrl();

  getStats(): Observable<AdminStats> {
    return this.http.get<AdminStats>(`${this.baseUrl}/Admin/stats`);
  }

  getUsers(): Observable<AdminUser[]> {
    return this.http.get<AdminUser[]>(`${this.baseUrl}/Admin/users`);
  }

  toggleUserStatus(userId: string): Observable<{ message: string }> {
    return this.http.put<{ message: string }>(`${this.baseUrl}/Admin/users/${userId}/toggle-status`, {});
  }

  updateUserRole(userId: string, role: string): Observable<{ message: string }> {
    return this.http.put<{ message: string }>(`${this.baseUrl}/Admin/users/${userId}/role`, { role });
  }

  deleteUser(userId: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.baseUrl}/Admin/users/${userId}`);
  }

  getProjects(): Observable<AdminProject[]> {
    return this.http.get<AdminProject[]>(`${this.baseUrl}/Admin/projects`);
  }

  deleteProject(projectId: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.baseUrl}/Admin/projects/${projectId}`);
  }

  getMessages(): Observable<AdminMessage[]> {
    return this.http.get<AdminMessage[]>(`${this.baseUrl}/Admin/messages`);
  }

  deleteMessage(messageId: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.baseUrl}/Admin/messages/${messageId}`);
  }
}
