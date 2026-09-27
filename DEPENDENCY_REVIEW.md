# Dependency pregled, 10. septembar 2026.

Pregled je izvršen nad lokalnim checkout-om i npm registrom. Nema produkcionog pristupa, migracije, commita, pusha ili deploya. Broj npm nalaza predstavlja prijavljene pakete u stablu zavisnosti, ne broj dokazanih načina eksploatacije aplikacije.

## Promene

| Paket | Pre | Posle, lockfile |
| --- | --- | --- |
| Next.js / eslint-config-next | 15.1.11 | 15.5.25 |
| React / React DOM | 19.0.0 | 19.0.8 |
| NextAuth | 4.24.11 | 4.24.15 |
| bcrypt | 5.1.1 | 6.0.0 |
| DOMPurify | 3.4.9 | 3.4.15 |
| Cloudinary | 2.5.1 | 2.11.0 |
| sharp | 0.33.5 | 0.35.4 |
| PostCSS, uključujući Next zavisnost | 8.4.31 u Next-u | 8.5.28 |

Prisma i Prisma Client ostaju 6.5.0. Groq model i podešavanja nisu menjani. Nisu uvedeni novi plaćeni servisi.

[Next.js bezbednosno izdanje](https://nextjs.org/blog/august-2026-security-release) navodi ispravke u 15.5.24; odabrana je dostupna novija 15.5.25 iz iste grane. Windows/mixed-router nalaz nije dokaz ranjivosti ovog macOS checkout-a ili Vercel deploymenta. Ažurirana je i tranzitivna obrada slika. Produkcioni runtime nije pregledan.

[bcrypt 6 release](https://github.com/kelektiv/node.bcrypt.js/releases/tag/v6.0.0) uklanja node-pre-gyp i njegov lanac instalacionih zavisnosti. Regresioni test proverava sintetički hash napravljen bcrypt-om 5.1.1, koristeći 6.0.0, uključujući odbijanje pogrešne lozinke. Nema potrebe za masovnim prepisivanjem hash-eva, a ono nije ni izvršeno. Integracioni reset i opoziv sesije dodatno proveravaju postojeći ugovor.

`package.json` ima dva uska override-a: PostCSS 8.5.28 ispod Next-a i brace-expansion 1.1.18 za 1.x lanac. Oba ostaju u istoj glavnoj verziji. Proveriti ih pri budućoj nadogradnji i ukloniti kada upstream sam povuče ispravljene verzije. Ne koristiti `npm audit fix --force` kao rutinski korak: u ovoj proveri predlagao je Next 16 iako se PostCSS mogao ispraviti zasebno.

## Audit i preostali nalaz

Početno: 30 nalaza (3 critical, 17 high, 6 moderate, 4 low). Posle ažuriranja i razrešenja lockfile-a: jedan low nalaz, Quill 2.0.3, bez critical/high/moderate nalaza. Ovo je trenutni rezultat npm baze advisory-ja, ne garancija odsustva drugih problema.

[GHSA-v3m3-f69x-jf25](https://github.com/advisories/GHSA-v3m3-f69x-jf25) opisuje XSS u Quill HTML export-u; nema objavljene patched verzije. Registar i dalje navodi 2.0.3 kao najnoviji Quill. Instalacija takođe prijavljuje deprecation upozorenja za ESLint 9 i tranzitivni glob 10; to nisu dodatni aktuelni audit nalazi. Zamenu lint/toolchain glavnih verzija razmotriti zasebno uz kompatibilnost Next konfiguracije.

Nije primenjen automatski downgrade radi uklanjanja upozorenja. Aplikacija ne poziva `getSemanticHTML`; oba postojeća `dangerouslySetInnerHTML` prikaza koriste DOMPurify. To je provera koda, ne kompletan browser dokaz zaštite editor-a. Dopuna 11. septembra: Chrome E2E proverava sanitizaciju uskladištenog malicioznog HTML-a, unos i izmenu diskusione poruke. Dopunski Chrome testovi pokrivaju maliciozni HTML paste, čuvanje, ponovnu izmenu i read-only review. Aplikacija ne izlaže zaseban HTML export. Ovi primeri ne dokazuju da je upstream ranjivost uklonjena; advisory ostaje otvoren do ispravke zavisnosti.

## Ponovljivost

`.nvmrc` i CI koriste Node 22.23.2, a `engines` zahteva 22.x. Lokalni sistemski Node nije menjan; provere su pokrenute kroz zaseban Node 22 iz npm cache-a. Vercel konfiguracija nije menjana; usklađivanje deployment runtime-a mora biti deo kasnijeg odobrenog puštanja.

Za lokalni razvoj: `nvm install`, `nvm use`, `npm ci`, pa koraci iz `LOCAL_DEVELOPMENT.md`. Čista provera ovog paketa koristi `npm ci --ignore-scripts`, eksplicitni `prisma:generate`, unit testove, typecheck, lint, lokalni build i lokalne integracije. Install/generate nisu migracija. Prolaze 34 unit/regresiona, 8 lokalnih integracionih i 8 Chrome E2E testova, typecheck, lint, build i `git diff --check`. CI nije izvršen na GitHub-u.

## Pre budućeg puštanja

- Pregledati konkretan diff migracija i server privilegije, pa zasebno odobriti produkcionu pripremu i deploy. Ovaj dokument nije odobrenje. Vercel build ne sme automatski da migrira bazu, a preview ne sme da koristi produkciju kao test bazu.
- Pregledati limiter retenciju. Predlog je uklanjanje samo isteklih `RateLimitBucket` redova starijih od dogovorenog roka, u ograničenim batch-evima, tek nakon lokalnog testa i izričitog odobrenja produkcionog održavanja. Funkcija sa predlogom roka od sedam dana i batch limitom 500 proverena je u privremenoj lokalnoj bazi; produkcioni posao nije postavljen. Do tada pratiti broj redova/prostor i 429/503 stopu kroz postojeće besplatne alate.
- Osam browser regresija sada prolazi, uključujući reset, editor, upload grešku, listu i dve watchroom sesije sa prekidom veze. Upload dekodiranje/dimenzije sada proverava eksplicitna sharp 0.35.4 zavisnost. Završiti preostale scenarije navedene u `improvements.md`; pravi spoljni upload nije testiran.
- Lokalna public-schema backup/restore proba sa sintetičkim podacima je prošla (`npm run test:restore`); ne obuhvata Supabase Auth/Realtime/ACL niti produkciju. Pre puštanja proveriti zasebnu produkcionu backup proceduru i kvote DB/Realtime/email servisa. Ne kopirati produkcione podatke ili tajne u lokalne testove.
