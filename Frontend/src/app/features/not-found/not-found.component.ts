import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * A real 404. The router used to send every unknown address to the home page,
 * so a mistyped or dead link looked like the site was fine and the visitor had
 * simply landed on the front page.
 */
@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: `
    <main class="not-found">
      <p class="code">404</p>
      <h1>This page does not exist</h1>
      <p class="lead">The address may have been mistyped, or the page was moved. These still work:</p>
      <nav aria-label="Where to go next">
        <a routerLink="/">Home</a>
        <a routerLink="/services">Services</a>
        <a routerLink="/projects">Projects</a>
        <a routerLink="/blog">Articles</a>
        <a routerLink="/contact">Contact</a>
      </nav>
    </main>
  `,
  styles: [`
    .not-found {
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      justify-content: center;
      gap: 14px;
      padding: 40px max(24px, 8vw);
      background: #f5f7fb;
      color: #172033;
      font-family: 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif;
    }
    .code {
      margin: 0;
      color: #0f766e;
      font-size: 0.9rem;
      font-weight: 800;
      letter-spacing: 0.14em;
    }
    h1 {
      margin: 0;
      max-width: 20ch;
      font-family: 'Space Grotesk', 'Inter', sans-serif;
      font-size: clamp(1.9rem, 5vw, 3rem);
      line-height: 1.15;
    }
    .lead {
      max-width: 46ch;
      margin: 0;
      color: #5b6675;
      line-height: 1.8;
    }
    nav {
      display: flex;
      flex-wrap: wrap;
      gap: 10px 18px;
      margin-top: 10px;
    }
    a {
      color: #0f766e;
      font-weight: 700;
      text-decoration: none;
      border-bottom: 1px solid rgba(15, 118, 110, 0.3);
      padding-bottom: 2px;
    }
    a:hover { border-bottom-color: #0f766e; }
  `]
})
export class NotFoundComponent {}
