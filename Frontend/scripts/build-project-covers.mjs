import fs from 'fs';
import path from 'path';

const targetDirs = [
  'H:/All-Project/Portfolio-v2/backend/Link.Dev.Portfolio.Api/wwwroot/projects',
  'H:/All-Project/Portfolio-v2/Frontend/public/projects'
];

targetDirs.forEach(d => {
  if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
});

function createSvg(title, subtitle, badge, accent1, accent2) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0b1329"/>
      <stop offset="50%" stop-color="#111c38"/>
      <stop offset="100%" stop-color="#080d1a"/>
    </linearGradient>
    <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${accent1}"/>
      <stop offset="100%" stop-color="${accent2}"/>
    </linearGradient>
    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M40 0H0V40" fill="none" stroke="#ffffff" stroke-opacity="0.04" stroke-width="1"/>
    </pattern>
  </defs>

  <rect width="800" height="450" fill="url(#bg)"/>
  <rect width="800" height="450" fill="url(#grid)"/>

  <!-- Glowing orb -->
  <circle cx="680" cy="90" r="160" fill="${accent1}" opacity="0.18" filter="blur(60px)"/>
  <circle cx="120" cy="380" r="140" fill="${accent2}" opacity="0.15" filter="blur(50px)"/>

  <!-- Content Group -->
  <g transform="translate(60, 80)">
    <!-- Badge -->
    <rect x="0" y="0" width="${badge.length * 9 + 30}" height="32" rx="16" fill="${accent1}" fill-opacity="0.15" stroke="${accent1}" stroke-opacity="0.4"/>
    <text x="15" y="21" font-family="'Plus Jakarta Sans',Segoe UI,system-ui,sans-serif" font-size="13" font-weight="700" fill="${accent1}">${badge}</text>

    <!-- Title -->
    <text x="0" y="90" font-family="'Plus Jakarta Sans',Segoe UI,system-ui,sans-serif" font-size="36" font-weight="800" fill="#ffffff">${title}</text>
    
    <!-- Subtitle -->
    <text x="0" y="130" font-family="'Plus Jakarta Sans',Segoe UI,system-ui,sans-serif" font-size="18" font-weight="500" fill="#94a3b8">${subtitle}</text>

    <!-- Accent line -->
    <rect x="0" y="160" width="160" height="4" rx="2" fill="url(#accent)"/>
    <rect x="175" y="160" width="60" height="4" rx="2" fill="#ffffff" fill-opacity="0.15"/>
  </g>

  <!-- UI Mockup Wireframe on the right -->
  <g transform="translate(460, 140)">
    <rect x="0" y="0" width="280" height="220" rx="12" fill="#1e293b" fill-opacity="0.6" stroke="#334155" stroke-width="1.5"/>
    <rect x="16" y="16" width="120" height="12" rx="6" fill="${accent1}" fill-opacity="0.7"/>
    <rect x="16" y="38" width="80" height="8" rx="4" fill="#64748b" fill-opacity="0.5"/>

    <!-- Content cards inside wireframe -->
    <rect x="16" y="65" width="248" height="40" rx="8" fill="#0f172a" fill-opacity="0.7"/>
    <circle cx="36" cy="85" r="10" fill="${accent2}" fill-opacity="0.6"/>
    <rect x="56" y="78" width="140" height="8" rx="4" fill="#94a3b8" fill-opacity="0.6"/>
    <rect x="56" y="92" width="90" height="6" rx="3" fill="#64748b" fill-opacity="0.4"/>

    <rect x="16" y="115" width="248" height="40" rx="8" fill="#0f172a" fill-opacity="0.7"/>
    <circle cx="36" cy="135" r="10" fill="${accent1}" fill-opacity="0.6"/>
    <rect x="56" y="128" width="120" height="8" rx="4" fill="#94a3b8" fill-opacity="0.6"/>
    <rect x="56" y="142" width="70" height="6" rx="3" fill="#64748b" fill-opacity="0.4"/>

    <rect x="16" y="165" width="248" height="40" rx="8" fill="#0f172a" fill-opacity="0.7"/>
    <circle cx="36" cy="185" r="10" fill="#38bdf8" fill-opacity="0.6"/>
    <rect x="56" y="178" width="150" height="8" rx="4" fill="#94a3b8" fill-opacity="0.6"/>
    <rect x="56" y="192" width="100" height="6" rx="3" fill="#64748b" fill-opacity="0.4"/>
  </g>
</svg>`;
}

const aqarSvg = createSvg(
  'AqarPlatform',
  'Real Estate & Spatial Search · Clean Architecture · SignalR Chat',
  'ENTERPRISE PLATFORM',
  '#06b6d4',
  '#3b82f6'
);

const librarySvg = createSvg(
  'Library Management System',
  'High-Performance ADO.Net · SQL Server · Catalog & Circulation',
  '.NET SYSTEM',
  '#10b981',
  '#06b6d4'
);

targetDirs.forEach(dir => {
  fs.writeFileSync(path.join(dir, 'aqar-platform.svg'), aqarSvg);
  fs.writeFileSync(path.join(dir, 'library-system.svg'), librarySvg);
});

console.log('Saved aqar-platform.svg and library-system.svg');
