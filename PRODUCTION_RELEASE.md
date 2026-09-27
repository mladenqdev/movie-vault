# Produkciona isporuka MovieVault-a

Priprema: 27. septembar 2026. Status: korisnik odobrio četiri migracije, konfiguraciju, commit/push i lokalni pristup produkciji. Migracije i Realtime priprema završeni; Git deploy je sledeći korak.

## Potvrđeno okruženje

- Repo: `git@gitlab.com:mladenqdev/movie-vault.git`, grana `main`. Lokalni HEAD i udaljeni main su `0616cf0336c2d1955e6723f3a3c09973db0dbff6` u trenutku provere.
- Vercel projekat `movie-vault` vezan je za taj GitLab repo i production branch `main`; produkciona adresa je `https://movie-vaultz.vercel.app`. Deploy ide kroz Git integraciju, bez CLI deploya.
- Produkcioni Node runtime je već 22.x. Dodati `vercel.json` eksplicitno bira `npm run vercel-build`, odnosno Prisma generate + Next build, bez migracija. Vercel [podržava buildCommand u konfiguraciji projekta](https://vercel.com/docs/builds/configure-a-build).
- Izolovani lokalni release build je prošao 27. septembra. Koristio je lokalne URL-ove i poseban `.next-e2e` direktorijum; nije izvršavao E2E ili druge automatske testove.
- Produkcioni preflight koristio je `BEGIN READ ONLY`, uz `default_transaction_read_only=on` i timeout. Čitani su katalozi i agregati; nisu izvezeni korisnički redovi ili izvršeni upisi. Sanitizovan izveštaj je u ignorisanom `local-verification/production-preflight.json`.

## Odobrene i primenjene DB promene

Pre pripreme produkcija je imala svih 26 prethodnih migracija. Sve četiri nove migracije primenjene su 27. septembra u jednoj atomskoj transakciji, zajedno sa Prisma migration zapisima i checksum-ovima. Naknadni read-only pregled potvrđuje svih 30 migracija i nula neuspelih. Postojeći korisnički redovi nisu brisani ili prepisivani. Nema dupliranih watchlist kombinacija koje bi trenutno blokirale unique indeks; tu proveru ponoviti neposredno pre primene, jer produkciona aplikacija ostaje aktivna.

| Migracija | Konkretna promena | Granica |
| --- | --- | --- |
| `20260910000000_watchlist_media_identity` | Unique indeks nad `WatchlistMedia(watchlistId, mediaType, tmdbId)` | Nema deduplikacije ili brisanja; ako se pojave duplikati, zaustaviti postupak. Kreiranje indeksa može privremeno zaključati upise u tabelu. |
| `20260910010000_rate_limit_buckets` | Nova `RateLimitBucket` tabela, PK/check/expiry indeks, RLS i zabrana anon/authenticated pristupa novoj tabeli | Postojeće korisničke tabele se ne prepisuju. Nova aplikacija zahteva ovu tabelu za prijavu i mutacije. |
| `20260910020000_private_realtime` | Nova ograničena NOLOGIN/NOINHERIT uloga, membership za authenticator, schema usage, SELECT nad realtime.messages i politika za sopstvenu temu | Potrebne odgovarajuće privilegije nad managed Realtime tabelom. Nema INSERT privilegije niti politike za klijentsko slanje. |
| `20260910030000_watchroom_activity` | Dva nullable polja `lastSeenAt` i `typingUntil` na `WatchroomMember` | Postojeći redovi ostaju sa NULL vrednostima; nema backfill-a ili brisanja. |

SQL je u odgovarajućim `prisma/migrations/<ime>/migration.sql` fajlovima. Produkcioni reset, seed, deduplikacija, DROP tabela/kolona i automatsko čišćenje nisu deo ove isporuke. Retencija brojača ostaje neaktivna.

**Proverene privilegije:** obična provera vlasništva tabele nije dovoljna na hosted Supabase-u. Postojeći `supautils.policy_grants` izričito dozvoljava `postgres` ulozi kreiranje RLS politika na `realtime.messages`, kako navodi [zvanična dokumentacija](https://supabase.com/docs/guides/realtime/authorization). To je potvrđeno na ovom projektu pre primene. Migracija je uspela preko postojeće konekcije, bez menjanja vlasnika managed tabela ili širenja privilegija `postgres` uloge. Dodatni USAGE grant nad `auth` nije bio potreban za postojeću policy evaluaciju; sopstvena privatna tema uspešno se pretplatila, tuđa je odbijena. Lokalni `setup-realtime-local.cjs` nije korišćen na produkciji.

## Realtime konfiguracija i redosled

Vercel je pre pripreme imao postojeće DB/auth/media/email/upload promenljive, bez novih Realtime vrednosti. Nakon izričitog odobrenja za lokalni `.env` i zasebnog odobrenja za Vercel Production, dva postojeća produkciona serverska ključa sačuvana su lokalno sa dozvolama 0600 i dodata Vercel Production-u kao sensitive promenljive. Postojeći JWT secret proveren je protiv potpisa anon tokena istog projekta; nije rotiran. Za privatni Realtime potrebni su kredencijali istog produkcionog Supabase projekta i potvrda da projekat prihvata korišćeno HS256 JWT potpisivanje. Novi serverski ključevi ne smeju biti NEXT_PUBLIC promenljive, u commitu ili ispisani u log.

1. Posle posebnog odobrenja izvršiti nedestruktivnu pripremu baze, uz ograničen lock timeout, ponovljenu proveru duplikata i ispravno beleženje migracija. Zaustaviti na svakoj grešci, bez reset-a ili automatske popravke podataka.
2. Obezbediti Realtime schema-owner privilegije i produkcione kredencijale. `MOVIEVAULT_REALTIME=1` uključiti tek nakon potvrde konfiguracije. Dok je flag isključen, kod koristi autentifikovani HTTP polling; ne vraćati javne privatne broadcast događaje.
3. Nakon spremne baze i konfiguracije, uz eksplicitno odobren commit/push, isporučiti na postojeći `main`. Proveriti da Vercel završava build i dodeljuje produkcioni alias baš novom commitu.
4. Proveriti produkcionu prijavu i ključne tokove bez seed-a/test korisnika. Postojeće sesije zahtevaju novu prijavu; ranije plaintext reset linkove treba ponovo zatražiti. Ne slati test email stvarnim korisnicima i ne stvarati produkcione test podatke bez odobrenja.

Produkcioni backup/restore postupak nije potvrđen ovom proverom. Lokalna restore proba sa sintetičkim podacima nije produkcioni backup. Ako release zahteva backup, obezbediti privatno skladištenje i zasebno odobrenje za kopiranje stvarnih podataka.

## Lokalna aplikacija sa stvarnim nalozima

Po naknadnom izričitom zahtevu korisnika, `npm run dev` podrazumevano koristi produkciju. `npm run dev:production` ostaje alias istog launchera. Podrazumevani port je 3002, da ne zauzima 3000; `PORT=3003 npm run dev` bira drugi port.

- Čita postojeći ignorisani `.env`, proverava da DB konekcije odgovaraju istom hosted Supabase projektu i koristi lokalni auth/app URL `http://127.0.0.1:3002`, odnosno izabrani port.
- Koristi stvarne naloge i stvarnu bazu. Klikovi kroz aplikaciju, uključujući media keš, promenu profila, ocene, poruke i brisanja, deluju na produkcione podatke. Ovo nije izolovano test okruženje.
- Launcher ne pokreće migracije, seed ili cleanup. Samo pokreće Next dev sa eksplicitnom produkcionom konfiguracijom.
- Docker/.env.movievault.local ostaju kao rezerva: `npm run dev:local` i svi postojeći lokalni integration/E2E/restore launcheri i dalje ciljaju lokalnu bazu. Ne menjati ih da bi testovi koristili produkciju.
- Ako produkcioni Realtime ključevi nisu eksplicitno u `.env`, lokalna aplikacija sa produkcionom bazom ostaje na HTTP polling-u. Nema fallback-a na ključeve iz lokalnog Docker env fajla.

## Povratak aplikacije

Ako novi deployment ne radi, vratiti prethodni deployment aplikacije uz posebno odobrenje. Ne izvršavati down migracije koje brišu podatke. Nove nullable kolone i dodatna tabela mogu ostati; unique indeks ostaje ograničenje integriteta. Ne ponovo uključivati javne kanale sa privatnim sadržajem radi rollback-a.


## Provera pre pusha, 27. septembar

- Istorijski checksum-ovi svih prethodnih migracija poklapaju se sa repo fajlovima.
- Četiri odobrene migracije i istorija primene commitovani su u jednoj DB transakciji, uz lock timeout 3 s i statement timeout 20 s.
- Naknadni read-only pregled potvrđuje novi indeks/tabelu/polja/ulogu/politiku, bez neuspelih migracija i bez dupliranih identiteta stavki.
- Jednokratna produkciona WebSocket provera koristila je kratkotrajan sintetički JWT i privremene teme, bez korisničkih DB fixture-a. Sopstvena tema: SUBSCRIBED; druga tema: CHANNEL_ERROR.
- Dodata su samo dva Realtime server ključa na Vercel Production; nije preuziman kompletan Vercel secrets export. Automatski test suite nije ponovo pokretan.
