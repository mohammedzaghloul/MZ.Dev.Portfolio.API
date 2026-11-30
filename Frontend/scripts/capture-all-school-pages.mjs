import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';

const ARTIFACT_DIR = 'C:/Users/MOHAMMED/.gemini/antigravity/brain/149a6ef9-4a62-4325-928c-3ffee440dea7';
const PUBLIC_PROJECTS_DIR = 'H:/All-Project/Portfolio-v2/Frontend/public/projects';
const BACKEND_PROJECTS_DIR = 'H:/All-Project/Portfolio-v2/backend/Link.Dev.Portfolio.Api/wwwroot/projects';

async function captureAllSchoolPages() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1.5
  });
  const page = await context.newPage();

  async function save(filename) {
    const artPath = path.join(ARTIFACT_DIR, filename);
    const pubPath = path.join(PUBLIC_PROJECTS_DIR, filename);
    const bkdPath = path.join(BACKEND_PROJECTS_DIR, filename);

    await page.screenshot({ path: artPath, fullPage: false });
    fs.copyFileSync(artPath, pubPath);
    fs.copyFileSync(artPath, bkdPath);
    console.log(`Saved screenshot: ${filename}`);
  }

  async function loginAs(email, password, expectedUrlPrefix) {
    console.log(`\n=== Logging in as ${email} ===`);
    // Clear local storage and cookies
    await page.goto('http://localhost:3000/auth/login', { waitUntil: 'networkidle' });
    await page.evaluate(() => localStorage.clear());
    await page.goto('http://localhost:3000/auth/login', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);

    const emailInput = page.locator('input[type="email"], input[name="email"], input[formcontrolname="email"]').first();
    const passwordInput = page.locator('input[type="password"], input[name="password"], input[formcontrolname="password"]').first();

    await emailInput.fill(email);
    await passwordInput.fill(password);

    const submitBtn = page.locator('button[type="submit"]').first();
    await submitBtn.click();

    await page.waitForTimeout(3000);
    console.log(`Current URL after login: ${page.url()}`);
  }

  // ==========================================
  // 1. ADMIN ROLE (admin@school.com)
  // ==========================================
  await loginAs('admin@school.com', 'Admin@123', '/admin');

  const adminRoutes = [
    { route: 'dashboard', name: 'school-admin-dashboard.png' },
    { route: 'students', name: 'school-admin-students.png' },
    { route: 'teachers', name: 'school-admin-teachers.png' },
    { route: 'classes', name: 'school-admin-classes.png' },
    { route: 'subjects', name: 'school-admin-subjects.png' },
    { route: 'sessions', name: 'school-admin-sessions.png' },
    { route: 'grades', name: 'school-admin-grades.png' },
    { route: 'payments', name: 'school-admin-payments.png' },
    { route: 'parents', name: 'school-admin-parents.png' },
    { route: 'reports', name: 'school-admin-reports.png' }
  ];

  for (const item of adminRoutes) {
    try {
      console.log(`Navigating to /admin/${item.route}...`);
      await page.goto(`http://localhost:3000/admin/${item.route}`, { waitUntil: 'networkidle', timeout: 10000 });
      await page.waitForTimeout(2000);
      await save(item.name);
    } catch (err) {
      console.warn(`Error capturing /admin/${item.route}:`, err.message);
    }
  }

  // ==========================================
  // 2. TEACHER ROLE (ahmed.mahrous@school.com)
  // ==========================================
  await loginAs('ahmed.mahrous@school.com', 'Teacher@123', '/teacher');

  const teacherRoutes = [
    { route: 'dashboard', name: 'school-teacher-dashboard.png' },
    { route: 'timetable', name: 'school-teacher-timetable.png' },
    { route: 'attendance', name: 'school-teacher-attendance.png' },
    { route: 'attendance/qr', name: 'school-teacher-qr.png' },
    { route: 'exams', name: 'school-teacher-exams.png' },
    { route: 'assignments', name: 'school-teacher-assignments.png' },
    { route: 'grades', name: 'school-teacher-grades.png' }
  ];

  for (const item of teacherRoutes) {
    try {
      console.log(`Navigating to /teacher/${item.route}...`);
      await page.goto(`http://localhost:3000/teacher/${item.route}`, { waitUntil: 'networkidle', timeout: 10000 });
      await page.waitForTimeout(2000);
      await save(item.name);
    } catch (err) {
      console.warn(`Error capturing /teacher/${item.route}:`, err.message);
    }
  }

  // ==========================================
  // 3. STUDENT ROLE (student001@school.com)
  // ==========================================
  await loginAs('student001@school.com', 'Student@123', '/student');

  const studentRoutes = [
    { route: 'dashboard', name: 'school-student-dashboard.png' },
    { route: 'timetable', name: 'school-student-timetable.png' },
    { route: 'grades', name: 'school-student-grades.png' },
    { route: 'assignments', name: 'school-student-assignments.png' },
    { route: 'attendance', name: 'school-student-attendance.png' },
    { route: 'exams', name: 'school-student-exams.png' }
  ];

  for (const item of studentRoutes) {
    try {
      console.log(`Navigating to /student/${item.route}...`);
      await page.goto(`http://localhost:3000/student/${item.route}`, { waitUntil: 'networkidle', timeout: 10000 });
      await page.waitForTimeout(2000);
      await save(item.name);
    } catch (err) {
      console.warn(`Error capturing /student/${item.route}:`, err.message);
    }
  }

  // ==========================================
  // 4. PARENT ROLE (parent01@school.com)
  // ==========================================
  await loginAs('parent01@school.com', 'Parent@123', '/parent');

  const parentRoutes = [
    { route: 'dashboard', name: 'school-parent-dashboard.png' },
    { route: 'payments', name: 'school-parent-payments.png' }
  ];

  for (const item of parentRoutes) {
    try {
      console.log(`Navigating to /parent/${item.route}...`);
      await page.goto(`http://localhost:3000/parent/${item.route}`, { waitUntil: 'networkidle', timeout: 10000 });
      await page.waitForTimeout(2000);
      await save(item.name);
    } catch (err) {
      console.warn(`Error capturing /parent/${item.route}:`, err.message);
    }
  }

  await browser.close();
  console.log('\n=== Finished capturing all school accounts and pages! ===');
}

captureAllSchoolPages().catch(err => {
  console.error('Capture failed:', err);
  process.exit(1);
});
