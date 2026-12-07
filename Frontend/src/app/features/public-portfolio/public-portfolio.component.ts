import { Component, OnInit, OnDestroy, PLATFORM_ID, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule, DOCUMENT, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { DomSanitizer, SafeHtml, SafeResourceUrl } from '@angular/platform-browser';
import { PortfolioService } from '../../core/services/portfolio.service';
import { ThemeService } from '../../core/services/theme.service';
import { LanguageService } from '../../core/services/language.service';
import { getSkillIconBySuggestion } from '../../core/constants/skills-data';

@Component({
  selector: 'app-public-portfolio',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './public-portfolio.component.html'
})
export class PublicPortfolioComponent implements OnInit, OnDestroy {
  readonly hoverCardId = signal<number | null>(null);
  readonly imageLoadFailed = signal<boolean>(false);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly portfolioService = inject(PortfolioService);
  readonly themeService = inject(ThemeService);
  readonly language = inject(LanguageService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  // Captured as a field so the teardown helper does not have to rely on being
  // called from an injection context.
  private readonly destroyRef = inject(DestroyRef);
  private boundOnScroll?: () => void;
  private tiltTimer: ReturnType<typeof setTimeout> | null = null;
  private loadingTimer: ReturnType<typeof setTimeout> | null = null;
  private tiltHandlers: Array<{
    el: HTMLElement;
    onMouseMove: (e: MouseEvent) => void;
    onMouseLeave: () => void;
  }> = [];
  readonly safeCustomCss = signal<SafeHtml | null>(null);

  decodeCss(encoded: string): string {
    if (!encoded) return '';
    try {
      // UTF-8 decode of the base64 payload (replaces the deprecated escape/unescape trick)
      return new TextDecoder().decode(Uint8Array.from(atob(encoded), c => c.charCodeAt(0)));
    } catch {
      try {
        return atob(encoded);
      } catch {
        try {
          return decodeURIComponent(encoded);
        } catch {
          return encoded;
        }
      }
    }
  }

  readonly userId = signal<string | null>(null);
  readonly profileSlug = signal<string>('');
  readonly loading = signal<boolean>(true);
  readonly notFound = signal<boolean>(false);

  // Data Signals
  readonly profile = signal<any>(null);
  readonly projects = signal<any[]>([]);
  readonly skills = signal<any[]>([]);
  readonly experiences = signal<any[]>([]);
  readonly contact = signal<any>(null);

  // UI state
  readonly showAllProjects = signal<boolean>(false);
  readonly showAllSkills = signal<boolean>(false);
  readonly mobileMenuOpen = signal<boolean>(false);
  readonly shareButtonText = signal<string>('نسخ رابط الملف الشخصي');
  readonly copied = signal<boolean>(false);
  readonly isLoginPage = signal<boolean>(false);
  readonly showBackToTop = signal<boolean>(false);
  readonly activeCertUrl = signal<string | null>(null);
  readonly showCertModal = signal<boolean>(false);
  readonly certModalTitle = signal<string>('');

  // Contact form state
  readonly cName = signal<string>('');
  readonly cEmail = signal<string>('');
  readonly cSubject = signal<string>('');
  readonly cMessage = signal<string>('');
  readonly cSending = signal<boolean>(false);
  readonly contactError = signal<boolean>(false);
  readonly contactNotificationFailed = signal<boolean>(false);
  /** Set when the visitor's address fails the shape check in submitContact(). */
  readonly cEmailInvalid = signal<boolean>(false);

  currentYear(): number {
    return new Date().getFullYear();
  }

  submitContact(): void {
    if (!this.isBrowser || this.cSending()) return;
    const contact = this.contact();
    if (!contact) return;

    const name = this.cName().trim();
    const email = this.cEmail().trim();
    const subject = this.cSubject().trim();
    const message = this.cMessage().trim();
    if (!name || !email || !subject || !message) return;

    // These signals carry no Validators, and the inputs are plain ngModel, so
    // the only client-side gate was "not empty" — a malformed address was sent
    // to the API and bounced back as a server error the visitor can't act on.
    // Deliberately permissive: anything with one @, no spaces and a dot in the
    // domain passes. Stricter patterns reject valid addresses.
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      this.cEmailInvalid.set(true);
      this.contactError.set(true);
      this.showToast(this.activeLang() === 'ar'
        ? 'من فضلك أدخل بريدًا إلكترونيًا صحيحًا.'
        : 'Please enter a valid email address.');
      return;
    }

    this.cEmailInvalid.set(false);

    this.cSending.set(true);
    this.contactError.set(false);
    this.contactNotificationFailed.set(false);

    this.portfolioService.sendVisitorMessage({
      userId: this.userId(),
      name,
      email,
      subject,
      message
    }).subscribe({
      next: (response) => {
        this.cSending.set(false);
        this.cName.set('');
        this.cEmail.set('');
        this.cSubject.set('');
        this.cMessage.set('');
        if (response?.notificationEmailSent === true) {
          this.showToast(this.activeLang() === 'ar'
            ? 'تم إرسال رسالتك وإشعار صاحب الملف عبر البريد الإلكتروني.'
            : 'Your message was sent and the portfolio owner was notified by email.');
        } else {
          this.contactNotificationFailed.set(true);
          this.showToast(this.activeLang() === 'ar'
            ? 'تم حفظ رسالتك، لكن تعذر إرسال إشعار البريد الإلكتروني.'
            : 'Your message was saved, but the email notification could not be sent.', 'warning');
        }
      },
      error: () => {
        this.cSending.set(false);
        this.contactError.set(true);
        this.showToast(this.activeLang() === 'ar'
          ? 'تعذر إرسال الرسالة، جرّب البريد المباشر'
          : 'Could not send the message, try direct email instead');
      }
    });
  }

  isPdfCert(): boolean {
    const url = this.activeCertUrl();
    if (!url) return false;
    return url.toLowerCase().endsWith('.pdf') || url.toLowerCase().includes('.pdf');
  }

  isResumeOpen(): boolean {
    const url = this.activeCertUrl();
    if (!url) return false;
    return url.toLowerCase().includes('/resumes/');
  }

  safeCertPdfUrl(): SafeResourceUrl {
    const url = this.activeCertUrl() || '';
    const pdfUrl = url.includes('#') ? url : `${url}#view=FitH`;
    return this.sanitizer.bypassSecurityTrustResourceUrl(pdfUrl);
  }

  // Section order
  readonly sectionOrder = signal<string[]>(['hero', 'about', 'skills', 'experience', 'projects', 'contact']);

  // Profile-specific theme
  readonly currentProfileTheme = signal<string>('purple');

  // LTR/RTL link handles
  readonly arHref = signal<string>('');
  readonly enHref = signal<string>('');

  // Translations — the language itself lives in LanguageService so the choice
  // carries across the whole site and survives a reload.
  readonly activeLang = this.language.lang;
  readonly t = {
    ar: {
      home: 'الرئيسية',
      about: 'من أنا',
      experience: 'الخبرات',
      skills: 'المهارات',
      projects: 'المشاريع',
      contact: 'تواصل معي',
      welcome: 'مرحباً بك في مساحتي الإبداعية',
      iAm: 'أنا ',
      titleFallback: '',
      aboutFallback: '',
      browseProjects: 'تصفح أعمالي',
      contactMe: 'تواصل معي',
      projectSuffix: ' مشاريع',
      skillSuffix: ' مهارات',
      aboutTitle: 'نبذة ',
      aboutTitleSpan: 'عني',
      aboutSubtitle: 'من أنا وماذا أقدم',
      experienceTitle: 'الخبرات ',
      experienceTitleSpan: 'والإنجازات',
      experienceSubtitle: 'مسيرتي المهنية والتعليمية',
      noExperience: 'لا يوجد خبرات مضافة بعد.',
      skillsTitle: 'المهارات ',
      skillsTitleSpan: 'والخبرات',
      skillsSubtitle: 'الأدوات والتقنيات التي أستخدمها في بناء المشاريع',
      noSkills: 'لا يوجد مهارات مضافة حالياً.',
      projectsTitle: 'أحدث ',
      projectsTitleSpan: 'مشاريعي',
      projectsSubtitle: 'بعض من الأعمال التي أفخر بها',
      noProjects: 'لا يوجد مشاريع مضافة بعد.',
      viewDetails: 'عرض التفاصيل',
      contactTitle: 'لنتحدث عن ',
      contactTitleSpan: 'مشروعك القادم',
      contactSubtitle: 'أنا متاح دائماً للنقاش حول الأفكار الجديدة، المشاريع، أو حتى لمجرد إلقاء التحية.',
      sendMessage: 'أرسل لي رسالة',
      noContact: 'لا توجد بيانات اتصال مضافة بعد.',
      footerRights: 'جميع الحقوق محفوظة | تم التصميم بشغف',
      shareText: 'نسخ رابط الملف الشخصي',
      copiedText: 'تم النسخ',
      notFoundTitle: 'لم يتم العثور على الملف الشخصي',
      notFoundSub: 'هذه الصفحة غير موجودة، تم حذفها، أو تم إخفاؤها.',
      viewCertificate: 'عرض الشهادة',
      langLabel: 'العربية',
      backEndTitle: 'تطوير الواجهات الخلفية',
      backEndDesc: 'بناء أنظمة قوية ومستقرة باستخدام تقنيات .NET، مع التركيز على الأداء العالي والتصميم المعماري النظيف (Clean Architecture).',
      frontEndTitle: 'تطوير الواجهات الأمامية',
      frontEndDesc: 'تصميم واجهات مستخدم تفاعلية وحديثة تضمن تجربة استخدام ممتازة على كافة الأجهزة المحمولة والمكتبية.',
      problemSolvingTitle: 'حل المشكلات',
      problemSolvingDesc: 'تحليل المتمتطلبات المعقدة وتحويلها إلى حلول برمجية قابلة للتطوير والصيانة بكفاءة عالية.',
    },
    en: {
      home: 'Home',
      about: 'About Me',
      experience: 'Experiences',
      skills: 'Skills',
      projects: 'Projects',
      contact: 'Contact',
      welcome: 'Welcome to my creative space',
      iAm: 'I am ',
      titleFallback: '',
      aboutFallback: '',
      browseProjects: 'View My Work',
      contactMe: 'Contact Me',
      projectSuffix: ' Projects',
      skillSuffix: ' Skills',
      aboutTitle: 'About ',
      aboutTitleSpan: 'Me',
      aboutSubtitle: 'Who I am & what I do',
      experienceTitle: 'Experiences & ',
      experienceTitleSpan: 'Education',
      experienceSubtitle: 'My professional and educational journey',
      noExperience: 'No experiences listed yet.',
      skillsTitle: 'Skills & ',
      skillsTitleSpan: 'Expertise',
      skillsSubtitle: 'Tools and technologies I use to build projects',
      noSkills: 'No skills listed yet.',
      projectsTitle: 'Featured ',
      projectsTitleSpan: 'Projects',
      projectsSubtitle: 'Some of the works I am proud of',
      noProjects: 'No projects listed yet.',
      viewDetails: 'View Details',
      contactTitle: "Let's work ",
      contactTitleSpan: 'Together',
      contactSubtitle: 'I am always open to discussing new ideas, projects, or just to say hello.',
      sendMessage: 'Send Me a Message',
      noContact: 'No contact details registered yet.',
      footerRights: 'All rights reserved | Designed with passion.',
      shareText: 'Copy Profile Link',
      copiedText: 'Copied',
      notFoundTitle: 'Profile Not Found',
      notFoundSub: 'This page does not exist, has been deleted, or is hidden.',
      viewCertificate: 'View Certificate',
      langLabel: 'English',
      backEndTitle: 'Backend Development',
      backEndDesc: 'Building robust and scalable systems using .NET technologies, with a focus on high performance and Clean Architecture.',
      frontEndTitle: 'Frontend Development',
      frontEndDesc: 'Designing interactive and modern user interfaces that ensure excellent experience across mobile and desktop devices.',
      problemSolvingTitle: 'Problem Solving',
      problemSolvingDesc: 'Analyzing complex requirements and translating them into scalable and maintainable software solutions.',
    }
  };

  setLanguage(lang: 'ar' | 'en'): void {
    // LanguageService owns <html dir/lang> and remembers the visitor's choice.
    this.language.set(lang);
    this.shareButtonText.set(this.t[lang].shareText);
  }

  /** An explicit ?lang= wins; otherwise keep the visitor's saved choice (English by default). */
  private resolveInitialLanguage(): 'ar' | 'en' {
    const params = this.route.snapshot.queryParams;
    const requested = (params['lang'] || params['l'] || '').toString().toLowerCase();
    if (requested === 'ar' || requested === 'en') return requested;
    return this.language.lang();
  }

  onLangSwitch(lang: 'ar' | 'en'): void {
    this.setLanguage(lang);
    const slug = this.profileSlug() || this.userId() || '';
    this.router.navigate(['/portfolio', slug], { queryParams: { lang } });
  }

  ngOnInit(): void {
    // 1. Check if on login page
    this.router.events.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      const currentUrl = this.router.url;
      this.isLoginPage.set(currentUrl === '/login' || currentUrl === '/register');
    });

    // 2. Detect language: check query param or path
    this.setLanguage(this.resolveInitialLanguage());

    // 3. Add scroll listener for back to top button (browser only)
    if (this.isBrowser) {
      this.boundOnScroll = this.onScroll.bind(this);
      window.addEventListener('scroll', this.boundOnScroll);
    }

    // 4. Resolve userId from QueryParams or PathParams
    this.route.queryParams.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      // Query param can also override language if specified (e.g. ?lang=en)
      if (params['lang'] === 'en' || params['l'] === 'en') {
        this.setLanguage('en');
      } else if (params['lang'] === 'ar' || params['l'] === 'ar') {
        this.setLanguage('ar');
      }

      let uid = params['userId'] || params['u'];
      if (!uid) {
        // Try path param
        uid = this.route.snapshot.paramMap.get('userId');
      }
      if (!uid && this.isBrowser) {
        // Fallback to local storage (browser only)
        uid = localStorage.getItem('ld_userId') || '';
      }

      if (uid) {
        this.userId.set(uid);
        this.loadPortfolio(uid);
      } else {
        // Auto resolve from default or API
        this.autoResolveUserId();
      }
    });
  }

  private autoResolveUserId(): void {
    // /profile and /portfolio without an id show the showcase profile. This used to
    // probe /Project/user/ with an empty id, which the API always answers with 404,
    // so the fallback could never succeed. Ask the API for the default profile.
    this.portfolioService.getDefaultProfile().subscribe({
      next: (res: any) => {
        if (res?.id) {
          this.userId.set(res.id);
          this.loadPortfolio(res.id);
        } else {
          this.loading.set(false);
          this.notFound.set(true);
        }
      },
      error: () => {
        this.loading.set(false);
        this.notFound.set(true);
      }
    });
  }

  private loadPortfolio(uid: string): void {
    this.loading.set(true);
    this.notFound.set(false);

    // Setup RTL & LTR links (initial fallback)
    this.arHref.set(`/portfolio/${uid}`);
    this.enHref.set(`/portfolio/${uid}`);

    this.portfolioService.getUserProfileByIdentifier(uid).subscribe({
      next: (profile) => {
        if (!profile || !profile.isActive) {
          this.loading.set(false);
          this.notFound.set(true);
          return;
        }

        const f = profile.id || uid;
        const slug = this.createProfileSlug(profile.userName || f);

        this.userId.set(f);
        this.profileSlug.set(slug);
        this.arHref.set(`/portfolio/${slug}`);
        this.enHref.set(`/portfolio/${slug}`);

        // Automatically update the browser address bar to /portfolio/{username} seamlessly
        if (this.isBrowser && slug) {
          const currentPath = window.location.pathname;
          const targetPath = `/portfolio/${slug}`;
          if (currentPath !== targetPath) {
            window.history.replaceState(null, '', `${targetPath}${window.location.search}`);
          }
        }

        this.profile.set(profile);
        
        // Unpack and apply template theme & visibility
        const { theme, vis } = this.themeService.unpackTemplate(profile.template);

        // Set profile-specific theme (scoped to this portfolio container)
        const themeName = this.themeService.getThemeName(theme);
        this.currentProfileTheme.set(themeName);

        // Apply visibility settings (still global for now)
        this.themeService.applyVisibility(vis);
        
        // Sanitize and inject custom CSS
        const rawCss = this.decodeCss(vis.custom_css || '');
        if (rawCss) {
          this.safeCustomCss.set(this.sanitizer.bypassSecurityTrustHtml(`<style>${rawCss}</style>`));
        } else {
          this.safeCustomCss.set(null);
        }
        
        // Set section order from visibility settings
        if (vis.sectionOrder && Array.isArray(vis.sectionOrder)) {
          this.sectionOrder.set(this.normalizeSectionOrder(vis.sectionOrder));
        }

        // Load parallel child data
        this.loadChildData(f);
      },
      error: () => {
        // Old share links use the previous handle; try the alias once before
        // giving up, then the address bar is rewritten to the canonical slug.
        const alias = this.slugAliases[uid.toLowerCase()];
        if (alias && !this.aliasAttempted) {
          this.aliasAttempted = true;
          this.loadPortfolio(alias);
          return;
        }
        this.loading.set(false);
        this.notFound.set(true);
      }
    });
  }

  /** Handles that should keep resolving after the profile was renamed. */
  private readonly slugAliases: Record<string, string> = {
    mohammedzaghlouldev: 'mohammedzaghloul',
    mohammedzaghloul: 'mohammedzaghlouldev'
  };
  private aliasAttempted = false;

  private loadChildData(uid: string): void {
    // Projects
    this.portfolioService.getProjects(uid).subscribe({
      next: (res) => this.projects.set(res),
      error: () => {}
    });

    // Skills
    this.portfolioService.getSkills(uid).subscribe({
      next: (res) => this.skills.set(res),
      error: () => {}
    });

    // Experiences
    this.portfolioService.getExperiences(uid).subscribe({
      next: (res) => this.experiences.set(res),
      error: () => {}
    });

    // Contacts
    this.portfolioService.getContact(uid).subscribe({
      next: (res) => this.contact.set(res),
      error: () => {}
    });

    // Complete loading
    if (this.loadingTimer) {
      clearTimeout(this.loadingTimer);
    }
    this.loadingTimer = setTimeout(() => {
      this.loading.set(false);
      this.init3DTilt();
    }, 450);
  }

  private init3DTilt(): void {
    if (!this.isBrowser) return;

    // loadChildData() runs on every reload, so detach the previous handlers
    // first. Otherwise each visit stacked another pair of listeners on the same
    // elements and a single mousemove did N transforms.
    this.remove3DTilt();

    this.tiltTimer = setTimeout(() => {
      // Only apply 3D tilt to about section cards, not project cards
      const cards = this.document.querySelectorAll('.about-main-card.glass-card, .image-wrapper');
      cards.forEach(card => {
        const c = card as HTMLElement;

        const onMouseMove = (e: MouseEvent) => {
          if (this.themeService.visibility().about_tilt === false) return;
          const rect = c.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;
          const xc = rect.width / 2;
          const yc = rect.height / 2;
          const angleX = (yc - y) / 12;
          const angleY = (x - xc) / 12;
          c.style.transform = `perspective(1000px) rotateX(${angleX}deg) rotateY(${angleY}deg) scale3d(1, 1, 1)`;
        };

        const onMouseLeave = () => {
          c.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)';
        };

        c.addEventListener('mousemove', onMouseMove);
        c.addEventListener('mouseleave', onMouseLeave);
        this.tiltHandlers.push({ el: c, onMouseMove, onMouseLeave });
      });
    }, 100);
  }

  private remove3DTilt(): void {
    if (this.tiltTimer) {
      clearTimeout(this.tiltTimer);
      this.tiltTimer = null;
    }

    this.tiltHandlers.forEach(({ el, onMouseMove, onMouseLeave }) => {
      el.removeEventListener('mousemove', onMouseMove);
      el.removeEventListener('mouseleave', onMouseLeave);
    });
    this.tiltHandlers = [];
  }

  toggleMobileMenu(): void {
    this.mobileMenuOpen.update(v => !v);
  }

  copyLink(): void {
    if (!this.isBrowser) return;

    // Share the resolved username slug, formatted as /portfolio/{username}
    const identifier = this.profileSlug() || this.userId() || '';
    const shareUrl = `${window.location.protocol}//${window.location.host}/portfolio/${encodeURIComponent(identifier)}`;

    navigator.clipboard.writeText(shareUrl).then(() => {
      this.copied.set(true);
      this.shareButtonText.set(this.t[this.activeLang()].copiedText);
      setTimeout(() => {
        this.copied.set(false);
        this.shareButtonText.set(this.t[this.activeLang()].shareText);
      }, 2000);
    });
  }

  // Parse cert helper
  getExperienceDescription(desc: string): { text: string; certUrl: string } {
    if (!desc) return { text: '', certUrl: '' };
    let text = desc;
    let certUrl = '';
    const match = desc.match(/\[CERTIFICATE:(.+?)\]/);
    if (match) {
      certUrl = match[1];
      text = desc.replace(match[0], '').trim();
    }
    if (this.activeLang() === 'ar') {
      const arabic = this.arExperienceDescriptions[text.trim().toLowerCase()];
      if (arabic) text = arabic;
    }
    // Only return certUrl if it's not empty
    if (!certUrl || certUrl.trim() === '') {
      certUrl = '';
    }
    return { text, certUrl };
  }

  getFullCertUrl(certUrl: string): string {
    if (!certUrl) return '';
    return certUrl.startsWith('/') ? `${this.portfolioService.apiHost}${certUrl}` : certUrl;
  }

  /** Real screenshots shipped with the site, used when the API project has no cover image. */
  private readonly localCovers: Record<string, string> = {
    ghazal: 'assets/covers/ghazal-pos.jpg',
    gazelle: 'assets/covers/ghazal-pos.jpg',
    'point-of-sale': 'assets/covers/ghazal-pos.jpg',
    school: 'assets/covers/school-management.jpg',
  };

  coverFor(project: any): string {
    const name = `${project?.name || project?.title || ''}`.toLowerCase();
    const key = Object.keys(this.localCovers).find(k => name.includes(k));
    if (key) return this.localCovers[key];
    if (project?.image) return this.getProfileImageUrl(project.image);
    return 'assets/default_project_cover.png';
  }

  getProfileImageUrl(img: string): string {
    if (!img) return '';
    return img.startsWith('/') ? `${this.portfolioService.apiHost}${img}` : img;
  }

  getResumeUrl(): string {
    const resumeUrl = this.profile()?.resumeUrl || '';
    if (!resumeUrl) return '';
    return resumeUrl.startsWith('/') ? `${this.portfolioService.apiHost}${resumeUrl}` : resumeUrl;
  }

  getIntroVideoUrl(): string {
    const url = this.profile()?.introVideoUrl || '';
    return url.startsWith('/') ? `${this.portfolioService.apiHost}${url}` : url;
  }

  /**
   * The name shown in the header, hero and footer. A handle like
   * "mohammedzaghlouldev" is a login slug rather than a name, so the owner's
   * real name is shown instead; real usernames (camelCase or spaced) are split.
   */
  formatUserName(name: string): string {
    if (!name) return '';
    if (!/[A-Z\s]/.test(name)) return this.ownerDisplayName[this.activeLang()];
    return name.replace(/([a-z])([A-Z])/g, '$1 $2');
  }

  private readonly ownerDisplayName: Record<'ar' | 'en', string> = {
    en: 'Mohammed Zaghloul',
    ar: 'محمد زغلول'
  };

  getProfileTitle(): string {
    const title = (this.profile()?.title || '').trim();
    if (this.activeLang() !== 'ar') return title;
    // The stored title is English; the Arabic page shows its Arabic wording.
    if (/full[- ]?stack/i.test(title) && /angular/i.test(title)) {
      return 'مبرمج Full-Stack .NET وAngular';
    }
    return title;
  }

  /**
   * The profile bio in the visitor's language. The API stores it twice
   * (`aboutEn` / `aboutAr`); profiles saved before that split only have the
   * legacy `about`, which is Arabic.
   */
  getAboutText(): string {
    const profile = this.profile();
    const lang = this.activeLang();
    const localized = (lang === 'ar' ? profile?.aboutAr : profile?.aboutEn)?.trim();
    if (localized) return localized;

    const legacy = (profile?.about || '').trim();
    if (lang === 'en') {
      // The owner's profile is the one public portfolio; show its English bio
      // even before the API columns ship.
      if (this.isOwnerProfile(profile) || !legacy) {
        return legacy && !this.hasArabic(legacy) ? legacy : this.ownerEnglishBio;
      }
    }
    if (legacy) return legacy;
    return lang === 'ar'
      ? 'لم تتم إضافة نبذة شخصية بعد.'
      : 'No biography has been added yet.';
  }

  private hasArabic(text: string): boolean {
    return /[\u0600-\u06FF]/.test(text);
  }

  private isOwnerProfile(profile: any): boolean {
    const handle = String(profile?.userName || '').toLowerCase();
    return handle === 'mohammedzaghloul' || handle === 'mohammedzaghlouldev';
  }

  /** English bio used until the profile carries an `aboutEn` of its own. */
  private readonly ownerEnglishBio =
    'Full-stack .NET and Angular developer based in Egypt. I build complete web applications, ' +
    'from the API and SQL Server database up to the Angular front end. Currently building Ghazal POS, ' +
    'an Arabic-first point-of-sale and store management system. Computer and Information graduate.';

  getShortBio(): string {
    const fullBio = this.getAboutText().trim();
    if (!fullBio) return '';

    // Short bios pass through untouched. Longer ones are truncated at a word
    // boundary — splitting on '.' misfires on abbreviations like "ASP.NET".
    if (fullBio.length <= 150) return fullBio;
    const cut = fullBio.lastIndexOf(' ', 147);
    return fullBio.substring(0, cut > 0 ? cut : 147).trimEnd() + '...';
  }

  formatDateString(dateString: string): string {
    if (!dateString || dateString.toLowerCase() === 'present') {
      return this.activeLang() === 'ar' ? 'الآن' : 'Present';
    }
    let cleanDateString = dateString;
    if (/^\d{4}-\d{2}$/.test(dateString)) {
      cleanDateString = `${dateString}-01`;
    }
    const date = new Date(cleanDateString);
    if (isNaN(date.getTime())) {
      return dateString;
    }
    
    if (this.activeLang() === 'ar') {
      return date.toLocaleDateString('ar-EG', { year: 'numeric', month: 'long' });
    }
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short' });
  }

  getProjectDateRange(project: any): string {
    const start = this.formatDateString(project.startDate);
    const end = project.endDate ? this.formatDateString(project.endDate) : (this.activeLang() === 'ar' ? 'الآن' : 'Present');
    
    if (start === end) {
      return start;
    }
    return `${start} - ${end}`;
  }

  getExperienceDateRange(exp: any): string {
    const start = this.formatDateString(exp.startDate);
    const end = exp.endDate ? this.formatDateString(exp.endDate) : (this.activeLang() === 'ar' ? 'الآن' : 'Present');
    
    if (start === end) {
      return start;
    }
    return `${start} - ${end}`;
  }

  getUniqueTechStack(techStack: string): string[] {
    if (!techStack) return [];
    const techArray = techStack
      .split(/[,،·|•\n/]+/)
      .map(t => t.trim())
      .filter(t => t.length > 0);
    // Remove duplicates while preserving order
    return Array.from(new Set(techArray));
  }

  openCertificate(event: Event, url: string, title?: string): void {
    event.preventDefault();
    this.activeCertUrl.set(url);
    this.showCertModal.set(true);
    this.certModalTitle.set(title || '');
  }

  closeCertModal(): void {
    this.showCertModal.set(false);
    this.activeCertUrl.set(null);
    this.certModalTitle.set('');
  }

  toggleProjects(): void {
    this.showAllProjects.update((v) => !v);
  }

  toggleSkills(): void {
    this.showAllSkills.update((v) => !v);
  }

  getSkillLevel(skill: any): number {
    return typeof skill?.level === 'number' && skill.level >= 1 && skill.level <= 100
      ? skill.level
      : 85;
  }

  getSkillIconClass(name: string): string {
    return getSkillIconBySuggestion(name);
  }

  getSkillIconStyle(name: string): any {
    const cleanName = (name || '').trim().toLowerCase();
    const colors = {
      'c#': '#512BD4',
      csharp: '#512BD4',
      '.net': '#512BD4',
      'asp.net': '#512BD4',
      'entity framework': '#512BD4',
      'ef core': '#512BD4',
      'sql server': '#CC292B',
      mysql: '#00758F',
      html: '#E34C26',
      html5: '#E34C26',
      css: '#264DE4',
      css3: '#264DE4',
      javascript: '#F7DF1E',
      js: '#F7DF1E',
      typescript: '#3178C6',
      ts: '#3178C6',
      angular: '#DD0031',
      react: '#61DAFB',
      vue: '#4FC08D',
      git: '#F05032',
      github: '#FFFFFF',
      postman: '#FF6C37',
      'visual studio': '#5C2D91',
      jquery: '#0769AD',
      bootstrap: '#7952B3',
      solid: '#3F51B5',
      'clean architecture': '#009688',
      mvc: '#00BCD4',
      'n-tier': '#607D8B'
    };
    let matchedColor = '';
    for (const [key, color] of Object.entries(colors)) {
      if (cleanName === key || cleanName.includes(key)) {
        matchedColor = color;
        break;
      }
    }
    return matchedColor ? { color: matchedColor, 'text-shadow': `0 0 10px ${matchedColor}40` } : {};
  }

  getPortfolioStats(): any[] {
    const isAr = this.activeLang() === 'ar';

    // Honest, data-derived stats only: years of experience come from the
    // earliest experience entry, the rest are plain record counts.
    const stats: any[] = [];

    let years = 0;
    for (const exp of this.experiences()) {
      const start = exp?.startDate ? new Date(exp.startDate) : null;
      if (start && !isNaN(start.getTime())) {
        const months = (Date.now() - start.getTime()) / (1000 * 60 * 60 * 24 * 30.44);
        years = Math.max(years, Math.floor(months / 12));
      }
    }
    if (this.experiences().length > 0) {
      stats.push({
        value: `${Math.max(years, 1)}+`,
        label: isAr ? 'سنوات خبرة' : 'Years Experience',
        icon: 'fa-calendar-days'
      });
    }

    if (this.projects().length > 0) {
      stats.push({
        value: `${this.projects().length}+`,
        label: isAr ? 'مشاريع مكتملة' : 'Projects Completed',
        icon: 'fa-circle-check'
      });
    }

    if (this.skills().length > 0) {
      stats.push({
        value: `${this.skills().length}+`,
        label: isAr ? 'تقنيات' : 'Technologies',
        icon: 'fa-rocket'
      });
    }

    const certCount = this.experiences()
      .filter(exp => !!this.getExperienceDescription(exp?.description || '').certUrl).length;
    if (certCount > 0) {
      stats.push({
        value: `${certCount}+`,
        label: isAr ? 'شهادات' : 'Certificates',
        icon: 'fa-award'
      });
    }

    return stats;
  }

  /**
   * The experience entries are stored in English. In Arabic the page shows a
   * translation of the same text rather than leaving English lines on an Arabic
   * page; anything without a translation keeps its stored value.
   */
  private readonly arExperienceTitles: Record<string, string> = {
    '.net web developer': 'مطوّر ويب .NET',
    'web designer trainee': 'متدرّب تصميم مواقع',
    'business english track': 'مسار اللغة الإنجليزية للأعمال'
  };

  private readonly arExperienceCompanies: Record<string, string> = {
    'digital egypt pioneers program (depi), mcit':
      'برنامج رواد مصر الرقمية (DEPI) — وزارة الاتصالات وتكنولوجيا المعلومات',
    'itida / nti (national telecommunication institute)':
      'إيتيدا / المعهد القومي للاتصالات (NTI)',
    'digital egypt pioneers program (depi), berlitz egypt':
      'برنامج رواد مصر الرقمية (DEPI) — Berlitz مصر'
  };

  private readonly arExperienceDescriptions: Record<string, string> = {
    'trained as a .net web developer in the digital egypt pioneers program sponsored by the ministry of communications and information technology (mcit).':
      'تدريب كمطوّر ويب .NET في برنامج رواد مصر الرقمية برعاية وزارة الاتصالات وتكنولوجيا المعلومات.',
    'summer training in web design: 120 hours (90 technical, 30 freelancing), completed with a score of 94%.':
      'تدريب صيفي في تصميم المواقع: 120 ساعة (90 فنية و30 عمل حر)، بدرجة 94%.',
    'business english track delivered by berlitz egypt within the digital egypt pioneers program (depi).':
      'مسار إنجليزي للأعمال مقدَّم من Berlitz مصر داخل برنامج رواد مصر الرقمية (DEPI).'
  };

  getExperienceTitle(title: string): string {
    if (!title) return '';
    if (this.activeLang() !== 'ar') return title;
    return this.arExperienceTitles[title.trim().toLowerCase()] || title;
  }

  getExperienceCompany(company: string): string {
    if (!company) return '';
    if (this.activeLang() !== 'ar') return company;
    return this.arExperienceCompanies[company.trim().toLowerCase()] || company;
  }

  /** Arabic name and description of each project, keyed by the stored name. */
  private readonly arProjects: Array<{ match: string; name: string; description: string }> = [
    {
      match: 'ghazal',
      name: 'Ghazal POS — نظام نقاط بيع وإدارة محلات',
      description: 'نظام نقاط بيع وإدارة محلات للمتاجر المصرية، بواجهة Angular عربية من اليمين لليسار على API بـASP.NET Core بطبقات. يغطي البيع، والمنتجات والمخزون، والمشتريات، والعملاء والموردين، والحسابات والتقارير، والتكامل مع منظومة الفاتورة الإلكترونية المصرية، مع مساعد داخل التطبيق.'
    },
    {
      match: 'e-commerce',
      name: 'منصة تجارة إلكترونية',
      description: 'منصة تجارة إلكترونية كاملة: كتالوج منتجات ببحث وفلاتر ومواصفات، سلة بتحقق لحظي من المخزون، دفع بـStripe ودفع عند الاستلام، تتبّع الطلبات، قائمة أمنيات وتقييمات، لوحة تحكم بتحليلات البيع، وبناء صفحات هبوط بالطلب عبر واتساب. واجهة Angular 21 وAPI بـ.NET 10 مع JWT وrefresh tokens.'
    },
    {
      match: 'school',
      name: 'نظام إدارة المدارس',
      description: 'نظام إدارة مدرسة يربط الطلاب والمدرسين وأولياء الأمور: محادثة مباشرة، وإشعارات لحظية بـSignalR، ومتابعة الحضور، والواجبات، والامتحانات والدرجات، بواجهة متجاوبة. ASP.NET Core وAngular 19 وEF Core وMediatR وSQL Server.'
    },
    {
      match: 'talabat',
      name: 'Talabat API — واجهة برمجية',
      description: 'API بـASP.NET Core مقسّم إلى طبقات: API وDomain وServices وRepository.'
    },
    {
      match: 'real estate',
      name: 'نظام إدارة العقارات',
      description: 'نظام إدارة عقارات مبني بـASP.NET، مقسّم إلى طبقات API وBLL وDAL.'
    }
  ];

  private arProjectFor(name: string) {
    const lower = (name || '').toLowerCase();
    return this.arProjects.find(project => lower.includes(project.match));
  }

  getProjectName(name: string): string {
    if (!name) return '';
    if (this.activeLang() !== 'ar') return name;
    return this.arProjectFor(name)?.name || name;
  }

  getHeroBio(): string {
    // Prefer the profile's own about text (short version); hide the line when
    // there is none instead of showing unrelated hardcoded marketing copy.
    return this.getShortBio();
  }

  getProjectDescription(project: any): string {
    const name = project?.name || '';
    const desc = (project?.description || '').trim();
    if (this.activeLang() === 'ar') {
      const arabic = this.arProjectFor(name);
      if (arabic) return arabic.description;
      return 'مشروع برمجي عملي بخصائص منظمة ومنطق أعمال واضح وتنفيذ قابل للصيانة.';
    }
    return desc || 'A practical software project with structured features, clear business logic, and maintainable implementation.';
  }

  getPrimaryTechStack(techStack: string, limit: number = 3): string[] {
    const all = this.getUniqueTechStack(techStack);
    return all.slice(0, limit);
  }

  getRemainingTechCount(techStack: string, limit: number = 3): number {
    const all = this.getUniqueTechStack(techStack);
    return Math.max(0, all.length - limit);
  }

  normalizeSectionOrder(order: string[]): string[] {
    const allowed = new Set(['hero', 'about', 'skills', 'projects', 'experience', 'contact']);
    const filtered = order.filter(sec => allowed.has(sec));
    const seen = new Set(filtered);
    const missing = ['hero', 'about', 'skills', 'projects', 'experience', 'contact'].filter(sec => !seen.has(sec));
    return [...filtered, ...missing];
  }

  createProfileSlug(username: string): string {
    return (username || '')
      .trim()
      .toLowerCase() || this.userId() || '';
  }

  getVisibleSkills(): any[] {
    const list = this.skills();
    if (!list || list.length === 0) return [];
    const mappings = {
      'c#': 'C#',
      csharp: 'C#',
      'asp.net core': 'ASP.NET Core',
      'asp.net core api': 'ASP.NET Core Web API',
      'asp.net core web api': 'ASP.NET Core Web API',
      'web api': 'ASP.NET Core Web API',
      'asp.net core api & mvc': 'ASP.NET Core (API & MVC)',
      'asp.net core mvc': 'ASP.NET Core (API & MVC)',
      mvc: 'MVC Architecture',
      'mvc architecture': 'MVC Architecture',
      'entity framework': 'EF Core',
      'entity framework core': 'EF Core',
      'ef core': 'EF Core',
      linq: 'LINQ',
      'sql server': 'SQL Server',
      'microsoft sql server': 'SQL Server',
      mysql: 'MySQL',
      'n-tier': 'N-Tier Architecture',
      'n-tier architecture': 'N-Tier Architecture',
      'clean architecture': 'Clean Architecture',
      solid: 'SOLID Principles',
      'solid principles': 'SOLID Principles',
      git: 'Git',
      github: 'GitHub',
      postman: 'Postman',
      'visual studio': 'Visual Studio',
      html: 'HTML5',
      html5: 'HTML5',
      css: 'CSS3',
      css3: 'CSS3',
      javascript: 'JavaScript',
      js: 'JavaScript',
      typescript: 'TypeScript',
      ts: 'TypeScript',
      bootstrap: 'Bootstrap'
    };
    const seen = new Set();
    const result: any[] = [];
    const order = [
      'C#', 'ASP.NET Core', 'ASP.NET Core Web API', 'ASP.NET Core (API & MVC)',
      'MVC Architecture', 'EF Core', 'LINQ', 'SQL Server', 'MySQL',
      'Clean Architecture', 'N-Tier Architecture', 'SOLID Principles',
      'Git', 'GitHub', 'Postman', 'Visual Studio', 'HTML5', 'CSS3',
      'JavaScript', 'TypeScript', 'Bootstrap'
    ];
    list.forEach(skill => {
      if (!skill || !skill.name) return;
      const lower = skill.name.trim().toLowerCase();
      let displayName = skill.name.trim();
      for (const [key, val] of Object.entries(mappings)) {
        if (lower === key || lower.includes(key)) {
          displayName = val;
          break;
        }
      }
      if (!seen.has(displayName.toLowerCase())) {
        seen.add(displayName.toLowerCase());
        result.push(Object.assign({}, skill, { name: displayName }));
      }
    });

    result.sort((a, b) => {
      const idxA = order.indexOf(a.name);
      const idxB = order.indexOf(b.name);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.name.localeCompare(b.name);
    });

    return this.showAllSkills() ? result : result.slice(0, 16);
  }

  isPdfUrl(url: string): boolean {
    if (!url) return false;
    return url.toLowerCase().endsWith('.pdf') || url.toLowerCase().includes('.pdf');
  }


  getDownloadUrl(url: string | null): string {
    if (!url) return '';
    if (url.includes('?view=true')) {
      return url.replace('?view=true', '?download=true');
    }
    if (url.includes('?download=true')) {
      return url;
    }
    return url + '?download=true';
  }

  showToast(message: string, type: 'success' | 'error' | 'warning' = 'success'): void {
    if (!this.isBrowser) return;

    // Create toast element
    const toast = this.document.createElement('div');
    toast.textContent = message;
    const background = type === 'warning'
      ? 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)'
      : type === 'error'
        ? 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)'
        : 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)';
    toast.style.cssText = `
      position: fixed;
      bottom: 2rem;
      right: 2rem;
      background: ${background};
      color: white;
      padding: 1rem 1.5rem;
      border-radius: 12px;
      font-weight: 600;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
      z-index: 10000;
      animation: slideIn 0.3s ease;
      font-size: 0.95rem;
    `;

    // Add animation keyframes if not exists
    if (!this.document.getElementById('toast-animations')) {
      const style = this.document.createElement('style');
      style.id = 'toast-animations';
      style.textContent = `
        @keyframes slideIn {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        @keyframes slideOut {
          from { transform: translateX(0); opacity: 1; }
          to { transform: translateX(100%); opacity: 0; }
        }
      `;
      this.document.head.appendChild(style);
    }

    this.document.body.appendChild(toast);

    // Remove after 3 seconds
    setTimeout(() => {
      toast.style.animation = 'slideOut 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }

  onScroll(): void {
    if (!this.isBrowser) return;
    const scrollPosition = window.pageYOffset || this.document.documentElement.scrollTop;
    this.showBackToTop.set(scrollPosition > 300);
    const navbar = this.document.querySelector('.navbar');
    if (navbar) {
      navbar.classList.toggle('scrolled', scrollPosition > 60);
    }
  }

  scrollToTop(): void {
    if (!this.isBrowser) return;
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  }

  scrollToSection(event: Event, sectionId: string): void {
    event.preventDefault();
    if (!this.isBrowser) return;
    const element = this.document.getElementById(sectionId);
    if (element) {
      const yOffset = -90; // Exclude height of fixed navigation header
      const y = element.getBoundingClientRect().top + window.pageYOffset + yOffset;
      window.scrollTo({ top: y, behavior: 'smooth' });
    }
  }

  formatSocialLink(value: string, platform: string): string {
    if (!value) return '';
    let val = value.trim();
    if (!val) return '';

    // If it's already a full URL, return it as-is
    if (val.startsWith('http://') || val.startsWith('https://')) {
      return val;
    }

    // Extract handle if it's an email address
    let handle = val;
    if (val.includes('@')) {
      handle = val.split('@')[0];
    }

    // Remove leading slashes, @ symbols or whitespace
    handle = handle.replace(/^[/\s@]+/, '');

    // Now format based on platform
    switch (platform.toLowerCase()) {
      case 'github':
        return `https://github.com/${handle}`;
      case 'linkedin':
        return `https://linkedin.com/in/${handle}`;
      case 'facebook':
        return `https://facebook.com/${handle}`;
      case 'instagram':
        return `https://instagram.com/${handle}`;
      case 'tiktok':
        return `https://tiktok.com/@${handle}`;
      default:
        return val;
    }
  }

  formatGeneralUrl(value: string): string {
    if (!value) return '';
    let val = value.trim();
    if (!val) return '';

    // If it's already a full absolute URL, return it
    if (val.startsWith('http://') || val.startsWith('https://')) {
      return val;
    }

    // If it's an email address, turn it into mailto:
    if (val.includes('@') && !val.includes('/')) {
      return `mailto:${val}`;
    }

    // Otherwise, assume it is a domain or path, prepend https://
    return `https://${val}`;
  }

  ngOnDestroy(): void {
    if (this.isBrowser && this.boundOnScroll) {
      window.removeEventListener('scroll', this.boundOnScroll);
    }
    if (this.loadingTimer) {
      clearTimeout(this.loadingTimer);
    }
    this.remove3DTilt();
  }
}
