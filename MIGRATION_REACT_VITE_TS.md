# MovieVault: plan migracije na React + Vite + TypeScript

Datum analize: 27. septembar 2026. Polazni commit: `477d9be74feaf468e755904f228f0699f3b029bd`. Status: predlog za implementaciju, migracija nije započeta. Dokument prati kod u ovom checkout-u, uključujući naknadno promenjen podrazumevani dev launcher.

## 1. Zaključak i preporuka

**Migracija je izvodljiva, bez prebacivanja baze, naloga ili postojećih podataka.** Projekat već koristi React 19 i TypeScript. Stvarna promena je zamena Next.js frontend infrastrukture Vite-om i izdvajanje funkcionalnosti koje Next trenutno izvršava na serveru.

Od 17 `page.tsx` fajlova, 15 su eksplicitne klijentske komponente. Preostala dva su početni server redirect i omotač media detalja sa metadata funkcijom. To čini SPA frontend razumnim izborom. Međutim, projekat ima i 36 API route fajlova, sa 50 eksplicitnih HTTP method ulaza kada NextAuth catch-all računamo kao GET i POST. Vite ne zamenjuje taj backend.

Predlog je da se rad podeli na dva jasno označena rezultata:

1. **Vite frontend sa postojećim Next backendom**, najpre kao lokalni međukorak. UI, URL-ovi i ponašanje mogu se uporediti bez istovremene promene autentifikacije. Ovo jeste migracija frontenda, ali nije potpuno uklanjanje Next.js-a.
2. **Vite frontend + zaseban Node.js/TypeScript API**, uz potpuno uklanjanje Next.js-a tek kada backend, sesije, keširanje i hosting prođu zasebne provere. Predloženi API okvir je Express, uz zadržavanje Prisma/Supabase i postojećih servisnih integracija.

Za hobi projekat preporučujem prvi rezultat kao obavezan kontrolni korak, a drugi kao uslovni završetak. Nije racionalno prepisivati proverenu autentifikaciju samo radi uklanjanja imena Next iz dependencies. Kandidat za Express auth je Auth.js, ali je njegov Express adapter trenutno označen kao eksperimentalan; to je stvarna odluka pre druge faze, a ne sitan detalj instalacije. [Zvanični status adaptera](https://authjs.dev/reference/express).

**Šta migracija donosi:** eksplicitnu granicu između browsera i servera, jednostavniji SPA entry point i routing, mogućnost nezavisnog frontend razvoja i manje Next-specifičnih modula u UI-u. Brži HMR, manji bundle ili niži račun nisu dokazani ovom analizom i moraju se izmeriti.

**Šta košta u složenosti:** umesto integrisanog framework-a održavaćemo routing, deploy povezivanje, auth integraciju, backend transport adaptere, keš i obradu slika. Ako je jedini cilj brzina razvoja bez konkretnog Next problema, ostanak na postojećoj arhitekturi je i dalje validna opcija.

## 2. Obuhvat i granice dokaza

Pregledani su:

- `package.json`, Next/Vercel/TypeScript/Tailwind/ESLint konfiguracija i postojeći dev/test launcheri;
- svih 17 page putanja, layouts/providers, middleware i Next importi kroz `src`;
- inventar svih API ruta, autentifikacija, permissions i ključni upiti za reviews, discussion, profile, watchlists, watchrooms i notifications;
- Prisma modeli, transakcioni watchlist helperi, reset lozinke, deljeni rate limiter, enrichment keš, privatni Realtime, AI streaming i upload;
- postojeći unit/integration/E2E testovi, njihov loader i Playwright setup;
- `improvements.md`, `LOCAL_DEVELOPMENT.md`, `PRODUCTION_RELEASE.md`, `DEPENDENCY_REVIEW.md` i projektni CLAUDE kontekst;
- aktuelna zvanična dokumentacija Vite, React Router, NextAuth/Auth.js i Vercel-a navedena uz predloge.

Ovo je statička analiza i implementacioni plan. Nije napravljen Vite prototip, nisu pokrenuti funkcionalni testovi migrirane aplikacije, nisu čitani produkcioni redovi, nisu menjani DB schema/RLS niti deployment. Raniji test rezultati nisu dokaz da će nova arhitektura raditi.

Postojeći dokumenti sadrže istorijske sekcije nastale pre produkcione isporuke. Njihove tvrdnje poput „deploy je sledeći korak” ili „migracija nije izvršena” ne treba koristiti kao aktuelni status infrastrukture. Ovaj plan polazi od trenutnog koda; live konfiguraciju proveriti ponovo pred stvarni cutover.

## 3. Trenutna arhitektura i zavisnosti

| Oblast | Provereno stanje | Posledica za migraciju |
| --- | --- | --- |
| Frontend | React `19.0.8`, TypeScript strict, Tailwind 3, SWR 2, React Hook Form/Yup | Zadržati biblioteke i izgled u prvom prolazu |
| Framework | Next `15.5.25`, App Router | Routing, layouts, redirect, error/loading boundaries i asset handling moraju dobiti zamene |
| Auth | NextAuth 4 Credentials + JWT; sopstveni `User` model i bcrypt hash | Nalozi nisu Supabase Auth korisnici; ne praviti auth migraciju pod izgovorom Vite-a |
| API | 36 route fajlova, 50 method ulaza, približno 2.700 linija u route fajlovima | Potrebna je prava serverska aplikacija, ne samo Vite dev proxy |
| Baza | PostgreSQL preko Prisma 6.5, 13 modela u šemi | Isti modeli, ID-evi, veze, indeksi i migraciona istorija |
| Realtime | Supabase private Broadcast, kratki server-issued tokeni, HTTP ponovna autorizacija | Ostaje zasebna integracija, nezavisna od izbora bundler-a |
| Podaci o naslovima | TMDB + OMDB, enrichment u `CachedEnrichedMedia` | Ostaju server-side zbog ključeva, kvota i DB upisa |
| Ostali servisi | Groq, YouTube, Cloudinary, Resend | Serverski pozivi ostaju u API-ju |
| Hosting | `vercel.json` gradi Prisma client + Next; repo remote je GitLab | Potrebni novi build/routing adapteri i provera stvarnog CI-ja |
| Lokalni režimi | Produkcioni `.env`, izolovani `.env.movievault.local`, guard skripte | Režimi moraju ostati eksplicitno razdvojeni |

Prebrojani importi daju konkretan obim mehaničkih zamena: `next/image` u 14 fajlova, `next/link` u 11, `next/navigation` u 17, `next/dynamic` u 2, `next/cache` u 4. `next-auth` ili njegovi podmoduli pojavljuju se u 34 TS/TSX fajla. Ove kategorije se preklapaju; nisu zbir nezavisnih fajlova.

Nisu pronađeni Server Actions, `next/font` ili `generateStaticParams` kao osnova aplikacije. Server rendering nije centralni način učitavanja poslovnih podataka. Nema pronađene implementacije service worker-a; manifest ne znači da aplikacija već ima offline režim.

### Postojeći tok zahteva

```text
Browser: React komponente + SWR + NextAuth client
  ├─ Next page/layout/middleware
  ├─ /api/* → Next route → session/validation/permissions → Prisma → Supabase PostgreSQL
  ├─ /api/* → serverski TMDB / OMDB / Groq / YouTube / Cloudinary / Resend
  └─ Supabase Realtime, token dobijen preko /api/realtime/session
```

## 4. Arhitektonske opcije

| Opcija | Prednosti | Trošak/rizik | Predlog |
| --- | --- | --- | --- |
| Zadržati Next | Najmanje promene, postojeći deploy/auth/keš | Frontend ostaje vezan za Next | Razumno ako nema jasnog razloga za migraciju |
| Vite SPA + postojeći Next API | Odvaja UI, čuva sesije i server logiku | Privremeno postoje dva build/runtime dela | Preporučen kontrolni korak |
| Vite SPA + Express TS API | Potpuno uklanja Next, jasno razdvaja odgovornosti | Auth, cache, transport i hosting moraju biti zamenjeni | Cilj pune migracije nakon dokazanih preduslova |
| Vite direktno na Supabase iz browsera | Na prvi pogled manje server koda | Zahteva novu auth/RLS arhitekturu; servisni ključevi i AI i dalje trebaju server | Ne preporučuje se za ovu migraciju |
| Vite + novi SSR/full-stack framework | Može rešiti SSR i routing integraciju | Uvodi još jednu framework migraciju | Van osnovnog plana |

React Router predlog je SPA routing, bez istovremenog prelaska na njegov full-stack/framework režim. SWR ostaje odgovoran za postojeći data fetching; ne uvoditi TanStack Query ili Redux bez zasebnog razloga. [React Router SPA instalacija](https://reactrouter.com/start/declarative/installation).

Vite ima zvanični `react-ts` template i trenutno zahteva Node 20.19+ ili 22.12+; projektni Node 22.23.2 zadovoljava tu osnovu. Pri implementaciji zaključati konkretne kompatibilne verzije Vite-a, React plugina i router-a u lockfile-u. Ne kombinovati ovo sa nadogradnjom React-a, Prisma-e i Tailwind-a na nove major verzije. [Vite zahtevi i template-i](https://vite.dev/guide/).

## 5. Predložena struktura pune migracije

Za ovu veličinu projekta dovoljan je jedan repo i jedan npm lockfile. Nije potreban Nx/Turborepo niti više publishovanih paketa.

```text
index.html
vite.config.ts
tsconfig.app.json
tsconfig.server.json
tsconfig.node.json
src/
  client/
    main.tsx
    app/                 # router, providers, auth boundary, error boundary
    pages/               # auth, home, media, lists, rooms, profile
    components/          # postojeće komponente i novi AppImage
    auth/                # klijentski auth interfejs i adapter
    lib/                 # fetcher, Realtime client, UI helperi
    styles/
  server/
    app.ts               # Express aplikacija bez listen side effect-a
    dev.ts               # lokalni HTTP listener
    routes/              # HTTP adapteri
    services/            # poslovne operacije, nezavisne od Next-a
    auth/                # session adapter, current user, permissions
    lib/                 # Prisma, rate limits, provider klijenti, email, cache
  shared/
    contracts/           # browser-safe DTO tipovi
    validation/          # samo čista validacija bez server importova
api/
  ...                    # Vercel Node entry adapter, oblik potvrditi hosting probom
public/                  # slike, ikone, statički manifest
prisma/                  # ista šema i neizmenjena migraciona istorija
scripts/                 # eksplicitni local/production launcheri i build
tests/                   # unit, HTTP contract, local integration, browser
```

Tokom prvog koraka stari `src/app/api`, `src/lib/auth.ts` i Next konfiguracija ostaju aktivni. Fajlove premeštati po grupama nakon zelenih provera; masovno pomeranje i auth rewrite u istom koraku otežavaju procenu regresija.

Pravila granice:

- `client` ne sme importovati `server`, Prisma runtime, Node crypto, bcrypt, sharp, Groq/Resend/Cloudinary klijente ili serverske env čitače.
- `shared` ne sme tranzitivno uvući `server`. Današnji `src/lib/validation/api.ts` sadrži `NextResponse`; mora se razdvojiti pre nego što postane deljeni modul.
- Server dobija korisnički identitet iz validirane sesije, nikada iz `userId` koji je browser poslao u body-ju.
- Shared DTO-i koriste JSON oblike datuma/stringova i javne selekcije korisnika. Prisma modeli nisu automatski bezbedan javni API.
- Dodati lint/import zabrane i proveru browser build-a. Ne koristiti Vite `define` da se ceo `process.env` ubaci u bundle.

## 6. Mapa svih stranica

Putanje ostaju kompatibilne, uključujući query parametre postojećih linkova i notifikacija. `movie` i `tv` imaju iste komponente ali moraju imati eksplicitno validiran media type. `(protected)` je Next route group, nije URL segment.

| Današnja URL putanja | Buduća odgovornost | Obavezna provera |
| --- | --- | --- |
| `/` | Root route čeka session pa bira `/home` ili `/login` | Bez kratkog prikaza privatnog sadržaja i redirect petlje |
| `/login` | Login page + auth adapter | Credentials error, loading, bezbedan `callbackUrl` |
| `/register` | Register page, postojeći API | Ista validacija i obrada konflikta |
| `/forgot-password` | Reset zahtev | Generički odgovor, lokalni Mailpit |
| `/reset-password?token=...` | Unos nove lozinke | Parametar sačuvan; expired/reused token |
| `/home` | Home page | Top Rated/Trending tabs, hero, kartice |
| `/search?query=...` | Search page | Query, history, reload, prazni rezultati |
| `/:media/:id` | Media detail | Dopustiti samo movie/tv; loading, not found, player |
| `/:media/:id/reviews` | Reviews page | Sopstvena/tuđa recenzija, paginacija |
| `/:media/:id/discussion` | Discussion page | `page` i postojeći link parametri, edit, Quill, scroll |
| `/my-reviews` | My reviews | Dodavanje/izmena/brisanje i SWR osvežavanje |
| `/my-watchlists` | Owned lists | Kreiranje, brisanje, modal navigacija |
| `/watchlists` | Community lists za prijavljene | Ne učiniti listu javnom promenom router-a |
| `/watchlists/:watchlistId` | Detail liste | Owner mutations, čitanje drugim prijavljenim korisnicima |
| `/watchrooms` | Moje sobe i pozivnice | Razlikovati invite od accepted članstva |
| `/watchrooms/:watchroomId` | Room page | Autorizacija, thread, Realtime, aktivnosti, season/episode |
| `/user/:userId` | Profil korisnika | Javni DTO bez email/credential podataka |

Ovo predstavlja 17 page fajlova; `/:media` predstavlja dve dozvoljene URL porodice. Dodati eksplicitni catch-all za nepoznatu stranicu. Statičke putanje poput `/watchrooms` moraju biti pravilno rangirane i ne smeju upasti u generički media route.

### Zamene Next frontend ponašanja

| Današnja funkcija | Predložena zamena | Detalj koji se ne sme izgubiti |
| --- | --- | --- |
| `next/link` | Router `Link` | `href` → `to`, otvaranje u novom tabu, stopPropagation na dugmićima kartica |
| `useRouter` | `useNavigate` i mali navigacioni helper | `push`, `replace`, back i scroll nisu mehanički isti API |
| `useParams` / `useSearchParams` | Router hook-ovi | Runtime validacija i `undefined`; React Router search hook vraća tuple |
| Protected layout | `RequireSession` + `Outlet` + app shell | API proverava dozvole i kada se frontend guard zaobiđe |
| `next/image` | `AppImage` preko native img + responsive provider URL-ovi | Dimenzije, `fill` CSS, loading, srcset/sizes, fallback, CLS |
| `next/dynamic` za Quill | `React.lazy` + `Suspense` | Odvojeni chunk, Quill CSS, isti sanitization tokovi |
| `loading.tsx` | Route/data loading komponenta | Route lazy loading i SWR data loading su odvojene stvari |
| `error.tsx`, `global-error.tsx` | React error boundary + API error UI | Render greške nisu isto što i rejected fetch |
| Metadata API | Statički head u `index.html` + title/meta po ruti | OG/favicons/viewport/theme/iOS safe area |
| `manifest.ts` | `public/manifest.webmanifest` | start_url, display, theme, sve ikone i maskable |

`reactStrictMode` je trenutno `false`. Vite template ne treba automatski da promeni ponašanje dodavanjem StrictMode-a usred migracije. Njegovo uključivanje odložiti dok efekti, socket cleanup, activity heartbeat i Quill ne prođu ponovljeno mount/unmount testiranje.

## 7. Autentifikacija i postojeći nalozi

### 7.1 Šta mora ostati isto

`src/lib/auth.ts` proverava sopstvenu `User` tabelu preko Prisma-e i bcrypt-a. JWT callback ponovo čita korisnika i poredi `credentialVersion`, HMAC izveden iz `hashedPassword` i `NEXTAUTH_SECRET`. Time promena/reset lozinke poništava prethodne sesije. Profil se osvežava iz baze, ne veruje se client-supplied username/image vrednostima.

Sačuvati:

1. Postojeće `User.id`, email vrednosti, bcrypt hash-eve i sve FK veze. Trenutna email lookup semantika je case-sensitive; lowercasing limiter ključa nije dozvola da se identitet naloga promeni.
2. Isto ograničenje bcrypt ulaza na 72 UTF-8 bajta, password pravila i dummy compare za nepostojeći nalog.
3. Postojeće login IP/account rate limite i ponašanje pri nedostupnom limiter skladištu.
4. DB provere credential binding-a na zaštićenim zahtevima. Provera JWT potpisa i expiry-ja sama nije dovoljna.
5. Promenu lozinke uz current-password proveru; reset token ostaje hashiran i atomski single-use.
6. Javne DTO-e bez email-a, reset tokena i password hash-a; sopstvena sesija može imati podatke potrebne vlasniku.

**Nema potrebe za Prisma Auth adapter tabelama, Supabase Auth importom korisnika, rehash/backfill poslom ili masovnim resetom lozinki.** Credentials + JWT može nastaviti da koristi postojeći user lookup.

### 7.2 Prvi korak: NextAuth ostaje na serveru

Predlog je mali klijentski interfejs `useAuth()` sa `status`, `user`, `signIn`, `signOut`, `refreshSession`. Na početku on delegira postojećem `next-auth/react` klijentu; potvrditi Vite bundling i `/api/auth` base path u prototipu. Ne uvoditi zavisnost od server delova NextAuth-a u browser.

Svi `/api/*` zahtevi iz browsera ostaju relativni i same-origin. Lokalni Vite proxy prosleđuje ih Next API serveru. NextAuth auth/app URL mora biti browser origin Vite-a, ne interni API port. Proveriti CSRF cookie, callback redirect, više Set-Cookie zaglavlja i secure-cookie razliku između HTTP lokalno i HTTPS hosting-a. [NextAuth client API](https://next-auth.js.org/getting-started/client).

Ne menjati cookie format i auth provider u istom koraku sa prvim ekranima. Postojeći `SessionProvider` i `UserContext` treba sakriti iza adaptera; kasnije konsolidovati user state da logout/session invalidation ne ostavlja starog korisnika u UI-u.

### 7.3 Potpuno uklanjanje NextAuth/Next server zavisnosti

Predloženi kandidat je `@auth/express` + Credentials provider + JWT strategy. **Adapter je eksperimentalan po zvaničnoj dokumentaciji.** Pre prihvatanja uraditi lokalni prototip sa zaključanim verzijama i svim auth ugovorima ispod. Ne pretpostaviti da su v4 i novi Auth.js cookie nazivi, enkripcija, callbacks ili client response format kompatibilni. [Express auth integracija](https://authjs.dev/reference/express).

Ako prototip uspe i eksperimentalna zavisnost je prihvatljiva:

- Prebaciti proverenu authorize i credential-version logiku iza novog adaptera, uz typed `requireUser` koji odbija i sesiju sa praznim user ID-em.
- Zadržati `/api/auth` mount path gde je podržano, a razlikama u login/session/update ugovoru prilagoditi samo klijentski auth adapter.
- Planirati jednu ponovnu prijavu pri promeni cookie formata, bez promene samih naloga ili lozinki. Ovu UX odluku potvrditi pre puštanja.
- Eksplicitno razdvojiti novu auth konfiguraciju od postojećeg HMAC secret-a. `NEXTAUTH_SECRET` trenutno služi i limiteru i Realtime topic derivaciji. Ne rotirati/renamovati njegovu vrednost kao usputni deo framework migracije. Ako se novi auth adapter konfiguriše preko `AUTH_SECRET`, serverski mapirati odobrenu vrednost i zasebno definisati koji secret ostaje za postojeće HMAC tokove.
- Proveriti JWT expiry i rolling refresh, logout, promenu lozinke, session update i ponašanje više tabova.

Ako adapter ne zadovolji uslove ili njegov status nije prihvatljiv, zadržati prvi rezultat. Alternativni auth sistem je zaseban dizajn/review, ne improvizovani JWT u localStorage-u. „Samo dodati jsonwebtoken” ne reprodukuje cookie, CSRF, revocation i session refresh bezbednost.

### 7.4 Bezbednosni kriterijumi za svaki auth adapter

- Cookie je HttpOnly, Secure na HTTPS i sa eksplicitnim SameSite/Path pravilima. Nema session tokena u localStorage-u, URL-u ili javnom Vite env-u.
- Sign-in/sign-out čuvaju bibliotekin CSRF protokol. Za poslovne mutacije definisati i proveriti same-origin/CSRF zaštitu, uključujući multipart upload i `/api/realtime/session`; NextAuth zaštita auth endpointa nije zaštita svih drugih ruta.
- `callbackUrl` prihvata samo lokalnu/same-origin destinaciju; odbiti spoljne i protocol-relative URL-ove. Današnji login direktno prosleđuje query vrednost router-u, zato je ovo obavezna tačka novog adaptera.
- Pouzdano konfigurisati reverse-proxy host/protocol/IP; ne prihvatati proizvoljni client forwarded host kao auth origin.
- `401` prazni privatni SWR cache i user state, zatvara Realtime i vodi na login. `403` prikazuje zabranu nad resursom, bez beskonačnog ponavljanja prijave.
- Za sopstvenu sesiju, korisničke podatke i realtime token vratiti `private, no-store`.
- Klijentski auth guard služi navigaciji; svaka API ruta samostalno sprovodi svoja pravila.

## 8. API migracija i ugovori

Ne prepisivati poslovnu logiku usput. Prvo izdvojiti servise iz Next handlera i pokriti ugovore, zatim promeniti HTTP adapter.

Predlog slojeva: `route → session → authorization → validation/limit → service → Prisma/provider`. Stvarni redosled pojedinih limita zadržati gde štiti skupe auth ili body operacije. `InputError`, status kodovi, `Retry-After`, JSON datumi i existing response envelopes moraju ostati kompatibilni.

Express nema Web `Request`/`Response` kao isti interfejs današnjih handlera. Posebno prilagoditi `readBodyBytes/readJson/readFormData`, body stream limit, abort signal i streaming response. Ne potrošiti request body u globalnom parser-u pa pokušati ponovo da ga pročita postojeći helper. Auth callback parser mora odgovarati auth biblioteci. Nepoznate API putanje vraćaju JSON 404, nepodržani metodi definisan 405/Allow ugovor, a nikada SPA HTML.

### Potpun inventar ruta

Tabela ispod opisuje postojeće dozvole, ne novu odluku da se katalog ili liste otvore gostima. Svaka putanja mapira se iz odgovarajućeg `src/app/api/.../route.ts` fajla; upload je `route.tsx`.

| Putanja | Metodi | Postojeća granica/posebnost |
| --- | --- | --- |
| `/api/auth/[...nextauth]` | GET, POST | NextAuth interne auth/session/CSRF operacije |
| `/api/register` | POST | Guest, validacija, bcrypt, limiter |
| `/api/forgot-password` | POST | Guest, generički odgovor, email/token |
| `/api/reset-password` | POST | Guest, single-use reset token |
| `/api/user/search` | GET | Sesija, javni user DTO, query granice |
| `/api/user/update` | POST | Sopstveni profil/password |
| `/api/user/:userId` | GET | Sesija, javni profil i ograničene kolekcije |
| `/api/upload` | POST | Sesija, multipart, limiter, sharp, Cloudinary |
| `/api/tmdb/highlighted-movie` | GET | Bez session gate-a, 30 min keš |
| `/api/tmdb/top-rated` | GET | Bez session gate-a, rangiranje, 1 h keš |
| `/api/tmdb/trending` | GET | Bez session gate-a, mediaType filter, 1 h keš |
| `/api/tmdb/search` | GET | Bez session gate-a, query validacija/enrichment |
| `/api/media/:media/:id` | GET | Bez session gate-a, provider + DB enrichment |
| `/api/media/:media/:id/recommendations` | GET | Bez session gate-a, 1 h keš |
| `/api/media/:media/:id/external-reviews` | GET | Bez session gate-a, provider |
| `/api/youtube/search` | GET | Bez session gate-a, provider quota |
| `/api/ratings/average` | GET | Bez session gate-a, DB agregat |
| `/api/ratings` | GET, POST | Sopstvena ocena, validacija 1–10 |
| `/api/reviews` | GET, POST | Sesija, filteri i postojeća upsert semantika |
| `/api/reviews/:reviewId` | DELETE | Samo vlasnik |
| `/api/discussion` | GET, POST | Sesija, media thread, paginacija |
| `/api/discussion/:messageId` | GET, PUT | Sesija za čitanje, vlasnik za izmenu |
| `/api/watchlists` | GET, POST | Sesija; sopstvene ili community liste |
| `/api/watchlists/:watchlistId` | GET, POST, DELETE, PUT | Sesija za čitanje; owner add/delete/refresh |
| `/api/watchlists/:watchlistId/:itemId` | DELETE | Vlasnik i pripadnost stavke listi |
| `/api/upvotes` | POST | Sesija, target type, duplicate/self-vote pravila |
| `/api/watchrooms` | GET, POST | Sesija, sopstvene sobe/pozivi, redakcija invite podataka |
| `/api/watchrooms/:watchroomId` | GET, PATCH, DELETE | Članstvo/poziv za prikaz, creator za promene |
| `/api/watchrooms/:watchroomId/members` | POST | Creator poziva postojećeg korisnika |
| `/api/watchrooms/:watchroomId/members/:userId` | PATCH, DELETE | Prihvatanje sopstvenog poziva; kick/leave pravila |
| `/api/watchrooms/:watchroomId/messages` | GET, POST | Accepted član/creator, thread, cursor i transakcija |
| `/api/watchrooms/:watchroomId/activity` | POST | Accepted članstvo, server timestamp, 204 odgovor |
| `/api/notifications` | GET | Samo primalac, poslednjih 30 + unread count |
| `/api/notifications/read` | POST | Samo sopstvene notifikacije |
| `/api/realtime/session` | POST | Sesija, private no-store, kratki topic token |
| `/api/ai/chat` | POST | Sesija, limiter, bounded conversation, text stream |

Auth catch-all interno opslužuje više konkretnih putanja; broj 50 nije tvrdnja da auth biblioteka ima samo dva endpointa. Katalog API je danas delom dostupan gostima iako su media stranice iza prijave. Tu razliku eksplicitno sačuvati ili promeniti zasebnom odlukom, ne slučajno dodavanjem globalnog auth middleware-a.

### Ugovori sa visokim rizikom od nenamerne promene

- `/api/reviews` može vratiti array, paginirani objekat ili jednu recenziju/null, zavisno od query-ja. Ne „ujednačavati” response shape pre migracije svih pozivalaca.
- `/api/watchlists?all=true` sa `page` parametrom vraća objekat, bez njega legacy array; `all=false` bira sopstvene liste. Prazan `page`, nevalidni brojevi i flagovi ostaju 400.
- Watchlist refresh vraća `{ data: ... }`, dodavanje stavke drugi oblik. Zadržati `FOR UPDATE`, transakciju i `(watchlistId, mediaType, tmdbId)` unique identitet.
- Upvote nije generički toggle: sačuvati proveru sopstvenog sadržaja, duplicate odgovor i konkurentni unique conflict.
- Pozvani, neprihvaćeni član ne dobija aktivni film, druge članove i chat kao accepted član. To važi i za list i detail rute.
- Room cursor je `createdAt + id`, sa odvojenim before/after parovima i proverenim thread-om. Samo timestamp nije dovoljno stabilan.
- `204` response nema JSON telo. Klijentski wrapper to mora razlikovati od JSON odgovora.
- JSON endpointi, multipart upload i AI plain-text stream moraju imati odvojene parsere; jedan univerzalni `response.json()` wrapper nije dovoljan.

## 9. Funkcionalnosti kojima treba posebna migracija

### 9.1 Next keš i provider kvote

Četiri rute koriste `unstable_cache`: highlighted movie (1.800 s), top-rated (3.600 s), trending (3.600 s), recommendations (3.600 s). SWR u browseru nije zamena za ovaj deljeni serverski keš.

`CachedEnrichedMedia` je odvojeni trajni keš. Postojeća logika proverava `(tmdbId, mediaType)`, osvežava stare podatke posle mesec dana, a skoro objavljene naslove najviše jednom dnevno. Neuspeo TMDB/OMDB lookup ne sme upisati lažno uspešan/fresh red; last-good podaci ostaju fallback. Legitiman OMDB odgovor bez IMDb/RT ocene nije nužno kvar niti razlog za beskonačan retry.

Predlog za potpuno uklanjanje Next keša bez nove DB migracije:

1. Za navedene javne, identične katalog GET odgovore koristiti eksplicitni CDN cache na uspešnim odgovorima, sa ključevima koji uključuju normalizovanu putanju i query.
2. Header-i se postavljaju samo na odgovore koji su potpuno javni. Nikada na sesije, profile, korisničke liste, poruke, notifikacije ili token rutu. Ne prosleđivati Set-Cookie uz javno keširan katalog odgovor.
3. Lokalan ograničen TTL/LRU cache i deduplikacija istovremenog fetch-a mogu umanjiti duple pozive po instanci, ali nisu deljeni ni trajni serverless cache.
4. Izmeriti ponašanje na više serverless instanci i cold start-ovima. Za highlighted movie CDN keš po regionu nije nužno isti globalni izbor filma kao dosadašnji server cache; tu razliku dokumentovati i prihvatiti ili blokirati punu migraciju do trajnog rešenja.
5. Ako CDN varijanta ne zadovoljava kvote/semantiku, zadržati Next cache deo do posebne odluke. Nova Postgres cache tabela bila bi opcioni, zasebno odobreni additive zahvat. Ne gurati katalog odgovore u `CachedEnrichedMedia` uz promenu njenog značenja.

Konfiguraciju proveriti na ciljanom hostingu, uključujući query-key, `Age`/cache hit signal, 4xx/5xx bez cache-a i lokalni bypass. Vercel dokumentuje cache kontrolu za proxy rewrite odgovore; ne pretpostaviti da svaki rewrite sam po sebi kešira. [Vercel rewrites i cache](https://vercel.com/docs/routing/rewrites).

Sačuvati postojeće Top Rated rangiranje: tri TMDB stranice, minimum glasova, Bayesian score i samo 20 enrichment rezultata. Migracija ne treba da vrati sirovi TMDB redosled. Postojeći highlighted/top-rated/trending fetch-evi nemaju svuda isti timeout kao ostali provider pozivi; zabeležiti to kao ograničenje i dodati bounded timeout u novom provider adapteru, sa contract testom.

### 9.2 Privatni Realtime i watchroom oporavak

Ostaje postojeća infrastruktura:

- Server izdaje token od 120 s za `movievault_realtime` ulogu i sopstveni `mv:user:...` topic.
- Topic zavisi od korisnika, password hash-a i postojećeg HMAC secret-a. Promena lozinke menja topic; stare konekcije ne dobijaju nove signale.
- Server bira primaoce: creator i accepted članovi, uz poseban signal uklonjenom članu da odbaci stari prikaz.
- Broadcast nosi invalidaciju, ne poruku ili kompletne privatne podatke. Browser ponovo traži podatke preko autentifikovanog API-ja.
- Klijent obnavlja token na oko 60 s, čisti socket/timere na logout/unmount i koristi HTTP polling kada Realtime ne radi.
- Room polling ostaje oko 10 s, notification polling oko 60 s; zadržati postojeće focus/dedupe kontrole.
- Activity heartbeat je 20 s u vidljivom tabu, online prozor 45 s, typing prozor 4 s uz lokalno throttling ponašanje.

Ključni fajlovi: `src/lib/realtimeServer.ts`, `src/lib/watchroomBroadcast.ts`, `src/app/components/RealtimeSync.tsx`, `src/lib/helpers/watchroomMessages.ts`, watchroom page i rute. Promena Next auth hook-a u novi auth hook ne sme napraviti duple pretplate, stare user teme ili beskonačna obnavljanja posle 401.

Nema potrebe za novim WebSocket serverom u Express-u, promenom Supabase RLS-a ili klijentskim INSERT dozvolama. Serverless API objavljuje preko postojećeg Supabase HTTP broadcast-a; socket konekcija je browser → Supabase.

Sačuvati svih 125 poruka u postojećem reconnect test scenariju, deduplikaciju po ID-u, stabilni cursor i odbacivanje odgovora iz prethodnog threada. Optimistički poslata poruka ne sme pomeriti recovery cursor preko poruka propuštenih offline.

### 9.3 AI streaming

`/api/ai/chat` trenutno vraća `text/plain; charset=utf-8` kao stream. To nije SSE JSON protokol i nije običan JSON odgovor.

Pri Express adapteru:

1. Zadržati ulazne limite: body 32.000 bajtova, 1–30 poruka, samo user/assistant uloge, 4.000 karaktera po poruci i 24.000 ukupno.
2. Zadržati serverski Groq klijent i TMDB tool loop, uključujući sequential tool calls, postojeći model/config, broj rundi i upstream cancel.
3. Stream prosleđivati inkrementalno; povezati disconnect/abort klijenta sa jednim AbortController-om i obraditi backpressure. Ne prekidati generaciju samo zato što je upload request body završen; razlikovati normalan završetak zahteva od prekida response konekcije.
4. Ne baferovati ceo odgovor kroz proxy/kompresiju. Nakon poslatih zaglavlja grešku završiti u postojećem stream formatu, ne pokušavati drugi JSON odgovor.
5. Proveriti Stop, Escape, navigaciju, retry i cleanup. `finally` ne sme drugi put zatvoriti prekinut stream.

Vercel Node runtime podržava streaming, ali sam taj podatak ne potvrđuje ovaj konkretan adapter/proxy put. Uraditi hosting probu sa sintetičkim sporim stream-om pre korišćenja stvarnog Groq-a. [Vercel runtime streaming](https://vercel.com/docs/functions/runtimes).

### 9.4 Upload i obrada slika

Potrebno je razlikovati dve odvojene funkcije:

- **Prikaz:** zamena `next/image` komponentom `AppImage`, uz TMDB veličine slika, Cloudinary transformacije gde imaju smisla, eksplicitne dimenzije i lazy loading. Ne pretvoriti sve postere u original-resolution download. Native img ne vraća automatski optimizacije Next image endpointa.
- **Upload:** `/api/upload` ostaje autentifikovani server endpoint sa limiterom, byte limitom, format/MIME proverom, sharp decode-om do 16 MP i Cloudinary upload-om. `sharp` i Cloudinary secret ostaju na Node serveru.

**Konkretan postojeći nesklad:** kod dozvoljava fajl od 5 MiB, dok Vercel dokumentuje maksimalni request payload od 4,5 MB. Multipart overhead dodatno zauzima prostor. Zato najveća dozvoljena lokalna slika ne mora proći produkcioni ingress. [Vercel body limit](https://vercel.com/docs/functions/limitations).

Predlog za migraciju je uskladiti UI i server limit na konzervativnih 4.000.000 bajtova uz ograničen multipart overhead i proveru na hostingu. To je eksplicitna mala promena proizvoda koju treba potvrditi. Ako mora ostati 5 MiB ili više, potreban je zaseban signed-direct-upload dizajn sa validacijom i kontrolom finalnog asset-a; ne preskočiti server validaciju samo da upload „proradi”.

`react-quill-new` i DOMPurify ostaju sa postojećim sanitization pravilima. Preneti bezbedne prikaze rich text-a, paste/edit testove i CSS. Preostali Quill dependency nalaz iz `DEPENDENCY_REVIEW.md` ne nestaje uklanjanjem Next-a.

### 9.5 Metadata, PWA i player

Današnji OG opis je uglavnom generički, a media stranice imaju generički Movie/TV Show metadata. SPA zato ne odbacuje već implementiran SSR katalog sa jedinstvenim SEO podacima za svaki naslov. Ipak, JS promena title/meta tagova nije zamena za HTML koji vide svi social crawler-i.

U `index.html` preneti title, description, OG/Twitter osnovu, favicon, apple ikonu, viewport-fit, theme i standalone Apple meta podatke. Manifest prebaciti u statički fajl uz iste icon putanje. Ne uvoditi service worker i offline API cache u ovom obimu.

Za buduće deljenje javnih watchlista sa bogatim preview karticama može trebati server-rendered metadata/prerender ruta. To je buduća funkcija, nije već prisutna osobina koju ovaj plan obećava.

YouTube fallback i `VidsrcPlayer` su nezavisni od Next-a. Sačuvati props za film/seriju, sezonu/epizodu, iframe/fullscreen ponašanje i layout. Ne dodavati CSP/sandbox pravila bez provere stvarnog player-a, jer postojeći kod već beleži nekompatibilnost sa sandbox atributom.

## 10. Konfiguracija, tajne i zaštita baze

### 10.1 Osnovno pravilo

**Ova migracija ne zahteva DB schema migraciju.** Zadržati `prisma/schema.prisma`, postojeće migracije, ID-eve, indekse i FK veze. Ne menjati RLS/grantove ili prelaziti na browser PostgREST pristup. Server nastavlja da koristi postojeći Prisma put.

Nema produkcionog seed-a, reset-a, `db push`, brisanja keša, copy-a stvarnih korisnika u fixture ili masovne promene lozinki. Test cleanup sme da radi samo nad sintetičkom lokalnom bazom. Čak i GET katalog endpoint može upisati enrichment keš, a auth operacije upisuju rate-limit brojače; „samo otvoriti stranicu” nije uvek read-only DB provera.

Testovi i probni Vite/Express serveri koriste lokalnu Docker bazu. Default `npm run dev` koji je korisnik tražio za realne naloge ne sme biti test launcher.

### 10.2 Trenutne komande, nakon zahteva korisnika

| Komanda | Baza / namena | Origin |
| --- | --- | --- |
| `npm run dev` | Produkcija, postojeći `.env`, stvarni nalozi | `http://127.0.0.1:3002` podrazumevano |
| `npm run dev:production` | Alias istog produkcionog launchera | Isti origin |
| `PORT=3003 npm run dev` | Produkcija, ručno izabran port | Auth/app URL prate port |
| `npm run dev:local` | Izolovana `.env.movievault.local` | Trenutno `http://127.0.0.1:3000` |
| `npm run test:local` | Sintetička Docker integracija | Baza na `127.0.0.1:55322` |
| `npm run test:e2e` | Zaseban local build/server | Trenutno `http://127.0.0.1:3001` |
| `npm run test:restore` | Disposable lokalne restore baze | Nije produkcioni backup |

`build` i `start` trenutno i dalje koriste guarded local launcher; promena default `dev` ne menja njihovu semantiku. U migraciji to eksplicitno dokumentovati umesto pretpostavke da sve npm komande koriste isto okruženje.

### 10.3 Predloženi režimi tokom migracije

Dok se novi frontend razvija, koristiti zasebne komande npr. `dev:vite:local` i `test:vite:e2e`. One učitavaju isključivo `.env.movievault.local`, podižu API i frontend zajedno i čiste procese na prekid. Ne oslanjaju se na to da je `npm run dev` već podignut.

Predlog portova za izolovani prototip: browser `127.0.0.1:5173`, API `127.0.0.1:5174`; E2E zaseban par 5175/5176. Ovo su predlozi koji zahtevaju izmenu guard-a, Playwright origin/network allowlist-a i Mailpit reset-link očekivanja. Danas guard strogo očekuje 3000/3001 za app URL i ne prihvata ove portove.

Svi browser zahtevi idu na frontend origin `/api`; proxy prosleđuje na loopback API. I browser i auth URL koriste isti host `127.0.0.1`, bez mešanja sa `localhost`. `strictPort`/ekvivalent treba da prekine startup ako je port zauzet, ne da neprimetno pomeri samo frontend i pokvari auth callback.

Puna migracija može zadržati `npm run dev` kao izričito odobren režim realnih naloga na 3002. Interni API dobija drugi slobodan port, ali browser-facing auth/app URL ostaje 3002. Test launcheri moraju i dalje odbijati hosted DB i nasleđeni produkcioni mode.

### 10.4 Env mapa

| Današnja vrednost | Vite browser | Server |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `VITE_SUPABASE_URL` | Eksplicitna server vrednost za Realtime publish |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `VITE_SUPABASE_ANON_KEY` | Po potrebi konfiguracija, nije service-role ključ |
| `NEXT_PUBLIC_APP_URL`, `NEXTAUTH_URL` | Za navigaciju relativne putanje | Kanonski browser-facing auth/reset URL |
| `DATABASE_URL`, `DIRECT_URL` | Nikada | Prisma runtime / kontrolisani DB alati |
| `NEXTAUTH_SECRET` / budući auth secret | Nikada | Sesije i postojeće HMAC funkcije uz eksplicitno mapiranje |
| `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET` | Nikada | Realtime publish/signing |
| `TMDB_API_KEY`, `OMDB_API_KEY`, `YOUTUBE_API_KEY`, `GROQ_API_KEY` | Nikada | Provider adapteri |
| Cloudinary ključevi, `RESEND_API_KEY` | Nikada | Upload i email |
| `MOVIEVAULT_REALTIME` | Ne treba privilegovana konfiguracija u browseru | Server odlučuje da li izdaje token |

Vite `VITE_*` promenljive postaju javne build-time vrednosti. Ne menjati samo prefiks na svim postojećim ključevima. Browser build treba da dobije minimalnu allowlist konfiguraciju; `.env` sa produkcionim tajnama ne sme postati Vite public config ili statički asset. [Vite env pravila](https://vite.dev/guide/env-and-mode).

U novim launcherima eksplicitno odvojiti režim podataka od `NODE_ENV`. `NODE_ENV=production` označava optimizovani build, ne automatsku dozvolu za produkcionu bazu. Današnji produkcioni launcher postavlja `VERCEL_ENV=production` radi postojećeg guard-a i Resend adaptera; to ponašanje ne treba nekritički širiti na testove. Novi server treba eksplicitno validiran target, a testovi moraju uklanjati nasleđene bypass flagove.

Prisma singleton, pooler kompatibilnost i connection limiti ostaju bitni i u Express-u. Ne otvarati novi PrismaClient za svaki request i ne koristiti direct/migration konekciju umesto postojeće runtime konekcije bez provere.

## 11. Hosting, besplatan režim i deploy

### 11.1 Predložena destinacija

Zadržati Vercel za statički Vite frontend i Node API, Supabase za postojeću bazu/Realtime i postojeće free naloge za ostale servise. Nema arhitektonske potrebe za plaćenim Redis-om, novim stalno uključenim VM-om ili hosted staging bazom.

To ne znači garanciju nultog računa ili neograničenog korišćenja. Novi build može promeniti broj provider/API zahteva, količinu slika i DB konekcija. Pred puštanje proveriti stvarne planove, aktuelne kvote i trenutnu potrošnju; ne aktivirati paid plan/add-on zbog migracije. [Vercel aktuelni limiti](https://vercel.com/docs/limits).

Preferirana topologija je **jedan javni origin i jedan koordinisani release**: statički frontend + `/api/*` Node handler. Pokušati da ostane isti Vercel projekat/domain. Vercel podržava Express kao Node backend, ali njegova automatska Express detekcija sama ne dokazuje da kombinovani Vite + API build radi sa željenim monorepo/root setup-om. To mora biti jedan od prvih prototipova. [Express na Vercel-u](https://vercel.com/docs/frameworks/backend/express), [Node function adapter](https://vercel.com/docs/functions/runtimes/node-js).

Ako taj zajednički build ne prolazi bez složene custom platform integracije, rezervna opcija su dva Vercel projekta u istom repo-u: frontend i API, sa `/api/*` reverse proxy-jem na frontend origin-u. Tada proveriti Cookie/Set-Cookie, auth host, streaming, timeoute, deployment protection i kvote. Ne uvoditi browser cross-origin API i CORS ako same-origin proxy rešava problem. Drugi projekat nije automatski druga baza.

### 11.2 Šta dokazuje rani hosting prototip

Bez produkcionih ključeva i DB pristupa, na sintetičkom preview-u proveriti:

- Vite statički asset dobija ispravan MIME i cache policy;
- duboki SPA URL otvara HTML aplikacije i posle refresh-a;
- `/api/health` i nepoznati `/api/...` vraćaju JSON, nikada `index.html`;
- prosleđivanje query parametara i dinamičkih route segmenata;
- više Set-Cookie zaglavlja, čitanje cookie-ja u sledećem zahtevu i redirect;
- inkrementalni spor stream i propagaciju prekida;
- multipart parsing, deployovan sharp/bcrypt/Prisma runtime bundle;
- maksimalno telo zahteva i funkcijsko trajanje prema stvarno uključenom Vercel compute režimu.

Hosted preview ne može direktno da pristupi Docker bazi na korisnikovom `127.0.0.1`. Za ovu proveru koristiti in-memory/sintetičke transport odgovore bez stvarnih naloga, a DB/auth integraciju proveravati lokalno. Ako zatreba puna hosted staging integracija, to je zasebna odluka o besplatnoj izolovanoj bazi. Ne povezivati preview automatski na produkciju i ne izlagati lokalnu bazu javnim tunelom.

### 11.3 Routing i build pravila

Redosled destinacija treba da bude: **API → postojeći statički fajlovi → SPA navigacione putanje → definisan 404**. Asset 404 ne treba maskirati HTML-om. Ne kopirati Vercel-ov generički SPA rewrite za sve putanje bez API izuzetka. [Vite SPA deep linking na Vercel-u](https://vercel.com/docs/frameworks/frontend/vite).

Za prvi lokalni međukorak postojeći `vercel.json` može ostati nepromenjen. Produkcioni prelazak na Vite zahteva eksplicitnu promenu framework/build/output podešavanja i proveru deploy artefakta, ne samo zamenu `npm run build`.

Predloženi finalni build zadaci: typecheck browser/server/config, Prisma generate, Vite build i odgovarajući Node function build/bundle. Nijedan build ne izvršava DB migracije, seed ili cleanup. Browser build ne inicijalizuje Prisma i ne fetch-uje realne podatke.

`.github/workflows/checks.yml` trenutno opisuje GitHub Actions, dok `origin` pokazuje na GitLab. Fajl nije dokaz aktivnog CI-ja na ovom repou. Proveriti da li postoji mirror/integracija; ako ne postoji, preneti provere u GitLab CI ili drugi stvarno aktivan runner. Vercel build nije zamena za sve testove. CI dobija sintetičku konfiguraciju i nikada produkcione DB tajne.

## 12. Paketi implementacije i uslovi za nastavak

Naredni paketi su plan, ne lista već urađenog posla. Procene trajanja nisu date. Svaki paket treba da ima pregledan diff i dokaz svojih izlaznih uslova pre zavisnog paketa.

### M0: Zabeležiti baseline i odluke

**Ulaz:** ovaj dokument i čisto razdvojene postojeće lokalne izmene.

**Posao:** sačuvati inventar URL/metod/response/auth ugovora; obeležiti postojeće testove; na lokalnim sintetičkim podacima zabeležiti glavne ekran-snimke, login/room/review tokove, bundle i broj zahteva. Proveriti Node/verzije i stvarni CI. Izabrati scope: samo frontend ili cilj bez Next-a, uz prvi korak kao checkpoint.

**Izlaz:** uporediv lokalni baseline, poznati postojeći problemi odvojeni od migracionih regresija, bez produkcionih upisa.

### M1: Vite + postojeći API prototip i hosting transport proba

**Zavisnost:** M0.

**Posao:** dodati Vite React TS entry i lazy router shell; podići Next API preko zasebnog guarded launcher-a; same-origin proxy; jedan login i jedan zaštićen read-only ekran nad lokalnim korisnikom. Paralelno u smislu redosleda posla pripremiti minimalni Vite + Node hosting artefakt sa sintetičkim health/cookie/stream odgovorima.

**Fajlovi:** novi `vite.config.ts`, `index.html`, `src/client/main.tsx`, launcher konfiguracija, odvojeni tsconfig; postojeći produkcioni build ostaje aktivan do dokaza.

**Izlaz:** login/logout/session rade kroz Vite origin; refresh dubokog URL-a radi; API 404 nije HTML; hosting adapter ume cookie i stream. Ako ovo ne radi, ne premeštati sve stranice.

### M2: Frontend platform sloj

**Zavisnost:** M1.

**Posao:** preneti provider redosled, notification UI, TopBar/ProfileDrawer, `RequireSession`, auth adapter, SWR cache reset, error boundary i `AppImage`. Podesiti Tailwind content putanje i CSS/Quill import. Preneti statički head i manifest.

**Izlaz:** stabilan shell na mobilnom/desktop prikazu, bez duplog mount ponašanja, bez tajni/server paketa u browser bundle-u, session expiry ne ostavlja privatni sadržaj.

### M3: Auth stranice i katalog

**Zavisnost:** M2.

**Posao:** login/register/forgot/reset, `/`, home/search, media detail, recommendations/external reviews, trailer i player. Zameniti router/image import-e uz postojeći backend i auth provider. Sačuvati relative API URL-ove.

**Izlaz:** lokalni reset kroz Mailpit; redirect nazad na traženi lokalni URL; movie/tv identitet, enrichment fallback, loading/error stanja i responsive slike odgovaraju baseline-u.

### M4: Recenzije, diskusije, profil i watchliste

**Zavisnost:** M3.

**Posao:** preneti remaining community stranice, Quill lazy load, sanitizaciju, modale, profile upload, paginaciju i SWR mutacije. Ne menjati legacy response envelopes. Uskladiti upload limit nakon odluke.

**Izlaz:** lokalni create/edit/delete/upvote tokovi i permissions prolaze; movie i tv istog TMDB ID-a ostaju različite stavke; tastatura/fokus/paste XSS regresije pokrivene.

### M5: Watchrooms, Realtime i AI frontend

**Zavisnost:** M2–M4.

**Posao:** preneti room/list UI, invite acceptance, activity, message recovery, video parametre i RealtimeSync auth hook. Preneti AI modal i AbortController tokove.

**Izlaz:** dva lokalna browser korisnika, invite/accepted/kick/leave/room delete, offline oporavak, promena threada i AI cancel rade. Privatni topic drugog korisnika odbijen.

**Kontrolna tačka A:** svi ekrani rade na Vite-u uz postojeći Next backend. Ovde se može zaustaviti uz pošten opis „frontend migriran, backend i dalje Next”. Za produkcionu isporuku ove tačke i dalje treba dokazati kombinovani hosting i reverse proxy, ne samo lokalni dev server.

### M6: Izdvojiti backend servise i auth prototip

**Zavisnost:** kontrolna tačka A.

**Posao:** `InputError`/čistu validaciju odvojiti od NextResponse; izdvojiti auth lookup, DTO selekcije, provider servise i transakcione operacije. Next route i dalje delegira tim servisima. U izolovanom Express prototipu implementirati novi session adapter nad istim sintetičkim User redovima.

**Izlaz:** isti postojeći bcrypt hash prijavljuje korisnika, profile refresh i password revoke rade; nisu dodate auth tabele. Status/rizik Auth.js Express adaptera i politika ponovne prijave izričito prihvaćeni. Ako auth gate ne prođe, ne prelaziti na full backend cutover.

### M7: Express HTTP API

**Zavisnost:** M6.

**Posao:** dodati sve rute iz inventara sa istim putanjama; krenuti od katalog/read ruta, zatim profile/reviews/lists mutacije, pa rooms/notifications. Uvesti `requireUser`, permissions, proxy/IP, CSRF i JSON error middleware; dodati odgovarajuće body parsere. Zadržati postojeće transakcije i rate-limit skladište.

**Izlaz:** svaki method/route iz inventara ima contract proveru kroz stvarni HTTP adapter. Statički `/user/search` i `/user/update` ne smeju biti progutani parametrizovanom `/user/:userId` rutom. Nepodržani metodi, nevalidan JSON, oversized body i forbidden resursi daju definisane odgovore.

### M8: Cache, upload, Realtime i streaming na novom serveru

**Zavisnost:** M7; rani hosting dokaz iz M1.

**Posao:** zameniti sva četiri `unstable_cache` mesta izabranom strategijom; preneti Realtime token/publish i email adapter; završiti multipart/Cloudinary/sharp i AI cancel/stream bridge. Proveriti bundling native paketa i Prisma engine-a za Vercel Linux runtime.

**Izlaz:** provider pozivi ostaju ograničeni, cache ne sadrži privatne podatke, reset ostaje atomski, upload i stream rade kroz isti transport kao deployment. Promena auth adaptera nije promenila HMAC teme ili limiter ključeve bez namere.

### M9: Uklanjanje Next-a i puna regresija

**Zavisnost:** M8.

**Posao:** ukloniti Next middleware/page/layout/api adaptere tek kada novi pozivaoci koriste zamene. Ukloniti `next`, `eslint-config-next`, Next tipove/plugin i obsolete override za Next-ov PostCSS tek posle provere dependency stabla. NextAuth v4 ukloniti kada ni client ni server ne zavise od njega. Obnoviti lockfile kontrolisanim dependency promenama.

Zadržati Tailwind 3/PostCSS konfiguraciju uz nove glob putanje. ESLint zameniti eksplicitnim TypeScript/React hooks pravilima; TypeScript browser/server imaju odvojene libs/env tipove. Vite transpilation nije typecheck, pa `tsc` ostaje obavezan.

**Izlaz:** nema runtime `next/*` import-a; fresh install, typecheck, lint, browser build i API bundle prolaze. Svi testovi koriste nove ulazne tačke; nema lažno zelenih testova koji proveravaju samo obrisanu/staro mockovanu Next implementaciju.

### M10: Puštanje i povratak

**Zavisnost:** M9 ili posebno odobrena frontend-only kontrolna tačka A.

**Posao:** konačna lokalna DB/E2E provera, synthetic hosted transport proba, pregled env/kvota, priprema rollback artefakta i stvarnog CI-ja. Tek uz odobrenje za taj release: commit/push kroz postojeći Git deploy i promene Vercel podešavanja. Sama izrada ovog plana nije odobrenje za migracioni deploy.

**Izlaz:** javni alias odgovara izabranom release commitu; API, deep links, login, assets i streaming su provereni u obimu koji je jasno naveden. Stari deployment i njegove build/env postavke dostupni su za povratak.

## 13. Plan verifikacije

### 13.1 Prenos postojećih testova

Postojeći suite već sadrži važne regresije; ne bacati ga zbog promene framework-a.

| Postojeća grupa | Prilagođavanje | Šta ostaje isto |
| --- | --- | --- |
| `tests/local-env.test.cjs` | Novi frontend/API origin-i i eksplicitni mode | Hosted DB zabranjen u testovima, bez `.env` fallback-a |
| `tests/api.test.cjs` | Mock NextAuth/NextResponse zameniti service/auth adapterom; dodati HTTP test sloj | Validacija, permission, limiter, race i abort očekivanja |
| `tests/query-validation.test.cjs` | Nova route mapa i cache adapter | Nevalidan query odbijen pre DB/provider poziva |
| `tests/external-contracts.test.cjs` | Novi upload/email adapter imports | Bez stvarnog email-a ili Cloudinary upload-a u unit testu |
| `tests/image-validation.test.cjs` | Putanja helpera, odobren novi byte limit | MIME/signature/decode i pixel budget |
| `tests/integration/local.test.cjs` | Novi service/HTTP entry, isti lokalni Prisma | Reset single-use, transactions, limiter konkurencija, cursor/activity |
| `tests/integration/realtime.test.cjs` | Novi auth bridge/session DTO | Own-topic-only, no client publish, removal i password rotation |
| `tests/e2e/local.spec.cjs` | Novi launcher/router, URL/network allowlist | Dve sesije, mobilni UI, reset, XSS, fokus, upload error, AI cancel |
| `scripts/verify-restore-local.cjs` | Samo putanje ako se menjaju | Disposable local restore; nema produkcionog backupa |

`tests/load-ts.cjs` trenutno transpajluje module sa `@/` mapom i eksplicitno mockuje Prisma/auth. Posle promene direktorijuma prilagoditi resolver ili ga zameniti standardnim TS test runner-om. Nije obavezno preći na Vitest ako Node test runner pokriva potrebe; eventualni Vitest služi UI testovima, ne kao dodatni paralelni suite bez razloga.

`scripts/e2e-local.cjs` i `playwright.config.cjs` trenutno direktno pozivaju Next build/start. Zameniti ih koordinisanim Vite build/serve + API startup-om, sa health čekanjem oba dela i pouzdanim gašenjem child procesa. `vite preview` služi lokalnom prikazu build-a, nije produkcioni API server. Ne koristiti već otvoreni `npm run dev`, jer sada namerno cilja produkciju.

### 13.2 Obavezna matrica prihvatanja

| Oblast | Scenariji | Dokaz |
| --- | --- | --- |
| Okruženje | Nedostajući local env, inherited prod flags, hosted URL, zauzet port | Proces prekida rad pre DB zahteva; nema tihog prelaska porta |
| Bundle | Sve client/shared putanje, sourcemap i static output | Nema privatnih env vrednosti, Prisma/bcrypt/sharp/server SDK-a u browser artefaktu |
| Routing | Direktan URL, refresh, back/forward, query, unknown URL | Sve stranice rade; API/asset 404 nisu HTML fallback |
| Auth | Validna/nevalidna lozinka, nepostojeći nalog, session expiry, više tabova | Ista account identity, čisti logout, bez stale user cache-a |
| Auth bezbednost | Cross-origin mutacije, CSRF, spoljni callbackUrl, lažni profile update | Zahtev odbijen, ne samo sakriveno dugme |
| Password | Promena sa current password, reset twice/concurrent, expired token | Jedan winner, stare sesije odbijene, tema rotirana |
| DTO/IDOR | Tuđi profil/recenzija/list item/room; invite bez acceptance | Javni DTO bez credential/email leak-a; isti ownership granice |
| Katalog | movie/tv isti ID, OMDB nema ocenu, provider timeout/bad response | Identitet i last-good fallback sačuvani, failure nije označen fresh |
| Cache | Različit mediaType/id/query, paralelni/cold zahtevi | Odvojeni ključevi, izmereni upstream pozivi, nijedan privatni odgovor u CDN-u |
| Watchlist | Duplicate concurrent add, refresh uz promenu sadržaja, delete stavke | Atomic rollback/409 i ispravan item ID, bez brisanja drugog media type-a |
| Watchroom | Invite/accept/kick/leave/delete, član promenjen tokom slanja | Nema pristupa bez prihvaćenog članstva, nema oživljenog članstva |
| Poruke | 125 poruka istog timestamp-a, offline reconnect, promena filma | Bez rupa/duplikata, stari thread ne prepisuje novi |
| Realtime | Own/other topic, token expiry, password change, reconnect/logout | Samo svoja tema, bez duplih kanala/timera, HTTP fallback radi |
| Upload | Dobar/malformiran/veliki/multipart body bez Content-Length | Odbijanje pre provider-a; validna slika prolazi adapter; kontrola se oporavlja |
| Rich text | Paste hostile HTML, stored content, edit/read-only prikaz | Sanitizovan render i funkcionalan editor |
| AI | Prvi chunk pre završetka, Stop/Escape/unmount, upstream error, retry | Nema baferovanja celog odgovora; abort stiže do provider-a |
| Email | Poznat/nepoznat email, neuspešna isporuka, reset link origin | Generički odgovor, conditional cleanup, Mailpit lokalno |
| UI | Mobile/desktop, keyboard, nested modal Escape/focus, avatar/poster | Bez regresije osnovnog izgleda i pristupačnosti |
| Deploy | Hosted deep link, API JSON, cookies, stream, native modules | Stvarni preview artefakt, ne samo lokalni dev server |

U unit testovima koristiti mock provider odgovore. U lokalnim integracijama koristiti Docker i sintetičke naloge. Stvarni Cloudinary/Resend/Groq/video tokovi zahtevaju zasebno evidentiranu ručnu proveru i odobrenu servisnu potrošnju. Mock upload ili HTTP 200 login stranice ne dokazuju uspešnu produkcionu prijavu/upload/generaciju.

Pre cutover-a uporediti oba frontenda/backenda na istim kontrolisanim fixture skupovima, ali mutacione scenarije izvršavati odvojeno, sa vraćenim lokalnim baseline-om. **Ne slati istu mutaciju paralelno starom i novom produkcionom backendu radi poređenja.**

### 13.3 Merenja pre odluke o koristi

Prikupiti pre/posle vrednosti, bez proizvoljnog obećanja poboljšanja:

- Hladno pokretanje dev servera i HMR za običnu komponentu.
- Initial compressed JS/CSS i odvojeni Quill/AI/watchroom chunks.
- Broj i veličina slika na home/detail stranici, LCP/CLS na istom uređaju i mreži.
- Broj session, polling i provider poziva za isti korisnički tok.
- API latency, cold start, vreme do prvog AI chunk-a, cancellation delay.
- DB konekcije i limiter/enrichment upisi za isti obim rada.

Prihvatljiv rezultat je funkcionalni i bezbednosni paritet bez materijalne regresije. Ako Vite samo premesti složenost i znatno poveća provider/DB potrošnju, checkpoint odluka može biti da se puna migracija odloži.

## 14. Produkcioni prelazak i rollback

### Preduslovi

1. Dogovoren scope, auth adapter i politika ponovne prijave; završene odgovarajuće M0–M9 provere.
2. Zabeleženi prethodni commit/deployment ID, framework/root/build/output podešavanja i spisak env imena, bez kopiranja tajni u dokument.
3. Uspešan build novog artefakta bez produkcionih DB poziva i bez izvršavanja migracija.
4. Potvrđeno da novi i stari backend koriste istu neizmenjenu šemu i iste poslovne identitete.
5. Pregledan browser build zbog slučajnog izlaganja ključeva. Posebno proveriti `VITE_*`, source maps i javni direktorijum.
6. CI za stvarni remote aktivan ili obavezne lokalne provere eksplicitno dokumentovane; uspešan Git push i Vercel Ready su odvojeni signali.

### Redosled puštanja

1. Finalne provere nad lokalnom sintetičkom bazom; zatim sintetički hosted transport preview.
2. Uporediti finalni route/env/build manifest sa inventarom u ovom dokumentu.
3. Uz odobren release, promeniti hosting konfiguraciju i pustiti frontend/API kao usklađenu verziju. Sa dva projekta prvo proveriti kompatibilan API, zatim promeniti frontend proxy; ne ostaviti stari frontend na nekompatibilnom auth/API ugovoru.
4. Potvrditi javni alias i commit koji je stvarno aktivan.
5. Ručno proveriti osnovni login/navigaciju i odobrene tokove. Produkcija nije mesto za synthetic seed, reset race, spam/limit ili destructive CRUD test suite.
6. Pratiti 401/403/5xx, auth redirect petlje, provider quota, DB konekcije, Realtime reconnect i prvi AI chunk. Navesti koje realne integracije jesu, a koje nisu proverene.

### Kada vratiti prethodni deployment

Rollback je potreban ako validni nalozi masovno ne mogu da se prijave, privatni podaci postanu dostupni pogrešnom korisniku, API vraća HTML, poruke/room state gube konzistentnost, ili provider/DB potrošnja nekontrolisano raste.

Vratiti prethodni provereni frontend/API artefakt i pripadajuće routing/build/env postavke. Ako su dva projekta, vratiti kompatibilan par ili proxy koji vodi na odgovarajuću verziju. **Ne vraćati bazu unazad i ne resetovati produkcione podatke.** Pošto osnovni plan ne menja šemu, rollback je aplikacioni. Korisničke promene napravljene tokom rada nove verzije ostaju validni podaci u istoj bazi.

Cookie prelaz rešiti unapred: u frontend-only fazi isti auth backend može očuvati sesije; u full auth prelazu novi cookie namespace i jedna ponovna prijava su jednostavniji od rizičnog dvostrukog dekodiranja. Ako stari cookie ostaje radi rollback-a, logout nove verzije mora ga takođe ukloniti da se odjavljena sesija ne pojavi ponovo pri povratku. Po potrebi je nova prijava potrebna i posle rollback-a. Ne rotirati zajedničke secrets kao rollback alat bez zasebnog razloga.

Lokalna restore proba iz ranijeg rada nije produkcioni backup. Pošto ovaj plan ne predviđa DDL ili bulk data promene, nema DB restore koraka. Svaka kasnije predložena nova tabela/policy/auth migracija izlazi iz te pretpostavke i zahteva svoj pregled.

## 15. Rizici i odluke pre implementacije

| Rizik | Konkretan uzrok | Odluka/provera |
| --- | --- | --- |
| Auth regresija | Promena NextAuth v4 adaptera, cookie-ja i callbacks | Prvo ostaviti auth, zatim izolovan auth prototip i odluka o experimental paketu |
| Gubitak revocation-a | Novi JWT middleware proverava samo potpis | Obavezna DB credential-version provera i reset regression |
| Izlaganje tajni | Preimenovanje celog env-a u `VITE_*` ili shared server import | Minimalna allowlist, import granice, build scan |
| Produkcioni test upis | `npm run dev` sada koristi stvarnu bazu | Migration/test komande uvek eksplicitno local, bez fallback-a |
| Veća potrošnja | Gubitak `unstable_cache` i Next image optimizacije | Dokaz cache-a, responsive slike i pre/posle merenja |
| Upload radi samo lokalno | 5 MiB file limit prelazi Vercel ingress | Dogovoreni manji limit ili zaseban signed upload dizajn |
| Stream kasni/ne prekida se | Body adapter/proxy baferuje ili gubi abort | Hosted sintetički stream + browser Stop provera |
| API dobija HTML | SPA catch-all proguta API | API precedence i 404/method contract provere |
| Lažno zelen CI | GitHub workflow u GitLab repou | Potvrditi mirror ili aktivirati odgovarajući CI |
| Preširok scope | Istovremeno Vite, novi auth, nove liste, major upgrades | Zadržati postojeće ponašanje i checkpoint A |

Predložene odluke za korisnika, bez blokiranja same izrade plana:

1. **Da li je cilj Vite frontend ili potpuno uklanjanje Next-a?** Predlog: frontend checkpoint obavezan, full uklanjanje tek nakon dokaza i prihvatanja dodatnog održavanja.
2. **Da li je prihvatljiva jednokratna ponovna prijava?** Predlog: da za full auth prelaz; nalozi i lozinke ostaju isti.
3. **Da li je eksperimentalni Auth.js Express adapter prihvatljiv nakon lokalnog prototipa?** Predlog: ne pretpostavljati saglasnost; bez nje zadržati Next auth backend dok se ne izabere održiva alternativa.
4. **Da li upload limit može biti 4.000.000 bajtova?** Predlog: da, radi konzistentnog lokalnog i Vercel ponašanja; veći upload je zaseban posao.
5. **Da li je dovoljno zadržati sadašnji generički link preview/SEO?** Predlog: da za migraciju. Gostujuće liste i per-title social kartice ostaviti za sledeću funkcionalnost.
6. **Da li su dva besplatna Vercel projekta prihvatljiva ako jedan kombinovani deploy ne prođe jednostavan prototip?** Predlog: prvo pokušati jedan projekat/origin; dva samo kao proverena rezerva, bez nove plaćene baze.

## 16. Šta namerno ostaje van migracije

- Novo deljenje watchlista gostima, visibility model i javne media stranice.
- Novi dizajn, veći refaktor ogromnih stranica i sve F4/F5 funkcionalnosti iz `improvements.md`.
- Supabase Auth prelaz, promena primarnih ID-eva, email normalization/backfill i nova session tabela.
- Novi ORM, GraphQL/tRPC, global state framework ili sveobuhvatan dependency upgrade.
- Plaćeni Redis, queue, hosted staging ili druga infrastruktura bez konkretnog razloga.
- Offline PWA/service worker i cache privatnih API odgovora u browser storage-u.
- Promena politike produkcionog čišćenja/retencije, automatske DB migracije pri deployu ili DB rollback.

Usko vezane izmene potrebne za bezbedan adapter, kao auth callback sanitizacija, byte limit usklađivanje ili eksplicitni cache policy, imaju zasebno vidljiv diff i proveru. Ne predstavljati ih kao mehaničko premeštanje fajlova.

## 17. Završni kriterijumi

### Frontend migracija je završena kada

- svih 17 page slučajeva radi kroz Vite i router, sa istim API ugovorima;
- browser nema Next page/image/navigation runtime zavisnost, uz eventualno privremeni NextAuth client adapter;
- login/session, reset, community tokovi, Realtime, upload i AI ponašaju se kao baseline;
- lokalni i produkcioni data režimi su eksplicitni, a testovi ostaju lokalni;
- jasno je dokumentovano da backend i dalje koristi Next.

### Puna migracija je završena kada dodatno

- svih 36 route porodica i 50 method ulaza radi preko novog Node API-ja;
- nema runtime Next/NextAuth v4 zavisnosti u novoj aplikaciji;
- auth, cache, image rendering, streaming i deploy zamene su dokazane;
- Prisma šema i postojeći korisnički identiteti nisu promenjeni zbog migracije;
- aktivni CI/build pipeline za ovaj remote i rollback postupak su provereni;
- stvarni produkcioni release, ako je odobren i izvršen, zasebno je evidentiran sa commitom, deploymentom i granicama provere.

## 18. Indeks dokaza i referenci

Repo fajlovi su relativni da linkovi rade i u Git prikazu:

| Tema | Primarni izvor |
| --- | --- |
| Verzije i komande | [package.json](package.json), [.nvmrc](.nvmrc), [next.config.ts](next.config.ts), [vercel.json](vercel.json) |
| Nalozi i sesije | [auth.ts](src/lib/auth.ts), [middleware.ts](src/middleware.ts), [providers.tsx](src/app/providers.tsx) |
| Baza i transakcije | [schema.prisma](prisma/schema.prisma), [prisma.ts](src/lib/prisma.ts), [watchlistWrites.ts](src/lib/watchlistWrites.ts) |
| Lokalna izolacija | [local-env.cjs](scripts/local-env.cjs), [local.cjs](scripts/local.cjs), [production-local.cjs](scripts/production-local.cjs) |
| Validacija i limite | [validation/api.ts](src/lib/validation/api.ts), [rateLimit.ts](src/lib/rateLimit.ts), [rateLimitStore.ts](src/lib/rateLimitStore.ts) |
| Enrichment i cache | [mediaEnrichment.ts](src/lib/helpers/mediaEnrichment.ts), [top-rated](src/app/api/tmdb/top-rated/route.ts), [trending](src/app/api/tmdb/trending/route.ts) |
| Realtime | [realtimeServer.ts](src/lib/realtimeServer.ts), [RealtimeSync.tsx](src/app/components/RealtimeSync.tsx), [watchroomMessages.ts](src/lib/helpers/watchroomMessages.ts) |
| Upload/AI | [upload](src/app/api/upload/route.tsx), [image validation](src/lib/validation/image.ts), [AI route](src/app/api/ai/chat/route.ts), [Groq client](src/lib/groqClient.ts) |
| Test infrastruktura | [tests](tests), [E2E launcher](scripts/e2e-local.cjs), [Playwright config](playwright.config.cjs), [CI fajl](.github/workflows/checks.yml) |
| Prethodni rad | [improvements.md](improvements.md), [LOCAL_DEVELOPMENT.md](LOCAL_DEVELOPMENT.md), [PRODUCTION_RELEASE.md](PRODUCTION_RELEASE.md), [DEPENDENCY_REVIEW.md](DEPENDENCY_REVIEW.md) |

Zvanične online reference su proverene tokom ove analize i povezane uz relevantne tvrdnje. Njihovi hosting limiti, verzije i eksperimentalni status treba da se ponovo provere kada implementacija počne. Konkretna arhitektura i redosled paketa u ovom dokumentu su preporuka izvedena iz projekta, nisu obećanje hosting provajdera niti rezultat izvršenog Vite prototipa.
