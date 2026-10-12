export interface SkillSuggestion {
  name: string;
  icon: string;
}

export const SKILL_SUGGESTIONS: SkillSuggestion[] = [
  // Programming Languages & Core Runtimes
  { name: 'C#', icon: 'fab fa-microsoft' },
  { name: '.NET Framework', icon: 'fab fa-microsoft' },
  { name: 'ASP.NET Core', icon: 'fas fa-server' },
  { name: 'ADO.Net', icon: 'fas fa-database' },
  { name: 'EF Core', icon: 'fas fa-database' },
  { name: 'LINQ', icon: 'fas fa-filter' },
  { name: 'JavaScript', icon: 'fab fa-js' },
  { name: 'TypeScript', icon: 'fab fa-js' },
  { name: 'HTML5', icon: 'fab fa-html5' },
  { name: 'CSS3', icon: 'fab fa-css3-alt' },
  { name: 'jQuery', icon: 'fas fa-code' },
  
  // Databases
  { name: 'SQL Server', icon: 'fas fa-database' },
  { name: 'MySQL', icon: 'fas fa-database' },
  { name: 'PostgreSQL', icon: 'fas fa-database' },
  { name: 'MongoDB', icon: 'fas fa-leaf' },

  // Architecture & Patterns
  { name: 'MVC Architecture', icon: 'fas fa-sitemap' },
  { name: 'Clean Architecture', icon: 'fas fa-shield-alt' },
  { name: 'N-Tier Architecture', icon: 'fas fa-layer-group' },
  { name: 'SOLID Principles', icon: 'fas fa-cubes' },
  { name: 'CQRS Pattern', icon: 'fas fa-exchange-alt' },
  { name: 'Design Pattern', icon: 'fas fa-puzzle-piece' },
  { name: 'Object-Oriented Programming (OOP)', icon: 'fas fa-cube' },
  
  // Protocols, Auth & Security
  { name: 'RESTful Apis', icon: 'fas fa-plug' },
  { name: 'AJAX', icon: 'fas fa-sync-alt' },
  { name: 'JWT Authentication', icon: 'fas fa-key' },
  { name: 'Role-Based Access Control', icon: 'fas fa-user-shield' },

  // Tools & Operations
  { name: 'Git', icon: 'fab fa-git-alt' },
  { name: 'Postman', icon: 'fas fa-space-shuttle' },
  { name: 'Visual Studio', icon: 'fas fa-laptop-code' },
  { name: 'Debugging', icon: 'fas fa-bug' },

  // Popular Frontend / Backend / DevOps (existing list)
  { name: 'Angular', icon: 'fab fa-angular' },
  { name: 'React', icon: 'fab fa-react' },
  { name: 'Vue.js', icon: 'fab fa-vuejs' },
  { name: 'Python', icon: 'fab fa-python' },
  { name: 'Java', icon: 'fab fa-java' },
  { name: 'PHP', icon: 'fab fa-php' },
  { name: 'Go', icon: 'fas fa-code' },
  { name: 'Docker', icon: 'fab fa-docker' },
  { name: 'Kubernetes', icon: 'fas fa-dharmachakra' },
  { name: 'Microsoft Azure', icon: 'fas fa-cloud' },
  { name: 'AWS (Amazon Web Services)', icon: 'fab fa-aws' },
  { name: 'Google Cloud Platform (GCP)', icon: 'fab fa-google' },
  { name: 'Figma', icon: 'fab fa-figma' },
  { name: 'Agile / Scrum', icon: 'fas fa-users' }
];

export function getSkillIconBySuggestion(skillName: string): string {
  const name = (skillName || '').trim().toLowerCase();
  const match = SKILL_SUGGESTIONS.find(s => s.name.toLowerCase() === name);
  if (match) return match.icon;

  // Fallbacks for sub-string matches
  if (name.includes('html')) return 'fab fa-html5';
  if (name.includes('css')) return 'fab fa-css3-alt';
  if (name.includes('javascript') || name === 'js' || name.includes('typescript') || name === 'ts') return 'fab fa-js';
  if (name.includes('angular')) return 'fab fa-angular';
  if (name.includes('react')) return 'fab fa-react';
  if (name.includes('node')) return 'fab fa-node-js';
  if (name.includes('vue')) return 'fab fa-vuejs';
  if (name.includes('git')) return 'fab fa-git-alt';
  if (name.includes('docker')) return 'fab fa-docker';
  if (name.includes('kubernetes')) return 'fas fa-dharmachakra';
  if (name.includes('aws')) return 'fab fa-aws';
  if (name.includes('azure')) return 'fas fa-cloud';
  if (name.includes('gcp') || name.includes('google cloud')) return 'fab fa-google';
  if (name.includes('database') || name.includes('sql') || name.includes('postgres') || name.includes('mysql') || name.includes('oracle')) return 'fas fa-database';
  if (name.includes('api') || name.includes('rest')) return 'fas fa-plug';
  if (name.includes('design') || name.includes('ui') || name.includes('ux') || name.includes('figma')) return 'fas fa-pen-nib';
  if (name.includes('python')) return 'fab fa-python';
  if (name.includes('java')) return 'fab fa-java';
  if (name.includes('php') || name.includes('laravel')) return 'fab fa-php';
  if (name.includes('c#') || name.includes('.net')) return 'fab fa-microsoft';
  if (name.includes('postman')) return 'fas fa-space-shuttle';
  if (name.includes('solid')) return 'fas fa-cubes';
  if (name.includes('clean')) return 'fas fa-shield-alt';
  if (name.includes('n-tier')) return 'fas fa-layer-group';
  if (name.includes('mvc')) return 'fas fa-sitemap';
  
  return 'fas fa-code';
}
