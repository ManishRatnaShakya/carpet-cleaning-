# Carpet cleaning website and admin panel

A server-rendered website for a Perth carpet cleaning business, with an admin panel for leads and content.
The business name "FreshWeave Carpet Care", phone number, email, prices, About story and trust points are
placeholders. Change them in the admin panel before launch.

## Run it

Needs Node.js 18 or newer.

    npm install
    npm start

Open http://localhost:3000. On first start the terminal prints the admin email and a one-time password.
Sign in at /admin and change both under Account.

To choose your own first login instead:

    ADMIN_EMAIL=you@yourdomain.com.au ADMIN_PASSWORD='a-long-password' npm start

## What is in it

Public site
- Home with the 3D carpet scene (drag to turn it), services, process, before/after sliders, suburbs, FAQ, quote form
- A page per service at /services/[name] and a page per suburb at /carpet-cleaning-[suburb]
- Our work, Clients, About (company profile), Contact
- Online booking at /book, with a private booking page per customer

Admin panel at /admin
- Dashboard: new leads, requests and page views for 30 days, conversion, top pages, launch checklist
- Bookings: requests with photos, quotes, schedule of confirmed jobs; Notifications log
- Leads: status (new, contacted, quoted, won, lost), notes, CSV download
- Services, Suburbs, Our work (before/after photo upload), Clients, Reviews, Questions
- Settings: business details, home and About text, search titles, Google Analytics ID
- Account: sign-in email and password

SEO built in
- Unique title, description and canonical link on every page; one H1 per page
- LocalBusiness, Service, FAQPage, BreadcrumbList and WebSite structured data
- /sitemap.xml and /robots.txt generated from live content
- Pages are rendered on the server, fonts are self-hosted, the 3D script loads after the page is usable
- Character counters on search titles and descriptions in the admin panel

## Put it online

Any host that runs Node and gives you a persistent disk works: a VPS, Render, Railway, Fly.io.
Serverless hosts with a read-only filesystem (Vercel, Netlify functions) will not keep your data.

Set these environment variables:

| Variable | Purpose |
| --- | --- |
| NODE_ENV=production | Secure cookies and long cache times |
| PORT | Port to listen on (default 3000) |
| SESSION_SECRET | Long random string for sign-in cookies |
| DATA_DIR | Folder on the persistent disk for the database file |
| UPLOAD_DIR | Folder on the persistent disk for uploaded photos |
| ADMIN_EMAIL, ADMIN_PASSWORD | First admin login (only read on first start) |
| GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET | Switches on "Sign in with Google" for the admin panel |
| ADMIN_GOOGLE_EMAILS | Google accounts allowed to sign in, comma separated (only read on first start; edit later under Account) |
| SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS | Email service used to send booking notifications |
| MAIL_FROM | Sender shown on notification emails, for example `"Your Business" <bookings@yourdomain.com.au>` |
| ADMIN_PASSWORD_LOGIN=off | Turns password sign-in off so only Google works. Ignored unless Google is set up |

### Quickest route: Render

The project includes `render.yaml`, which sets up the web service, a 1 GB persistent disk and the environment variables.

1. Put this folder in a GitHub repository (private is fine).
2. On render.com choose New > Blueprint and pick the repository.
3. Fill in ADMIN_EMAIL and ADMIN_PASSWORD when asked; leave the Google and SMTP values empty for now.
4. When it is live, add your domain under Settings > Custom Domains and point your DNS at Render as shown there. HTTPS is issued automatically.
5. Sign in at /admin, enter the live address in Settings, then work through the launch checklist on the dashboard.

Run it behind HTTPS. After it is live, enter the live address in Settings so canonical links and the sitemap use it.
Back up DATA_DIR and UPLOAD_DIR.

## Online booking

Customers book at /book. The flow:

1. The customer sends their details and up to 6 photos. They get a private booking page (a long secret link, no account needed).
2. You open the request under Bookings in the admin panel, look at the photos, and send a fixed price with up to four day and time options. Or decline.
3. The customer accepts and picks a time, or asks for a different price or time. You reply with an updated quote until you agree.
4. The booking is confirmed. The date shows on the customer's page with "Add to calendar" buttons, and in the Schedule at the top of Bookings.
5. You can also fix or change the date yourself (for jobs agreed by phone), mark the job completed, or cancel.

Two customers cannot be confirmed for the same start time. Times are Perth time.

Notifications are emails: request received, quote ready, change received, confirmed, cancelled, completed, and a reminder the day before. The business email in Settings gets one for each new request, change, confirmation and customer cancellation. Every notification is listed under Notifications in the admin panel, marked sent or not sent.

The business email in Settings also gets an email for every contact-form quote request.

To send real emails, set SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASS (and optionally MAIL_FROM) and restart. Without these, nothing is emailed and the admin panel says so. After setting them, use **Send test email** under Notifications in the admin panel; the server log also says whether it could sign in.

### Sending with Gmail

1. Turn on 2-Step Verification for the Gmail account: https://myaccount.google.com/security
2. Create an app password at https://myaccount.google.com/apppasswords (name it "website"). Google shows a 16-letter password once; copy it.
3. Set:

   ```
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=465
   SMTP_USER=yourbusiness@gmail.com
   SMTP_PASS=the 16-letter app password, without spaces
   ```

   Emails are sent from that Gmail address (Gmail does not allow another sender, so leave MAIL_FROM empty or set it to the same address). Replies go to the business email in Settings. Gmail allows about 500 emails a day.
4. Locally, put these in `.env`. On Render, add them under the service's **Environment** tab, then redeploy.

When the business gets its own domain, a sending service such as Resend or Brevo with the domain verified gives better delivery and a sender like bookings@yourdomain.com.au.

Customer photos are kept in DATA_DIR/booking-photos, outside the public folder. They can only be opened with the customer's booking link or from the admin panel, and are deleted when you delete the booking.

## Admin sign-in and Google login

The admin panel supports a password, Google sign-in, or both.

Set up Google sign-in (about 10 minutes, free):

1. Go to https://console.cloud.google.com, create a project, then open "APIs & Services" > "OAuth consent screen" and fill in the app name and your email.
2. Open "Credentials" > "Create credentials" > "OAuth client ID", type "Web application".
3. Under "Authorised redirect URIs" add `https://YOUR-DOMAIN/admin/auth/google/callback` (for local testing also add `http://localhost:3000/admin/auth/google/callback`). The Account page in the admin panel shows the exact address to paste.
4. Copy the client ID and client secret into GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET on the server and restart.
5. Sign in with your password once, open Account, and list the Google accounts that may sign in.
6. When Google sign-in works, set ADMIN_PASSWORD_LOGIN=off if you want Google to be the only way in.

Keep the client secret out of the code and out of git. Turn on 2-step verification on the Google accounts you allow.

What protects the login
- Only Google accounts on your allow list get in, and only if Google confirms the email is verified
- The Google flow uses a one-time state value, a nonce and PKCE, and the returned token's signature, issuer and audience are checked
- Passwords are stored as bcrypt hashes; at least 12 characters for new ones
- Sign-in attempts are rate limited and listed under Account with time and IP address
- Sessions last 12 hours, use HttpOnly, SameSite and (in production) Secure cookies, and every form carries a CSRF token
- Changing the password, or "Sign out of every device", ends all other sessions

## Limits to know about

- Content is stored in one JSON file. That suits one server and a small business site. It will not work across several servers.
- Contact-form leads show in the admin panel only. Booking notifications are email only; there is no SMS yet.
- Booking photos are not resized, only size-limited (8 MB each). Jobs are assumed to take 2 hours for calendar entries, and only identical start times are blocked, not overlaps.
- There is no online payment.
- Page view counts are a simple first-party counter. Use Google Analytics and Search Console for real reporting.
- One admin account. Several Google accounts can share it, but there are no separate roles.

## Changing the 3D scene

Edit src/hero3d.js, then run `npm run build:3d`.

## After launch: what actually moves rankings

The site covers on-page SEO. Ranking for "carpet cleaning Perth" also depends on things outside the code:

1. Google Business Profile: claim it, pick "Carpet cleaning service" as the category, and make the name, address and phone identical to the site.
2. Reviews: ask every customer for a Google review. This is the biggest lever for the map results.
3. Search Console: verify the domain and submit /sitemap.xml.
4. Real photos: replace the sample before/after jobs. Add a job for each suburb you want to rank in.
5. Suburb pages: write real local notes for each one. Add suburbs only where you have something specific to say.
6. Citations: list the business with the same details on Yellow Pages, True Local, Oneflare, hipages and similar directories.
7. Only publish real reviews and name clients who have agreed to it.
