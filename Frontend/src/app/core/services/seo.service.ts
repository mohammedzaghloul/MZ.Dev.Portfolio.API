import { Injectable, inject } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { Meta, Title } from '@angular/platform-browser';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs/operators';

/**
 * One place that decides what a page says about itself.
 *
 * Before this, every route shipped the same `<title>Mohammed Zaghloul</title>`
 * and the same one-line description, so the services, projects, articles and
 * contact pages were indistinguishable to a search engine and to anyone
 * sharing a link. The map below is the whole policy; add a route here when you
 * add a page.
 */

interface PageMeta {
  title: string;
  description: string;
  /** Pages behind a sign-in are not for the index. */
  noindex?: boolean;
}

export const SITE_URL = 'https://mohammedzaghloul.vercel.app';
export const OG_IMAGE = `${SITE_URL}/assets/og-image.png`;

const PAGES: Record<string, PageMeta> = {
  '/': {
    title: 'Mohammed Zaghloul | .NET & Angular developer',
    description:
      'I build web applications with ASP.NET Core, Angular and SQL Server: a point-of-sale system, an e-commerce store, dashboards and business sites. Projects, code and articles.',
  },
  '/services': {
    title: 'Web development services | Mohammed Zaghloul',
    description:
      'Backend APIs in ASP.NET Core, admin dashboards, business websites and portfolio sites. What each service includes and how a project gets scoped.',
  },
  '/services/backend-api': {
    title: 'Backend API development with ASP.NET Core | Mohammed Zaghloul',
    description:
      'REST APIs in ASP.NET Core with JWT authentication, Entity Framework Core and SQL Server, documented and ready for a front end to build on.',
  },
  '/services/dashboard-development': {
    title: 'Admin dashboard development | Mohammed Zaghloul',
    description:
      'Dashboards for products, orders, users, articles and messages, with real permissions per role and the daily tasks staff actually repeat.',
  },
  '/services/business-website': {
    title: 'Business website design | Mohammed Zaghloul',
    description:
      'A fast site for a company or an independent professional: clear structure, working contact form, and the page titles and descriptions search engines read.',
  },
  '/services/portfolio-website': {
    title: 'Portfolio website design | Mohammed Zaghloul',
    description:
      'A portfolio for a developer or designer that presents projects, skills and experience in a way a recruiter can scan in a minute.',
  },
  '/projects': {
    title: 'Projects: POS, e-commerce, school management | Mohammed Zaghloul',
    description:
      'Live projects built end to end: a point-of-sale and store management system, an e-commerce platform with Stripe, and a school management system.',
  },
  '/blog': {
    title: 'Articles on ASP.NET Core and Angular | Mohammed Zaghloul',
    description:
      'Written explanations of the backend decisions behind these projects: what an ASP.NET Core Web API is, and why the projects use Clean Architecture.',
  },
  '/blog/aspnet-core-api': {
    title: 'What an ASP.NET Core Web API is | Mohammed Zaghloul',
    description:
      'What an API actually is, what the backend does in a modern site or app, and where ASP.NET Core fits, explained without jargon.',
  },
  '/blog/clean-architecture-aspnet-core': {
    title: 'Why Clean Architecture in ASP.NET Core | Mohammed Zaghloul',
    description:
      'How splitting a .NET project into layers keeps it changeable: what each layer owns, what it may depend on, and what it costs you.',
  },
  '/cv-builder': {
    title: 'Free CV builder | Mohammed Zaghloul',
    description:
      'Build a CV in the browser, pick a template, and export a PDF. Free, no account needed to start.',
  },
  '/contact': {
    title: 'Contact Mohammed Zaghloul',
    description:
      'Send a short brief about the project and get a reply with a plan and an estimate. Email and the contact form both reach me.',
  },
  '/login': { title: 'Sign in | Mohammed Zaghloul', description: 'Sign in to your account.', noindex: true },
  '/register': { title: 'Create an account | Mohammed Zaghloul', description: 'Create an account.', noindex: true },
  '/verify-email': { title: 'Verify your email | Mohammed Zaghloul', description: 'Verify your email address.', noindex: true },
  '/reset-password': { title: 'Reset your password | Mohammed Zaghloul', description: 'Reset your password.', noindex: true },
  '/dashboard': { title: 'Dashboard | Mohammed Zaghloul', description: 'Your dashboard.', noindex: true },
  '/admin': { title: 'Admin | Mohammed Zaghloul', description: 'Admin panel.', noindex: true },
};

const NOT_FOUND: PageMeta = {
  title: 'Page not found | Mohammed Zaghloul',
  description: 'This address does not exist on the site.',
  noindex: true,
};

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly router = inject(Router);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);

  /** Called once from the root component. */
  start(): void {
    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => this.apply(event.urlAfterRedirects));
  }

  private apply(rawUrl: string): void {
    const path = rawUrl.split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
    const page = PAGES[path] ?? this.matchDynamic(path) ?? NOT_FOUND;
    const url = `${SITE_URL}${path === '/' ? '/' : path}`;

    this.title.setTitle(page.title);
    this.setTag('name', 'description', page.description);
    this.setTag('name', 'robots', page.noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large');
    this.setTag('property', 'og:title', page.title);
    this.setTag('property', 'og:description', page.description);
    this.setTag('property', 'og:url', url);
    this.setTag('property', 'og:image', OG_IMAGE);
    this.setTag('property', 'og:type', 'website');
    this.setTag('name', 'twitter:card', 'summary_large_image');
    this.setTag('name', 'twitter:title', page.title);
    this.setTag('name', 'twitter:description', page.description);
    this.setTag('name', 'twitter:image', OG_IMAGE);
    this.setCanonical(url);
  }

  /** Project pages are per-id, so they get a title built from the URL they live on. */
  private matchDynamic(path: string): PageMeta | null {
    if (/^\/project\/[^/]+\/[^/]+$/.test(path)) {
      return {
        title: 'Project | Mohammed Zaghloul',
        description: 'A project built end to end: the problem, the stack and the result.',
      };
    }
    if (/^\/resume\/[^/]+$/.test(path)) {
      return { title: 'Resume | Mohammed Zaghloul', description: 'A resume built with the CV builder.' };
    }
    return null;
  }

  private setTag(attr: 'name' | 'property', key: string, content: string): void {
    this.meta.updateTag({ [attr]: key, content });
  }

  private setCanonical(url: string): void {
    const head = this.document?.head;
    if (!head) return;
    let link = head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = this.document.createElement('link');
      link.setAttribute('rel', 'canonical');
      head.appendChild(link);
    }
    link.setAttribute('href', url);
  }
}
