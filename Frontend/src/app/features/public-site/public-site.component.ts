import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, DOCUMENT } from '@angular/common';
import { ActivatedRoute, RouterLink, RouterLinkActive } from '@angular/router';
import { Subscription, catchError, of, switchMap } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { PortfolioService } from '../../core/services/portfolio.service';
import { environment } from '../../../environments/environment';

type PageKey =
  | 'home'
  | 'services'
  | 'backendApi'
  | 'businessWebsite'
  | 'portfolioWebsite'
  | 'projects'
  | 'blog'
  | 'aspnetArticle'
  | 'cleanArticle'
  | 'contact'
  | 'cvBuilder';

interface ServiceItem {
  title: string;
  text: string;
  link: string;
  icon: string;
}

/** A project as rendered on the marketing pages, mapped from the public API. */
interface ProjectCard {
  id: number;
  name: string;
  description: string;
  stack: string;
  image: string | null;
  link: string | null;
  github: string | null;
}

interface ArticleCard {
  title: string;
  summary: string;
  link: string;
}

@Component({
  selector: 'app-public-site',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  templateUrl: './public-site.component.html',
  styleUrl: './public-site.component.css'
})
export class PublicSiteComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly document = inject(DOCUMENT);
  private readonly portfolioService = inject(PortfolioService);
  readonly authService = inject(AuthService);
  private readonly subscriptions = new Subscription();

  page: PageKey = 'home';

  /**
   * The projects shown on the home and projects pages come from the owner's
   * real portfolio in the API (`UserProfile/default` → `Project/user/{id}`),
   * not from a hardcoded list, so anything published from the dashboard
   * appears here on the next load.
   */
  readonly liveProjects = signal<ProjectCard[]>([]);
  readonly projectsLoading = signal<boolean>(true);

  /** The home page shows a selection; /projects lists everything. */
  readonly homeProjects = computed(() => this.liveProjects().slice(0, 3));

  /** Published work count used for the hero strip; never claims more than exists. */
  readonly technologies = [
    'ASP.NET Core',
    'C#',
    'Entity Framework Core',
    'SQL Server',
    'Angular',
    'TypeScript',
    'JWT',
    'Clean Architecture'
  ];

  readonly steps = [
    {
      title: 'نفهم المطلوب',
      text: 'جلسة قصيرة نحدد فيها الهدف، المستخدمين، ونطاق النسخة الأولى بدل بناء كل شيء مرة واحدة.'
    },
    {
      title: 'أبني وأشارك التقدم',
      text: 'API وواجهة ولوحة تحكم على مراحل، مع معاينة مستمرة تقدر تجربها وتعدّل عليها مبكرًا.'
    },
    {
      title: 'نسلّم وننشر',
      text: 'اختبار، توثيق، ونشر على الاستضافة المتفق عليها — مع دعم بعد التسليم.'
    }
  ];

  readonly services: ServiceItem[] = [
    {
      title: 'تطوير Backend API',
      text: 'بناء RESTful APIs باستخدام ASP.NET Core مع JWT Authentication و Entity Framework Core و SQL Server.',
      link: '/services/backend-api',
      icon: 'fas fa-server'
    },
    {
      title: 'تطوير Dashboard',
      text: 'لوحات تحكم لإدارة المنتجات والمستخدمين والطلبات والمقالات والرسائل بصلاحيات واضحة.',
      link: '/services/backend-api',
      icon: 'fas fa-gauge-high'
    },
    {
      title: 'تصميم موقع تعريفي',
      text: 'موقع سريع ومتجاوب للشركات والأفراد مع SEO أساسي ونموذج تواصل واضح.',
      link: '/services/business-website',
      icon: 'fas fa-globe'
    },
    {
      title: 'تصميم Portfolio',
      text: 'بورتفوليو احترافي للمطورين والمصممين لعرض المهارات والمشاريع بطريقة منظمة.',
      link: '/services/portfolio-website',
      icon: 'fas fa-id-badge'
    }
  ];

  readonly articles: ArticleCard[] = [
    {
      title: 'ما هو ASP.NET Core Web API ولماذا تحتاجه المشاريع الحديثة؟',
      summary: 'شرح مبسط لفكرة API ودور Backend في المواقع والتطبيقات الحديثة.',
      link: '/blog/aspnet-core-api'
    },
    {
      title: 'لماذا أستخدم Clean Architecture في مشاريع ASP.NET Core؟',
      summary: 'كيف تساعد الطبقات المنظمة على بناء مشروع قابل للتعديل والصيانة.',
      link: '/blog/clean-architecture-aspnet-core'
    }
  ];

  readonly backendIncludes = [
    'RESTful API',
    'JWT Authentication',
    'Roles & Permissions',
    'SQL Server Database',
    'Swagger Documentation',
    'Clean Code',
    'Deployment Support'
  ];

  readonly backendFits = [
    'تطبيقات الموبايل',
    'Dashboards',
    'متاجر إلكترونية',
    'أنظمة إدارة داخلية',
    'مواقع تحتاج تسجيل دخول وصلاحيات'
  ];

  readonly cvSteps = [
    'أنشئ حسابًا أو سجّل الدخول',
    'أنشئ سيرة ذاتية جديدة',
    'أضف بياناتك الأساسية',
    'أدخل الخبرات والتعليم',
    'أضف المهارات والمشاريع',
    'اختر القالب ونسّق سيرتك',
    'راجع المعاينة وتوافق ATS',
    'نزّل سيرتك بصيغة PDF'
  ];

  /** Shown in the contact section instead of the removed placeholder numbers. */
  readonly contactEmail = environment.contactEmail;

  ngOnInit(): void {
    this.document.documentElement.dir = 'rtl';
    this.document.documentElement.lang = 'ar';

    this.subscriptions.add(
      this.route.data.subscribe((data) => {
        this.page = (data['page'] || 'home') as PageKey;
      })
    );

    this.loadShowcaseProjects();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
    // The marketing pages are Arabic, but the rest of the app is not. Restore
    // the document defaults so navigating to /login or /dashboard is unaffected.
    this.document.documentElement.removeAttribute('dir');
    this.document.documentElement.removeAttribute('lang');
  }

  is(page: PageKey): boolean {
    return this.page === page;
  }

  /**
   * Loads the showcase profile, then that owner's projects. A failure (API down,
   * or a relative base URL during SSR) is treated as "no projects yet" rather
   * than breaking the page, and the section renders its empty state.
   */
  private loadShowcaseProjects(): void {
    this.projectsLoading.set(true);

    this.subscriptions.add(
      this.portfolioService
        .getDefaultProfile()
        .pipe(
          switchMap((profile) => {
            const userId: string | undefined = profile?.id ?? profile?.userId;
            return userId ? this.portfolioService.getProjects(userId) : of([]);
          }),
          catchError(() => of(null))
        )
        .subscribe((list: any[] | null) => {
          this.projectsLoading.set(false);
          // A failed request keeps whatever is already rendered instead of
          // blanking the section.
          if (!list) return;

          this.liveProjects.set(list.map((p) => this.toCard(p)));
        })
    );
  }

  private toCard(p: any): ProjectCard {
    return {
      id: p?.id ?? 0,
      name: p?.name ?? 'مشروع',
      description: p?.description ?? '',
      stack: p?.techStack ?? '',
      image: this.resolveMediaUrl(p?.image),
      link: p?.link || null,
      github: p?.githubLink || null
    };
  }

  /** Stored media paths are server-relative, so they need the API host. */
  private resolveMediaUrl(path: string | null | undefined): string | null {
    if (!path) return null;
    return path.startsWith('/') ? `${this.portfolioService.apiHost}${path}` : path;
  }
}
