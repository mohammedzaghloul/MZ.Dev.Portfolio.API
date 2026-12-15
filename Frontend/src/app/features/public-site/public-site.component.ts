import { Component, OnDestroy, OnInit, computed, inject, signal, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink, RouterLinkActive } from '@angular/router';
import { Subscription, catchError, of, switchMap } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { PortfolioService } from '../../core/services/portfolio.service';
import { LanguageService } from '../../core/services/language.service';
import { environment } from '../../../environments/environment';
import { SiteIconComponent } from './site-icon.component';

type PageKey =
  | 'home'
  | 'services'
  | 'backendApi'
  | 'dashboardDev'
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

interface StepItem {
  title: string;
  text: string;
}

interface ArticleCard {
  title: string;
  summary: string;
  link: string;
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

/** Every string the marketing pages render, in both languages. */
interface SiteCopy {
  navAria: string;
  brand: string;
  navServices: string;
  navProjects: string;
  navBlog: string;
  navCv: string;
  navLogin: string;
  navAdmin: string;
  navAdminTitle: string;
  navDashboard: string;
  langAria: string;
  menuOpenLabel: string;
  menuCloseLabel: string;

  heroName: string;
  heroDesc1: string;
  heroDesc2: string;
  heroDesc3: string;
  heroDesc4: string;
  heroDesc5: string;
  heroCtaWork: string;
  heroCtaContact: string;
  statProjects: string;
  statServices: string;
  statArticles: string;

  techAria: string;
  techLabel: string;

  projectsEyebrow: string;
  projectsTitle1: string;
  projectsTitle2: string;
  projectsIntro1: string;
  projectsIntro2: string;
  projectsIntro3: string;
  projectsCtaStart: string;
  projectsCtaServices: string;

  workEyebrow: string;
  workTitle: string;
  workAll: string;
  workVisit: string;
  workCode: string;
  workLoading: string;
  workEmpty: string;
  projectsEmpty: string;

  servicesEyebrow: string;
  servicesTitle: string;
  servicesAll: string;
  serviceDetails: string;
  services: ServiceItem[];

  stepsEyebrow: string;
  stepsTitle: string;
  steps: StepItem[];

  articlesEyebrow: string;
  articlesTitle: string;
  articlesAll: string;
  articleRead: string;
  articles: ArticleCard[];

  ctaEyebrow: string;
  ctaTitle: string;
  ctaText: string;
  ctaButton: string;

  servicesHeroEyebrow: string;
  servicesHeroTitle: string;
  servicesHeroText1: string;
  servicesHeroText2: string;
  servicesHeroText3: string;
  servicesHeroText4: string;
  servicesHeroText5: string;
  servicesHeroText6: string;
  servicesHeroText7: string;
  servicesHeroCta: string;

  backendEyebrow: string;
  backendTitle: string;
  backendText: string;
  backendCta: string;
  backendFitsTitle: string;
  backendIncludesTitle: string;
  backendFits: string[];
  backendIncludes: string[];
  dashEyebrow: string;
  dashTitle: string;
  dashText: string;
  dashCta: string;
  dashFitsTitle: string;
  dashIncludesTitle: string;
  dashFits: string[];
  dashIncludes: string[];

  bizEyebrow: string;
  bizTitle: string;
  bizText: string;
  bizCta: string;

  portfolioEyebrow: string;
  portfolioTitle: string;
  portfolioText: string;
  portfolioCta: string;

  blogEyebrow: string;
  blogTitle: string;
  blogText: string;

  article1Title: string;
  article1P1: string;
  article1H2a: string;
  article1P2: string;
  article1H2b: string;
  article1P3: string;
  article1H2c: string;
  article1P4: string;
  article1Cta: string;

  article2Title: string;
  article2P1: string;
  article2H2a: string;
  article2P2: string;
  article2H2b: string;
  article2P3: string;
  article2H2c: string;
  article2P4: string;
  article2Cta: string;

  contactEyebrow: string;
  contactTitle: string;
  contactText: string;
  contactPortfolio: string;

  cvEyebrow: string;
  cvTitle: string;
  cvText: string;
  cvCtaStart: string;
  cvCtaMine: string;
  cvStepsAria: string;
  cvSteps: string[];

  footerAria: string;
  footerText1: string;
  footerText2: string;
  footerText3: string;
  footerText4: string;
  footerText5: string;
  footerPages: string;
  footerNavAria: string;
  footerContact: string;
  footerCta: string;
  footerRights: string;
  footerBuilt1: string;
  footerBuilt2: string;
}

/**
 * Latin runs inside an Arabic sentence have to be isolated, or the bidi
 * algorithm reorders them around the Arabic around them: "Entity Framework
 * Core و SQL Server" came out as "Entity Framework و SQL Server و Core".
 * U+2066/U+2069 (left-to-right isolate) keeps each run whole.
 */
const LATIN_RUN = /[A-Za-z][A-Za-z0-9.+#&\/'-]*(?:[ \u00a0]+[A-Za-z0-9][A-Za-z0-9.+#&\/'-]*)*/g;
const NON_TEXT_KEYS = new Set(['link', 'icon', 'href', 'src', 'id']);

function isolateLatin<T>(value: T): T {
  if (typeof value === 'string') {
    return (value as string).replace(LATIN_RUN, (found) => {
      // A sentence-ending full stop belongs to the Arabic sentence, not the run.
      const tail = found.endsWith('.') ? '.' : '';
      const run = tail ? found.slice(0, -1) : found;
      // A short run stays on one line: "Clean Architecture" split across two
      // lines leaves a lone "Architecture" hanging at the edge of an Arabic
      // heading. Long stack lists are still allowed to wrap.
      const glued = run.split(' ').length <= 3 ? run.replace(/ /g, '\u00a0') : run;
      return `\u2066${glued}\u2069${tail}`;
    }) as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => isolateLatin(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>)) {
      const raw = (value as Record<string, unknown>)[key];
      out[key] = NON_TEXT_KEYS.has(key) ? raw : isolateLatin(raw);
    }
    return out as T;
  }
  return value;
}


const COPY: Record<'en' | 'ar', SiteCopy> = {
  en: {
    navAria: 'Main navigation',
    brand: 'Mohammed Zaghloul',
    navServices: 'Services',
    navProjects: 'Projects',
    navBlog: 'Articles',
    navCv: 'Resume',
    navLogin: 'Sign in',
    navAdmin: 'Admin panel',
    navAdminTitle: 'Admin dashboard',
    navDashboard: 'Dashboard',
    langAria: 'Switch to Arabic',
    menuOpenLabel: 'Open menu',
    menuCloseLabel: 'Close menu',

    heroName: 'Mohammed Zaghloul',
    heroDesc1: 'I build complete web applications — from the ',
    heroDesc2: ' and the database up to the interface — using ',
    heroDesc3: ' and ',
    heroDesc4: ' on ',
    heroDesc5: ', with clean code that stays maintainable and easy to grow.',
    heroCtaWork: 'See the work',
    heroCtaContact: 'Contact me',
    statProjects: 'Published projects',
    statServices: 'Services',
    statArticles: 'Articles',

    techAria: 'Technologies I work with',
    techLabel: 'Technologies',

    projectsEyebrow: 'Projects',
    projectsTitle1: 'End-to-end projects, from the ',
    projectsTitle2: ' to the interface',
    projectsIntro1: 'Work built end to end — ',
    projectsIntro2: ', database, dashboard and interface — using ',
    projectsIntro3:
      ', with a focus on clean code, permissions and a practical admin experience.',
    projectsCtaStart: 'Start your project with me',
    projectsCtaServices: 'Browse the services',

    workEyebrow: 'Selected work',
    workTitle: 'Selected work',
    workAll: 'All projects',
    workVisit: 'Visit project',
    workCode: 'Code',
    workLoading: 'Loading projects…',
    workEmpty: 'Published projects will appear here automatically.',
    projectsEmpty: 'No published projects yet.',

    servicesEyebrow: 'Services',
    servicesTitle: 'What I do',
    servicesAll: 'All services',
    serviceDetails: 'Details',
    services: [
      {
        title: 'Backend API development',
        text: 'REST APIs in ASP.NET Core with JWT, Entity Framework Core and SQL Server, documented and ready for a front end to build on.',
        link: '/services/backend-api',
        icon: 'fas fa-server'
      },
      {
        title: 'Admin dashboards',
        text: 'Products, users, orders and messages, with real permissions per role and the tasks staff repeat every day.',
        link: '/services/dashboard-development',
        icon: 'fas fa-gauge-high'
      },
      {
        title: 'Custom web applications & SaaS MVPs',
        text: 'A working first version of your product: the data model, the API, the interface and a deploy.',
        link: '/services/business-website',
        icon: 'fas fa-globe'
      }
    ],

    stepsEyebrow: 'How I work',
    stepsTitle: 'From idea to launch in three steps',
    steps: [
      {
        title: 'We agree on the scope',
        text: 'A short session to settle the goal, the users and what the first version covers, instead of building everything at once.'
      },
      {
        title: 'I build and share progress',
        text: 'API, interface and dashboard delivered in stages, with a running preview you can try and steer early.'
      },
      {
        title: 'We ship and launch',
        text: 'Testing, documentation and deployment to the agreed hosting, with support after handover.'
      }
    ],

    articlesEyebrow: 'Articles',
    articlesTitle: 'What I write about the backend',
    articlesAll: 'All articles',
    articleRead: 'Read the article',
    articles: [
      {
        title: 'What is an ASP.NET Core Web API and why modern projects need one?',
        summary: 'A plain explanation of what an API is and the backend role in modern sites and apps.',
        link: '/blog/aspnet-core-api'
      },
      {
        title: 'Why I use Clean Architecture in ASP.NET Core projects?',
        summary: 'How organised layers help you build a project that is easy to change and maintain.',
        link: '/blog/clean-architecture-aspnet-core'
      }
    ],

    ctaEyebrow: 'Ready to start',
    ctaTitle: 'Tell me what you are building',
    ctaText: 'Send me a short brief and I will reply with a clear plan and an estimate.',
    ctaButton: 'Send the brief',

    servicesHeroEyebrow: 'My services',
    servicesHeroTitle: 'Full web development services',
    servicesHeroText1: 'I build the whole project — an ',
    servicesHeroText2: ' interface, a dashboard, and an ',
    servicesHeroText3: ' organised with ',
    servicesHeroText4: ' on ',
    servicesHeroText5: ' — from idea to launch,',
    servicesHeroText6: ' from one place.',
    servicesHeroText7: '',
    servicesHeroCta: 'Request a service',

    backendEyebrow: 'Specialist service',
    backendTitle: 'Backend API development with ASP.NET Core',
    backendText:
      'I build organised, secure web APIs with ASP.NET Core, SQL Server and Entity Framework Core.',
    backendCta: 'Contact me to build an API for your project',
    backendFitsTitle: 'A good fit for',
    backendIncludesTitle: 'What you get',
    backendFits: [
      'Mobile apps',
      'Dashboards',
      'Online stores',
      'Internal management systems',
      'Sites that need sign-in and permissions'
    ],
    backendIncludes: [
      'RESTful API',
      'JWT Authentication',
      'Roles & Permissions',
      'SQL Server Database',
      'Swagger Documentation',
      'Clean Code',
      'Deployment Support'
    ],
    dashEyebrow: 'Specialist service',
    dashTitle: 'Dashboard development',
    dashText: 'Admin dashboards for products, users, orders, articles and messages, built on the same API as your site, with clear permissions for every role.',
    dashCta: 'Discuss your dashboard',
    dashFitsTitle: 'A good fit for',
    dashIncludesTitle: 'What you get',
    dashFits: [
      'Teams that manage content, orders or users by hand today',
      'Products that need roles: admin, editor, support',
      'Businesses replacing spreadsheets with one screen'
    ],
    dashIncludes: [
      'Sign-in with roles and permissions',
      'Add and edit screens for every table, with search and filters',
      'Tables, charts and counters for the numbers that matter',
      'Arabic and English interface with full RTL support',
      'A clean REST API behind every screen'
    ],

    bizEyebrow: 'Business website',
    bizTitle: 'Fast, responsive business websites',
    bizText:
      'A clear site that shows your services and leads visitors to get in touch, with indexable pages and basic SEO.',
    bizCta: 'Request a business website',

    portfolioEyebrow: 'Portfolio',
    portfolioTitle: 'Professional portfolio websites for developers and designers',
    portfolioText:
      'An organised personal page that presents skills, projects, experience and contact links in a way that builds trust and helps you show up in search.',
    portfolioCta: 'Request a portfolio',

    blogEyebrow: 'Blog',
    blogTitle: 'Articles on ASP.NET Core and Clean Architecture',
    blogText:
      'Practical articles that help clients and developers see the value of an organised backend in modern projects.',

    article1Title: 'What is an ASP.NET Core Web API and why modern projects need one?',
    article1P1:
      'An API is the layer that lets applications and interfaces talk to data and business rules in an organised way. Instead of putting all the project logic inside the interface, it lives in a clear backend that can be tested, secured and extended.',
    article1H2a: 'Why does any site or app need a backend?',
    article1P2:
      'The backend handles sign-in, permissions, storing data, sending notifications, managing orders, and connecting the system to other services. A good API lets a project grow instead of staying a set of static pages.',
    article1H2b: 'What ASP.NET Core gives you',
    article1P3:
      'ASP.NET Core suits real projects: it is fast, strong at dependency management, supports Entity Framework Core, and ships excellent documentation tooling such as Swagger.',
    article1H2c: 'A practical example',
    article1P4:
      'In a dynamic portfolio project, the API can manage projects, skills, articles and contact messages, while Angular renders that data on public pages and a dashboard.',
    article1Cta: 'Contact me if you need an API',

    article2Title: 'Why I use Clean Architecture in ASP.NET Core projects?',
    article2P1:
      'The trouble with ad-hoc code is that even a small change becomes expensive. When business rules mix with data access and controllers, the project becomes hard to test and maintain.',
    article2H2a: 'What layers mean',
    article2P2:
      'Splitting the project into layers such as API, BLL and DAL gives every part a clear responsibility. The API receives requests, the BLL holds business logic, and the DAL talks to the database.',
    article2H2b: 'Why that is better',
    article2P3:
      'This structure makes adding a feature, changing the database or editing business rules easier, because each layer only knows what it needs.',
    article2H2c: 'An example from this portfolio',
    article2P4:
      'Project and article management can be split into services and repositories while the controllers stay thin and readable. That is how you build an API that can scale.',
    article2Cta: 'See the backend API service',

    contactEyebrow: 'Contact',
    contactTitle: 'Get in touch about your project',
    contactText:
      'If you need a backend API, a dashboard, a portfolio or a business website, send me the project details and I will reply with a clear plan.',
    contactPortfolio: 'Full portfolio',

    cvEyebrow: 'New feature',
    cvTitle: 'Build your resume with ',
    cvText:
      'Create a professional resume, improve how it reads for ATS, then download it as a PDF. Start from a blank page or import your existing resume and let AI help pull the data out.',
    cvCtaStart: 'Start building',
    cvCtaMine: 'My resumes',
    cvStepsAria: 'Steps to build your resume',
    cvSteps: [
      'Create an account or sign in',
      'Create a new resume',
      'Add your basic details',
      'Add experience and education',
      'Add skills and projects',
      'Pick a template and style it',
      'Review the preview and the ATS fit',
      'Download your resume as a PDF'
    ],

    footerAria: 'Site footer',
    footerText1: 'I build complete web applications with ',
    footerText2: ' and ',
    footerText3: ' on ',
    footerText4: ' — from the API to the interface.',
    footerText5: '',
    footerPages: 'Pages',
    footerNavAria: 'Footer links',
    footerContact: 'Contact',
    footerCta: 'Start your project',
    footerRights: '© 2026 Mohammed Zaghloul · All rights reserved',
    footerBuilt1: 'Built with ',
    footerBuilt2: ' and '
  },
  ar: {
    navAria: 'التنقل الرئيسي',
    brand: 'محمد زغلول',
    navServices: 'الخدمات',
    navProjects: 'المشاريع',
    navBlog: 'المقالات',
    navCv: 'السيرة الذاتية',
    navLogin: 'تسجيل الدخول',
    navAdmin: 'لوحة الإدارة',
    navAdminTitle: 'لوحة تحكم الأدمن',
    navDashboard: 'لوحة التحكم',
    langAria: 'التبديل إلى الإنجليزية',
    menuOpenLabel: 'فتح القائمة',
    menuCloseLabel: 'إغلاق القائمة',

    heroName: 'محمد زغلول',
    heroDesc1: 'أبني تطبيقات ويب كاملة — من الـ',
    heroDesc2: ' وقاعدة البيانات حتى الواجهة — باستخدام ',
    heroDesc3: ' و ',
    heroDesc4: ' على ',
    heroDesc5: '، بكود منظم قابل للصيانة والتوسّع.',
    heroCtaWork: 'شوف الشغل',
    heroCtaContact: 'تواصل معي',
    statProjects: 'مشاريع منشورة',
    statServices: 'خدمات',
    statArticles: 'مقالات',

    techAria: 'التقنيات التي أعمل بها',
    techLabel: 'التقنيات',

    projectsEyebrow: 'المشاريع',
    projectsTitle1: 'مشاريع كاملة من الـ',
    projectsTitle2: ' حتى الواجهة',
    projectsIntro1: 'أعمال مبنية من الطرف للطرف — ',
    projectsIntro2: ' وقاعدة بيانات ولوحة تحكم وواجهة — باستخدام ',
    projectsIntro3: '، مع تركيز على الكود النظيف والصلاحيات وتجربة إدارة عملية.',
    projectsCtaStart: 'ابدأ مشروعك معي',
    projectsCtaServices: 'استعرض الخدمات',

    workEyebrow: 'أعمال مختارة',
    workTitle: 'أعمال مختارة',
    workAll: 'كل المشاريع',
    workVisit: 'زيارة المشروع',
    workCode: 'الكود',
    workLoading: 'جارٍ تحميل المشاريع…',
    workEmpty: 'المشاريع المنشورة ستظهر هنا تلقائيًا.',
    projectsEmpty: 'لا توجد مشاريع منشورة بعد.',

    servicesEyebrow: 'الخدمات',
    servicesTitle: 'اللي بعمله',
    servicesAll: 'كل الخدمات',
    serviceDetails: 'التفاصيل',
    services: [
      {
        title: 'تطوير Backend API',
        text: 'بناء RESTful APIs باستخدام ASP.NET Core مع JWT Authentication و Entity Framework Core و SQL Server.',
        link: '/services/backend-api',
        icon: 'fas fa-server'
      },
      {
        title: 'لوحات تحكم إدارية',
        text: 'لوحات تحكم لإدارة المنتجات والمستخدمين والطلبات والمقالات والرسائل بصلاحيات واضحة.',
        link: '/services/dashboard-development',
        icon: 'fas fa-gauge-high'
      },
      {
        title: 'تطبيقات ويب مخصصة وMVP لمنتج SaaS',
        text: 'نسخة أولى شغالة من منتجك: نموذج البيانات والـAPI والواجهة والنشر.',
        link: '/services/business-website',
        icon: 'fas fa-globe'
      }
    ],

    stepsEyebrow: 'طريقة العمل',
    stepsTitle: 'من الفكرة إلى النشر في ثلاث خطوات',
    steps: [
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
    ],

    articlesEyebrow: 'المقالات',
    articlesTitle: 'ما أكتبه عن الباك إند',
    articlesAll: 'كل المقالات',
    articleRead: 'اقرأ المقال',
    articles: [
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
    ],

    ctaEyebrow: 'جاهز للبدء',
    ctaTitle: 'احكيلي بتعمل إيه',
    ctaText: 'أرسل تفاصيل مختصرة وأرد عليك بخطة تنفيذ واضحة ومدة تقديرية.',
    ctaButton: 'ابعت الموجز',

    servicesHeroEyebrow: 'خدماتي',
    servicesHeroTitle: 'خدمات تطوير ويب كاملة',
    servicesHeroText1: 'أبني لك المشروع كاملًا — واجهة ',
    servicesHeroText2: '، لوحة تحكم، و ',
    servicesHeroText3: ' منظّم بـ ',
    servicesHeroText4: ' على ',
    servicesHeroText5: ' — من الفكرة حتى النشر،',
    servicesHeroText6: ' ومن جهة واحدة.',
    servicesHeroText7: '',
    servicesHeroCta: 'اطلب خدمة',

    backendEyebrow: 'خدمة متخصصة',
    backendTitle: 'تطوير Backend API باستخدام ASP.NET Core',
    backendText:
      'أقدم خدمة تطوير Web APIs منظمة وآمنة باستخدام ASP.NET Core وSQL Server وEntity Framework Core.',
    backendCta: 'تواصل معي لتنفيذ API لمشروعك',
    backendFitsTitle: 'مناسب لـ',
    backendIncludesTitle: 'ما الذي ستحصل عليه؟',
    backendFits: [
      'تطبيقات الموبايل',
      'Dashboards',
      'متاجر إلكترونية',
      'أنظمة إدارة داخلية',
      'مواقع تحتاج تسجيل دخول وصلاحيات'
    ],
    backendIncludes: [
      'RESTful API',
      'JWT Authentication',
      'Roles & Permissions',
      'SQL Server Database',
      'Swagger Documentation',
      'Clean Code',
      'Deployment Support'
    ],
    dashEyebrow: 'خدمة متخصصة',
    dashTitle: 'تطوير Dashboard',
    dashText: 'لوحات تحكم لإدارة المنتجات والمستخدمين والطلبات والمقالات والرسائل، مبنية على نفس الـAPI بتاع موقعك، وبصلاحيات واضحة لكل دور.',
    dashCta: 'اتكلم معايا عن الداشبورد',
    dashFitsTitle: 'مناسب لـ',
    dashIncludesTitle: 'اللي هتاخده',
    dashFits: [
      'فرق بتدير المحتوى أو الطلبات أو المستخدمين بإيدها دلوقتي',
      'منتجات محتاجة أدوار: أدمن، محرر، دعم',
      'شركات عايزة تستغنى عن الشيتات بشاشة واحدة'
    ],
    dashIncludes: [
      'تسجيل دخول بأدوار وصلاحيات',
      'شاشات إضافة وتعديل لكل جدول، مع بحث وفلاتر',
      'جداول ورسوم وعدادات للأرقام المهمة',
      'واجهة عربي وإنجليزي بدعم كامل للاتجاهين',
      'REST API نظيف ورا كل شاشة'
    ],

    bizEyebrow: 'موقع تعريفي',
    bizTitle: 'تصميم موقع تعريفي سريع ومتجاوب',
    bizText:
      'موقع واضح يعرض خدماتك ويقود العميل للتواصل، مع صفحات عامة قابلة للفهرسة وتحسين SEO أساسي.',
    bizCta: 'اطلب موقع تعريفي',

    portfolioEyebrow: 'بورتفوليو',
    portfolioTitle: 'تصميم Portfolio احترافي للمطورين والمصممين',
    portfolioText:
      'صفحة شخصية منظمة تعرض المهارات والمشاريع والخبرات وروابط التواصل بطريقة تساعد على الثقة والظهور في البحث.',
    portfolioCta: 'اطلب Portfolio',

    blogEyebrow: 'المدونة',
    blogTitle: 'مقالات عن ASP.NET Core و Clean Architecture',
    blogText:
      'مقالات عملية تساعد العميل والمطور على فهم قيمة Backend المنظم في المشاريع الحديثة.',

    article1Title: 'ما هو ASP.NET Core Web API ولماذا تحتاجه المشاريع الحديثة؟',
    article1P1:
      'API هو طبقة تسمح للتطبيقات والواجهات بالتواصل مع البيانات وقواعد العمل بشكل منظم. بدل ما تكون كل منطق المشروع داخل الواجهة، يتم وضعه في Backend واضح يمكن اختباره وتأمينه وتطويره.',
    article1H2a: 'لماذا يحتاج أي موقع أو تطبيق إلى Backend؟',
    article1P2:
      'Backend مسؤول عن تسجيل الدخول، الصلاحيات، حفظ البيانات، إرسال الإشعارات، إدارة الطلبات، وربط النظام بخدمات أخرى. وجود API جيد يجعل المشروع قابل للنمو بدل أن يبقى مجرد صفحات ثابتة.',
    article1H2b: 'مميزات ASP.NET Core',
    article1P3:
      'ASP.NET Core مناسب للمشاريع العملية لأنه سريع، قوي في إدارة الاعتمادية، يدعم Entity Framework Core، ويوفر أدوات ممتازة للتوثيق مثل Swagger.',
    article1H2c: 'مثال عملي',
    article1P4:
      'في مشروع Portfolio ديناميكي، يمكن للـ API إدارة المشاريع والمهارات والمقالات ورسائل التواصل، بينما تعرض Angular البيانات في صفحات عامة ولوحة تحكم.',
    article1Cta: 'تواصل معي لو محتاج API',

    article2Title: 'لماذا أستخدم Clean Architecture في مشاريع ASP.NET Core؟',
    article2P1:
      'المشكلة في الكود العشوائي أنه يجعل أي تعديل بسيط مكلف. عندما تختلط قواعد العمل مع الوصول للبيانات ومع الـ Controllers، يصبح المشروع صعب الاختبار والصيانة.',
    article2H2a: 'يعني إيه Layers؟',
    article2P2:
      'تقسيم المشروع إلى طبقات مثل API وBLL وDAL يجعل كل جزء له مسؤولية واضحة. الـ API يستقبل الطلبات، BLL يحتوي منطق العمل، وDAL يتعامل مع قاعدة البيانات.',
    article2H2b: 'لماذا هذا أفضل؟',
    article2P3:
      'هذا التنظيم يجعل إضافة ميزة جديدة أو تغيير قاعدة البيانات أو تعديل قواعد العمل أسهل، لأن كل طبقة لا تعرف إلا ما تحتاجه فقط.',
    article2H2c: 'مثال من مشروع Portfolio',
    article2P4:
      'إدارة المشاريع والمقالات يمكن فصلها في Services وRepositories، بينما تظل Controllers خفيفة وواضحة. هذا يساعد على بناء API قابل للتوسع.',
    article2Cta: 'اعرف خدمة Backend API',

    contactEyebrow: 'تواصل',
    contactTitle: 'تواصل معي لتنفيذ مشروعك',
    contactText:
      'لو تحتاج Backend API أو Dashboard أو Portfolio أو موقع تعريفي، أرسل تفاصيل المشروع وسأرد عليك بخطة تنفيذ واضحة.',
    contactPortfolio: 'البورتفوليو الكامل',

    cvEyebrow: 'ميزة جديدة',
    cvTitle: 'أنشئ سيرتك الذاتية باستخدام ',
    cvText:
      'أنشئ سيرة احترافية، حسّن توافقها مع ATS، ثم نزّلها بصيغة PDF. ابدأ من صفحة فارغة أو استورد سيرتك ودع الذكاء الاصطناعي يساعدك في استخراج بياناتها.',
    cvCtaStart: 'ابدأ إنشاء سيرتك',
    cvCtaMine: 'سيرتي الذاتية',
    cvStepsAria: 'خطوات إنشاء السيرة الذاتية',
    cvSteps: [
      'أنشئ حسابًا أو سجّل الدخول',
      'أنشئ سيرة ذاتية جديدة',
      'أضف بياناتك الأساسية',
      'أدخل الخبرات والتعليم',
      'أضف المهارات والمشاريع',
      'اختر القالب ونسّق سيرتك',
      'راجع المعاينة وتوافق ATS',
      'نزّل سيرتك بصيغة PDF'
    ],

    footerAria: 'تذييل الموقع',
    footerText1: 'أبني تطبيقات ويب كاملة باستخدام ',
    footerText2: ' و ',
    footerText3: ' على ',
    footerText4: ' — من الـ API حتى الواجهة.',
    footerText5: '',
    footerPages: 'الصفحات',
    footerNavAria: 'روابط التذييل',
    footerContact: 'تواصل',
    footerCta: 'ابدأ مشروعك',
    footerRights: '© 2026 محمد زغلول · جميع الحقوق محفوظة',
    footerBuilt1: 'مبني بـ ',
    footerBuilt2: ' و '
  }
};
const AR_COPY = isolateLatin(COPY.ar);


@Component({
  selector: 'app-public-site',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, SiteIconComponent],
  templateUrl: './public-site.component.html',
  styleUrl: './public-site.component.css'
})
export class PublicSiteComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly portfolioService = inject(PortfolioService);
  readonly authService = inject(AuthService);
  readonly language = inject(LanguageService);
  private readonly subscriptions = new Subscription();

  page: PageKey = 'home';

  /** Active interface language and its full copy for this page. */
  readonly lang = this.language.lang;
  readonly t = computed(() => (this.lang() === 'ar' ? AR_COPY : COPY.en));

  readonly services = computed(() => this.t().services);

  /** Phone navigation: the link row collapses behind a button on narrow screens. */
  readonly menuOpen = signal(false);

  toggleMenu(): void {
    this.menuOpen.update(open => !open);
  }

  closeMenu(): void {
    if (this.menuOpen()) this.menuOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    this.closeMenu();
  }
  readonly steps = computed(() => this.t().steps);
  readonly articles = computed(() => this.t().articles);
  readonly backendFits = computed(() => this.t().backendFits);
  readonly dashFits = computed(() => this.t().dashFits);
  readonly dashIncludes = computed(() => this.t().dashIncludes);
  readonly backendIncludes = computed(() => this.t().backendIncludes);
  readonly cvSteps = computed(() => this.t().cvSteps);

  /** Arrows point with the reading direction. */
  readonly rtl = computed(() => this.lang() === 'ar');

  /**
   * The projects shown on the home and projects pages come from the owner's
   * real portfolio in the API (`UserProfile/default` → `Project/user/{id}`),
   * not from a hardcoded list, so anything published from the dashboard
   * appears here on the next load.
   */
  /**
   * Where a real screen exists in the repo it wins over the cover art uploaded
   * with the project, which reads as a placeholder mock-up. Anything without a
   * real screen keeps the uploaded image.
   */
  private readonly realCovers: Record<string, string> = {
    'ghazal pos': '/assets/covers/ghazal-pos.jpg',
    // No entry for School Management: the file shipped in the repo is a photo of
    // a Windows desktop with a build error and a visible test password, not a
    // screen of the product. It needs a real screenshot before it goes on a card.
  };

  /**
   * Only a real screenshot of the running product goes on a card. Cover art
   * uploaded with a project is a mock-up of a screen that does not exist, so a
   * project without a real screenshot gets a text card instead.
   */
  coverFor(project: ProjectCard): string {
    return this.realCovers[(project.name || '').trim().toLowerCase()] ?? '';
  }

  readonly liveProjects = signal<ProjectCard[]>([]);
  readonly projectsLoading = signal<boolean>(true);

  /** The home page shows a selection; /projects lists everything. */
  readonly homeProjects = computed(() => this.liveProjects().slice(0, 3));

  /**
   * The projects come from the API in English. In Arabic the name and the
   * description are shown in Arabic and only the stack stays Latin, so the
   * page reads as an Arabic page rather than an English one with a flipped
   * layout.
   */
  private readonly projectArabic: Record<string, { name: string; text: string }> = {
    'ghazal pos': {
      name: 'غزال — نظام نقاط بيع',
      text: 'نظام كاشير وإدارة متجر لتجار التجزئة في مصر: المخزون والمشتريات والحسابات وفاتورة الضرائب الإلكترونية.',
    },
    'eco / e-commerce platform': {
      name: 'ECO — متجر إلكتروني',
      text: 'كتالوج منتجات، تحقق مباشر من المخزون، دفع بـStripe، تتبع الطلبات، ولوحة تحكم بتحليلات البيع.',
    },
    'school management system': {
      name: 'نظام إدارة المدارس',
      text: 'الطلاب والمدرسون وأولياء الأمور في نظام واحد: الحضور والواجبات والامتحانات والإشعارات.',
    },
    'talabat api': {
      name: 'Talabat API',
      text: 'واجهة ASP.NET Core مقسّمة إلى طبقات API و Domain و Services و Repository.',
    },
    'real estate management system': {
      name: 'نظام إدارة عقارات',
      text: 'نظام إدارة عقارات مبني بـASP.NET، مقسّم إلى طبقات API و BLL و DAL.',
    },
  };

  projectTitle(project: ProjectCard): string {
    if (this.lang() !== 'ar') return project.name;
    return this.projectArabic[(project.name || '').trim().toLowerCase()]?.name ?? project.name;
  }

  projectText(project: ProjectCard): string {
    if (this.lang() !== 'ar') return project.description;
    const arabic = this.projectArabic[(project.name || '').trim().toLowerCase()]?.text ?? project.description;
    return isolateLatin(arabic);
  }

  /** The four words that carry the home page's credibility bar. */
  readonly heroTech = ['ASP.NET Core', 'Angular', 'SQL Server', 'Clean Architecture'];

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

  /** Shown in the contact section instead of the removed placeholder numbers. */
  readonly contactEmail = environment.contactEmail;

  ngOnInit(): void {
    this.subscriptions.add(
      this.route.data.subscribe((data) => {
        this.page = (data['page'] || 'home') as PageKey;
      })
    );

    this.loadShowcaseProjects();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  /** Switches the whole interface; the choice is remembered across visits. */
  switchLanguage(): void {
    this.language.toggle();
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
      name: p?.name ?? '',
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
