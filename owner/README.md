# Finance 360° | Owner service v1.0

The private worker serves the owner application, administration, customer authentication, ledger storage, partner grants and Web Push. Keep access restricted to the owner. Configure OWNER_CONTACT, PEPPER, GOOGLE_CLIENT_ID and PUSH_SIGNING_KEY through hosted environment settings. Preserve these values across releases. Do not store credentials in source.

Use Node 24 and run npm test. This builds the worker, validates its entry point, renders each application section against a simulated DOM, and tests the service with disposable SQLite records. Google and push tests use local keys and simulated providers. npm run dev starts the preview with a local test identity. Never use the preview as a public server.

The ordered D1 schema lives in drizzle. Production deploys must preserve DB and migration history. No customer data is seeded. Sample transactions are confined to the owner demo, and starting a profile creates a fresh ledger. The linked daily reminder job invokes POST /reminder-delivery with private site service authorization at 09:00 Asia/Dhaka. It handles up to six devices per batch. Continue while requested and retry temporary failures after two minutes. Keep the existing schedule on redeployment.

Before broad rollout, use real devices to confirm Google consent and notifications. Check backup restoration, traffic capacity and access controls independently. A deployment rollback does not roll back D1 data.
