import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  {
    // The dashboard is behind authGuard, and the JWT only exists in
    // localStorage. Server-rendering it made the server-side guard fail and
    // answer /dashboard with a 302 to /login, so a refresh or a shared link
    // never reached the dashboard. Render it on the client like cv/**.
    path: 'dashboard',
    renderMode: RenderMode.Client,
  },
  {
    path: 'cv/**',
    renderMode: RenderMode.Client,
  },
  {
    path: 'cv-builder',
    renderMode: RenderMode.Client,
  },
  // Auth and admin pages run Google/Facebook SDKs, clipboard and
  // localStorage — all browser-only. Server-rendering them bought nothing
  // and risked hydration mismatches, so they bootstrap on the client like
  // the dashboard. The noindex header in server.ts still covers them.
  {
    path: 'login',
    renderMode: RenderMode.Client,
  },
  {
    path: 'register',
    renderMode: RenderMode.Client,
  },
  {
    path: 'verify-email',
    renderMode: RenderMode.Client,
  },
  {
    path: 'reset-password',
    renderMode: RenderMode.Client,
  },
  {
    path: 'admin/auth-settings',
    renderMode: RenderMode.Client,
  },
  {
    // Same CvWorkspaceComponent as cv/**, which is already client-rendered.
    path: 'resume/:slug',
    renderMode: RenderMode.Client,
  },
  {
    path: '',
    renderMode: RenderMode.Server,
  },
  {
    path: 'portfolio/:userId',
    renderMode: RenderMode.Server,
  },
  {
    path: 'profile/:userId',
    renderMode: RenderMode.Server,
  },
  {
    path: 'profile',
    renderMode: RenderMode.Server,
  },
  {
    path: 'project/:userId/:id',
    renderMode: RenderMode.Server,
  },
  {
    path: '**',
    renderMode: RenderMode.Server,
  },
];
