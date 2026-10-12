import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule, DOCUMENT } from '@angular/common';
import { ActivatedRoute, RouterLink, RouterLinkActive } from '@angular/router';
import { Subscription } from 'rxjs';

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

interface ProjectItem {
  name: string;
  text: string;
  stack: string;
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
  private readonly subscriptions = new Subscription();

  page: PageKey = 'home';

  readonly services: ServiceItem[] = [
    {
      title: 'تطوير Backend API',
      text: 'بناء RESTful APIs باستخدام ASP.NET Core مع JWT Authentication وEntity Framework Core وSQL Server.',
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

  readonly projects: ProjectItem[] = [
    {
      name: 'Clean Architecture Web API',
      text: 'API منظم لإدارة بيانات مشروع عملي مع طبقات واضحة وصلاحيات وSwagger Documentation.',
      stack: 'ASP.NET Core, EF Core, SQL Server, JWT'
    },
    {
      name: 'Dynamic Portfolio Platform',
      text: 'منصة Portfolio تسمح للمستخدم بإدارة بياناته ومشاريعه وسيرته الذاتية من لوحة تحكم.',
      stack: 'Angular, ASP.NET Core, REST APIs'
    },
    {
      name: 'Admin Dashboard',
      text: 'لوحة تحكم لإدارة المحتوى والرسائل والمشاريع مع تجربة استخدام عملية ومتجاوبة.',
      stack: 'Angular, TypeScript, Protected Routes'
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

  ngOnInit(): void {
    this.document.documentElement.dir = 'rtl';
    this.document.documentElement.lang = 'ar';
    this.subscriptions.add(
      this.route.data.subscribe((data) => {
        this.page = (data['page'] || 'home') as PageKey;
      })
    );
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
}
