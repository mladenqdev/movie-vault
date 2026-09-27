# Lokalni razvoj MovieVault-a

Podrazumevani `npm run dev` koristi produkcionu bazu i postojeće naloge, po izričitom zahtevu korisnika. Izolovani razvoj (`npm run dev:local`) i integracioni/E2E/restore testovi koriste lokalni Supabase u Dockeru. Produkciona baza nije test okruženje. Ne koristiti `prisma db push`, `migrate reset`, `db pull`, `supabase link` ili udaljene migracije tokom lokalnih provera.

## Pokretanje

Za postojeće produkcione naloge pokrenuti `npm run dev` i otvoriti `http://127.0.0.1:3002`. Komanda čita ignorisani `.env`; Docker nije potreban. Izmene kroz aplikaciju deluju na stvarne podatke. `npm run dev:production` ostaje alias istog launchera. Drugi port: `PORT=3003 npm run dev`; auth i app URL automatski prate port. Launcher ne pokreće migracije ili seed.

Postupak ispod koristi izolovanu Docker bazu i sintetičke naloge, preko `npm run dev:local`.

Potrebni su Node.js 22.23.2 (`.nvmrc`), Docker, Supabase CLI i PostgreSQL `psql` klijent. Pokrenuti Docker, a zatim iz root-a projekta:

```sh
supabase start
npm run local:setup
npm run local:migrate
npm run local:realtime
npm run local:seed
npm run dev:local
```

`local:setup` se izvršava jednom i odbija da prepiše postojeći lokalni fajl. Piše lokalne konekcije i slučajni NextAuth secret u git-ignorisan `.env.movievault.local`, sa dozvolama 0600. Ne kopira postojeći `.env`, korisnike ili spoljne API ključeve.

- Aplikacija: http://127.0.0.1:3000
- Lokalna baza: `127.0.0.1:55322`, database `postgres`
- Supabase API: http://127.0.0.1:55321
- Studio: http://127.0.0.1:55323
- Mailpit: http://127.0.0.1:55324 (reset emailovi ostaju ovde)
- Test nalozi: `alice@movievault.test`, `bob@movievault.test`, `carol@movievault.test`
- Test lozinka: `LocalMovie123!`

`local:migrate` primenjuje postojeće migracije samo na lokalnoj bazi. `local:seed` dodaje sintetičke naloge i ne prepisuje postojeće naloge. Integracioni testovi kreiraju privremene podatke sa jedinstvenim identifikatorima i uklanjaju isključivo svoje podatke.

## Zaštita od pogrešne konfiguracije

Npm skripte za dev:local/build/start/local:migrate/local:seed/test:local prvo čitaju eksplicitni lokalni fajl. Proveravaju očekivane hostove, portove i ime baze; nedostajući fajl, udaljeni URL i query parametri prekidaju izvršavanje. Nasleđeni deployment flagovi se uklanjaju. Poznate promenljive za spoljne servise se prazne ako nisu eksplicitno navedene lokalno. Podrazumevani `dev` je zaseban produkcioni launcher i ne koristi se za automatizovane testove.

Next i Prisma mogu ispisati „Environment variables loaded from .env“. To je poruka njihovog dotenv loadera: vrednosti koje je lokalni launcher već postavio imaju prednost, uključujući prazne spoljne ključeve. Testovi proveravaju izolaciju konfiguracije. Ne zaobilaziti launcher direktnim Prisma komandama.

Next config i Prisma singleton dodatno proveravaju lokalnu konfiguraciju van `VERCEL_ENV=production`. Ovaj izuzetak čuva postojeći produkcioni runtime; nije dozvola za produkcione testove. `vercel-build` više ne sadrži automatsko izvršavanje migracija. Deploy i produkcione izmene nisu izvršeni niti odobreni ovom implementacijom.

`local:setup` ne kopira servisne ključeve. Za ručno testiranje 27. septembra u `.env.movievault.local` eksplicitno su dodati postojeći TMDB/OMDB/Groq/YouTube ključevi i tri Cloudinary polja, bez kopiranja produkcionih DB/Supabase konekcija. Launcher koristi samo eksplicitne lokalne vrednosti, ne nasleđuje servisne ključeve iz `.env`. Posle promene lokalnog env fajla restartovati aplikaciju. Jedinični testovi koriste mock odgovore. Password-reset link se i dalje dostavlja samo u lokalni Mailpit; Resend nije uključen. Ne unositi produkcione DB URL-ove radi uključivanja funkcija.

## Ručno testiranje i servisna konfiguracija, 27. septembar

Postojeći lokalni env i Docker volumeni su sačuvani. Za ovo pokretanje `local:migrate` nije imao nove migracije, `local:realtime` je obnovio lokalne grantove, a `local:seed` obezbedio sintetičke naloge. Kada `.env.movievault.local` već postoji, preskočiti `local:setup`, jer namerno odbija prepisivanje. Automatski testovi nisu ponovo pokretani.

Za više sesija koristiti Alice u običnom prozoru i Bob u incognito prozoru. Za promenu lozinke/reset koristiti Carol da glavni test nalozi ostanu dostupni. Seed ne vraća lozinku postojećem nalogu ako je ona promenjena kroz aplikaciju.

| Oblast | Ručna provera i očekivanje |
| --- | --- |
| Profil/upload | Postaviti sliku, Save i refresh; slika/username ostaju. Neispravan fajl ili slika preko 5 MB daju poruku, kontrole ostaju upotrebljive. |
| AI | Stvarni odgovor stiže postepeno; Stop i zatvaranje prekidaju zahtev; sledeće pitanje može da se pošalje. |
| Player/traileri | Otvoriti film, pokrenuti player/trailer; kod serije menjati sezonu/epizodu; zatvoriti player. |
| Katalog | Pretraga, detalji, preporuke i movie/TV prikaz rade; nema prazne stranice pri nedostajućoj OMDB oceni. |
| Watchliste | Kreiranje, dodavanje, refresh i brisanje; duplikat je odbijen, druga stavka ostaje, sadržaj preživi refresh. |
| Ocene/editor | Dodati i promeniti ocenu, recenziju i diskusionu poruku; probati formatiranje/paste i ponovnu izmenu. Poruka se odmah pojavi i ostaje posle refresh-a. |
| Watchroom | Poziv i prihvatanje između Alice/Bob, poruke u oba smera, typing, promena naslova/epizode i notifikacije. Uklonjeni Bob gubi pristup porukama. |
| Lozinka/reset | Pogrešna trenutna lozinka je odbijena. Mailpit reset link menja lozinku; stara lozinka i već iskorišćeni link ne rade. |
| Mobilni prikaz/fokus | Na oko 360 px nema horizontalnog skrola; modal podržava Tab, Shift+Tab i Escape. |

Prioritet su stvarni upload, AI, player i traileri, jer dosadašnji automatizovani testovi koriste kontrolisane odgovore servisa.

**Cloudinary ispravka:** prijavljeni upload 500 pratila je serverska greška 401 `cloud_name is disabled`; lokalni env nije imao Cloudinary konfiguraciju. Dodati su `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` i aplikacija je restartovana. Read-only autentifikovani ping vratio je 200. Naknadni uspešan upload, Save i refresh korisničkog profila još nisu potvrđeni.

**Enrichment nalaz:** direktni OMDB odgovori za Resident Evil, Unabomber i One Last Shot bili su uspešni, ali bez dodatnih ocena (`Ratings: []`, `imdbRating: N/A`). Njihov lokalni keš nastao je posle podešavanja ključeva. The Love Hypothesis imao je Metacritic, a The End of Oak Street i The Odyssey sve tri dodatne ocene. Sam TMDB prikaz zato nije dokaz greške enrichment-a. Nalaz se odnosi na odgovore od 27. septembra, koje provajder kasnije može promeniti.

## Provere

```sh
npm test
npm run test:local
npm run typecheck
npm run lint
npm run build
```

Prva komanda koristi mock zavisnosti bez baze. Druga zahteva pokrenutu lokalnu bazu i istu strogu proveru URL-ova kao migracije. Build koristi lokalni launcher. CI workflow radi jedinične testove, typecheck i lint bez DB ili servisnih tajni; ne deployuje, ne pokreće migracije i ne uključuje integracione/E2E testove.

## Promene ponašanja koje treba pregledati pre deploya

- Watchroom i notifikacije koriste privatne Realtime signale i autentifikovani API za podatke. HTTP polling ostaje rezervni transport: watchroom 10 s, diskusije 15 s, notifikacije 60 s, uz pauzu za skrivene tabove. Online/typing koristi serverom potvrđenu aktivnost članova, opisanu ispod.
- Promena lozinke zahteva trenutnu lozinku i ponovnu prijavu. Provera API sesije čita korisnika iz baze i vezuje token za trenutni hash lozinke preko HMAC-a. Stari tokeni bez te veze zahtevaju novu prijavu posle budućeg deploya. Middleware ne proverava bazu; API proverava opoziv kroz NextAuth callback.
- Stari plaintext reset linkovi neće raditi nakon budućeg deploya nove implementacije. Korisnik tada traži novi link. Nikakvo masovno menjanje postojećih reset tokena nije potrebno niti je rađeno.
- Brojači zahteva sada koriste zajedničku PostgreSQL tabelu. Nisu uvedeni plaćeni servisi; limiter, polling i dodatne sesijske provere povećavaju broj DB poziva i treba ih pratiti pre produkcionog puštanja.

## Watchlist integritet i AI prekid

Lokalna baza sadrži unique indeks nad `(watchlistId, mediaType, tmdbId)`. Nova migracija samo kreira indeks i odbija postojeće duplikate; ne sadrži deduplikaciju ili brisanje. Nije izvršena na produkciji. Novi POST serijalizuje upise po listi i bez tog indeksa, ali stari deployment ili drugi direktni DB pisci nemaju tu aplikativnu zaštitu.

PUT osvežava sve stavke i serverski datum u jednoj transakciji. Nepotpuni spisak, nestala ili tuđa stavka daje konflikt bez delimičnog osvežavanja. Maksimum je 500 stavki/2 MB; ovaj limit ne sprečava čitanje ili pojedinačno dodavanje u veću postojeću listu.

Zatvaranje AI modala sada prekida zahtev, Groq stream i aktivni TMDB alat. Automatski testovi koriste mock provajdere i nisu trošili njihove kvote. Browser E2E sada proverava lokalni streaming, Stop, Escape, novi zahtev i oporavak posle 429.

## Lokalni reset email i validacija zahteva

`src/lib/email.ts` van produkcionog Vercel okruženja proverava lokalnu konfiguraciju i šalje isključivo na fiksni `http://127.0.0.1:55324/api/v1/send`. Redirect je zabranjen, timeout je 5 s i nema fallback-a na Resend. Adapter koristi [zvanični Mailpit HTTP API](https://mailpit.axllent.org/docs/usage/sending-messages/). Resend se koristi samo u postojećem produkcionom runtime-u; u ovom radu nije pozivan.

Sa pokrenutim lokalnim Supabase-om moguće je zatražiti reset za sintetički nalog kroz aplikaciju, otvoriti Mailpit, pa otvoriti lokalni reset link. `npm run test:local` automatizuje isporuku, proveru da DB čuva hash, promenu lozinke i odbijanje ponovne upotrebe tokena. Test poruka ostaje u Mailpit-u radi pregleda; njen link je već potrošen, a privremeni test nalog uklonjen. Nema slanja na stvarne adrese.

Sve JSON mutacije izvan NextAuth protokola sada koriste ograničen parser. Watchroom komande proveravaju akciju, tip medija, poster URL i numeričke granice sezone/epizode. Ovo nije provera postojanja epizode u TMDB katalogu. Multipart upload sada ima ograničeno čitanje celog tela; validacija svih query parametara ostaje zaseban zadatak.

Neispravan JSON ili `ids` u označavanju notifikacija sada daje 400 bez upisa. POST bez tela i dalje označava sve notifikacije trenutnog korisnika, radi kompatibilnosti sa postojećim zvonom.

## Distribuirano ograničavanje zahteva

`RateLimitBucket` je nova server-only tabela, kreirana samo lokalno migracijom `20260910010000_rate_limit_buckets`. Jedan atomski upsert koristi vreme baze i deli brojač između instanci. U ključu se čuva HMAC identifikatora i pravila, sa NextAuth secret-om, umesto sirove IP/email vrednosti. Promena tog secret-a počinje nove brojače. Migracija uključuje RLS i zabranu pristupa za `anon`/`authenticated`; Prisma serverska uloga pristupa tabeli.

Sve postojeće limiter integracije prebačene su na asinhroni store, a dodat je limit od 5 upload-a po minutu po korisniku. Prekoračenje daje 429 sa `Retry-After`; nedostupna tabela/DB daje 503 bez memorijskog fallback-a. NextAuth credentials tok vraća grešku prijave kada provera limita ne može da prođe.

**Ne deployovati ovaj kod pre zasebno odobrene pripreme produkcione tabele.** Build ne primenjuje migracije. Bez tabele će zaštićene mutacije i prijava biti odbijene. U ovom radu nije uspostavljena produkciona konekcija niti je tamo izvršena migracija.

Istekli redovi ponovo se koriste za isti ključ. Nema automatskog brisanja produkcionih redova; održavanje starih ključeva i praćenje prostora treba pripremiti pre puštanja, jer broj različitih identifikatora može povećavati tabelu. Limit nije precizan novčani budžet, a prozor može dozvoliti dva uzastopna bursta oko granice isteka. IP provera i dalje zavisi od proxy zaglavlja koja postavlja hosting. Testovi proveravaju konkurenciju kroz tri nezavisna Prisma klijenta, istek, HMAC ključ, DB dozvole i fail-closed ponašanje.

Upload proverava ukupni stream do 5 MB + 64 KB multipart overhead-a pre parsiranja, kao i raniji limit samog fajla od 5 MB. Prazan fajl se odbija. Stvarni format, podudaranje MIME tipa i dekodiranje proverava `src/lib/validation/image.ts`, uz limit 16 megapiksela ukupno za učitane frame-ove. JPEG/PNG/GIF/WebP ostaju podržani; maskiran ili oštećen sadržaj daje 400 pre Cloudinary-ja.

## Privatni Realtime i aktivnost članova

Posle `local:migrate`, `npm run local:realtime` proverava lokalne URL-ove, koristi isključivo lokalni schema-owner nalog za `GRANT USAGE ON SCHEMA realtime, auth TO movievault_realtime`, pa zapisuje lokalne `SUPABASE_JWT_SECRET`, `SUPABASE_SERVICE_ROLE_KEY` i `MOVIEVAULT_REALTIME=1` u ignorisani env fajl. Restartovati lokalnu aplikaciju. Skripta može ponovo da se pokrene; ne ispisuje ključeve. Bez lokalnih schema-owner privilegija privatni kanal se odbija, jer obična Prisma postgres uloga ovde ne može da delegira USAGE. Ovo nije postupak za produkciju.

Migracija `20260910020000_private_realtime` pravi custom NOLOGIN/NOINHERIT ulogu dostupnu Supabase authenticator-u. SELECT politika na `realtime.messages` dozvoljava samo Broadcast za temu potpisanu u JWT-u. Nema INSERT politike ni grantova aplikacionih tabela za tu ulogu. NextAuth endpoint `/api/realtime/session` potpisuje token na 120 s, uz proveru sesije i limiter. Klijent ga obnavlja na 60 s i na fokus. Serverski ključevi nikada se ne vraćaju klijentu.

[Supabase dokumentacija o autorizaciji](https://supabase.com/docs/guides/realtime/authorization) navodi da se dozvole kanala keširaju pri povezivanju i osvežavanju JWT-a. Zato nema dugotrajne zajedničke teme sobe: svaki korisnik ima privatnu temu vezanu za verziju lozinke, a server bira primaoce prema trenutnom članstvu. Događaj sadrži samo vrstu resursa i ID sobe. Svaki sadržaj ponovo prolazi HTTP proveru sesije/članstva. Već poslati signal može stići nakon opoziva, ali ne sadrži poruke. Uklonjenom članu šalje se jedan eksplicitan signal radi uklanjanja starog prikaza. Promena lozinke rotira temu za nove signale.

Jedna `RealtimeSync` komponenta održava pretplatu za korisnika, objedinjuje invalidacije i čisti konekciju pri promeni sesije/unmount-u. `MOVIEVAULT_REALTIME=0` isključuje izdavanje tokena i objavljivanje signala; polling ostaje dostupan. Nema povratka na javne teme. Propuštene poruke dohvaćaju se unapred u stranama od 50, sa cursor-om `(createdAt, id)` i proverom thread-a. Zastareli thread pri slanju daje 409; klijent osvežava sobu i zadržava tekst za ponovni pregled.

Migracija `20260910030000_watchroom_activity` samo dodaje nullable `lastSeenAt` i `typingUntil` polja članstvu. Aktivnost se upisuje preko NextAuth POST endpointa za prihvaćenog člana, sa serverovim vremenom i bez korisnički zadatog identiteta. Heartbeat ide na 20 s u vidljivom tabu, online ističe posle 45 s, typing posle 4 s. Klijent šalje typing najviše jednom na 2 s; endpoint dozvoljava ukupno 60 zahteva/min po korisniku. Običan heartbeat ne objavljuje događaj, dok povratak online i typing invalidiraju sobu. Nema pozadinskog brisanja aktivnosti; dva polja se ponovo koriste na postojećem članstvu. Posle odlaska može biti potrebno do 45 s da nestane online oznaka. Bez Realtime-a polling ostaje funkcionalan, ali kratka typing oznaka može isteći pre sledećeg osvežavanja.

Lokalni testovi koriste nezavisne stvarne WebSocket klijente i sintetičke korisnike. Proveravaju odbijanje tuđe teme, gosta i klijentskog objavljivanja, izostanak novih događaja uklonjenom članu, rotaciju teme posle promene lozinke, oporavak 125 propuštenih poruka i pravo slanja aktivnosti. Dodatni Chrome E2E sada proverava dve sesije, typing, privatne WebSocket signale i prekid veze sa 65 propuštenih poruka; opis pokretanja je ispod.

Produkcioni Realtime nije konfigurisan niti testiran. Pre zasebno odobrenog puštanja potrebno je pregledati grantove sa schema owner-om, postojeći način JWT potpisivanja i free-tier opterećenje. Ove migracije su primenjene isključivo lokalno; nijedna ne briše postojeće korisničke podatke.

## Dependency i query validacija

Verzije, audit ograničenja i preostali Quill nalaz dokumentovani su u `DEPENDENCY_REVIEW.md`. `.env.example` sadrži samo lokalne adrese i prazna mesta za ključeve; nije zamena za `local:setup`. Produkcioni email sender trenutno je fiksiran u `src/lib/email.ts`. Lokalni `DATABASE_URL` i `DIRECT_URL` koriste istu Docker bazu; eventualni hosted pooling/migracioni URL ostaje predmet odvojene produkcione konfiguracije.

API paginacija sada odbija parcijalne brojeve, decimale, nulu i stranicu veću od 10000 sa 400, umesto tihog pretvaranja u drugu stranicu. Maksimalni pageSize ostaje 50 za reviews/watchlists i 100 za discussion. `all` i `user` prihvataju samo `true`/`false`; izostavljanje znači false. Posebno, `all=false` više ne bira sve liste. Postojeći array odgovori bez paginacije ostaju kompatibilni, pa ovo još ne zatvara backlog neograničenih kolekcija.

TMDB putanje prihvataju samo movie/tv i numerički ID. TMDB/YouTube pretraga odbija prazan ili predug query (više od 200 znakova); neispravne vrednosti ne stižu do provajdera. Dodati su timeout-i od 8 s za search/detail/recommendations/external-review/YouTube pozive. Bayesian Top Rated rangiranje nije menjano. Testovi koriste mock provajdere i ne troše njihove kvote.

## Browser E2E

Potrebni su lokalni Supabase/Mailpit, pripremljeni env/migracije/Realtime i instaliran Google Chrome. Posle `nvm use` i `npm ci`:

```sh
npm run test:e2e
```

Komanda sama gradi `.next-e2e` i pokreće izolovani server na `http://127.0.0.1:3001`. Interni `MOVIEVAULT_E2E=1` dozvoljava samo taj dodatni loopback port za auth/app URL; DB ostaje zaključan na `127.0.0.1:55322/postgres`. Običan launcher uklanja nasleđeni E2E flag. Postojeći server na 3000 se ne koristi; ako je 3001 zauzet, test odbija da preuzme nepoznatu instancu. Ne postavljati produkcione URL-ove radi testiranja.

Svaki test kreira svoje sintetičke naloge, sobu i listu. Cleanup briše samo te fixture podatke. Sintetički reset email ostaje u lokalnom Mailpit-u; limiter brojači ostaju po postojećoj politici retencije. Nema kopiranja produkcionih korisnika. Browser spoljne HTTP zahteve blokira, a TMDB/media odgovor zamenjuje fixture-om; auth, watchlist, discussion, reset i watchroom API koriste stvarnu lokalnu aplikaciju i bazu.

Osam scenarija pokriva dve watchroom sesije sa opozivom/reconnect-om, brisanje movie stavke uz očuvanje TV stavke istog ID-a na 360 px, reset kroz Mailpit sa opozivom sesije, sanitizaciju uskladištenog HTML-a i Quill unos/izmenu, odbijanje neispravne slike i oporavak upload kontrola, AI Stop/Escape/429, keyboard/focus profila i read-only recenzije, kao i Quill paste malicioznog HTML-a sa ponovnom izmenom. AI test dozvoljava dodatni privremeni loopback HTTP server za kontrolisani stream i proverava stvarno zatvaranje konekcije. Pravi Cloudinary upload, Resend isporuka, Groq generacija i video reprodukcija nisu deo ovih testova.

Screenshot-i i rezultati nalaze se u ignorisanom `test-results/`. Trace je isključen da se ne čuvaju auth zahtevi. Browser integracije nisu uključene u GitHub CI jer tamo nije konfigurisan lokalni Supabase; postojeći CI i dalje radi unit/typecheck/lint bez produkcionih tajni.


## Lokalna backup/restore i retention proba

```sh
npm run test:restore
```

Potrebni su lokalni Supabase, primenjene migracije i PostgreSQL CLI alati `psql`, `pg_dump`, `pg_restore`. Guard proverava `.env.movievault.local` pre bilo kakve DB operacije. Skripta iz postojeće lokalne baze čita samo public šemu, zatim pravi dve nove baze `mv_verify_src_<uuid>` i `mv_verify_dst_<uuid>`. Sintetički korisnik, lista sa filmom/serijom, ocena, soba, članstvo i poruka kreiraju se samo u prvoj novoj bazi. Backup se vraća samo u drugu novu bazu, gde se proveravaju podaci, veze, unique/FK ograničenja i RLS flagovi.

Retencija se proverava samo nad dodatim sintetičkim brojačima u drugoj novoj bazi. `pruneExpiredBuckets` prima eksplicitni DB klijent, ograničava batch na 1–500 i uklanja samo brojače kojima je istek prošao pre više od sedam dana. Aktivni i nedavno istekli ostaju. Nema automatskog održavanja ni uključenog produkcionog posla.

Cleanup uklanja isključivo baze koje je ova konkretna skripta uspešno kreirala i svoje privremene arhive. Rezultat je `local-verification/restore-report.json`, bez lozinki ili korisničkih podataka. Proba je prošla 11. septembra 2026. Ne predstavlja backup produkcije niti kompletnog Supabase Auth/Realtime/ACL okruženja.

## Završna verifikacija, 11. septembar

Prošlo je 34 unit, 8 lokalnih integracionih i 8 browser testova, uz zasebnu restore/retention probu, typecheck, lint i E2E build. Direktnim read-only servisnim zahtevima, van aplikacije i bez DB konekcije, potvrđeni su TMDB/OMDB odgovor, Groq katalog modela i Cloudinary ping (HTTP 200). Resend pregled domena vratio je 401 `restricted_api_key`; isporuka emaila nije ovim testirana. Izveštaj je `local-verification/provider-readcheck.json`. Ovi servisni pozivi nisu deo običnih testova, lokalni launcher i dalje ne nasleđuje spoljne ključeve iz `.env`.
