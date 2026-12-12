# Как работи е-Град

Е-Град е React приложение, изградено с Expo. Уеб версията работи на
[https://e-grad.site](https://e-grad.site/). Публичният достъп е разрешен изрично от оператора. Браузърът
зарежда страниците през Nginx и изпраща заявките към API на същия адрес.

- **Nginx** приема HTTPS на порт 443, обслужва уеб файловете от
  /var/www/egrad и препраща заявките към /api/ към Node.js.
- **Node.js** изпълнява API като услугата egrad.service на 127.0.0.1:3001.
  API обработва регистрацията, профилите, сесиите и транспортните заявки.
- **PostgreSQL** работи на 127.0.0.1:5432. Базата hack пази профилите и
  сесиите в схемата egrad.
- **Redis** работи на 127.0.0.1:6379 и кешира отговорите от външния
  транспортен източник с ограничен срок на валидност.

Всички екрани четат данните от API-то, а то от базата egrad. Градовете, линиите и спирките се импортират от livetransport.eu, а примерното съдържание се създава със seed скрипта. Подреждане на базата (на сървъра, с DATABASE_URL):

1. `npm run db:migrate` – създава таблиците (server/schema.sql).
2. `npm run db:import-transit` – импортира градовете и транспорта от България.
2а. `npm run db:import-neighborhoods` – импортира квартали за всеки град от OpenStreetMap (нужен за регистрацията).
3. `npm run db:seed` – записва примерно съдържание (проекти, мисии, новини, анкети и др.).


## Current public deployment and mail

The operator explicitly requested public HTTPS and self-hosted mail for e-grad.site.
Preserve the domain-only Nginx defaults and HTTPS redirects. Do not revert to the old
172.20.10.3 listener or LAN allowlist. Do not install or enable UFW.

- Source: /home/hack/e-grad; public build: /var/www/egrad. Node 24 runtime is under
  /opt/node-v24.24.0/bin. The API runs as hacksvc with /etc/hack/egrad.env on loopback 3001.
- Login/registration use bcrypt, cookie sessions, CSRF and Redis throttling. Read
  docs/AUTHENTICATION.md before changing auth; never restore passwordless registration.
- Mail: mail.e-grad.site (Postfix 25/465/587, Dovecot IMAPS 993), Rspamd on loopback only.
  Roundcube: https://webmail.e-grad.site/ with its own PostgreSQL database and PHP-FPM pool.
  Mail accounts are separate from privileged Linux accounts; never reuse Linux passwords.
- Read docs/MAIL-HANDOFF.md for mailbox management, TLS renewal, backup commands,
  file locations, completed tests and outstanding ISP PTR/registrar DNSSEC checks.
  Secrets and private keys remain outside Git. Mailbox data is under /var/vmail.
- Public discovery files are in public/. Expo export copies them into dist/. Preserve
  /about/, /robots.txt, /sitemap.xml and /.well-known/security.txt during deployments.
  Only the public information page is indexable; login, app and webmail remain noindex.
- Validate with npm run typecheck, EXPO_PUBLIC_API_URL='' npx expo export --platform web,
  git diff --check, service health, nginx -t, and relevant authentication/mail checks.

## Mandatory Git workflow

The canonical repository is AMG6900/Karavelovche1-Website. Preserve existing local work,
verify branch and remote before any Git write, and fetch before editing when credentials
permit. Never replace remotes, merge/rebase divergent work, force-push, or discard another
contributor's changes without authorization. Use the approved Git identity only.

After every completed editing task, run relevant checks and inspect status/diff. Report
changed files, validation results and a proposed commit message. Before committing or
pushing, explicitly ask: “Да направя ли commit и push на тези промени в GitHub
(AMG6900/Karavelovche1-Website)?” Wait for a fresh answer for that task. Stage only intended
paths, inspect the staged diff and git diff --cached --check, verify upstream, and report
the resulting commit/push outcome. Never include credentials, real env files, databases,
mailbox content, private keys or protected operational backups in Git.
