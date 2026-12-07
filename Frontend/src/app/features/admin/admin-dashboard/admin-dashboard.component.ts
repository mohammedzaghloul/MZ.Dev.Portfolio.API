import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AdminService, AdminStats, AdminUser, AdminProject, AdminMessage } from '../../../core/services/admin.service';
import { SiteSettingsService, VerificationMethod } from '../../../core/services/site-settings.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { LanguageService } from '../../../core/services/language.service';

export type AdminTab = 'overview' | 'users' | 'projects' | 'messages' | 'settings';

export interface UserProjectRepository {
  userId: string;
  ownerName: string;
  ownerEmail: string;
  userTitle?: string | null;
  projects: AdminProject[];
}

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './admin-dashboard.component.html',
  styleUrl: './admin-dashboard.component.scss'
})
export class AdminDashboardComponent implements OnInit {
  readonly langSvc = inject(LanguageService);
  /** Arabic text or its English twin, following the interface language. */
  readonly tr = (ar: string, en: string) => this.langSvc.pick(ar, en);
  /** Interface is Arabic, so the admin shell mirrors with it. */
  readonly isArabic = () => this.langSvc.lang() === 'ar';

  /** The owner's handle is a slug, so show the name that belongs to it. */
  private readonly ownerNames: { [handle: string]: string } = {
    mohammedzaghloul: 'Mohammed Zaghloul',
    mohammedzaghlouldev: 'Mohammed Zaghloul',
  };

  displayName(user: any): string {
    const handle = String(user?.userName || '').toLowerCase();
    const known = this.ownerNames[handle];
    if (known) return this.tr('محمد زغلول', known);
    return user?.userName || this.tr('مستخدم جديد', 'New user');
  }

  private readonly adminService = inject(AdminService);
  private readonly siteSettingsService = inject(SiteSettingsService);
  readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  // Active navigation tab
  readonly activeTab = signal<AdminTab>('overview');
  readonly loading = signal<boolean>(true);
  readonly actionInProgress = signal<string | null>(null);
  readonly mobileSidebarOpen = signal<boolean>(false);

  // Data signals
  readonly stats = signal<AdminStats | null>(null);
  readonly users = signal<AdminUser[]>([]);
  readonly projects = signal<AdminProject[]>([]);
  readonly messages = signal<AdminMessage[]>([]);

  // Filters & Search
  readonly userSearch = signal<string>('');
  readonly userRoleFilter = signal<string>('all');
  readonly userStatusFilter = signal<string>('all');
  readonly projectSearch = signal<string>('');
  readonly messageSearch = signal<string>('');

  // Settings
  readonly selectedVerificationMethod = signal<VerificationMethod>('EmailLink');
  readonly defaultEmail = signal<string>('');
  readonly savingSettings = signal<boolean>(false);
  /** Admin switch that opens/closes public registration. */
  readonly allowRegistration = signal<boolean>(true);

  // Modal State for confirmations
  readonly modalOpen = signal<boolean>(false);
  readonly modalTitle = signal<string>('');
  readonly modalMessage = signal<string>('');
  readonly modalDanger = signal<boolean>(false);
  private pendingAction: (() => void) | null = null;

  // Selected message for details view
  readonly selectedMessage = signal<AdminMessage | null>(null);

  // Filtered Users computed
  readonly filteredUsers = computed(() => {
    const q = this.userSearch().trim().toLowerCase();
    const role = this.userRoleFilter();
    const status = this.userStatusFilter();

    return this.users().filter(u => {
      const matchQuery = !q ||
        (u.userName && u.userName.toLowerCase().includes(q)) ||
        (u.email && u.email.toLowerCase().includes(q)) ||
        (u.phoneNumber && u.phoneNumber.toLowerCase().includes(q)) ||
        (u.title && u.title.toLowerCase().includes(q));

      const matchRole = role === 'all' ||
        (role === 'admin' && u.roles.includes('Admin')) ||
        (role === 'user' && !u.roles.includes('Admin'));

      const matchStatus = status === 'all' ||
        (status === 'active' && u.isActive) ||
        (status === 'inactive' && !u.isActive);

      return matchQuery && matchRole && matchStatus;
    });
  });

  // Filtered Projects computed
  readonly filteredProjects = computed(() => {
    const q = this.projectSearch().trim().toLowerCase();
    if (!q) return this.projects();

    return this.projects().filter(p =>
      (p.name && p.name.toLowerCase().includes(q)) ||
      (p.description && p.description.toLowerCase().includes(q)) ||
      (p.techStack && p.techStack.toLowerCase().includes(q)) ||
      (p.ownerName && p.ownerName.toLowerCase().includes(q)) ||
      (p.ownerEmail && p.ownerEmail.toLowerCase().includes(q))
    );
  });

  // Grouped Projects by Developer/Owner with flexible Search (by project or person name)
  readonly userProjectRepositories = computed<UserProjectRepository[]>(() => {
    const q = this.projectSearch().trim().toLowerCase();
    const projectsList = this.projects();
    const usersList = this.users();

    const map = new Map<string, { ownerName: string; ownerEmail: string; userTitle?: string | null; projects: AdminProject[] }>();

    for (const u of usersList) {
      map.set(u.id, {
        ownerName: u.userName || this.tr('مطور', 'Developer'),
        ownerEmail: u.email || '',
        userTitle: u.title || null,
        projects: []
      });
    }

    for (const p of projectsList) {
      if (!map.has(p.userId)) {
        map.set(p.userId, {
          ownerName: p.ownerName || this.tr('مطور', 'Developer'),
          ownerEmail: p.ownerEmail || '',
          userTitle: null,
          projects: []
        });
      }
      map.get(p.userId)!.projects.push(p);
    }

    const repos: UserProjectRepository[] = [];

    map.forEach((data, userId) => {
      if (!q) {
        if (data.projects.length > 0) {
          repos.push({
            userId,
            ownerName: data.ownerName,
            ownerEmail: data.ownerEmail,
            userTitle: data.userTitle,
            projects: data.projects
          });
        }
        return;
      }

      // Search by person name, email, or title
      const userMatches =
        data.ownerName.toLowerCase().includes(q) ||
        data.ownerEmail.toLowerCase().includes(q) ||
        (data.userTitle ? data.userTitle.toLowerCase().includes(q) : false);

      if (userMatches) {
        // Show developer's full repository if their name matches
        repos.push({
          userId,
          ownerName: data.ownerName,
          ownerEmail: data.ownerEmail,
          userTitle: data.userTitle,
          projects: data.projects
        });
      } else {
        // Otherwise, filter projects by project name, description, tech stack
        const matchingProjects = data.projects.filter(p =>
          (p.name && p.name.toLowerCase().includes(q)) ||
          (p.description && p.description.toLowerCase().includes(q)) ||
          (p.techStack && p.techStack.toLowerCase().includes(q))
        );

        if (matchingProjects.length > 0) {
          repos.push({
            userId,
            ownerName: data.ownerName,
            ownerEmail: data.ownerEmail,
            userTitle: data.userTitle,
            projects: matchingProjects
          });
        }
      }
    });

    return repos;
  });

  // Filtered Messages computed
  readonly filteredMessages = computed(() => {
    const q = this.messageSearch().trim().toLowerCase();
    if (!q) return this.messages();

    return this.messages().filter(m =>
      (m.name && m.name.toLowerCase().includes(q)) ||
      (m.email && m.email.toLowerCase().includes(q)) ||
      (m.subject && m.subject.toLowerCase().includes(q)) ||
      (m.message && m.message.toLowerCase().includes(q)) ||
      (m.recipientName && m.recipientName.toLowerCase().includes(q))
    );
  });

  ngOnInit(): void {
    this.loadData();
    this.loadSettings();
  }

  loadData(): void {
    this.loading.set(true);
    this.adminService.getStats().subscribe({
      next: (s) => this.stats.set(s),
      error: () => this.toast.error(this.tr('تعذر تحميل إحصائيات النظام', 'Could not load the system statistics'))
    });

    this.adminService.getUsers().subscribe({
      next: (u) => {
        this.users.set(u);
        this.loading.set(false);
      },
      error: () => {
        this.toast.error(this.tr('تعذر تحميل قائمة المستخدمين', 'Could not load the user list'));
        this.loading.set(false);
      }
    });

    this.adminService.getProjects().subscribe({
      next: (p) => this.projects.set(p),
      error: () => console.error('Failed to load projects')
    });

    this.adminService.getMessages().subscribe({
      next: (m) => this.messages.set(m),
      error: () => console.error('Failed to load messages')
    });
  }

  loadSettings(): void {
    this.siteSettingsService.load().subscribe({
      next: (s) => {
        if (s) {
          this.selectedVerificationMethod.set(s.verificationMethod || 'EmailLink');
          this.defaultEmail.set(s.defaultEmail || '');
          this.allowRegistration.set(s.allowRegistration !== false);
        }
      },
      error: () => console.error('Failed to load site settings')
    });
  }

  setTab(tab: AdminTab): void {
    this.activeTab.set(tab);
    this.mobileSidebarOpen.set(false);
    if (tab === 'projects' && this.projects().length === 0) {
      this.adminService.getProjects().subscribe(p => this.projects.set(p));
    } else if (tab === 'messages' && this.messages().length === 0) {
      this.adminService.getMessages().subscribe(m => this.messages.set(m));
    }
  }

  toggleMobileSidebar(): void {
    this.mobileSidebarOpen.update(v => !v);
  }

  closeMobileSidebar(): void {
    this.mobileSidebarOpen.set(false);
  }

  // --- USER ACTIONS ---

  toggleUserStatus(user: AdminUser): void {
    this.actionInProgress.set(user.id);
    this.adminService.toggleUserStatus(user.id).subscribe({
      next: () => {
        user.isActive = !user.isActive;
        this.toast.success(this.tr(`تم ${user.isActive ? 'تفعيل' : 'تعطيل'} حساب ${user.userName || user.email}`, `${user.isActive ? 'Activated' : 'Deactivated'} the account of ${user.userName || user.email}`));
        this.actionInProgress.set(null);
        this.refreshStats();
      },
      error: (err) => {
        this.toast.error(err?.error?.message || this.tr('فشل تعديل حالة الحساب', 'Could not change the account status'));
        this.actionInProgress.set(null);
      }
    });
  }

  promptChangeRole(user: AdminUser): void {
    const isAdmin = user.roles.includes('Admin');
    const newRole = isAdmin ? 'User' : 'Admin';
    const actionLabel = isAdmin ? this.tr('سحب صلاحية الأدمن', 'Remove admin role') : this.tr('ترقية إلى أدمن', 'Promote to admin');

    this.openModal(
      this.tr(`تأكيد ${actionLabel}`, `Confirm ${actionLabel}`),
      this.tr(`هل أنت متأكد من ${actionLabel} للمستخدم "${user.userName || user.email}"؟`, `Are you sure you want to ${actionLabel} for the user "${user.userName || user.email}"?`),
      !isAdmin ? false : true,
      () => {
        this.actionInProgress.set(user.id);
        this.adminService.updateUserRole(user.id, newRole).subscribe({
          next: () => {
            if (newRole === 'Admin') {
              user.roles = [...user.roles, 'Admin'];
            } else {
              user.roles = user.roles.filter(r => r !== 'Admin');
            }
            this.toast.success(this.tr(`تم تغيير صلاحية ${user.userName || user.email} بنجاح`, `Role updated for ${user.userName || user.email}`));
            this.actionInProgress.set(null);
          },
          error: (err) => {
            this.toast.error(err?.error?.message || this.tr('فشل تحديث الصلاحية', 'Could not update the role'));
            this.actionInProgress.set(null);
          }
        });
      }
    );
  }

  promptDeleteUser(user: AdminUser): void {
    if (user.id === this.authService.userId()) {
      this.toast.warning(this.tr('لا يمكنك حذف حساب الأدمن الخاص بك.', 'You cannot delete your own admin account.'));
      return;
    }

    this.openModal(
      this.tr('حذف المستخدم نهائياً', 'Delete user permanently'),
      this.tr(`تحذير: سيتم حذف المستخدم "${user.userName || user.email}" وجميع بياناته ومحفظته وماريعه وسيرته الذاتية بشكل نهائي ولا يمكن التراجع.`, `Warning: the user "${user.userName || user.email}" and all their data, portfolio, projects and resume will be deleted permanently. This cannot be undone.`),
      true,
      () => {
        this.actionInProgress.set(user.id);
        this.adminService.deleteUser(user.id).subscribe({
          next: () => {
            this.users.update(list => list.filter(u => u.id !== user.id));
            this.toast.success(this.tr('تم حذف المستخدم وجميع بياناته بنجاح', 'User and all their data deleted.'));
            this.actionInProgress.set(null);
            this.refreshStats();
          },
          error: (err) => {
            this.toast.error(err?.error?.message || this.tr('فشل حذف المستخدم', 'Could not delete the user'));
            this.actionInProgress.set(null);
          }
        });
      }
    );
  }

  // --- PROJECT ACTIONS ---

  promptDeleteProject(project: AdminProject): void {
    this.openModal(
      this.tr('حذف المشروع', 'Delete project'),
      this.tr(`هل أنت متأكد من حذف المشروع "${project.name}" الخاص بـ "${project.ownerName || this.tr('المستخدم', 'User')}"؟`, `Delete the project "${project.name}" owned by "${project.ownerName || 'User'}"?`),
      true,
      () => {
        this.adminService.deleteProject(project.id).subscribe({
          next: () => {
            this.projects.update(list => list.filter(p => p.id !== project.id));
            this.toast.success(this.tr('تم حذف المشروع بنجاح', 'Project deleted.'));
            this.refreshStats();
          },
          error: () => this.toast.error(this.tr('فشل حذف المشروع', 'Could not delete the project'))
        });
      }
    );
  }

  // --- MESSAGE ACTIONS ---

  viewMessage(msg: AdminMessage): void {
    this.selectedMessage.set(msg);
  }

  closeMessageModal(): void {
    this.selectedMessage.set(null);
  }

  promptDeleteMessage(msg: AdminMessage): void {
    this.openModal(
      this.tr('حذف الرسالة', 'Delete message'),
      this.tr(`هل أنت متأكد من حذف الرسالة المرسلة من "${msg.name}"؟`, `Delete the message from "${msg.name}"?`),
      true,
      () => {
        this.adminService.deleteMessage(msg.id).subscribe({
          next: () => {
            this.messages.update(list => list.filter(m => m.id !== msg.id));
            if (this.selectedMessage()?.id === msg.id) {
              this.selectedMessage.set(null);
            }
            this.toast.success(this.tr('تم حذف الرسالة بنجاح', 'Message deleted.'));
            this.refreshStats();
          },
          error: () => this.toast.error(this.tr('فشل حذف الرسالة', 'Could not delete the message'))
        });
      }
    );
  }

  // --- SETTINGS ACTIONS ---

  saveSettings(): void {
    this.savingSettings.set(true);
    this.siteSettingsService.update({
      verificationMethod: this.selectedVerificationMethod(),
      defaultEmail: this.defaultEmail() ? this.defaultEmail().trim() : null,
      allowRegistration: this.allowRegistration()
    }).subscribe({
      next: () => {
        this.toast.success(this.tr('تم حفظ إعدادات النظام بنجاح', 'System settings saved.'));
        this.savingSettings.set(false);
      },
      error: () => {
        this.toast.error(this.tr('فشل حفظ الإعدادات', 'Could not save the settings'));
        this.savingSettings.set(false);
      }
    });
  }

  refreshStats(): void {
    this.adminService.getStats().subscribe({
      next: (s) => this.stats.set(s),
      error: () => {}
    });
  }

  // Modal helpers
  openModal(title: string, message: string, danger: boolean, action: () => void): void {
    this.modalTitle.set(title);
    this.modalMessage.set(message);
    this.modalDanger.set(danger);
    this.pendingAction = action;
    this.modalOpen.set(true);
  }

  closeModal(): void {
    this.modalOpen.set(false);
    this.pendingAction = null;
  }

  confirmModalAction(): void {
    if (this.pendingAction) {
      this.pendingAction();
    }
    this.closeModal();
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  getUserInitials(name?: string | null): string {
    if (!name) return 'U';
    return name.slice(0, 2).toUpperCase();
  }
}
