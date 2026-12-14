import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { unsavedChangesGuard } from './features/cv-builder/cv-unsaved-changes.guard';
import { adminGuard } from './core/guards/admin.guard';

/**
 * The marketing site is a single component driven by route `data.page`.
 * More specific paths come first so they are not shadowed by their parents.
 */
const publicSite = (page: string) => ({
  loadComponent: () =>
    import('./features/public-site/public-site.component').then(m => m.PublicSiteComponent),
  data: { page }
});

export const routes: Routes = [
  { path: '', ...publicSite('home') },
  { path: 'services/backend-api', ...publicSite('backendApi') },
  { path: 'services/dashboard-development', ...publicSite('dashboardDev') },
  { path: 'services/business-website', ...publicSite('businessWebsite') },
  { path: 'services/portfolio-website', ...publicSite('portfolioWebsite') },
  { path: 'services', ...publicSite('services') },
  { path: 'projects', ...publicSite('projects') },
  { path: 'blog/aspnet-core-api', ...publicSite('aspnetArticle') },
  { path: 'blog/clean-architecture-aspnet-core', ...publicSite('cleanArticle') },
  { path: 'blog', ...publicSite('blog') },
  { path: 'cv-builder', ...publicSite('cvBuilder') },
  { path: 'contact', ...publicSite('contact') },
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent)
  },
  {
    path: 'verify-email',
    loadComponent: () => import('./features/auth/verify-email/verify-email.component').then(m => m.VerifyEmailComponent)
  },
  {
    path: 'reset-password',
    loadComponent: () => import('./features/auth/reset-password/reset-password.component').then(m => m.ResetPasswordComponent)
  },
  {
    path: 'register',
    loadComponent: () => import('./features/auth/register/register.component').then(m => m.RegisterComponent)
  },
  {
    path: 'dashboard',
    loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent),
    canActivate: [authGuard]
  },
  {
    path: 'admin',
    loadComponent: () =>
      import('./features/admin/admin-dashboard/admin-dashboard.component').then(m => m.AdminDashboardComponent),
    canActivate: [authGuard, adminGuard]
  },
  {
    path: 'admin/dashboard',
    redirectTo: 'admin',
    pathMatch: 'full'
  },
  {
    path: 'admin/auth-settings',
    loadComponent: () =>
      import('./features/admin/auth-settings/auth-settings.component').then(m => m.AuthSettingsComponent),
    canActivate: [authGuard, adminGuard]
  },
  {
    path: 'portfolio/:userId',
    loadComponent: () => import('./features/public-portfolio/public-portfolio.component').then(m => m.PublicPortfolioComponent)
  },
  {
    path: 'portfolio',
    loadComponent: () => import('./features/public-portfolio/public-portfolio.component').then(m => m.PublicPortfolioComponent)
  },
  {
    path: 'profile/:userId',
    redirectTo: 'portfolio/:userId'
  },
  {
    path: 'profile',
    redirectTo: 'portfolio'
  },
  {
    path: 'project/:userId/:id',
    loadComponent: () => import('./features/project-details/project-details.component').then(m => m.ProjectDetailsComponent)
  },
  {
    path: 'cv',
    redirectTo: 'cv/my-cvs',
    pathMatch: 'full'
  },
  {
    path: 'cv/my-cvs',
    loadComponent: () => import('./features/cv-builder/cv-my-cvs.component').then(m => m.CvMyCvsComponent),
    canActivate: [authGuard]
  },
  {
    path: 'cv/create',
    loadComponent: () => import('./features/cv-builder/cv-workspace.component').then(m => m.CvWorkspaceComponent),
    canActivate: [authGuard],
    canDeactivate: [unsavedChangesGuard]
  },
  {
    path: 'cv/edit/:id',
    loadComponent: () => import('./features/cv-builder/cv-workspace.component').then(m => m.CvWorkspaceComponent),
    canActivate: [authGuard],
    canDeactivate: [unsavedChangesGuard]
  },
  {
    // The internal render target for server-side PDF export. It is guarded
    // because it renders a CV by id through the owner's own session.
    path: 'cv/print/:id',
    loadComponent: () => import('./features/cv-builder/cv-print.component').then(m => m.CvPrintComponent),
    canActivate: [authGuard]
  },
  {
    path: 'resume/:slug',
    loadComponent: () => import('./features/cv-builder/cv-public.component').then(m => m.CvPublicComponent)
  },
  {
    // A real 404. `redirectTo: ''` made every dead link land on the home page.
    path: '**',
    loadComponent: () => import('./features/not-found/not-found.component').then(m => m.NotFoundComponent)
  }
];
