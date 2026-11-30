import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DOCUMENT } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { PortfolioService } from '../../core/services/portfolio.service';
import { ThemeService } from '../../core/services/theme.service';

@Component({
  selector: 'app-project-details',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './project-details.component.html',
  styles: [`
    :host {
      --bg-primary: var(--bg);
      --bg-secondary: var(--surface);
      --bg-tertiary: var(--surface2);
      --accent-purple: var(--accent);
      --accent-purple-light: var(--accent2);
      --accent-blue: var(--accent2);
      --accent-cyan: var(--accent3);
      --text-primary: var(--text);
      --text-secondary: var(--text-dim);
      --text-muted: var(--muted);
      --glass-bg: color-mix(in srgb, var(--surface) 75%, transparent);
      --glass-border: color-mix(in srgb, var(--border) 75%, rgba(255,255,255,0.12));
      --gradient-primary: linear-gradient(135deg, var(--accent) 0%, var(--accent2) 55%, var(--accent3) 100%);
      --border-radius: 20px;
      --transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
    }

    :host ::ng-deep * {
      box-sizing: border-box;
    }

    .project-details {
      padding: 6.5rem 1.5rem 4rem;
      min-height: 100vh;
      background: radial-gradient(circle at 50% 0%, rgba(var(--accent-rgb), 0.12) 0%, transparent 65%),
                  radial-gradient(circle at 10% 40%, rgba(var(--accent2-rgb), 0.06) 0%, transparent 50%),
                  var(--bg-primary);
    }

    .container {
      max-width: 1240px;
      margin: 0 auto;
    }

    .project-content {
      display: flex;
      flex-direction: column;
      gap: 24px;
    }

    /* Top Navigation Bar */
    .top-nav-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      margin-bottom: 0.5rem;
    }

    .back-btn {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 10px 22px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 50px;
      color: var(--text-primary);
      text-decoration: none;
      font-weight: 600;
      font-size: 0.92rem;
      transition: var(--transition);
      cursor: pointer;
      backdrop-filter: blur(10px);
      width: fit-content;
      align-self: flex-start;

      &:hover {
        background: rgba(255, 255, 255, 0.1);
        border-color: rgba(var(--accent-rgb), 0.4);
        transform: translateX(-4px);
        color: #fff;
      }
    }

    [dir="rtl"] .back-btn:hover {
      transform: translateX(4px);
    }

    .status-indicator-pill {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 6px 16px;
      border-radius: 50px;
      background: rgba(16, 185, 129, 0.12);
      border: 1px solid rgba(16, 185, 129, 0.3);
      color: #34d399;
      font-size: 0.8rem;
      font-weight: 700;
      backdrop-filter: blur(10px);
    }

    .live-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #10b981;
      box-shadow: 0 0 10px #10b981;
      animation: pulse 2s infinite;
    }

    @keyframes pulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.5; transform: scale(0.85); }
    }

    /* Hero Section */
    .project-hero {
      display: grid;
      grid-template-columns: 1fr 1.35fr;
      gap: 36px;
      align-items: start;
    }

    @media (max-width: 1024px) {
      .project-hero {
        grid-template-columns: 1fr;
      }
    }

    /* Info Column */
    .project-info-section {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .project-title {
      font-size: 2.25rem;
      font-weight: 900;
      line-height: 1.25;
      margin: 0;
      color: #ffffff;
      background: linear-gradient(135deg, #ffffff 30%, var(--accent2) 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      letter-spacing: -0.02em;
    }

    .project-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }

    .meta-badge {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 6px 14px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 50px;
      font-size: 0.82rem;
      font-weight: 600;
      color: var(--text-secondary);
      backdrop-filter: blur(8px);

      i {
        color: var(--accent2);
        font-size: 0.85rem;
      }
    }

    .project-description-box {
      background: linear-gradient(180deg, rgba(16, 24, 40, 0.75) 0%, rgba(10, 16, 30, 0.9) 100%);
      border: 1px solid var(--glass-border);
      border-radius: 18px;
      padding: 24px;
      backdrop-filter: blur(16px);
      box-shadow: 0 8px 30px rgba(0, 0, 0, 0.3);

      p {
        color: rgba(226, 232, 240, 0.88);
        font-size: 1rem;
        line-height: 1.8;
        margin: 0;
        white-space: pre-line;
      }
    }

    .section-title {
      font-size: 1.15rem;
      font-weight: 800;
      color: #fff;
      margin-bottom: 14px;
      display: flex;
      align-items: center;
      gap: 10px;

      i {
        color: var(--accent2);
      }
    }

    /* Action Buttons */
    .project-actions {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
      margin-top: 4px;
    }

    .action-btn-primary {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      padding: 13px 26px;
      background: linear-gradient(135deg, var(--accent) 0%, var(--accent2) 100%);
      border: none;
      border-radius: 12px;
      color: #ffffff;
      font-weight: 700;
      font-size: 0.95rem;
      text-decoration: none;
      cursor: pointer;
      transition: var(--transition);
      box-shadow: 0 8px 25px -5px rgba(var(--accent-rgb), 0.45);
      flex: 1;
      min-width: 170px;

      &:hover {
        transform: translateY(-3px);
        box-shadow: 0 12px 30px -4px rgba(var(--accent-rgb), 0.6);
        color: #fff;
      }
    }

    .action-btn-secondary {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      padding: 13px 26px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.15);
      border-radius: 12px;
      color: var(--text-primary);
      font-weight: 700;
      font-size: 0.95rem;
      text-decoration: none;
      cursor: pointer;
      transition: var(--transition);
      flex: 1;
      min-width: 170px;

      &:hover {
        background: rgba(255, 255, 255, 0.1);
        border-color: rgba(255, 255, 255, 0.3);
        transform: translateY(-3px);
        color: #fff;
      }
    }

    /* Gallery Section - Browser Window Mockup */
    .project-gallery-section {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .window-mockup {
      background: #080f1d;
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 18px;
      overflow: hidden;
      box-shadow: 0 20px 50px -15px rgba(0, 0, 0, 0.7),
                  0 0 35px -5px rgba(var(--accent-rgb), 0.15);
    }

    .window-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 18px;
      background: #0d1627;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }

    .window-dots {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .w-dot {
      width: 11px;
      height: 11px;
      border-radius: 50%;
    }

    .dot-red { background: #ff5f56; }
    .dot-yellow { background: #ffbd2e; }
    .dot-green { background: #27c93f; }

    .window-url-bar {
      display: flex;
      align-items: center;
      gap: 8px;
      background: rgba(0, 0, 0, 0.35);
      padding: 4px 16px;
      border-radius: 20px;
      border: 1px solid rgba(255, 255, 255, 0.06);
      font-size: 0.78rem;
      color: rgba(226, 232, 240, 0.7);

      i { font-size: 0.7rem; color: #10b981; }
    }

    .image-counter {
      font-size: 0.78rem;
      font-weight: 700;
      color: var(--accent2);
      background: rgba(var(--accent-rgb), 0.12);
      border: 1px solid rgba(var(--accent-rgb), 0.25);
      padding: 3px 10px;
      border-radius: 50px;
    }

    .gallery-viewport {
      position: relative;
      width: 100%;
      aspect-ratio: 16 / 10;
      max-height: 480px;
      background: #060b15;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .gallery-viewport.placeholder {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 16px;
      color: rgba(255, 255, 255, 0.3);
      min-height: 360px;

      i { font-size: 4rem; }
      span { font-size: 1rem; font-weight: 600; }
    }

    .main-image {
      width: 100%;
      height: 100%;
      object-fit: contain;
      background: #060b15;
      transition: transform 0.4s ease;
    }

    /* Gallery Navigation Buttons */
    .gallery-nav {
      position: absolute;
      top: 50%;
      transform: translateY(-50%);
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: rgba(15, 23, 42, 0.75);
      backdrop-filter: blur(12px);
      border: 1px solid rgba(255, 255, 255, 0.2);
      color: #ffffff;
      font-size: 1.1rem;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: var(--transition);
      z-index: 10;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.5);

      &:hover {
        background: rgba(var(--accent-rgb), 0.85);
        border-color: rgba(255, 255, 255, 0.4);
        transform: translateY(-50%) scale(1.12);
      }
    }

    .gallery-nav.prev { left: 16px; }
    .gallery-nav.next { right: 16px; }

    /* Thumbnails Row */
    .gallery-thumbnails {
      display: flex;
      gap: 10px;
      overflow-x: auto;
      padding: 6px 2px;
      scrollbar-width: thin;
      scrollbar-color: var(--accent2) transparent;

      &::-webkit-scrollbar { height: 5px; }
      &::-webkit-scrollbar-track { background: transparent; }
      &::-webkit-scrollbar-thumb {
        background: var(--accent2);
        border-radius: 3px;
      }
    }

    .thumbnail {
      flex-shrink: 0;
      width: 95px;
      height: 62px;
      border-radius: 10px;
      overflow: hidden;
      cursor: pointer;
      border: 2px solid rgba(255, 255, 255, 0.1);
      transition: all 0.25s ease;
      opacity: 0.6;
      background: #091122;

      &:hover {
        opacity: 0.9;
        transform: translateY(-3px);
        border-color: rgba(255, 255, 255, 0.35);
      }

      &.active {
        border-color: var(--accent);
        opacity: 1;
        box-shadow: 0 0 16px rgba(var(--accent-rgb), 0.5);
        transform: scale(1.04);
      }

      img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
    }

    /* Video Section */
    .project-videos {
      background: linear-gradient(180deg, rgba(16, 24, 40, 0.75) 0%, rgba(10, 16, 30, 0.9) 100%);
      border: 1px solid var(--glass-border);
      border-radius: 20px;
      padding: 28px;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35);
    }

    .videos-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
      gap: 20px;
    }

    .project-video {
      width: 100%;
      max-height: 420px;
      aspect-ratio: 16 / 9;
      border-radius: 14px;
      background: #000;
      object-fit: contain;
    }

    /* Tech Stack Section */
    .tech-section {
      background: linear-gradient(180deg, rgba(16, 24, 40, 0.75) 0%, rgba(10, 16, 30, 0.9) 100%);
      border: 1px solid var(--glass-border);
      border-radius: 20px;
      padding: 28px;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35);
    }

    .tech-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
      gap: 12px;
    }

    .tech-card {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px 16px;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 12px;
      font-size: 0.88rem;
      font-weight: 600;
      color: rgba(226, 232, 240, 0.95);
      transition: var(--transition);

      &:hover {
        background: rgba(var(--accent-rgb), 0.12);
        border-color: rgba(var(--accent-rgb), 0.35);
        color: #fff;
        transform: translateY(-2px);
      }
    }

    .tech-card-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--accent2);
      flex-shrink: 0;
    }

    .loading {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 50vh;
    }

    .not-found {
      text-align: center;
      padding: 4rem 2rem;

      h2 {
        font-size: 2rem;
        margin-bottom: 1rem;
        color: var(--text-primary);
      }
    }

    @media (max-width: 768px) {
      .project-details {
        padding: 5rem 1rem 3rem;
      }

      .project-title {
        font-size: 1.8rem;
      }

      .gallery-viewport {
        max-height: 300px;
      }

      .project-actions {
        flex-direction: column;
      }

      .action-btn-primary,
      .action-btn-secondary {
        width: 100%;
      }
    }
  `]
})
export class ProjectDetailsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly portfolioService = inject(PortfolioService);
  private readonly themeService = inject(ThemeService);
  private readonly document = inject(DOCUMENT);

  readonly project = signal<any>(null);
  readonly loading = signal<boolean>(true);
  readonly notFound = signal<boolean>(false);
  readonly currentTheme = signal<string>('purple');
  readonly currentImageIndex = signal<number>(0);
  readonly isArabic = signal<boolean>(false);
  readonly portfolioRoute = signal<string[]>(['/']);

  ngOnInit(): void {
    const projectId = this.route.snapshot.paramMap.get('id');
    const userId = this.route.snapshot.paramMap.get('userId');
    const requestedLanguage = this.route.snapshot.queryParamMap.get('lang');
    const isArabic = requestedLanguage
      ? requestedLanguage.toLowerCase() === 'ar'
      : this.document.documentElement.lang === 'ar';

    this.isArabic.set(isArabic);
    this.portfolioRoute.set(['/', isArabic ? 'portfolio' : 'profile', userId ?? '']);

    if (projectId && userId) {
      this.loadProject(userId, projectId);
    } else {
      this.loading.set(false);
      this.notFound.set(true);
    }
  }

  private loadProject(userIdentifier: string, projectId: string): void {
    this.portfolioService.getUserProfileByIdentifier(userIdentifier).subscribe({
      next: (profile) => {
        const { theme } = this.themeService.unpackTemplate(profile?.template);
        const themeName = this.themeService.getThemeName(theme);
        this.currentTheme.set(themeName);

        const resolvedId = profile?.id || userIdentifier;
        this.portfolioService.getProjects(resolvedId).subscribe({
          next: (projects) => {
            const project = projects.find(p => p.id === parseInt(projectId) || p.id === projectId);
            if (project) {
              this.project.set(project);
              this.loading.set(false);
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
      },
      error: () => {
        this.loading.set(false);
        this.notFound.set(true);
      }
    });
  }

  goBack(): void {
    const userId = this.route.snapshot.paramMap.get('userId');
    this.router.navigate(['/', this.isArabic() ? 'portfolio' : 'profile', userId]);
  }

  text(english: string, arabic: string): string {
    return this.isArabic() ? arabic : english;
  }

  getLocalizedProjectName(name: string): string {
    if (!name) return '';
    if (this.isArabic()) {
      const lower = name.toLowerCase();
      if (lower.includes('e-commerce') || lower.includes('ecommerce')) {
        return 'منصة التجارة الإلكترونية المتكاملة';
      }
      if (lower.includes('school')) {
        return 'نظام إدارة المدارس المتكامل (School ERP)';
      }
      if (lower.includes('portfolio') || lower.includes('cv')) {
        return 'منصة البورتفوليو الذكي واستوديو السيرة الذاتية';
      }
      if (lower.includes('aqar')) {
        return 'منصة عقار للتسويق وإدارة العقارات';
      }
      if (lower.includes('library')) {
        return 'نظام إدارة المكتبات الرقمية';
      }
    }
    return name;
  }

  getLocalizedProjectDescription(project: any): string {
    const name = (project?.name || '').toLowerCase();
    const desc = (project?.description || '').trim();
    if (this.isArabic()) {
      if (name.includes('e-commerce') || name.includes('ecommerce')) {
        return 'منصة تجارة إلكترونية متقدمة مبنية بـ ASP.NET Core و Angular، تشمل كتالوج منتجات متقدم مع فلاتر ذكية، سلة تسوق حية، بوابات دفع Stripe، لوحة تحكم إدارية شاملة للمبيعات والمخزون، ومحرر صفحات هبوط تسويقية.';
      }
      if (name.includes('school')) {
        return 'نظام مدرسي شامل لإدارة شؤون الطلاب، المدرسين، أولياء الأمور، وإدارة الجداول والدرجات وتسجيل الحضور المباشر عبر البصمة ورموز الـ QR التفاعلية، مع لوحة مؤشرات أداء مالية وإدارية دقيقة.';
      }
      if (name.includes('portfolio') || name.includes('cv')) {
        return 'نظام متكامل متعدد المستخدمين لإنشاء محافظ الأعمال وتصميم السير الذاتية المتوافقة مع أنظمة التوظيف ATS. يدعم التخصيص الكامل للثيمات، اللغتين العربية والإنجليزية، وتوليد ملفات PDF فورية بدقة طباعة عالية.';
      }
      if (name.includes('aqar')) {
        return 'منصة عقارية مؤسسية مصممة وفق أحدث معايير Clean Architecture و CQRS، توفر بحثاً جغرافياً متقدماً في العقارات، ونظام مراسلة ومحادثات فورية بتقنية SignalR بين الملاك والعملاء.';
      }
      if (name.includes('library')) {
        return 'حل برمجي متكامل لإدارة فهرسة وتصنيف الكتب، عمليات الإعارة والاسترجاع، وحسابات المشتركين باستخدام C# و ADO.Net و SQL Server مع تقارير وإحصائيات دورية لأعلى أداء لقواعد البيانات.';
      }
    }
    return desc || this.text('No description available for this project.', 'لا يوجد وصف متاح لهذا المشروع.');
  }

  formatGeneralUrl(value: string): string {
    if (!value) return '';
    let val = value.trim();
    if (!val) return '';

    if (val.startsWith('http://') || val.startsWith('https://')) {
      return val;
    }

    if (val.includes('@') && !val.includes('/')) {
      return `mailto:${val}`;
    }

    return `https://${val}`;
  }

  getProjectImageUrl(img: string): string {
    if (!img) return '';
    return img.startsWith('/') ? `${this.portfolioService.apiHost}${img}` : img;
  }

  getProjectVideoUrl(video: string): string {
    if (!video) return '';
    return video.startsWith('/') ? `${this.portfolioService.apiHost}${video}` : video;
  }

  getProjectVideos(): string[] {
    const videos = this.project()?.videos;
    if (Array.isArray(videos)) {
      return videos.filter((url): url is string => typeof url === 'string' && !!url.trim());
    }
    return typeof videos === 'string'
      ? videos.split(',').map(url => url.trim()).filter(Boolean)
      : [];
  }

  getUniqueTechStack(techStack: string): string[] {
    if (!techStack) return [];
    const techArray = techStack
      .split(/[,،·|•\n/]+/)
      .map(t => t.trim())
      .filter(t => t.length > 0);
    return Array.from(new Set(techArray));
  }

  formatDateString(dateString: string): string {
    if (!dateString) return this.text('Present', 'حتى الآن');
    const date = new Date(dateString);
    return date.toLocaleDateString(this.isArabic() ? 'ar-EG' : 'en-US', {
      year: 'numeric',
      month: 'short'
    });
  }

  getProjectDateRange(project: any): string {
    const start = this.formatDateString(project.startDate);
    const end = project.endDate ? this.formatDateString(project.endDate) : this.text('Present', 'حتى الآن');
    return `${start} - ${end}`;
  }

  getAllImages(): string[] {
    const p = this.project();
    if (!p) return [];

    const images: string[] = [];

    if (p.image) {
      images.push(p.image);
    }

    if (p.images) {
      const additionalImages = p.images.split(',').map((img: string) => img.trim()).filter((img: string) => img.length > 0);
      additionalImages.forEach((img: string) => {
        if (!images.includes(img)) {
          images.push(img);
        }
      });
    }

    return images;
  }

  setImage(index: number): void {
    this.currentImageIndex.set(index);
  }

  nextImage(): void {
    const total = this.getAllImages().length;
    if (total > 0) {
      this.currentImageIndex.update(i => (i + 1) % total);
    }
  }

  prevImage(): void {
    const total = this.getAllImages().length;
    if (total > 0) {
      this.currentImageIndex.update(i => (i - 1 + total) % total);
    }
  }
}
