import { Injectable, signal, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export interface VisibilitySettings {
  hero: boolean;
  about?: boolean;
  experience: boolean;
  skills: boolean;
  projects: boolean;
  contact: boolean;
  sectionOrder: string[];
  
  hero_layout?: string;
  hero_size?: string;
  hero_show_badges?: boolean;
  hero_show_glows?: boolean;
  
  about_style?: string;
  about_tilt?: boolean;
  
  experience_style?: string;
  experience_show_certs?: boolean;
  
  skills_style?: string;
  skills_size?: string;
  
  projects_cols?: string;
  projects_hover_zoom?: boolean;
  
  contact_layout?: string;
  contact_icons_style?: string;
  custom_css?: string;
  
  [key: string]: any;
}

@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  readonly currentTheme = signal<string>('1');
  
  readonly visibility = signal<VisibilitySettings>({
    hero: true,
    about: true,
    experience: true,
    skills: true,
    projects: true,
    contact: true,
    sectionOrder: ['hero', 'about', 'skills', 'experience', 'projects', 'contact'],
    
    // Custom Appearance & Granular Visibility options
    hero_layout: 'left', // left | center
    hero_size: 'regular', // regular | large
    hero_show_badges: true,
    hero_show_glows: true,
    
    about_style: 'grid', // grid | stack
    about_tilt: true,
    
    experience_style: 'alternating', // alternating | left
    experience_show_certs: true,
    
    skills_style: 'glowing', // glowing | minimal
    skills_size: 'md', // sm | md | lg
    
    projects_cols: 'col-3', // col-2 | col-3 | row
    projects_hover_zoom: true,
    
    contact_layout: 'wide', // compact | wide
    contact_icons_style: 'glow', // glow | text
    custom_css: ''
  });

  /** Saved template id -> visual identity, not a color name. */
  readonly themeMap: { [key: string]: string } = {
    '1': 'developer',
    '2': 'designer',
    '3': 'video',
    '5': 'writer',
  };

  /** Persona labels, descriptions, and icons shown in the appearance editor. */
  readonly themeLabels: { [key: string]: string } = {
    '1': 'Developer',
    '2': 'Designer',
    '3': 'Cinematic',
    '5': 'Writer',
  };

  readonly themeDescriptions: { [key: string]: string } = {
    '1': 'Deep navy surfaces with an electric blue accent.',
    '2': 'Expressive violet, softer surfaces, editorial spacing.',
    '3': 'Cinematic warm contrast with wide project cards.',
    '5': 'Light paper surfaces, one navy-blue accent, a calm reading rhythm.',
  };

  readonly themeIcons: { [key: string]: string } = {
    '1': 'fas fa-code',
    '2': 'fas fa-pen-nib',
    '3': 'fas fa-film',
    '5': 'fas fa-feather-pointed',
  };

  constructor(@Inject(PLATFORM_ID) private platformId: Object) {
    if (isPlatformBrowser(this.platformId)) {
      const cachedTheme = localStorage.getItem('ld_theme');
      if (cachedTheme) {
        this.currentTheme.set(cachedTheme);
      }
      const cachedVis = localStorage.getItem('ld_visibility');
      if (cachedVis) {
        try {
          this.visibility.set(JSON.parse(cachedVis));
        } catch {}
      }
    }
    this.applyTheme(this.currentTheme());
  }

  applyTheme(themeNum: string): void {
    const validTheme = this.themeMap[themeNum] ? themeNum : '1';
    this.currentTheme.set(validTheme);
    if (isPlatformBrowser(this.platformId)) {
      localStorage.setItem('ld_theme', validTheme);
      // A selected template changes the public portfolio only. Keep shared
      // application pages (dashboard, auth, and CV builder) on the system palette.
      document.body.removeAttribute('data-theme');
    }
  }

  getThemeName(themeNum: string): string {
    return this.themeMap[themeNum] || this.themeMap['1'];
  }

  applyVisibility(vis: VisibilitySettings): void {
    this.visibility.set(vis);
    if (isPlatformBrowser(this.platformId)) {
      localStorage.setItem('ld_visibility', JSON.stringify(vis));
    }
  }

  unpackTemplate(packedStr: string): { theme: string; vis: VisibilitySettings } {
    const defaultVis: VisibilitySettings = {
      hero: true,
      about: true,
      experience: true,
      skills: true,
      projects: true,
      contact: true,
      sectionOrder: ['hero', 'about', 'skills', 'experience', 'projects', 'contact'],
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
      contact_icons_style: 'glow',
      custom_css: ''
    };

    if (!packedStr) {
      return { theme: '1', vis: defaultVis };
    }
    
    const parts = packedStr.split('|');
    const theme = this.themeMap[parts[0]] ? parts[0] : '1';
    const vis = { ...defaultVis };
    
    if (parts[1]) {
      parts[1].split(',').forEach(pair => {
        const colonIndex = pair.indexOf(':');
        if (colonIndex > -1) {
          const key = pair.substring(0, colonIndex);
          const val = pair.substring(colonIndex + 1);
          if (key && val !== undefined) {
            if (key === 'sectionOrder') {
              vis[key] = val.split('-');
            } else if (val === 'true') {
              vis[key] = true;
            } else if (val === 'false') {
              vis[key] = false;
            } else {
              vis[key] = val;
            }
          }
        }
      });
    }
    return { theme, vis };
  }

  packTemplate(theme: string, vis: VisibilitySettings): string {
    const pairs = Object.entries(vis).map(([key, val]) => {
      if (key === 'sectionOrder' && Array.isArray(val)) {
        return `${key}:${val.join('-')}`;
      }
      return `${key}:${val}`;
    }).join(',');
    return `${theme}|${pairs}`;
  }
}
