# Finance 360°

## Windows-এ চালানো

1. ZIP পুরোটা Extract করুন। [Node.js 24 LTS](https://nodejs.org/) ইনস্টল করুন।
2. START.bat ডাবল ক্লিক করুন। ব্রাউজার না খুললে http://127.0.0.1:3600 খুলুন। এই ফোল্ডারে npm install লাগে না।
3. Create account থেকে পরীক্ষার ইমেইল ও কমপক্ষে ১২ অক্ষরের পাসওয়ার্ড দিয়ে নতুন অ্যাকাউন্ট খুলুন। রিকভারি কোড আলাদা নিরাপদ জায়গায় রাখুন। ওয়ালেট ও শুরুর ব্যালেন্স দিন।
4. নিজের লোকাল মালিকের ড্যাশবোর্ড http://127.0.0.1:3601/ এবং অ্যাডমিন http://127.0.0.1:3601/admin । মালিকের পরিচয় এখানে কৃত্রিম। এই কম্পিউটারে যিনি লিংক খুলবেন তিনিই লোকাল অ্যাডমিন হতে পারবেন। এই সার্ভার কখনো ইন্টারনেটে প্রকাশ করবেন না।
5. বন্ধ করতে টার্মিনালে Ctrl+C দিন। ব্যাকআপ নিতে বন্ধ করার পর পুরো data ফোল্ডারটি নিরাপদে কপি করুন। pepper হারালে পুরোনো পাসওয়ার্ড দিয়ে লগইন হবে না।

## Local runtime

On macOS, Linux or Windows, open a terminal in the extracted folder and run `node start.mjs` with Node 24. No third-party dependencies. Keep ports 3600 and 3601 free. If either is occupied, close the previous instance. Open the customer address above, never the raw HTML. Changes to HTML or worker code require a restart. Use a separate browser profile for a second customer and open invitations on this same computer.

The launcher builds both Workers and connects them in-process. It binds loopback only, simulates a trusted owner, and uses an HTTP-only local development cookie on plain loopback HTTP. Use synthetic data on a trusted machine. No hosted login or records are copied. No external server calls, real Google sign-in, push dispatch or scheduled tasks are enabled in this launcher. Password recovery uses a recovery code, not mailed links.

## Source map

- customer/index.html — public login, sign-up, profile photo, partner entry and recovery.
- customer/app.html and owner/index.html — customer and private dashboards, loans, budgets, goals, businesses, partner statements and notifications. English by default. Switch language in settings. The red count and read markers are browser-local per account and month. They do not settle debts or cancel push reminders. Changing alert wording or language may mark items unread again.
- design/ — shared look for every page: tokens.css (colours, type, light and dark), theme.css (layout and components), ui.js (overview, charts, search, appearance), skin.js (theme choice and the engraved pattern) and fonts/ (Anek Bangla, SIL Open Font License). The embed scripts inline these into both services, so change a style once here.
- customer/worker/index.js — public gateway, session cookie and service worker.
- owner/worker/ — private API, authentication, admin, partner permissions, statements and Web Push.
- owner/drizzle/ — ordered migrations 0000–0006. data/finance.sqlite is the initialized empty SQLite database. Run node start.mjs --init to initialize a new database or apply pending migrations. user_version tracks the number applied. No demo records are persisted at delivery.
- start.mjs — local Node server and SQLite adapter. data/pepper is generated on first launch. Never upload data, local secrets or backups.
- Each service contains its build scripts, package manifest, tests and original project metadata. Do not publish to the original project IDs from a copy.

## Validation and hosting

For each service separately, cd into owner or customer and run npm test in Bash (Linux, macOS or WSL) with Node 24. The tests use fixtures. Google and push tests use simulations. Build using npm run build. Each generated dist/server/index.js exports a Worker. The root launcher is for local development only.

For a separate hosted installation use two isolated HTTPS services. Keep owner behind a trusted identity gateway enforcing owner-only access and stripping client-supplied identity headers. Provide a D1-compatible DB binding, apply SQL migrations in order once to a fresh DB, and configure OWNER_CONTACT, PEPPER, GOOGLE_CLIENT_ID and PUSH_SIGNING_KEY privately. Configure Google authorized origins for the public hostname. Give only the public gateway an OWNER_SERVICE token for service access. Replace the private target in customer/worker/index.js and the public invitation hostname in both dashboards before building. Reconfigure the hosted reminder job separately if moving hosts. Do not expose /partner-service or /reminder-delivery to the public. See the service READMEs. Confirm authentication, recovery, device consent and backups on the target infrastructure before use.

## Themes and demonstration

Select Purple Glass, Mint Growth or Gold Vault on the login screen. Purple and Gold open dark and Mint opens light; the sun or moon button switches mode. The public dashboard and shared reports follow the last selection on this browser. The palette icon or Settings → Appearance changes it. The separate owner service uses its own origin and remembers its own choice. Motion follows the device preference.

Open http://127.0.0.1:3600/demo for a sample dashboard. It uses fictional fixtures, no live records, and disables API requests. Use the main customer address for real sign-up and testing. The old hosting addresses remain in the gateway and invitation code for existing links. Configure these destinations if migrating.

## Cloudflare

Live: https://app.finance-360.workers.dev (customers) and https://owner.finance-360.workers.dev (owner, closed until Cloudflare Access is set).

cloudflare/ runs both services as Workers with one D1 database. customer.jsonc is the public site. It reaches the owner service through a private service binding, so no OWNER_SERVICE token is needed. The owner pages require Cloudflare Access: owner.js checks its signed identity and answers 403 to everyone until ACCESS_TEAM and ACCESS_AUD are set. The 09:00 Dhaka reminder runs as a cron trigger.

1. `npx wrangler login`, then `npx wrangler d1 create finance-360`. Put the returned id and the public address in cloudflare/owner.jsonc.
2. `npm test` in owner and customer builds both services. `node cloudflare/test-access.mjs` checks the owner gate.
3. `npx wrangler d1 migrations apply finance-360 --remote -c cloudflare/owner.jsonc`
4. Deploy with `npx wrangler deploy -c cloudflare/owner.jsonc`, then the same for cloudflare/customer.jsonc. The first owner deploy also needs `--secrets-file` with OWNER_CONTACT, PEPPER and PUSH_SIGNING_KEY. Later deploys keep them.
5. Keep a private backup of PEPPER. Without it no existing password works.

Password hashing is deliberately heavy and can exceed the CPU limit of the Workers Free plan. Test sign-in on the live address before inviting people.
