import { Component, OnInit, OnDestroy, inject, signal, ViewChild, ElementRef, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { FormBuilder, ReactiveFormsModule, Validators, ValidatorFn, AbstractControl, ValidationErrors } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { PortfolioService } from '../../core/services/portfolio.service';
import { AuthService } from '../../core/services/auth.service';
import { ThemeService, VisibilitySettings } from '../../core/services/theme.service';
import { SiteThemeService } from '../../core/services/site-theme.service';
import { ProjectOrderService } from '../../core/services/project-order.service';
import { CdkDragDrop, moveItemInArray, DragDropModule } from '@angular/cdk/drag-drop';
import { environment } from '../../../environments/environment';
import { SkillAutocompleteComponent } from '../../shared/components/skill-autocomplete/skill-autocomplete.component';
import { getSkillIconBySuggestion } from '../../core/constants/skills-data';
import { getSiteUrl } from '../../core/constants/api-url';
import { AiTokenService, GeneratedAiTokenResponse, AiTokenItem } from '../../core/services/ai-token.service';
import { LanguageService } from '../../core/services/language.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, DragDropModule, RouterLink, SkillAutocompleteComponent],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css'
})
export class DashboardComponent implements OnInit, OnDestroy {
  private readonly langSvc = inject(LanguageService);
  /** Arabic text or its English twin, following the interface language. */
  readonly tr = (ar: string, en: string) => this.langSvc.pick(ar, en);

  private readonly fb = inject(FormBuilder);
  private readonly portfolioService = inject(PortfolioService);
  private readonly aiTokenService = inject(AiTokenService);
  readonly authService = inject(AuthService);
  readonly themeService = inject(ThemeService);
  /** Site-wide light/dark theme; drives data-site-theme on <html>. */
  readonly siteTheme = inject(SiteThemeService);

  /** Template numbers offered in the appearance editor. */
  readonly themeOptions: string[] = ['1', '2', '3', '5'];
  private readonly router = inject(Router);
  private readonly sanitizer = inject(DomSanitizer);
  constructor(@Inject(PLATFORM_ID) private platformId: Object) {}

  @ViewChild('previewIframe') previewIframe!: ElementRef<HTMLIFrameElement>;

  readonly safePortfolioUrl = signal<SafeResourceUrl | null>(null);
  readonly editorLayout = signal<'split' | 'stacked'>('split');
  readonly previewMode = signal<'desktop' | 'tablet' | 'mobile'>('desktop');

  setEditorLayout(layout: 'split' | 'stacked'): void {
    this.editorLayout.set(layout);
  }

  setPreviewMode(mode: 'desktop' | 'tablet' | 'mobile'): void {
    this.previewMode.set(mode);
  }

  readonly cssSuggestions = signal<{ name: string; description: string; type: string }[]>([]);
  readonly activeSuggestionIndex = signal<number>(0);

  readonly cssSuggestionsData = {
    classes: [
      { name: ".hero-title", description: "Hero section main title / name" },
      { name: ".hero-subtitle", description: "Hero section job headline text" },
      { name: ".navbar", description: "Global floating navigation bar container" },
      { name: ".nav-links a", description: "Links inside the navigation menu" },
      { name: ".btn-primary", description: "Cosmic violet accent glow button" },
      { name: ".btn-secondary", description: "Outline glass dark button" },
      { name: ".glass-card", description: "Reflective glassmorphism container card" },
      { name: ".project-card", description: "Individually wrapped showcase project card" },
      { name: ".timeline-content", description: "Career milestone experience content wrapper" },
      { name: ".timeline-date", description: "Pill capsule displaying experience date ranges" },
      { name: ".skill-pill", description: "Rounded glowing badge container for skill items" },
      { name: ".logo", description: "Brand name logo on the top-left of the navbar" },
      { name: ".badge", description: "Introductory small text capsule above hero name" },
      { name: ".contact-box", description: "Glass contact form widget container" }
    ],
    variables: [
      { name: "--bg", description: "Global canvas deep dark cosmic background" },
      { name: "--surface", description: "Glassmorphism card backdrop fill color" },
      { name: "--surface2", description: "Secondary slightly lighter card backdrop" },
      { name: "--surface3", description: "Highly transparent structural fill" },
      { name: "--border", description: "Subtle border styling for dividers and cards" },
      { name: "--border-hi", description: "Accent border styling on card hover focus" },
      { name: "--accent", description: "Primary theme cosmic glow color" },
      { name: "--accent2", description: "Secondary glowing complementary color" },
      { name: "--accent3", description: "Tertiary warm glow background highlight" },
      { name: "--accent-glow", description: "Cosmic shadow glow backdrop color" },
      { name: "--text-primary", description: "Bright crisp white main reading text" },
      { name: "--text-secondary", description: "Muted reading secondary description text" },
      { name: "--muted", description: "Faded caption text and icons" }
    ],
    properties: [
      { name: "color: ", description: "Sets the text foreground color" },
      { name: "background: ", description: "Sets background fills, gradients, or colors" },
      { name: "font-family: ", description: "Overrides font-family typography" },
      { name: "font-size: ", description: "Sets the size of the font" },
      { name: "font-weight: ", description: "Sets font thickness (e.g. 700 for Bold)" },
      { name: "border-radius: ", description: "Rounds the corners of an element" },
      { name: "border: ", description: "Applies a solid, dashed, or stylized outline" },
      { name: "box-shadow: ", description: "Applies outer neon glow or shadow effects" },
      { name: "display: flex; ", description: "Enables robust flexbox grid alignments" },
      { name: "opacity: ", description: "Sets transparency of the element (0.0 to 1.0)" },
      { name: "transform: scale(1.05); ", description: "Slightly enlarges the element size" },
      { name: "transition: all 0.3s ease; ", description: "Ensures silky smooth hover transitions" },
      { name: "filter: blur(20px); ", description: "Applies blur/glassmorphism sweep styling" }
    ]
  };

  onCssInput(cssValue: string, textarea: HTMLTextAreaElement): void {
    const currentVis = this.themeService.visibility();
    const newVis = { ...currentVis, custom_css: this.encodeCss(cssValue) };
    this.themeService.applyVisibility(newVis);
    this.injectCssIntoIframe(cssValue);
    this.calculateSuggestions(cssValue, textarea);
  }

  onKeyDown(event: KeyboardEvent, textarea: HTMLTextAreaElement): void {
    const list = this.cssSuggestions();
    if (list.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.activeSuggestionIndex.update(idx => (idx + 1) % list.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.activeSuggestionIndex.update(idx => (idx - 1 + list.length) % list.length);
    } else if (event.key === 'Enter' || event.key === 'Tab') {
      event.preventDefault();
      const selected = list[this.activeSuggestionIndex()];
      if (selected) {
        this.insertSuggestion(selected, textarea);
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      this.cssSuggestions.set([]);
    }
  }

  insertSuggestion(item: { name: string; type: string }, textarea: HTMLTextAreaElement): void {
    const value = textarea.value;
    const selectionEnd = textarea.selectionEnd;
    const textBeforeCursor = value.substring(0, selectionEnd);
    const textAfterCursor = value.substring(selectionEnd);

    const words = textBeforeCursor.split(/[\s{}:;=]/);
    const lastWord = words[words.length - 1];
    
    const prefix = textBeforeCursor.substring(0, textBeforeCursor.length - lastWord.length);
    const newValue = prefix + item.name + textAfterCursor;

    textarea.value = newValue;
    this.onCssInput(newValue, textarea);

    textarea.focus();
    const newCursorPos = prefix.length + item.name.length;
    setTimeout(() => {
      textarea.setSelectionRange(newCursorPos, newCursorPos);
    }, 0);

    this.cssSuggestions.set([]);
  }

  private calculateSuggestions(value: string, textarea: HTMLTextAreaElement): void {
    const selectionEnd = textarea.selectionEnd;
    const textBeforeCursor = value.substring(0, selectionEnd);
    
    // Check if cursor is inside curly braces { ... }
    let insideCurlyBraces = false;
    for (let i = 0; i < textBeforeCursor.length; i++) {
      if (textBeforeCursor[i] === '{') {
        insideCurlyBraces = true;
      } else if (textBeforeCursor[i] === '}') {
        insideCurlyBraces = false;
      }
    }

    const words = textBeforeCursor.split(/[\s{}:;=]/);
    const lastWord = words[words.length - 1];

    if (!lastWord || lastWord.length < 1) {
      this.cssSuggestions.set([]);
      return;
    }

    const term = lastWord.toLowerCase();
    
    let allItems: { name: string; description: string; type: string }[] = [];
    if (insideCurlyBraces) {
      // If we are typing inside braces, only show CSS properties and CSS variables
      allItems = [
        ...this.cssSuggestionsData.variables.map(v => ({ ...v, type: 'Variable' })),
        ...this.cssSuggestionsData.properties.map(p => ({ ...p, type: 'Property' }))
      ];
    } else {
      // If we are outside braces, only show CSS selectors (Classes)
      allItems = [
        ...this.cssSuggestionsData.classes.map(c => ({ ...c, type: 'Class' }))
      ];
    }

    const matches = allItems
      .filter(item => item.name.toLowerCase().includes(term) && item.name.toLowerCase() !== term)
      .sort((a, b) => {
        // Prioritize items that start with the exact typed term (e.g. 'c' matches 'color' first)
        const aStarts = a.name.toLowerCase().startsWith(term);
        const bStarts = b.name.toLowerCase().startsWith(term);
        if (aStarts && !bStarts) return -1;
        if (!aStarts && bStarts) return 1;
        return 0;
      })
      .slice(0, 5);

    this.cssSuggestions.set(matches);
    this.activeSuggestionIndex.set(0);
  }

  onIframeLoaded(): void {
    const rawCss = this.decodeCss(this.themeService.visibility().custom_css || '');
    this.injectCssIntoIframe(rawCss);
  }

  private injectCssIntoIframe(cssValue: string): void {
    try {
      const iframe = this.previewIframe?.nativeElement;
      if (!iframe) return;

      const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
      if (!iframeDoc) return;

      let styleElement = iframeDoc.getElementById('live-css-preview') as HTMLStyleElement;
      if (!styleElement) {
        styleElement = iframeDoc.createElement('style');
        styleElement.id = 'live-css-preview';
        const target = iframeDoc.head || iframeDoc.getElementsByTagName('head')[0] || iframeDoc.body;
        if (!target) return;
        target.appendChild(styleElement);
      }

      styleElement.textContent = cssValue;
    } catch (e) {
      console.warn('Could not inject live CSS preview:', e);
    }
  }

  // Active UI states
  readonly activeSection = signal<string>('profile');
  readonly sidebarCollapsed = signal<boolean>(false);
  readonly mobileSidebarOpen = signal<boolean>(false);
  readonly showProjectDetailsModal = signal<boolean>(false);
  readonly selectedProject = signal<any>(null);

  // Toast notifications
  readonly toast = signal<{ message: string; type: 'success' | 'error' } | null>(null);
  private toastTimeout: ReturnType<typeof setTimeout> | null = null;

  // Avatar error fallback states
  readonly profileImgFailed = signal<boolean>(false);
  readonly modalAvatarFailed = signal<boolean>(false);

  onProfileImgError(): void {
    this.profileImgFailed.set(true);
  }

  onModalAvatarError(): void {
    this.modalAvatarFailed.set(true);
  }

  // Inject services
  private projectOrderService = inject(ProjectOrderService);

  // Data States
  readonly profile = signal<any>(null);
  readonly projects = signal<any[]>([]);
  readonly skills = signal<any[]>([]);
  readonly experiences = signal<any[]>([]);
  readonly contacts = signal<any[]>([]);

  // Loading States
  readonly loadingProfile = signal<boolean>(true);
  readonly loadingProjects = signal<boolean>(true);
  readonly loadingSkills = signal<boolean>(true);
  readonly loadingExperiences = signal<boolean>(true);
  readonly loadingContacts = signal<boolean>(true);
  readonly portfolioStatusUpdating = signal<boolean>(false);

  // Contacts Interactive Signals
  readonly showQrCode = signal<boolean>(false);
  readonly copiedMail = signal<boolean>(false);
  readonly copiedWeb = signal<boolean>(false);

  // AI Access Token Signals
  readonly aiTokens = signal<AiTokenItem[]>([]);
  readonly loadingAiTokens = signal<boolean>(false);
  readonly generatingAiToken = signal<boolean>(false);
  readonly generatedAiToken = signal<GeneratedAiTokenResponse | null>(null);
  readonly copiedAiToken = signal<boolean>(false);
  readonly copiedAiPrompt = signal<boolean>(false);

  showToast(message: string, type: 'success' | 'error' = 'success'): void {
    if (this.toastTimeout) {
      clearTimeout(this.toastTimeout);
    }
    this.revokeIfBlob(this.profileImgPreviewUrl);
    this.revokeIfBlob(this.projectImgPreviewUrl);
    this.revokeIfBlob(this.introVideoPreviewUrl);
    this.clearProjectVideoFiles();
    this.toast.set({ message, type });
    this.toastTimeout = setTimeout(() => {
      this.toast.set(null);
    }, 3000);
  }

  /** Clipboard with a legacy fallback, since navigator.clipboard rejects
   *  writes on non-secure origins (plain http). */
  private copyText(text: string): Promise<boolean> {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      return navigator.clipboard.writeText(text).then(
        () => true,
        () => this.copyViaTextarea(text)
      );
    }
    return Promise.resolve(this.copyViaTextarea(text));
  }

  private copyViaTextarea(text: string): boolean {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      textarea.remove();
      return copied;
    } catch {
      return false;
    }
  }

  /** Free the blob URL behind a preview so selecting many files in one
   *  session does not leak them. */
  private revokeIfBlob(url: string | null | undefined): void {
    if (url && url.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
  }

  getInitials(name: string): string {
    if (!name) return 'U';
    
    // Normalize and handle camelCase or spaced words
    let processedName = name.trim();
    if (!processedName.includes(' ') && !processedName.includes('_') && !processedName.includes('-')) {
      processedName = processedName.replace(/([a-z])([A-Z])/g, '$1 $2');
    }
    
    const words = processedName.split(/[\s_\-\.]+/).filter(w => w.length > 0);
    
    if (words.length >= 2) {
      return (words[0].charAt(0) + words[1].charAt(0)).toUpperCase();
    } else if (words.length === 1) {
      return words[0].substring(0, Math.min(2, words[0].length)).toUpperCase();
    }
    
    return 'U';
  }

  /** Handle-style logins are not names; the owner is shown by name instead. */
  private readonly ownerDisplayName: Record<'ar' | 'en', string> = {
    en: 'Mohammed Zaghloul',
    ar: 'محمد زغلول'
  };

  /** English bio used while the profile only carries the Arabic one. */
  private readonly ownerEnglishBio =
    'Full-stack .NET and Angular developer based in Egypt. I build complete web applications, ' +
    'from the API and SQL Server database up to the Angular front end. Currently building Ghazal POS, ' +
    'an Arabic-first point-of-sale and store management system. Computer and Information graduate.';

  /** The biography in the interface language; the API keeps both. */
  getBio(): string {
    const profile = this.profile();
    const lang = this.langSvc.lang();
    const localized = (lang === 'ar' ? profile?.aboutAr : profile?.aboutEn)?.trim();
    if (localized) return localized;
    const legacy = (profile?.about || '').trim();
    if (lang === 'ar') return legacy;
    return /[\u0600-\u06FF]/.test(legacy) ? this.ownerEnglishBio : legacy;
  }

  formatUserName(name: string): string {
    if (!name) return '';
    const cleaned = name.trim();
    if (cleaned.includes('_') || cleaned.includes('-') || cleaned.includes('.')) {
      return cleaned
        .split(/[_\-\.]+/)
        .filter(w => w.length > 0)
        .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(' ');
    }
    if (!/[A-Z\s]/.test(cleaned)) return this.ownerDisplayName[this.langSvc.lang()];
    return cleaned.replace(/([a-z])([A-Z])/g, '$1 $2');
  }

  isProduction(): boolean {
    if (!isPlatformBrowser(this.platformId)) {
      return false;
    }
    return !window.location.hostname.includes('localhost') && !window.location.hostname.includes('127.0.0.1');
  }

  ngOnInit(): void {
    const uid = this.authService.userId();
    if (!uid) {
      this.router.navigate(['/login']);
      return;
    }
    this.safePortfolioUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(`${environment.portfolioPath}/${uid}`));
    this.initDashboardData(uid);
  }

  ngOnDestroy(): void {
    // The toast timer outlives the component otherwise, and holds the whole
    // component instance alive until it fires.
    if (this.toastTimeout) {
      clearTimeout(this.toastTimeout);
    }
  }

  initDashboardData(uid: string): void {
    this.loadingProfile.set(true);
    // Use the authenticated /me endpoint — avoids 404 when localStorage userId is stale
    this.portfolioService.getMyProfile().subscribe({
      next: (res) => {
        this.profile.set(res);
        this.profileImgFailed.set(false);
        this.loadingProfile.set(false);

        // Sync the real userId from the API response into auth service & localStorage
        const realId = res.id || uid;
        if (realId && realId !== uid) {
          this.authService.userId.set(realId);
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem('ld_userId', realId);
          }
        }
        // Update iframe URL with the verified username / userId
        const identifier = res.userName?.trim().toLowerCase() || realId;
        this.safePortfolioUrl.set(
          this.sanitizer.bypassSecurityTrustResourceUrl(`${environment.portfolioPath}/${identifier}`)
        );

        // Unpack templates & apply
        const { theme, vis } = this.themeService.unpackTemplate(res.template);
        this.themeService.applyTheme(theme);
        this.themeService.applyVisibility(vis);

        // Inject custom CSS into live preview iframe on load
        const rawCss = this.decodeCss(vis.custom_css || '');
        this.injectCssIntoIframe(rawCss);

        // Load other items using the real userId
        this.loadProjects();
        this.loadSkills();
        this.loadExperiences();
        this.loadContacts();
      },
      error: () => {
        this.loadingProfile.set(false);
        this.authService.logout();
        this.router.navigate(['/login']);
      }
    });
  }

  togglePortfolioStatus(): void {
    if (!this.profile() || this.portfolioStatusUpdating()) return;

    const newStatus = !this.profile().isActive;
    this.portfolioStatusUpdating.set(true);

    const themeStr = this.themeService.currentTheme();
    const vis = this.themeService.visibility();
    const packed = this.themeService.packTemplate(themeStr, vis);

    const formData = new FormData();
    formData.append('UserName', this.profile().userName || '');
    formData.append('Title', this.profile().title || '');
    formData.append('About', this.profile().about || '');
    formData.append('IsActive', newStatus.toString());
    formData.append('Template', packed);

    this.portfolioService.updateUserProfile(formData).subscribe({
        next: () => {
          this.profile.update((profile) => profile ? { ...profile, isActive: newStatus } : profile);
          this.portfolioStatusUpdating.set(false);
          this.initDashboardData(this.authService.userId() || '');
          this.showToast(`Portfolio is now ${newStatus ? 'published' : 'hidden'}.`, 'success');
        },
        error: (err: any) => {
          this.portfolioStatusUpdating.set(false);
          console.error('Failed to update status:', err);
          this.showToast('Failed to update portfolio status: ' + (err.error?.message || err.message || 'Unknown error'), 'error');
        }
      });
  }

  dateValidator(startDateKey: string, endDateKey: string): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const startDate = control.get(startDateKey)?.value;
      const endDate = control.get(endDateKey)?.value;
      const isOngoing = control.get('isOngoing')?.value;
      const isCurrentRole = control.get('isCurrentRole')?.value;

      if (isOngoing || isCurrentRole) {
        return null;
      }

      if (!startDate || !endDate) {
        return null;
      }

      const start = new Date(startDate);
      const end = new Date(endDate);

      if (end < start) {
        return { dateInvalid: true };
      }

      return null;
    };
  }

  // Form groups
  // Project links must be real URLs (scheme optional, a dot is required).
  private readonly projectUrlPattern = /^(https?:\/\/)?[\w-]+(\.[\w-]+)+([\/?#]\S*)?$/i;
  // Social fields also accept plain handles or emails — the display layer
  // formats them per platform — so only obviously broken schemes are rejected.
  private readonly socialLinkPattern = /^(https?:\/\/)?[\w@.-]+([\/?#]\S*)?$/i;

  profileForm = this.fb.group({
    userName: ['', [Validators.required]],
    title: [''],
    email: ['', [Validators.email]],
    about: [''],
    template: ['1']
  });

  projectForm = this.fb.group({
    id: [0],
    name: ['', [Validators.required]],
    description: [''],
    link: ['', [Validators.pattern(this.projectUrlPattern)]],
    techStack: [''],
    githubLink: ['', [Validators.pattern(this.projectUrlPattern)]],
    startDate: ['', [Validators.required]],
    endDate: [''],
    isOngoing: [false]
  }, { validators: this.dateValidator('startDate', 'endDate') });

  skillForm = this.fb.group({
    id: [0],
    name: ['', [Validators.required, Validators.maxLength(50)]],
    level: [85, [Validators.required, Validators.min(1), Validators.max(100)]]
  });

  experienceForm = this.fb.group({
    id: [0],
    title: ['', [Validators.required]],
    company: ['', [Validators.required]],
    startDate: ['', [Validators.required]],
    endDate: [''],
    description: [''],
    isCurrentRole: [false]
  }, { validators: this.dateValidator('startDate', 'endDate') });

  contactForm = this.fb.group({
    id: [0],
    email: ['', [Validators.required, Validators.email]],
    github: ['', [Validators.pattern(this.socialLinkPattern)]],
    linkedin: ['', [Validators.pattern(this.socialLinkPattern)]],
    facebook: ['', [Validators.pattern(this.socialLinkPattern)]],
    instagram: ['', [Validators.pattern(this.socialLinkPattern)]],
    tiktok: ['', [Validators.pattern(this.socialLinkPattern)]]
  });

  aiTokenForm = this.fb.group({
    name: ['AI Assistant (ChatGPT / Claude)', [Validators.required, Validators.maxLength(50)]],
    expirationDays: [90, [Validators.required]]
  });

  // Modals Visibility
  readonly showProfileModal = signal<boolean>(false);
  readonly showProjectModal = signal<boolean>(false);
  readonly showSkillModal = signal<boolean>(false);
  readonly showExperienceModal = signal<boolean>(false);
  readonly showContactModal = signal<boolean>(false);
  readonly showDeleteModal = signal<boolean>(false);
  readonly showCssGuideModal = signal<boolean>(false);
  readonly showCertViewerModal = signal<boolean>(false);
  readonly showAiTokenModal = signal<boolean>(false);
  readonly showGeneratedTokenModal = signal<boolean>(false);
  readonly activeCertViewerUrl = signal<string>('');
  readonly safeCertPdfUrl = signal<any | null>(null);

  // File Upload State
  selectedProfileImgFile: File | null = null;
  profileImgPreviewUrl: string | null = null;
  removeProfileImgRequested = false;
  selectedResumeFile: File | null = null;
  removeResumeRequested = false;
  selectedIntroVideoFile: File | null = null;
  introVideoPreviewUrl: string | null = null;
  removeIntroVideoRequested = false;

  selectedProjectImgFile: File | null = null;
  projectImgPreviewUrl: string | null = null;
  retainedProjectVideos: string[] = [];
  selectedProjectVideoFiles: File[] = [];
  selectedProjectVideoPreviews: string[] = [];

  selectedCertImgFile: File | null = null;
  certImgPreviewUrl: string | null = null;
  currentCertUrl: string = '';

  // Delete Action State
  pendingDelete: { type: string; id: number } | null = null;

  // Form Submitting flags
  readonly isSubmitting = signal<boolean>(false);

  // Loaders
  loadProjects(): void {
    const uid = this.authService.userId() || '';
    this.loadingProjects.set(true);
    this.portfolioService.getProjects(uid).subscribe({
      next: (res) => {
        const orderedProjects = this.projectOrderService.getOrderedProjects(res);
        this.projects.set(orderedProjects);
        this.loadingProjects.set(false);
      },
      error: () => this.loadingProjects.set(false)
    });
  }

  // Drag & Drop handler for projects
  onProjectDrop(event: any): void {
    if (event.previousIndex === event.currentIndex) return;
    
    moveItemInArray(this.projects(), event.previousIndex, event.currentIndex);
    this.projectOrderService.saveOrder(this.projects());
    this.showToast('Project order saved!', 'success');
  }

  loadSkills(): void {
    const uid = this.authService.userId() || '';
    this.loadingSkills.set(true);
    this.portfolioService.getSkills(uid).subscribe({
      next: (res) => {
        this.skills.set(res);
        this.loadingSkills.set(false);
      },
      error: () => this.loadingSkills.set(false)
    });
  }

  loadExperiences(): void {
    const uid = this.authService.userId() || '';
    this.loadingExperiences.set(true);
    this.portfolioService.getExperiences(uid).subscribe({
      next: (res) => {
        this.experiences.set(res);
        this.loadingExperiences.set(false);
      },
      error: () => this.loadingExperiences.set(false)
    });
  }

  loadContacts(): void {
    const uid = this.authService.userId() || '';
    this.loadingContacts.set(true);
    this.portfolioService.getContact(uid).subscribe({
      next: (res) => {
        this.contacts.set(res ? [res] : []);
        this.loadingContacts.set(false);
      },
      error: () => {
        this.contacts.set([]);
        this.loadingContacts.set(false);
      }
    });
  }

  // General Nav Helpers
  showSection(sectionName: string): void {
    this.activeSection.set(sectionName);
    this.mobileSidebarOpen.set(false);
    if (sectionName === 'ai-tokens') {
      this.loadAiTokens();
    }
  }

  toggleSidebar(): void {
    if (window.innerWidth <= 768) {
      this.mobileSidebarOpen.update(v => !v);
    } else {
      this.sidebarCollapsed.update(v => !v);
    }
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  getUserInitials(): string {
    const p = this.profile();
    return p ? this.getInitials(p.userName || p.email || '') : '?';
  }

  getProfileImageUrl(): string {
    const p = this.profile();
    if (!p || !p.image) return '';
    return p.image.startsWith('/') ? `${this.portfolioService.apiHost}${p.image}` : p.image;
  }

  getProjectImageUrl(img: string): string {
    if (!img) return '';
    return img.startsWith('/') ? `${this.portfolioService.apiHost}${img}` : img;
  }

  get fullPortfolioUrl(): string {
    const identifier = this.profile()?.userName?.trim() || this.authService.userId();
    if (!identifier) return '';
    return `${getSiteUrl()}${environment.portfolioPath}/${encodeURIComponent(identifier)}`;
  }

  copyProfileLink(): void {
    const url = this.fullPortfolioUrl;
    if (!url) return;
    this.copyText(url).then((copied) => {
      if (copied) {
        this.showToast('Profile link copied to clipboard', 'success');
      } else {
        this.showToast('Failed to copy profile link', 'error');
      }
    });
  }

  // Contacts Interactive Helper Methods
  toggleQrCode(): void {
    this.showQrCode.set(!this.showQrCode());
  }

  copyMailTo(email: string): void {
    const mailto = `mailto:${email}`;
    this.copyText(mailto).then((copied) => {
      if (copied) {
        this.copiedMail.set(true);
        this.showToast('Direct email link copied to clipboard', 'success');
        setTimeout(() => this.copiedMail.set(false), 2000);
      } else {
        this.showToast('Failed to copy email link', 'error');
      }
    });
  }

  copyPortfolioDirectLink(): void {
    const url = this.fullPortfolioUrl;
    if (!url) return;
    this.copyText(url).then((copied) => {
      if (copied) {
        this.copiedWeb.set(true);
        this.showToast('Portfolio link copied to clipboard', 'success');
        setTimeout(() => this.copiedWeb.set(false), 2000);
      } else {
        this.showToast('Failed to copy portfolio link', 'error');
      }
    });
  }

  getConnectedCount(c: any): number {
    if (!c) return 0;
    let count = 0;
    if (c.email) count++;
    if (c.github) count++;
    if (c.linkedin) count++;
    if (c.facebook) count++;
    if (c.instagram) count++;
    if (c.tikTok) count++;
    return count;
  }

  getNetworkingStrengthLabel(c: any): string {
    const count = this.getConnectedCount(c);
    if (count === 6) return 'Elite';
    if (count >= 4) return 'Professional';
    if (count >= 2) return 'Growing';
    if (count === 1) return 'Starter';
    return 'Not Set';
  }

  get livePortfolioUrl(): string {
    return this.fullPortfolioUrl;
  }

  get encodedPortfolioUrl(): string {
    return encodeURIComponent(this.livePortfolioUrl);
  }

  // Profile Edit
  openProfileModal(): void {
    const p = this.profile();
    if (p) {
      const { theme } = this.themeService.unpackTemplate(p.template);
      this.profileForm.patchValue({
        userName: p.userName || '',
        title: p.title || '',
        email: p.email || '',
        about: p.about || '',
        template: theme || '1'
      });
      this.revokeIfBlob(this.profileImgPreviewUrl);
      this.profileImgPreviewUrl = this.getProfileImageUrl();
      this.selectedProfileImgFile = null;
      this.removeProfileImgRequested = false;
      this.selectedResumeFile = null;
      this.removeResumeRequested = false;
      this.revokeIfBlob(this.introVideoPreviewUrl);
      this.selectedIntroVideoFile = null;
      this.introVideoPreviewUrl = null;
      this.removeIntroVideoRequested = false;
    }
    this.modalAvatarFailed.set(false);
    this.showProfileModal.set(true);
  }

  onProfileFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      this.selectedProfileImgFile = file;
      this.revokeIfBlob(this.profileImgPreviewUrl);
      this.profileImgPreviewUrl = URL.createObjectURL(file);
      this.removeProfileImgRequested = false;
      this.modalAvatarFailed.set(false);
      this.profileImgFailed.set(false);
    }
  }

  removeProfileImage(): void {
    this.selectedProfileImgFile = null;
    this.revokeIfBlob(this.profileImgPreviewUrl);
    this.profileImgPreviewUrl = null;
    this.removeProfileImgRequested = true;
  }

  onResumeFileSelected(event: any): void {
    const file = event.target.files?.[0];
    if (!file) return;

    const allowedTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];
    const allowedExtensions = ['.pdf', '.doc', '.docx'];
    const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();

    if (!allowedTypes.includes(file.type) && !allowedExtensions.includes(extension)) {
      this.showToast('Resume must be PDF, DOC, or DOCX', 'error');
      event.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      this.showToast('Resume file must be 5MB or less', 'error');
      event.target.value = '';
      return;
    }

    this.selectedResumeFile = file;
    this.removeResumeRequested = false;
  }

  removeResume(): void {
    this.selectedResumeFile = null;
    this.removeResumeRequested = true;
  }

  onIntroVideoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    if (!this.isSupportedVideo(file)) {
      this.showToast('Intro video must be an MP4 or WebM video.', 'error');
      input.value = '';
      return;
    }

    if (file.size > 100 * 1024 * 1024) {
      this.showToast('Video file must be 100MB or less.', 'error');
      input.value = '';
      return;
    }

    this.selectedIntroVideoFile = file;
    this.revokeIfBlob(this.introVideoPreviewUrl);
    this.introVideoPreviewUrl = URL.createObjectURL(file);
    this.removeIntroVideoRequested = false;
  }

  removeIntroVideo(): void {
    this.selectedIntroVideoFile = null;
    this.revokeIfBlob(this.introVideoPreviewUrl);
    this.introVideoPreviewUrl = null;
    this.removeIntroVideoRequested = true;
  }

  getIntroVideoUrl(): string {
    const url = this.profile()?.introVideoUrl || '';
    return url.startsWith('/') ? `${this.portfolioService.apiHost}${url}` : url;
  }

  private isSupportedVideo(file: File): boolean {
    const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    return (extension === '.mp4' && file.type === 'video/mp4') ||
      (extension === '.webm' && file.type === 'video/webm');
  }

  getResumeUrl(): string {
    const resumeUrl = this.profile()?.resumeUrl || '';
    if (!resumeUrl) return '';
    return resumeUrl.startsWith('/') ? `${this.portfolioService.apiHost}${resumeUrl}` : resumeUrl;
  }

  handleSaveProfile(): void {
    if (this.profileForm.invalid) return;
    this.isSubmitting.set(true);

    let userName = this.profileForm.get('userName')?.value || '';
    userName = userName.trim();
    // Remove all spaces from username to make it clean & valid for route parsing
    userName = userName.replace(/\s+/g, '');

    const form = new FormData();
    form.append('UserName', userName);
    form.append('Title', this.profileForm.get('title')?.value || '');
    form.append('Email', this.profileForm.get('email')?.value || '');
    form.append('About', this.profileForm.get('about')?.value || '');

    // Pack current visibility
    const themeStr = this.profileForm.get('template')?.value || '1';
    const vis = this.themeService.visibility();
    const packed = this.themeService.packTemplate(themeStr, vis);
    form.append('Template', packed);
    form.append('RemoveImage', String(this.removeProfileImgRequested && !this.selectedProfileImgFile));
    form.append('RemoveResume', String(this.removeResumeRequested && !this.selectedResumeFile));
    form.append('RemoveIntroVideo', String(this.removeIntroVideoRequested && !this.selectedIntroVideoFile));

    if (this.selectedProfileImgFile) {
      form.append('ImageFile', this.selectedProfileImgFile);
    }

    if (this.selectedResumeFile) {
      form.append('ResumeFile', this.selectedResumeFile);
    }

    if (this.selectedIntroVideoFile) {
      form.append('IntroVideoFile', this.selectedIntroVideoFile);
    }

    this.portfolioService.updateUserProfile(form).subscribe({
      next: (res) => {
        this.profile.set(res);
        this.themeService.applyTheme(themeStr);
        this.removeProfileImgRequested = false;
        this.removeResumeRequested = false;
        this.selectedProfileImgFile = null;
        this.selectedResumeFile = null;
        this.removeIntroVideoRequested = false;
        this.selectedIntroVideoFile = null;
        this.revokeIfBlob(this.introVideoPreviewUrl);
        this.introVideoPreviewUrl = null;
        this.revokeIfBlob(this.profileImgPreviewUrl);
        this.profileImgPreviewUrl = res?.image ? (res.image.startsWith('/') ? `${this.portfolioService.apiHost}${res.image}` : res.image) : null;
        this.isSubmitting.set(false);
        this.showProfileModal.set(false);
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.showToast(this.tr('حدث خطأ أثناء تعديل الحساب: ', 'Something went wrong while updating the account: ') + (err.error?.message || this.tr('يرجى المحاولة مجدداً', 'Please try again')), 'error');
      }
    });
  }

  // Projects Add / Edit
  openAddProject(): void {
    this.projectForm.reset({ id: 0, name: '', description: '', link: '', techStack: '', githubLink: '', startDate: '', endDate: '', isOngoing: false });
    this.selectedProjectImgFile = null;
    this.revokeIfBlob(this.projectImgPreviewUrl);
    this.projectImgPreviewUrl = null;
    this.retainedProjectVideos = [];
    this.clearProjectVideoFiles();
    this.showProjectModal.set(true);
  }

  openEditProject(p: any): void {
    const isOngoing = !p.endDate;
    this.projectForm.patchValue({
      id: p.id,
      name: p.name || '',
      description: p.description || '',
      link: p.link || '',
      techStack: p.techStack || '',
      githubLink: p.githubLink || '',
      startDate: p.startDate ? p.startDate.substring(0, 10) : '',
      endDate: p.endDate ? p.endDate.substring(0, 10) : '',
      isOngoing: isOngoing
    });
    this.selectedProjectImgFile = null;
    this.revokeIfBlob(this.projectImgPreviewUrl);
    this.projectImgPreviewUrl = p.image ? this.getProjectImageUrl(p.image) : null;
    this.retainedProjectVideos = this.parseProjectVideoUrls(p.videos);
    this.clearProjectVideoFiles();
    this.showProjectModal.set(true);
  }

  openProjectDetails(p: any): void {
    this.selectedProject.set(p);
    this.showProjectDetailsModal.set(true);
  }

  onProjectFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      this.selectedProjectImgFile = file;
      this.revokeIfBlob(this.projectImgPreviewUrl);
      this.projectImgPreviewUrl = URL.createObjectURL(file);
    }
  }

  removeProjectImage(): void {
    this.selectedProjectImgFile = null;
    this.revokeIfBlob(this.projectImgPreviewUrl);
    this.projectImgPreviewUrl = null;
  }

  private parseProjectVideoUrls(videos: unknown): string[] {
    if (Array.isArray(videos)) {
      return videos.filter((url): url is string => typeof url === 'string' && !!url.trim());
    }
    return typeof videos === 'string'
      ? videos.split(',').map(url => url.trim()).filter(Boolean)
      : [];
  }

  private clearProjectVideoFiles(): void {
    this.selectedProjectVideoPreviews.forEach(url => this.revokeIfBlob(url));
    this.selectedProjectVideoFiles = [];
    this.selectedProjectVideoPreviews = [];
  }

  onProjectVideosSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    let rejected = false;

    for (const file of files) {
      if (!this.isSupportedVideo(file)) {
        rejected = true;
        continue;
      }
      if (file.size > 100 * 1024 * 1024) {
        rejected = true;
        continue;
      }
      if (this.retainedProjectVideos.length + this.selectedProjectVideoFiles.length >= 5) {
        rejected = true;
        break;
      }

      this.selectedProjectVideoFiles.push(file);
      this.selectedProjectVideoPreviews.push(URL.createObjectURL(file));
    }

    input.value = '';
    if (rejected) {
      this.showToast('Only MP4 or WebM videos up to 100MB each are supported (maximum 5 clips per project).', 'error');
    }
  }

  removeRetainedProjectVideo(url: string): void {
    this.retainedProjectVideos = this.retainedProjectVideos.filter(video => video !== url);
  }

  removeSelectedProjectVideo(index: number): void {
    this.revokeIfBlob(this.selectedProjectVideoPreviews[index]);
    this.selectedProjectVideoFiles.splice(index, 1);
    this.selectedProjectVideoPreviews.splice(index, 1);
  }

  getProjectVideoUrl(url: string): string {
    return url.startsWith('/') ? `${this.portfolioService.apiHost}${url}` : url;
  }

  handleSaveProject(): void {
    if (this.projectForm.invalid) return;
    if (this.retainedProjectVideos.length + this.selectedProjectVideoFiles.length > 5) {
      this.showToast('A project can contain up to 5 video clips.', 'error');
      return;
    }
    this.isSubmitting.set(true);

    const uid = this.authService.userId() || '';
    const id = this.projectForm.get('id')?.value || 0;
    const isOngoing = this.projectForm.get('isOngoing')?.value;

    const rawLink = this.projectForm.get('link')?.value || '';
    const rawGithubLink = this.projectForm.get('githubLink')?.value || '';

    const formattedLink = this.formatGeneralUrl(rawLink);
    const formattedGithubLink = this.formatGeneralUrl(rawGithubLink);

    const form = new FormData();
    form.append('name', this.projectForm.get('name')?.value || '');
    form.append('description', this.projectForm.get('description')?.value || '');
    form.append('link', formattedLink);
    form.append('techStack', this.projectForm.get('techStack')?.value || '');
    form.append('githubLink', formattedGithubLink);
    form.append('startDate', this.projectForm.get('startDate')?.value || '');
    
    if (!isOngoing) {
      form.append('endDate', this.projectForm.get('endDate')?.value || '');
    }
    
    form.append('userId', uid);
    form.append('videos', this.retainedProjectVideos.join(','));
    form.append('videosSpecified', 'true');
    this.selectedProjectVideoFiles.forEach(file => form.append('VideoFiles', file));

    if (id > 0) {
      form.append('id', id.toString());
      if (this.selectedProjectImgFile) {
        form.append('imageFile', this.selectedProjectImgFile);
      }
      this.portfolioService.updateProject(id, form).subscribe({
        next: () => {
          this.loadProjects();
          this.isSubmitting.set(false);
          this.clearProjectVideoFiles();
          this.showProjectModal.set(false);
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.showToast(err?.error?.message || 'Could not save project videos. Please try again.', 'error');
        }
      });
    } else {
      if (this.selectedProjectImgFile) {
        form.append('image', this.selectedProjectImgFile);
      }
      this.portfolioService.createProject(form).subscribe({
        next: () => {
          this.loadProjects();
          this.isSubmitting.set(false);
          this.clearProjectVideoFiles();
          this.showProjectModal.set(false);
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.showToast(err?.error?.message || 'Could not save project videos. Please try again.', 'error');
        }
      });
    }
  }

  // Skills
  readonly skillSearchQuery = signal<string>('');

  openAddSkill(): void {
    this.skillForm.reset({ id: 0, name: '', level: 85 });
    this.skillSearchQuery.set('');
    this.showSkillModal.set(true);
  }

  openEditSkill(s: any): void {
    this.skillForm.patchValue({
      id: s.id,
      name: s.name || '',
      level: s.level > 0 ? s.level : 85
    });
    this.skillSearchQuery.set(s.name || '');
    this.showSkillModal.set(true);
  }

  onSkillSelected(skill: any): void {
    this.skillForm.patchValue({ name: skill.name });
  }

  onCustomSkillName(name: string): void {
    this.skillForm.patchValue({ name });
  }

  getSkillIcon(name: string): string {
    return getSkillIconBySuggestion(name);
  }

  /** FontAwesome class for each reorderable public-section row. */
  sectionIconClass(sec: string): string {
    switch (sec) {
      case 'hero': return 'fas fa-user';
      case 'about': return 'fas fa-pen-to-square';
      case 'skills': return 'fas fa-bolt';
      case 'experience': return 'fas fa-graduation-cap';
      case 'projects': return 'fas fa-layer-group';
      default: return 'fas fa-envelope';
    }
  }

  getSectionLabel(sec: string): string {
    switch (sec) {
      case 'hero': return 'Hero & Intro';
      case 'about': return 'About Me';
      case 'skills': return 'Skills & Tech';
      case 'experience': return 'Experience & Education';
      case 'projects': return 'Featured Projects';
      case 'contact': return 'Contact & Links';
      default: return sec;
    }
  }

  getSectionDescription(sec: string): string {
    switch (sec) {
      case 'hero': return 'Headline, profile image, bio overview & direct actions';
      case 'about': return 'Detailed personal summary, stats & professional background';
      case 'skills': return 'Core technical competencies, tools & proficiency tags';
      case 'experience': return 'Career timeline, achievements & academic degrees';
      case 'projects': return 'Showcase cards of your best works & repositories';
      case 'contact': return 'Get-in-touch form, direct email & social network links';
      default: return '';
    }
  }

  isSectionVisible(sec: string): boolean {
    if (sec === 'about') return true;
    const vis = this.themeService.visibility();
    return sec === 'hero' ? !!vis.hero : !!vis[sec];
  }

  handleSaveSkill(): void {
    if (this.skillForm.invalid) return;
    this.isSubmitting.set(true);

    const uid = this.authService.userId() || '';
    const id = this.skillForm.get('id')?.value || 0;
    const name = this.skillForm.get('name')?.value || '';

    const payload = { id, name, level: this.skillForm.get('level')?.value ?? 85, userId: uid };

    if (id > 0) {
      this.portfolioService.updateSkill(id, payload).subscribe({
        next: () => {
          this.loadSkills();
          this.isSubmitting.set(false);
          this.showSkillModal.set(false);
        },
        error: () => this.isSubmitting.set(false)
      });
    } else {
      this.portfolioService.createSkill(payload).subscribe({
        next: () => {
          this.loadSkills();
          this.isSubmitting.set(false);
          this.showSkillModal.set(false);
        },
        error: () => this.isSubmitting.set(false)
      });
    }
  }

  // Experiences
  openAddExperience(): void {
    this.experienceForm.reset({ id: 0, title: '', company: '', startDate: '', endDate: '', description: '', isCurrentRole: false });
    this.experienceForm.get('endDate')?.enable();
    this.selectedCertImgFile = null;
    this.revokeIfBlob(this.certImgPreviewUrl);
    this.certImgPreviewUrl = null;
    this.currentCertUrl = '';
    this.showExperienceModal.set(true);
  }

  openEditExperience(e: any): void {
    let descText = e.description || '';
    let certUrl = '';
    const match = descText.match(/\[CERTIFICATE:(.+?)\]/);
    if (match) {
      certUrl = match[1];
      descText = descText.replace(match[0], '').trim();
    }

    const isCurrent = !e.endDate || e.endDate === 'Present';
    
    // Enable or disable before patching value to avoid status/validation discrepancy
    const endDateControl = this.experienceForm.get('endDate');
    if (isCurrent) {
      endDateControl?.disable();
    } else {
      endDateControl?.enable();
    }

    this.experienceForm.patchValue({
      id: e.id,
      title: e.title || '',
      company: e.company || '',
      startDate: e.startDate ? e.startDate.substring(0, 7) : '',
      endDate: isCurrent ? '' : (e.endDate ? e.endDate.substring(0, 7) : ''),
      description: descText,
      isCurrentRole: isCurrent
    });

    this.selectedCertImgFile = null;
    this.currentCertUrl = certUrl;
    this.revokeIfBlob(this.certImgPreviewUrl);
    this.certImgPreviewUrl = certUrl ? (certUrl.startsWith('/') ? `${this.portfolioService.apiHost}${certUrl}` : certUrl) : null;
    this.showExperienceModal.set(true);
  }

  onCertFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      this.selectedCertImgFile = file;
      this.revokeIfBlob(this.certImgPreviewUrl);
      this.certImgPreviewUrl = URL.createObjectURL(file);
    }
  }

  isCurrentRole(): boolean {
    return this.experienceForm.get('isCurrentRole')?.value || false;
  }

  toggleCurrentRole(event: any): void {
    const isChecked = event.target.checked;
    this.experienceForm.patchValue({ isCurrentRole: isChecked });
    const endDateControl = this.experienceForm.get('endDate');
    if (isChecked) {
      endDateControl?.setValue('');
      endDateControl?.disable();
    } else {
      endDateControl?.enable();
    }
  }

  isGeneratingAiExp = signal(false);

  removeCertificate(): void {
    this.selectedCertImgFile = null;
    this.currentCertUrl = '';
    this.revokeIfBlob(this.certImgPreviewUrl);
    this.certImgPreviewUrl = null;
  }

  suggestExperienceWithAi(): void {
    const title = this.experienceForm.get('title')?.value?.trim();
    const company = this.experienceForm.get('company')?.value?.trim();

    if (!title) {
      this.showToast(this.tr('يرجى كتابة المسمى الوظيفي أولاً ليتمكن الذكاء الاصطناعي من اقتراح المهام والمسؤوليات.', 'Add the job title first, so the AI can suggest duties and responsibilities.'), 'error');
      return;
    }

    this.isGeneratingAiExp.set(true);
    this.portfolioService.suggestExperience(title, company).subscribe({
      next: (res) => {
        this.isGeneratingAiExp.set(false);
        if (res && res.description) {
          const currentDesc = this.experienceForm.get('description')?.value?.trim();
          if (currentDesc) {
            this.experienceForm.patchValue({ description: currentDesc + '\n' + res.description });
          } else {
            this.experienceForm.patchValue({ description: res.description });
          }
          this.showToast(this.tr('تم توليد واقتراح المهام والإنجازات بنجاح بالذكاء الاصطناعي!', 'Duties and achievements were suggested by AI.'), 'success');
        }
      },
      error: () => {
        this.isGeneratingAiExp.set(false);
        this.showToast(this.tr('تعذر توليد المهام بالذكاء الاصطناعي حالياً.', 'Could not generate the duties with AI right now.'), 'error');
      }
    });
  }

  handleSaveExperience(): void {
    if (this.experienceForm.invalid) return;
    this.isSubmitting.set(true);

    const uid = this.authService.userId() || '';
    const id = this.experienceForm.get('id')?.value || 0;
    let desc = this.experienceForm.get('description')?.value || '';

    // Handle Certificate File Upload First if Selected
    if (this.selectedCertImgFile) {
      const form = new FormData();
      form.append('file', this.selectedCertImgFile);
      this.portfolioService.uploadAttachment(form).subscribe({
        next: (uploadRes) => {
          if (uploadRes && uploadRes.url) {
            desc = desc + ` [CERTIFICATE:${uploadRes.url}]`;
          }
          this.submitExperience(id, uid, desc);
        },
        error: (err) => {
          this.isSubmitting.set(false);
          console.error('Certificate upload error:', err);
          const errorMsg = err?.error?.message || err?.message || 'Unknown error';
          this.showToast(this.tr(`فشل رفع شهادة الخبرة. Error: ${errorMsg}`, `Could not upload the experience certificate. Error: ${errorMsg}`), 'error');
        }
      });
    } else {
      if (this.currentCertUrl) {
        desc = desc + ` [CERTIFICATE:${this.currentCertUrl}]`;
      }
      this.submitExperience(id, uid, desc);
    }
  }

  private submitExperience(id: number, uid: string, description: string): void {
    const isCurrentRole = this.experienceForm.get('isCurrentRole')?.value || false;
    let startDate = this.experienceForm.get('startDate')?.value || '';
    let endDate = isCurrentRole ? null : (this.experienceForm.get('endDate')?.value || '');

    // Convert YYYY-MM to YYYY-MM-DD for backend DateOnly parsing
    if (startDate && startDate.length === 7) {
      startDate = `${startDate}-01`;
    }
    if (endDate && endDate.length === 7) {
      endDate = `${endDate}-01`;
    }

    const payload = {
      id,
      title: this.experienceForm.get('title')?.value || '',
      company: this.experienceForm.get('company')?.value || '',
      startDate: startDate,
      endDate: endDate,
      description,
      userId: uid
    };

    if (id > 0) {
      this.portfolioService.updateExperience(id, payload).subscribe({
        next: () => {
          this.loadExperiences();
          this.isSubmitting.set(false);
          this.showExperienceModal.set(false);
        },
        error: () => this.isSubmitting.set(false)
      });
    } else {
      this.portfolioService.createExperience(payload).subscribe({
        next: () => {
          this.loadExperiences();
          this.isSubmitting.set(false);
          this.showExperienceModal.set(false);
        },
        error: () => this.isSubmitting.set(false)
      });
    }
  }

  getExpCertState(desc: string): boolean {
    return !!(desc && desc.includes('[CERTIFICATE:'));
  }

  getCleanExpDesc(desc: string): string {
    if (!desc) return '';
    return desc.replace(/\[CERTIFICATE:(.+?)\]/, '').trim();
  }

  getExpCertUrl(desc: string): string {
    if (!desc) return '';
    const match = desc.match(/\[CERTIFICATE:(.+?)\]/);
    if (!match) return '';
    const url = match[1];
    return url.startsWith('/') ? `${this.portfolioService.apiHost}${url}` : url;
  }

  openCertViewerModal(url: string): void {
    this.activeCertViewerUrl.set(url);
    if (url.toLowerCase().endsWith('.pdf')) {
      const pdfUrl = url.includes('#') ? url : `${url}#view=FitH`;
      this.safeCertPdfUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(pdfUrl));
    } else {
      this.safeCertPdfUrl.set(null);
    }
    this.showCertViewerModal.set(true);
  }

  closeCertViewerModal(): void {
    this.showCertViewerModal.set(false);
    this.activeCertViewerUrl.set('');
    this.safeCertPdfUrl.set(null);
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

  // Contacts
  openAddContact(): void {
    this.contactForm.reset({ id: 0, email: '', github: '', linkedin: '', facebook: '', instagram: '', tiktok: '' });
    this.showContactModal.set(true);
  }

  openEditContact(c: any): void {
    this.contactForm.patchValue({
      id: c.id,
      email: c.email || '',
      github: c.github || '',
      linkedin: c.linkedin || '',
      facebook: c.facebook || '',
      instagram: c.instagram || '',
      tiktok: c.tikTok || ''
    });
    this.showContactModal.set(true);
  }

  openConnectModal(platform?: string): void {
    if (this.contacts().length > 0) {
      this.openEditContact(this.contacts()[0]);
    } else {
      this.openAddContact();
    }
  }

  disconnectSocialLink(c: any, platform: string): void {
    if (!c || !c.id) return;
    const payload = {
      id: c.id,
      email: c.email,
      github: platform === 'github' ? null : (c.github || null),
      linkedin: platform === 'linkedin' ? null : (c.linkedin || null),
      facebook: platform === 'facebook' ? null : (c.facebook || null),
      instagram: platform === 'instagram' ? null : (c.instagram || null),
      tikTok: platform === 'tiktok' ? null : (c.tikTok || null),
      userId: this.authService.userId() || ''
    };
    this.portfolioService.updateContact(c.id, payload).subscribe({
      next: () => {
        this.loadContacts();
        this.showToast(`${platform.charAt(0).toUpperCase() + platform.slice(1)} disconnected`, 'success');
      },
      error: () => this.showToast('Failed to update contact link', 'error')
    });
  }

  handleSaveContact(): void {
    if (this.contactForm.invalid) return;
    this.isSubmitting.set(true);

    const uid = this.authService.userId() || '';
    const id = this.contactForm.get('id')?.value || 0;

    const githubRaw = this.contactForm.get('github')?.value || '';
    const linkedinRaw = this.contactForm.get('linkedin')?.value || '';
    const facebookRaw = this.contactForm.get('facebook')?.value || '';
    const instagramRaw = this.contactForm.get('instagram')?.value || '';
    const tiktokRaw = this.contactForm.get('tiktok')?.value || '';

    const payload = {
      id,
      email: this.contactForm.get('email')?.value || '',
      github: this.formatSocialLink(githubRaw, 'github') || null,
      linkedin: this.formatSocialLink(linkedinRaw, 'linkedin') || null,
      facebook: this.formatSocialLink(facebookRaw, 'facebook') || null,
      instagram: this.formatSocialLink(instagramRaw, 'instagram') || null,
      tikTok: this.formatSocialLink(tiktokRaw, 'tiktok') || null,
      userId: uid
    };

    if (id > 0) {
      this.portfolioService.updateContact(id, payload).subscribe({
        next: () => {
          this.loadContacts();
          this.isSubmitting.set(false);
          this.showContactModal.set(false);
        },
        error: () => this.isSubmitting.set(false)
      });
    } else {
      this.portfolioService.createContact(payload).subscribe({
        next: () => {
          this.loadContacts();
          this.isSubmitting.set(false);
          this.showContactModal.set(false);
        },
        error: () => this.isSubmitting.set(false)
      });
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

  getCleanHandle(value: string): string {
    if (!value) return '';
    let val = value.trim();
    if (val.startsWith('http://') || val.startsWith('https://')) {
      try {
        const url = new URL(val);
        let path = url.pathname.replace(/^\/|\/$/g, '');
        if (url.hostname.includes('linkedin.com')) {
          path = path.replace(/^in\//, '');
        }
        if (url.hostname.includes('tiktok.com')) {
          path = path.replace(/^@/, '');
        }
        return path || url.hostname;
      } catch {
        return val;
      }
    }
    if (val.includes('@')) {
      return val.split('@')[0];
    }
    return val;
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

  // Appearance Section
  saveVisibility(vis: any): void {
    const p = this.profile();
    if (!p) return;
    const themeStr = this.themeService.currentTheme();
    const packed = this.themeService.packTemplate(themeStr, vis);

    const form = new FormData();
    form.append('UserName', p.userName || '');
    form.append('Title', p.title || '');
    form.append('About', p.about || '');
    form.append('Template', packed);

    this.portfolioService.updateUserProfile(form).subscribe({
      next: (res) => {
        this.profile.set(res);
      },
      error: (err) => {
        this.showToast(err?.error?.message || 'Could not save appearance settings. Please try again.', 'error');
      }
    });
  }

  decodeCss(encoded: string): string {
    if (!encoded) return '';
    try {
      return decodeURIComponent(escape(atob(encoded)));
    } catch {
      return encoded;
    }
  }

  encodeCss(raw: string): string {
    if (!raw) return '';
    try {
      return btoa(unescape(encodeURIComponent(raw)));
    } catch {
      return raw;
    }
  }

  selectThemeCard(num: string): void {
    this.themeService.applyTheme(num);
    const vis = this.themeService.visibility();
    this.saveVisibility(vis);

    // Scope the selected persona theme to the preview portfolio itself.
    try {
      const iframe = this.previewIframe?.nativeElement;
      if (iframe) {
        const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
        if (iframeDoc && iframeDoc.body) {
          const themeName = this.themeService.getThemeName(num);
          iframeDoc.body.removeAttribute('data-theme');
          iframeDoc.querySelector('.portfolio-container')?.setAttribute('data-theme', themeName);
        }
      }
    } catch (e) {
      console.warn('Could not inject theme into iframe:', e);
    }
  }

  toggleSectionVisibility(section: string): void {
    const currentVis = this.themeService.visibility();
    const newVis = { ...currentVis, [section]: !currentVis[section] };
    this.themeService.applyVisibility(newVis);
    this.saveVisibility(newVis);
  }

  updateCustomOption(key: string, value: any): void {
    const currentVis = this.themeService.visibility();
    const newVis = { ...currentVis, [key]: value };
    this.themeService.applyVisibility(newVis);
    this.saveVisibility(newVis);
  }

  applyPreset(presetName: string): void {
    const currentVis = this.themeService.visibility();
    let newVis = { ...currentVis };
    
    if (presetName === 'nebula') {
      newVis = {
        ...newVis,
        hero_layout: 'left',
        hero_size: 'regular',
        hero_show_badges: true,
        hero_show_glows: true,
        about_style: 'grid',
        about_tilt: true,
        experience_style: 'alternating',
        experience_show_certs: true,
        skills_style: 'glowing',
        skills_size: 'md',
        projects_cols: 'col-3',
        projects_hover_zoom: true,
        contact_layout: 'wide',
        contact_icons_style: 'glow'
      };
      this.themeService.applyTheme('1');
    } else if (presetName === 'minimal') {
      newVis = {
        ...newVis,
        hero_layout: 'center',
        hero_size: 'regular',
        hero_show_badges: false,
        hero_show_glows: false,
        about_style: 'stack',
        about_tilt: false,
        experience_style: 'left',
        experience_show_certs: true,
        skills_style: 'minimal',
        skills_size: 'sm',
        projects_cols: 'col-2',
        projects_hover_zoom: false,
        contact_layout: 'compact',
        contact_icons_style: 'text'
      };
      this.themeService.applyTheme('3');
    } else if (presetName === 'cyberpunk') {
      newVis = {
        ...newVis,
        hero_layout: 'left',
        hero_size: 'large',
        hero_show_badges: true,
        hero_show_glows: true,
        about_style: 'grid',
        about_tilt: true,
        experience_style: 'alternating',
        experience_show_certs: true,
        skills_style: 'glowing',
        skills_size: 'lg',
        projects_cols: 'row',
        projects_hover_zoom: true,
        contact_layout: 'wide',
        contact_icons_style: 'glow'
      };
      this.themeService.applyTheme('5');
    }
    
    this.themeService.applyVisibility(newVis);
    this.saveVisibility(newVis);
    this.showToast('Applied preset styling successfully!', 'success');
  }

  moveSection(section: string, direction: number): void {
    const currentVis = this.themeService.visibility();
    const currentOrder = [...currentVis.sectionOrder];
    const currentIndex = currentOrder.indexOf(section);
    
    if (currentIndex === -1) return;
    
    const newIndex = currentIndex + direction;
    if (newIndex < 0 || newIndex >= currentOrder.length) return;
    
    // Swap sections
    [currentOrder[currentIndex], currentOrder[newIndex]] = [currentOrder[newIndex], currentOrder[currentIndex]];
    
    const newVis = { ...currentVis, sectionOrder: currentOrder };
    this.themeService.applyVisibility(newVis);
    this.saveVisibility(newVis);
  }

  onSectionDrop(event: CdkDragDrop<string[]>): void {
    const currentVis = this.themeService.visibility();
    const currentOrder = [...currentVis.sectionOrder];
    
    moveItemInArray(currentOrder, event.previousIndex, event.currentIndex);
    
    const newVis = { ...currentVis, sectionOrder: currentOrder };
    this.themeService.applyVisibility(newVis);
    this.saveVisibility(newVis);
    this.showToast('Section order updated!', 'success');
  }

  reloadPreviewIframe(): void {
    try {
      const iframe = this.previewIframe?.nativeElement;
      if (iframe) {
        const currentSrc = iframe.src;
        iframe.src = '';
        setTimeout(() => {
          iframe.src = currentSrc;
        }, 50);
      }
    } catch (e) {
      console.warn('Failed to reload preview iframe:', e);
    }
  }

  saveAppearance(): void {
    const p = this.profile();
    if (!p) return;
    this.isSubmitting.set(true);

    const themeStr = this.themeService.currentTheme();
    const vis = this.themeService.visibility();
    const packed = this.themeService.packTemplate(themeStr, vis);

    const form = new FormData();
    form.append('UserName', p.userName || '');
    form.append('Title', p.title || '');
    form.append('About', p.about || '');
    form.append('Template', packed);

    this.portfolioService.updateUserProfile(form).subscribe({
      next: (res) => {
        this.profile.set(res);
        this.isSubmitting.set(false);
        this.reloadPreviewIframe(); // Reload live preview to fully sync layout & visibility settings
        this.showToast('Portfolio appearance saved.', 'success');
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.showToast(err?.error?.message || 'Could not save portfolio appearance. Please try again.', 'error');
      }
    });
  }

  toggleVisibility(section: string): void {
    const vis = { ...this.themeService.visibility() };
    vis[section] = !vis[section];
    this.themeService.applyVisibility(vis);
    this.saveVisibility(vis);
  }

  // Deletions
  confirmDelete(type: string, id: number): void {
    this.pendingDelete = { type, id };
    this.showDeleteModal.set(true);
  }

  executeDelete(): void {
    if (!this.pendingDelete) return;
    const { type, id } = this.pendingDelete;

    let obs;
    if (type === 'project') obs = this.portfolioService.deleteProject(id);
    else if (type === 'skill') obs = this.portfolioService.deleteSkill(id);
    else if (type === 'experience') obs = this.portfolioService.deleteExperience(id);
    else if (type === 'contact') obs = this.portfolioService.deleteContact(id);

    if (obs) {
      obs.subscribe({
        next: () => {
          this.showDeleteModal.set(false);
          this.pendingDelete = null;
          if (type === 'project') this.loadProjects();
          else if (type === 'skill') this.loadSkills();
          else if (type === 'experience') this.loadExperiences();
          else if (type === 'contact') this.loadContacts();
        },
        error: () => {
          this.showDeleteModal.set(false);
          this.pendingDelete = null;
          this.showToast(this.tr('فشلت عملية الحذف.', 'Delete failed.'), 'error');
        }
      });
    }
  }

  formatDateString(dateString: string): string {
    if (!dateString || dateString.toLowerCase() === 'present') {
      return 'Present';
    }
    let cleanDateString = dateString;
    if (/^\d{4}-\d{2}$/.test(dateString)) {
      cleanDateString = `${dateString}-01`;
    }
    const date = new Date(cleanDateString);
    if (isNaN(date.getTime())) {
      return dateString;
    }
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short' });
  }

  getExperienceDateRange(exp: any): string {
    const start = this.formatDateString(exp.startDate);
    const end = exp.endDate ? this.formatDateString(exp.endDate) : 'Present';
    if (start === end) return start;
    return `${start} - ${end}`;
  }

  // ══════════════════════════════════════════
  // AI Access Tokens Methods
  // ══════════════════════════════════════════

  loadAiTokens(): void {
    this.loadingAiTokens.set(true);
    this.aiTokenService.listTokens().subscribe({
      next: (tokens) => {
        this.aiTokens.set(tokens || []);
        this.loadingAiTokens.set(false);
      },
      error: (err) => {
        this.loadingAiTokens.set(false);
        console.error('Failed to load AI tokens:', err);
        this.showToast(this.tr('تعذر تحميل مفاتيح الذكاء الاصطناعي', 'Could not load the AI keys'), 'error');
      }
    });
  }

  openCreateAiTokenModal(): void {
    this.aiTokenForm.reset({
      name: 'AI Assistant (ChatGPT / Claude)',
      expirationDays: 90
    });
    this.showAiTokenModal.set(true);
  }

  closeCreateAiTokenModal(): void {
    this.showAiTokenModal.set(false);
  }

  closeGeneratedTokenModal(): void {
    this.showGeneratedTokenModal.set(false);
    this.generatedAiToken.set(null);
  }

  setPresetTokenName(presetName: string): void {
    this.aiTokenForm.patchValue({ name: presetName });
  }

  quickGenerateAiToken(): void {
    if (this.generatingAiToken()) return;
    this.generatingAiToken.set(true);

    this.aiTokenService.generateToken({
      name: 'AI Assistant (ChatGPT / Claude)',
      expiresInDays: 90
    }).subscribe({
      next: (res) => {
        this.generatedAiToken.set(res);
        this.generatingAiToken.set(false);
        this.loadAiTokens();
        this.showToast(this.tr('تم إنشاء مفتاح الربط والبرومبت بنجاح!', 'Connection key and prompt created.'), 'success');
      },
      error: (err) => {
        this.generatingAiToken.set(false);
        console.error('Failed to generate AI token:', err);
        this.showToast(err?.error?.message || this.tr('فشل توليد المفتاح. يرجى المحاولة لاحقاً', 'Could not generate the key. Please try again later.'), 'error');
      }
    });
  }

  generateAiToken(): void {
    if (this.aiTokenForm.invalid || this.generatingAiToken()) {
      return;
    }
    this.generatingAiToken.set(true);
    const formVal = this.aiTokenForm.value;
    const name = formVal.name?.trim() || 'AI Assistant';
    const expirationDays = Number(formVal.expirationDays) || 90;

    this.aiTokenService.generateToken({ name, expiresInDays: expirationDays }).subscribe({
      next: (res) => {
        this.generatedAiToken.set(res);
        this.generatingAiToken.set(false);
        this.showAiTokenModal.set(false);
        this.showGeneratedTokenModal.set(true);
        this.loadAiTokens();
        this.showToast(this.tr('تم توليد مفتاح وصول الذكاء الاصطناعي بنجاح!', 'AI access token generated.'), 'success');
      },
      error: (err) => {
        this.generatingAiToken.set(false);
        console.error('Failed to generate AI token:', err);
        this.showToast(err?.error?.message || this.tr('فشل توليد المفتاح. يرجى المحاولة لاحقاً', 'Could not generate the key. Please try again later.'), 'error');
      }
    });
  }

  deleteAiToken(id: string): void {
    this.aiTokenService.deleteToken(id).subscribe({
      next: () => {
        this.aiTokens.update(list => list.filter(t => t.id !== id));
        if (this.generatedAiToken()?.id === id) {
          this.generatedAiToken.set(null);
        }
        this.showToast(this.tr('تم إلغاء وحذف مفتاح الذكاء الاصطناعي بنجاح', 'AI key revoked and deleted.'), 'success');
      },
      error: (err) => {
        console.error('Failed to delete AI token:', err);
        this.showToast(this.tr('فشل حذف المفتاح', 'Could not delete the key'), 'error');
      }
    });
  }

  copyAiToken(token: string): void {
    if (!token) return;
    this.copyText(token).then((copied) => {
      if (copied) {
        this.copiedAiToken.set(true);
        this.showToast(this.tr('تم نسخ مفتاح API للحافظة بنجاح', 'API key copied to the clipboard'), 'success');
        setTimeout(() => this.copiedAiToken.set(false), 2500);
      } else {
        this.showToast(this.tr('فشل نسخ المفتاح', 'Could not copy the key'), 'error');
      }
    });
  }

  copyAiPrompt(promptText: string): void {
    if (!promptText) return;
    this.copyText(promptText).then((copied) => {
      if (copied) {
        this.copiedAiPrompt.set(true);
        this.showToast(this.tr('تم نسخ برومبت الذكاء الاصطناعي (AI Prompt) كاملاً!', 'AI prompt copied in full.'), 'success');
        setTimeout(() => this.copiedAiPrompt.set(false), 2500);
      } else {
        this.showToast(this.tr('فشل نسخ البرومبت', 'Could not copy the prompt'), 'error');
      }
    });
  }
}
