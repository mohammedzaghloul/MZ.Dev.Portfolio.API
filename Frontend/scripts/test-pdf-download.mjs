import { chromium } from 'playwright';

function parseJwt(token) {
  const base64Url = token.split('.')[1];
  const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const jsonPayload = decodeURIComponent(atob(base64).split('').map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join(''));
  return JSON.parse(jsonPayload);
}

async function testPdf() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  const loginRes = await fetch('http://localhost:5275/api/OAuth/Login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'mohammed@example.com', password: process.env.E2E_PASSWORD ?? '' })
  });
  const loginData = await loginRes.json();
  const token = loginData.token;
  const payload = parseJwt(token);
  const userId = payload.nameid;

  // Query CVs for user
  const cvsRes = await fetch('http://localhost:5275/api/Cv', {
    headers: { 'Authorization': `Bearer ${token}` }
  });
  const cvs = await cvsRes.json();
  console.log('User CVs count:', cvs.length);
  if (cvs.length > 0) {
    const cvId = cvs[0].id;
    console.log(`Testing PDF export for CV id ${cvId}...`);
    const pdfRes = await fetch(`http://localhost:5275/api/Cv/${cvId}/pdf?template=classic-ats`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    console.log('PDF response status:', pdfRes.status, 'content-type:', pdfRes.headers.get('content-type'));
    if (pdfRes.status === 200) {
      const buffer = await pdfRes.arrayBuffer();
      console.log('PDF generated successfully, size in bytes:', buffer.byteLength);
    } else {
      const text = await pdfRes.text();
      console.log('PDF error body:', text);
    }
  }

  await browser.close();
}

testPdf().catch(console.error);
