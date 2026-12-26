# Finance 360° | Customer web app v1.0

This public worker serves the English login, installation manifest, push worker and account dashboard. It forwards allowed operations to the private owner service using the OWNER_SERVICE secret. Keep that secret out of browser code. No customer ledger is seeded on signup. The profile form creates only the selected wallets and their opening balances.

Run npm test using Node 24 to build and check the worker, both app languages, wallet calculations and loan balances. The account API requires the private service. Test provider login in a supported browser with an authorized Google origin. Google accounts with matching password accounts require explicit linking in Settings. Password recovery uses a one-time recovery code. No email delivery provider is configured.

If changing domains, update the authorized JavaScript origin, service routing, invitation links and push enrollment. Confirm account separation before enabling public access.
