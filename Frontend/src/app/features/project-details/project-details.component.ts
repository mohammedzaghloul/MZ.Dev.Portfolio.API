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
      --glass-bg: color-mix(in srgb, var(--surface) 72%, transparent);
      --glass-border: color-mix(in srgb, var(--border) 75%, rgba(255,255,255,0.16));
      --gradient-primary: linear-gradient(135deg, var(--accent) 0%, var(--accent2) 55%, var(--accent3) 100%);
      --border-radius: 20px;
      --transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
    }

    :host ::ng-deep * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    :host ::ng-deep body {
      font-family: 'Cairo', 'IBM Plex Sans Arabic', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: var(--bg-primary);
      color: var(--text-primary);
      line-height: 1.6;
      min-height: 100vh;
    }

    .project-details {
      padding: 8rem 2rem 4rem;
      min-height: 100vh;
      background: radial-gradient(circle at 50% 0%, rgba(var(--accent-rgb), 0.1) 0%, transparent 70%);
    }

    .container {
      max-width: 1200px;
      margin: 0 auto;
    }

    .project-content {
      display: flex;
      flex-direction: column;
      gap: 30px;
    }

    /* Hero Section */
    .project-hero {
      display: grid;
      grid-template-columns: 1fr 1.2fr;
      gap: 40px;
      align-items: start;
    }

    @media (max-width: 992px) {
      .project-hero {
        grid-template-columns: 1fr;
      }
    }

    /* Info Section */
    .project-info-section {
      display: flex;
      flex-direction: column;
      gap: 24px;
    }

    .project-title {
      font-size: 2.8rem;
      font-weight: 900;
      line-height: 1.15;
      margin: 0;
      background: linear-gradient(135deg, #ffffff 0%, var(--accent-purple-light) 50%, var(--accent-cyan) 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      background-clip: text;
      letter-spacing: -0.5px;
    }

    .project-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }

    .meta-badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 8px 16px;
      background: rgba(var(--accent2-rgb), 0.08);
      border: 1px solid rgba(var(--accent2-rgb), 0.22);
      border-radius: 50px;
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--accent-cyan);
    }

    .meta-badge i {
      font-size: 0.9rem;
    }

    .project-description {
      background: var(--glass-bg);
      border: 1px solid var(--glass-border);
      border-radius: 20px;
      padding: 24px;
    }

    .project-description p {
      color: var(--text-secondary);
      font-size: 1.05rem;
      line-height: 1.75;
      margin: 0;
      white-space: pre-line;
    }

    .project-actions {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
    }

    .action-btn-primary {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      padding: 14px 28px;
      background: var(--gradient-primary);
      border: none;
      border-radius: 14px;
      color: white;
      font-weight: 700;
      font-size: 1rem;
      text-decoration: none;
      cursor: pointer;
      transition: var(--transition);
      box-shadow: var(--shadow-glow);
      flex: 1;
      min-width: 160px;
    }

    .action-btn-primary:hover {
      transform: translateY(-3px);
      box-shadow: 0 0 60px var(--accent-glow);
    }

    .action-btn-secondary {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      padding: 14px 28px;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid var(--glass-border);
      border-radius: 14px;
      color: var(--text-primary);
      font-weight: 700;
      font-size: 1rem;
      text-decoration: none;
      cursor: pointer;
      transition: var(--transition);
      flex: 1;
      min-width: 160px;
    }

    .action-btn-secondary:hover {
      background: rgba(255, 255, 255, 0.08);
      border-color: rgba(255, 255, 255, 0.2);
      transform: translateY(-3px);
    }

    /* Gallery Section */
    .project-gallery-section {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .gallery-main {
      position: relative;
      width: 100%;
      height: 400px;
      border-radius: 20px;
      overflow: hidden;
      border: 2px solid var(--glass-border);
      background: var(--bg-secondary);
      box-shadow: var(--shadow-card);
    }

    .gallery-main.placeholder {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 16px;
      color: rgba(255, 255, 255, 0.3);
    }

    .gallery-main.placeholder i {
      font-size: 5rem;
    }

    .gallery-main.placeholder span {
      font-size: 1.1rem;
      font-weight: 600;
    }

    .main-image {
      width: 100%;
      height: 100%;
      object-fit: cover;
      transition: transform 0.5s ease;
    }

    .gallery-main:hover .main-image {
      transform: scale(1.03);
    }

    /* Gallery Navigation */
    .gallery-nav {
      position: absolute;
      top: 50%;
      transform: translateY(-50%);
      width: 48px;
      height: 48px;
      border-radius: 50%;
      background: rgba(0, 0, 0, 0.5);
      backdrop-filter: blur(10px);
      border: 1px solid rgba(255, 255, 255, 0.2);
      color: white;
      font-size: 1.2rem;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.3s ease;
      z-index: 10;
    }

    .gallery-nav:hover {
      background: rgba(0, 0, 0, 0.7);
      transform: translateY(-50%) scale(1.1);
    }

    .gallery-nav.prev {
      left: 16px;
    }

    .gallery-nav.next {
      right: 16px;
    }

    /* Image Counter */
    .image-counter {
      position: absolute;
      bottom: 16px;
      right: 16px;
      padding: 6px 14px;
      background: rgba(0, 0, 0, 0.6);
      backdrop-filter: blur(10px);
      border-radius: 20px;
      color: white;
      font-size: 0.85rem;
      font-weight: 600;
      border: 1px solid rgba(255, 255, 255, 0.15);
    }

    /* Thumbnails */
    .gallery-thumbnails {
      display: flex;
      gap: 12px;
      overflow-x: auto;
      padding: 4px;
      scrollbar-width: thin;
      scrollbar-color: var(--accent-cyan) transparent;
    }

    .gallery-thumbnails::-webkit-scrollbar {
      height: 6px;
    }

    .gallery-thumbnails::-webkit-scrollbar-track {
      background: transparent;
    }

    .gallery-thumbnails::-webkit-scrollbar-thumb {
      background: var(--accent-cyan);
      border-radius: 3px;
    }

    .project-videos {
      background: var(--glass-bg);
      border: 2px solid var(--glass-border);
      border-radius: 24px;
      padding: 32px;
      box-shadow: var(--shadow-card);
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

    .thumbnail {
      flex-shrink: 0;
      width: 100px;
      height: 70px;
      border-radius: 12px;
      overflow: hidden;
      cursor: pointer;
      border: 2px solid transparent;
      transition: all 0.3s ease;
      opacity: 0.6;
    }

    .thumbnail:hover {
      opacity: 0.9;
      transform: translateY(-2px);
    }

    .thumbnail.active {
      border-color: var(--accent-cyan);
      opacity: 1;
      box-shadow: 0 0 20px rgba(var(--accent3-rgb), 0.3);
    }

    .thumbnail img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    /* Tech Section */
    .tech-section {
      background: var(--glass-bg);
      border: 2px solid var(--glass-border);
      border-radius: 24px;
      padding: 32px;
      box-shadow: var(--shadow-card);
    }

    .tech-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }

    .tech-tag {
      padding: 0.6rem 1.2rem;
      background: rgba(var(--accent2-rgb), 0.08);
      border: 1px solid rgba(var(--accent2-rgb), 0.22);
      border-radius: 50px;
      font-size: 0.9rem;
      font-weight: 600;
      color: var(--accent-cyan);
      transition: var(--transition);
    }

    .tech-tag:hover {
      background: rgba(var(--accent2-rgb), 0.15);
      border-color: rgba(var(--accent2-rgb), 0.42);
      transform: translateY(-2px);
      box-shadow: 0 6px 15px rgba(var(--accent2-rgb), 0.16);
    }

    /* Section Title */
    .section-title {
      font-size: 1.25rem;
      font-weight: 800;
      color: #fff;
      margin-bottom: 16px;
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .section-title i {
      color: var(--accent-purple-light);
    }

    /* Back Button */
    .back-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.75rem 1.5rem;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid var(--glass-border);
      border-radius: 12px;
      color: var(--text-primary);
      text-decoration: none;
      font-weight: 600;
      transition: var(--transition);
      cursor: pointer;
    }

    .back-btn:hover {
      background: rgba(255, 255, 255, 0.08);
      border-color: rgba(255, 255, 255, 0.2);
    }

    /* Loading & Not Found */
    .loading {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 50vh;
      font-size: 1.2rem;
      color: var(--text-secondary);
    }

    .not-found {
      text-align: center;
      padding: 4rem 2rem;
    }

    .not-found h2 {
      font-size: 2rem;
      margin-bottom: 1rem;
      color: var(--text-primary);
    }

    .not-found p {
      color: var(--text-secondary);
    }

    /* Responsive */
    @media (max-width: 768px) {
      .project-title {
        font-size: 2rem;
      }

      .gallery-main {
        height: 280px;
      }

      .thumbnail {
        width: 80px;
        height: 56px;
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
    const techArray = techStack.split(',').map(t => t.trim()).filter(t => t.length > 0);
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
