# Guardian — Women Safety App

A full-stack women's safety web app: one-tap SOS alerts with live location,
emergency contact management, alert history, nearby help points on a map,
and a fake-call feature for uncomfortable situations. Built as a software-only
project (no hardware/IoT component) — plain HTML/CSS/JS on the frontend,
Node.js/Express on the backend.

## Features
- **Sign up / sign in** with hashed passwords (bcrypt) and JWT sessions
- **Hold-to-send SOS button** that captures live GPS location and triggers alerts
- **Real email alerts (free)** — SOS sends an actual email to each contact who has an email saved, using your Gmail account (no paid SMS needed)
- **Emergency contacts** — add/remove trusted people with name, phone, and email
- **Live location map** using Leaflet + OpenStreetMap (no API key required)
- **Real nearby safe places** — actual police stations, hospitals, pharmacies, and bus stops near you, pulled live from OpenStreetMap's free Overpass API
- **Alert history** with active/resolved status
- **Smart Check-in** — start a "journey," get asked "Are you okay?" on a timer, and auto-alert your contacts if you don't respond in time
- **Voice Emergency** — say "help" or "emergency" out loud (Chrome), confirm within 10 seconds, and Guardian sends an SOS
- **Fake incoming call** to help exit an uncomfortable situation, with a ringtone and vibration

## Project structure
```
women-safety-app/
├── backend/
│   ├── server.js          # Express app entry point
│   ├── db.js               # Simple JSON-file "database" helper
│   ├── data/db.json         # Data storage (auto-created)
│   ├── middleware/auth.js   # JWT auth middleware
│   ├── utils/mailer.js      # Nodemailer email sending (free, real alerts)
│   └── routes/
│       ├── auth.js          # /api/auth/register, /api/auth/login
│       ├── contacts.js      # /api/contacts (CRUD, includes email)
│       ├── sos.js           # /api/sos (trigger, resolve, history, sends emails)
│       └── places.js        # /api/places/nearby (real OpenStreetMap data)
└── frontend/
    ├── index.html            # Login
    ├── register.html         # Sign up
    ├── dashboard.html         # Main app: SOS, check-in, voice, map, contacts
    ├── css/style.css
    └── js/
        ├── api.js            # Fetch wrapper + session helpers
        └── dashboard.js      # SOS, map, contacts, history, check-in, voice, fake call
```

## Running it locally

### 1. Backend
```bash
cd backend
npm install
cp .env.example .env
npm start
```
The API runs at `http://localhost:5000`. You should see:
```
Women Safety App backend running on http://localhost:5000
```

### 2. (Optional but recommended) Set up real email alerts — free, 2 minutes
Without this step, SOS alerts still work but just log to the console instead of sending a real email.

1. Go to https://myaccount.google.com/apppasswords (you may need to turn on 2-Step Verification first)
2. Create an App Password for "Mail"
3. Google gives you a 16-character password
4. Open `backend/.env` and fill in:
   ```
   EMAIL_USER=youraddress@gmail.com
   EMAIL_PASS=the16characterapppassword
   ```
5. Restart the backend (`Ctrl+C`, then `npm start` again)
6. Now, any contact you add **with an email address** will get a real email when SOS is triggered

### 3. Frontend
The frontend is plain static HTML/CSS/JS, so you just need to serve the
`frontend` folder. The easiest option is the Live Server extension in VS Code,
or:
```bash
cd frontend
npx serve .
```
Then open the printed URL (e.g. `http://localhost:3000`) in your browser.

> Opening `index.html` directly via `file://` also mostly works, but serving
> it over `http://` avoids browser restrictions on geolocation in some setups.

### 4. Try it out
1. Register an account on the sign-up page.
2. Add an emergency contact — include their email if you want a real alert email sent.
3. Allow location access when the browser prompts you.
4. Press and hold the SOS button for one second to trigger an alert — if you set up email, check that contact's inbox.
5. Try **Smart Check-in**: pick a short interval (e.g. "1 min demo"), click "Start journey," and see the "Are you okay?" prompt appear. Ignore it to see the auto-alert fire.
6. Try **Voice Emergency**: click "Start listening" (allow microphone access), then say "help" out loud — a 10-second confirmation countdown appears before SOS fires.
7. Check "Nearby help" tab for real police/hospital/pharmacy locations near your current position.

## Making it production-ready
This is built to run locally for a demo/internship submission. To take it
further:
- Replace the JSON file storage in `backend/db.js` with a real database (MongoDB/PostgreSQL).
- Add real SMS via Twilio alongside the free email alerts for contacts without email.
- Move `JWT_SECRET` and email credentials to a properly secured `.env` (never commit `.env` to GitHub — it's already in `.gitignore`).
- Deploy the backend (Render/Railway) and frontend (Vercel/Netlify) so it's reachable from any device, not just `localhost`.
- Add HTTPS and rate limiting before deploying publicly.
