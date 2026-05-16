// Netlify Function: send-release
// Receives signed release data from browser, forwards to Resend API
// API Key is stored as Netlify environment variable (NOT in browser code)

exports.handler = async (event, context) => {
  // CORS headers (allow browser to call this function)
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json'
  };

  // Handle CORS preflight
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  try {
    const data = JSON.parse(event.body);
    const RESEND_API_KEY = process.env.RESEND_API_KEY;
    const RESEND_TO = process.env.RESEND_TO || 'wangruhengapply@gmail.com';
    const RESEND_FROM = 'FF Talent Release <onboarding@resend.dev>';

    if (!RESEND_API_KEY) {
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({ error: 'Server misconfigured: RESEND_API_KEY missing' })
      };
    }

    const {
      project, prodDate, location,
      fullName, dob, phone, email,
      address, instagram, tiktok,
      isMinor, guardianName, guardianRelation, guardianPhone, guardianEmail,
      pdfBase64, filename
    } = data;

    // Build HTML email body
    let htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; max-width: 600px; color: #222;">
        <h2 style="color: #000; border-bottom: 2px solid #00d4ff; padding-bottom: 8px;">Signed Talent Release</h2>

        <h3 style="color: #555; font-size: 14px; text-transform: uppercase; letter-spacing: 1px; margin-top: 24px;">Production</h3>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr><td style="padding: 6px 0; color: #777; width: 140px;">Project</td><td style="padding: 6px 0; font-weight: 500;">${project}</td></tr>
          <tr><td style="padding: 6px 0; color: #777;">Date</td><td style="padding: 6px 0; font-weight: 500;">${prodDate}</td></tr>
          <tr><td style="padding: 6px 0; color: #777;">Location</td><td style="padding: 6px 0; font-weight: 500;">${location}</td></tr>
        </table>

        <h3 style="color: #555; font-size: 14px; text-transform: uppercase; letter-spacing: 1px; margin-top: 24px;">Talent</h3>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr><td style="padding: 6px 0; color: #777; width: 140px;">Full Name</td><td style="padding: 6px 0; font-weight: 500;">${fullName}</td></tr>
          <tr><td style="padding: 6px 0; color: #777;">Date of Birth</td><td style="padding: 6px 0;">${dob}</td></tr>
          <tr><td style="padding: 6px 0; color: #777;">Phone</td><td style="padding: 6px 0;">${phone}</td></tr>
          <tr><td style="padding: 6px 0; color: #777;">Email</td><td style="padding: 6px 0;"><a href="mailto:${email}">${email}</a></td></tr>
          <tr><td style="padding: 6px 0; color: #777;">Address</td><td style="padding: 6px 0;">${address || '—'}</td></tr>
          <tr><td style="padding: 6px 0; color: #777;">Instagram</td><td style="padding: 6px 0;">${instagram || '—'}</td></tr>
          <tr><td style="padding: 6px 0; color: #777;">TikTok / Other</td><td style="padding: 6px 0;">${tiktok || '—'}</td></tr>
        </table>
    `;

    if (isMinor) {
      htmlBody += `
        <h3 style="color: #555; font-size: 14px; text-transform: uppercase; letter-spacing: 1px; margin-top: 24px;">Parent / Legal Guardian (Minor)</h3>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr><td style="padding: 6px 0; color: #777; width: 140px;">Guardian Name</td><td style="padding: 6px 0; font-weight: 500;">${guardianName}</td></tr>
          <tr><td style="padding: 6px 0; color: #777;">Relationship</td><td style="padding: 6px 0;">${guardianRelation}</td></tr>
          <tr><td style="padding: 6px 0; color: #777;">Phone</td><td style="padding: 6px 0;">${guardianPhone}</td></tr>
          <tr><td style="padding: 6px 0; color: #777;">Email</td><td style="padding: 6px 0;"><a href="mailto:${guardianEmail}">${guardianEmail}</a></td></tr>
        </table>
      `;
    }

    htmlBody += `
        <p style="margin-top: 32px; padding: 12px; background: #f5f5f5; border-radius: 6px; font-size: 13px; color: #555;">
          The signed release PDF is attached to this email.
        </p>
      </div>
    `;

    // Send via Resend API
    const resendResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + RESEND_API_KEY
      },
      body: JSON.stringify({
        from: RESEND_FROM,
        to: [RESEND_TO],
        subject: `[Signed Release] ${fullName} — ${project}`,
        html: htmlBody,
        attachments: [{
          filename: filename,
          content: pdfBase64
        }]
      })
    });

    const resendResult = await resendResponse.json();

    if (resendResponse.ok && resendResult.id) {
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ success: true, id: resendResult.id })
      };
    } else {
      return {
        statusCode: resendResponse.status || 500,
        headers,
        body: JSON.stringify({
          error: resendResult.message || resendResult.error || 'Resend API error',
          details: resendResult
        })
      };
    }

  } catch (err) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: err.message })
    };
  }
};
