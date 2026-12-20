export interface ReadinessEmailParams {
  firstName: string
  fullName: string
  email: string
  company: string
  role: string
  roleTrack: 'business' | 'tech'
  scorePercent: number
  answers: number[]
  siteUrl: string
}

function getCategoryInsight(questionIndex: number, points: number): { label: string; status: string; color: string; advice: string } {
  switch (questionIndex) {
    case 0: // Q1: System Integration & API Access (0, 5, 10)
      if (points >= 10) {
        return {
          label: 'System Integration & APIs',
          status: 'Production-Ready',
          color: '#00875a',
          advice: 'Core market data feeds, databases, and order gateways are accessible via API, enabling low-latency integration.'
        }
      } else if (points >= 5) {
        return {
          label: 'System Integration & APIs',
          status: 'Partial Connectivity',
          color: '#b8960c',
          advice: 'Unified middleware or API adapters are needed to bridge manual/CSV exports with real-time execution pipelines.'
        }
      }
      return {
        label: 'System Integration & APIs',
        status: 'Action Required',
        color: '#de350b',
        advice: 'First priority is exposing isolated legacy data stores and manual workflows via clean REST/WebSocket or FIX interfaces.'
      }

    case 1: // Q2: Automation & Execution Level (2, 6, 10)
      if (points >= 10) {
        return {
          label: 'Workflow & Execution Automation',
          status: 'High Maturity',
          color: '#00875a',
          advice: 'Existing algorithmic pipelines are well-positioned for advanced AI signal overlays, execution optimization, and automated risk checks.'
        }
      } else if (points >= 6) {
        return {
          label: 'Workflow & Execution Automation',
          status: 'Semi-Automated',
          color: '#b8960c',
          advice: 'Transitioning from ad-hoc Python scripts to orchestrated, event-driven production services will eliminate manual bottlenecks.'
        }
      }
      return {
        label: 'Workflow & Execution Automation',
        status: 'Manual Baseline',
        color: '#de350b',
        advice: 'Start by codifying high-frequency spreadsheet and manual operational tasks into deterministic, auditable microservices.'
      }

    case 2: // Q3: Process Specs & Documentation (0, 5, 10)
      if (points >= 10) {
        return {
          label: 'Process Specs & Documentation',
          status: 'Fully Specified',
          color: '#00875a',
          advice: 'Documented schemas, backtest logs, and step-by-step rules allow immediate transition into engineering sprints.'
        }
      } else if (points >= 5) {
        return {
          label: 'Process Specs & Documentation',
          status: 'Partial Specs',
          color: '#b8960c',
          advice: 'Formalizing edge-case handling, risk parameters, and data schemas before build kickoff will accelerate delivery.'
        }
      }
      return {
        label: 'Process Specs & Documentation',
        status: 'Tribal Knowledge',
        color: '#de350b',
        advice: 'Requires a focused architecture discovery sprint to translate unspoken trading/business logic into deterministic engineering specs.'
      }

    default:
      return {
        label: 'Infrastructure Readiness',
        status: 'Evaluated',
        color: '#b8960c',
        advice: ''
      }
  }
}

export function generateReadinessEmail(params: ReadinessEmailParams): string {
  const { firstName, company, role, scorePercent, answers = [], siteUrl } = params
  const greeting = firstName ? `Hi ${firstName},` : 'Hi,'
  const isQualified = scorePercent >= 60

  const statusBadgeText = isQualified
    ? 'HIGH ENGINEERING READINESS — QUALIFIES FOR ARCHITECTURE CONSULTATION'
    : 'FOUNDATION & INFRASTRUCTURE PREP PHASE'

  const statusBadgeColor = isQualified ? '#00875a' : '#b8960c'
  const statusBadgeBg = isQualified ? '#eefaf4' : '#fdf8e8'
  const statusBadgeBorder = isQualified ? '#b7e4ce' : '#efe0b0'

  const q1 = getCategoryInsight(0, answers[0] ?? 5)
  const q2 = getCategoryInsight(1, answers[1] ?? 6)
  const q3 = getCategoryInsight(2, answers[2] ?? 5)
  const insights = [q1, q2, q3]

  const breakdownRowsHtml = insights
    .map(
      (item, idx) => `
      <tr>
        <td style="padding:14px 18px; ${idx < insights.length - 1 ? 'border-bottom:1px solid #ece7dc;' : ''}">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td style="font-size:14px; font-weight:700; color:#0a0a0a;">${idx + 1}. ${item.label}</td>
              <td align="right">
                <span style="display:inline-block; font-size:11px; font-weight:700; color:${item.color}; letter-spacing:0.5px; text-transform:uppercase;">
                  ${item.status}
                </span>
              </td>
            </tr>
            <tr>
              <td colspan="2" style="padding-top:6px; font-size:13.5px; line-height:1.55; color:#444444;">
                ${item.advice}
              </td>
            </tr>
          </table>
        </td>
      </tr>`
    )
    .join('')

  const nextStepBlockHtml = isQualified
    ? `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0; background-color:#fcfbf8; border:1px solid #e8e3d8; border-left:3px solid #0a0a0a; border-radius:4px;">
        <tr>
          <td style="padding:20px 24px;">
            <div style="font-size:11px; font-weight:700; color:#b8960c; letter-spacing:1.5px; text-transform:uppercase; margin-bottom:6px;">
              Recommended Next Step
            </div>
            <div style="font-size:16px; font-weight:700; color:#0a0a0a; margin-bottom:8px;">
              ${company} Qualifies for a 1-on-1 Architecture Strategy Session
            </div>
            <p style="margin:0 0 16px 0; font-size:14px; line-height:1.6; color:#444444;">
              Based on your integration readiness and executive alignment, your firm is positioned to scope and deploy production AI or automated trading infrastructure immediately. Let&rsquo;s review your current stack and map out an execution plan.
            </p>
            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="background-color:#0a0a0a; border-radius:3px;">
                  <a href="${siteUrl}/book-a-call" target="_blank" style="display:inline-block; padding:12px 24px; color:#ffffff; font-size:12px; font-weight:600; text-decoration:none; letter-spacing:1.2px; text-transform:uppercase;">
                    Book 1-on-1 Strategy Session &rarr;
                  </a>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>`
    : `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0; background-color:#fcfbf8; border:1px solid #e8e3d8; border-left:3px solid #b8960c; border-radius:4px;">
        <tr>
          <td style="padding:20px 24px;">
            <div style="font-size:11px; font-weight:700; color:#b8960c; letter-spacing:1.5px; text-transform:uppercase; margin-bottom:6px;">
              Recommended Next Step
            </div>
            <div style="font-size:16px; font-weight:700; color:#0a0a0a; margin-bottom:8px;">
              Stabilize Your Data &amp; Specification Layer First
            </div>
            <p style="margin:0 0 12px 0; font-size:14px; line-height:1.6; color:#444444;">
              Before committing capital to a custom AI or automated trading build, your highest-ROI engineering move is standardizing your APIs/data feeds and documenting your core execution logic.
            </p>
            <p style="margin:0; font-size:14px; line-height:1.6; color:#444444;">
              <strong>Need help scoping the foundation?</strong> Reply directly to this email with a brief overview of ${company}&rsquo;s current stack, or <a href="${siteUrl}/book-a-call" style="color:#b8960c; font-weight:600; text-decoration:underline;">schedule an introductory call</a>.
            </p>
          </td>
        </tr>
      </table>`

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Engineering Readiness Diagnostic Report</title>
  <style>
    body { margin:0; padding:0; background-color:#fbf9f4; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing:antialiased; }
    table { border-collapse:collapse; }
    p { margin:0 0 16px 0; font-size:15px; line-height:1.7; color:#333333; }
    ol { margin:0 0 20px 0; padding-left:20px; }
    li { margin-bottom:10px; font-size:14.5px; line-height:1.65; color:#333333; }
    a { color:#b8960c; text-decoration:underline; }
    @media only screen and (max-width: 600px) {
      .container { width:100% !important; padding:10px !important; }
      .content-pad { padding:24px 20px !important; }
      .header-pad { padding:30px 20px 24px 20px !important; }
    }
  </style>
</head>
<body style="margin:0; padding:0; background-color:#fbf9f4;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#fbf9f4; padding:24px 0;">
    <tr>
      <td align="center">
        <!-- Main Card -->
        <table class="container" role="presentation" width="620" cellpadding="0" cellspacing="0" border="0" style="background-color:#ffffff; border:1px solid #e8e3d8; border-radius:4px; overflow:hidden;">

          <!-- Black Masthead Header -->
          <tr>
            <td class="header-pad" style="background-color:#0a0a0a; padding:40px 40px 30px 40px;" align="center">
              <a href="${siteUrl}" target="_blank" style="text-decoration:none;">
                <img src="https://vatsal.ca/logo.png" alt="Vatsal.ca Logo" width="56" style="display:block; border:none; margin-bottom:14px; max-width:56px; height:auto;">
              </a>
              <div style="font-size:11px; font-weight:700; color:#b8960c; letter-spacing:2.5px; text-transform:uppercase;">
                ENGINEERING READINESS DIAGNOSTIC
              </div>
              <div style="font-size:20px; font-weight:600; color:#ffffff; margin-top:8px; font-family:Georgia, 'Times New Roman', serif;">
                ${company}${role ? ` &middot; <span style="color:#aaaaaa; font-size:15px; font-weight:normal;">${role}</span>` : ''}
              </div>
            </td>
          </tr>

          <!-- Thin Gold Accent -->
          <tr><td style="height:3px; background-color:#b8960c; font-size:0; line-height:0;">&nbsp;</td></tr>

          <!-- Main Body -->
          <tr>
            <td class="content-pad" style="padding:36px 40px 32px 40px;">
              <p style="font-size:16px; font-weight:600; color:#0a0a0a; margin-bottom:16px;">${greeting}</p>

              <p>Thank you for completing the <strong>AI &amp; Automated Trading Readiness Assessment</strong> for <strong>${company}</strong>. Below is your diagnostic score and architectural breakdown based on your responses.</p>

              <!-- Score Summary Box -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0; background-color:#fcfbf8; border:1px solid #e8e3d8; border-radius:4px; text-align:center;">
                <tr>
                  <td style="padding:24px 20px;">
                    <div style="font-size:11px; font-weight:700; color:#777777; letter-spacing:1.5px; text-transform:uppercase; margin-bottom:4px;">
                      Overall Readiness Score
                    </div>
                    <div style="font-size:44px; font-weight:800; color:#0a0a0a; line-height:1.1; margin-bottom:12px; font-family:monospace;">
                      ${scorePercent}%
                    </div>
                    <span style="display:inline-block; padding:5px 12px; font-size:11px; font-weight:700; color:${statusBadgeColor}; background-color:${statusBadgeBg}; border:1px solid ${statusBadgeBorder}; border-radius:3px; letter-spacing:0.8px;">
                      ${statusBadgeText}
                    </span>
                  </td>
                </tr>
              </table>

              <!-- 3-Pillar Diagnostic Breakdown -->
              <div style="font-size:12px; font-weight:700; color:#b8960c; letter-spacing:1.5px; text-transform:uppercase; margin:24px 0 10px 0;">
                Diagnostic Pillar Breakdown
              </div>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid #e8e3d8; border-radius:4px; background-color:#ffffff;">
                ${breakdownRowsHtml}
              </table>

              <!-- Next Step CTA Box -->
              ${nextStepBlockHtml}

              <p style="margin-top:24px;">If you&rsquo;d like to discuss <strong>${company}&rsquo;s</strong> engineering roadmap directly, simply reply to this email.</p>

              <p style="margin-bottom:0;">
                Kind Regards,<br />
                <strong>Vatsal Sharma</strong><br />
                <a href="${siteUrl}" style="color:#b8960c; text-decoration:none; font-size:13px;">vatsal.ca</a>
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#fcfbf8; border-top:1px solid #eeeeee; padding:20px 40px; text-align:center;">
              <span style="font-size:11px; color:#888888;">
                You received this diagnostic report because you completed the Engineering Readiness Assessment at <a href="${siteUrl}" style="color:#666666; text-decoration:underline;">vatsal.ca</a>.
              </span>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

export function generateLeadNotificationEmail(params: ReadinessEmailParams & { source: string; path: string }): string {
  const { fullName, email, company, role, roleTrack, scorePercent, answers = [], source, path } = params
  const isQualified = scorePercent >= 60

  return `<!DOCTYPE html>
<html>
<body style="font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color:#1a1a1a; padding:20px;">
  <h2 style="margin:0 0 12px 0;">New Readiness Assessment Lead: ${company} (${scorePercent}%)</h2>
  <p style="margin:0 0 16px 0; font-size:14px; color:#555;">
    Status: <strong style="color:${isQualified ? '#00875a' : '#b8960c'};">${isQualified ? 'QUALIFIED (≥60%)' : 'PREP PHASE (<60%)'}</strong>
  </p>
  <table cellpadding="8" cellspacing="0" border="1" style="border-collapse:collapse; border-color:#ddd; font-size:14px;">
    <tr><td><strong>Name</strong></td><td>${fullName}</td></tr>
    <tr><td><strong>Email</strong></td><td><a href="mailto:${email}">${email}</a></td></tr>
    <tr><td><strong>Company</strong></td><td>${company}</td></tr>
    <tr><td><strong>Role / Track</strong></td><td>${role || 'N/A'} (${roleTrack})</td></tr>
    <tr><td><strong>Readiness Score</strong></td><td><strong>${scorePercent}%</strong></td></tr>
    <tr><td><strong>Question Points (Q1–Q5)</strong></td><td>${answers.join(', ')} (out of 10 each)</td></tr>
    <tr><td><strong>Acquisition Source</strong></td><td>${source} (Page: ${path})</td></tr>
  </table>
</body>
</html>`
}
