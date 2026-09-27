# MovieVault: analiza projekta i plan poboljšanja

Datum analize: 8. septembar 2026. Polazni commit: `0616cf0`.

## Dogovor nakon analize

Ovaj odeljak ima prednost nad ranijim predlozima u dokumentu.

- **Budžet: 0 dodatnih troškova.** Hobi projekat, bez plaćenih planova, dodataka ili novih naplativih servisa.
- **Test okruženje: lokalni Supabase kroz Docker**, sa zasebnom bazom i lokalnim Realtime servisom. Hosted staging se ne pravi. Početni podaci su sintetički, bez kopiranja produkcionih korisnika, lozinki, reset tokena, poruka ili keša.
- **Postoji samo jedna udaljena baza, produkciona. Destruktivne radnje nad njom su zabranjene.** Tokom razvoja i testiranja ne izvršavati nikakve produkcione upise, migracije, reset, seed, deduplikaciju, brisanje ili promene RLS/grants. DB predlozi u nastavku prvo se pripremaju i testiraju isključivo lokalno. Eventualne kasnije nedestruktivne produkcione izmene zahtevaju konkretan pregled i posebno odobrenje korisnika. Backup ne zamenjuje ovu zabranu.
- Pre integration/E2E testova, migracija i pokretanja razvojne aplikacije proveriti da su `DATABASE_URL`, `DIRECT_URL` i Supabase URL isključivo na očekivanim lokalnim hostovima i portovima. Nepoznata ili nedostajuća konfiguracija prekida pokretanje, bez fallback-a na postojeći produkcioni `.env`. I neki GET media endpointi upisuju enrichment keš, pa nisu bezbedni produkcioni smoke testovi pod ovim ograničenjem.
- Polazni `vercel-build` automatski je pokretao `prisma migrate deploy`; u prvoj implementaciji to je uklonjeno. Build sada ne primenjuje migracije. Pripremiti odvojeno lokalno pokretanje i dokazati izolaciju svih servisa pre DB testova. Lokalni email testovi ne šalju stvarne poruke, a spoljni servisi koriste mock odgovore gde je moguće.
- **Prvi ciklus: bezbednosne i funkcionalne ispravke i ciljani testovi.** Šira optimizacija, redizajn, reorganizacija koda i nove funkcionalnosti ostaju za kasnije. Procena celog plana niže nije obim prvog ciklusa.

**Predlog deljenja lista, još nije potvrđen za implementaciju:** vlasnik uključi deljenje konkretne liste i pošalje link. Gost vidi listu i osnovne detalje naslova, bez prijave. Ocenjivanje, pisanje recenzije, čuvanje u sopstvenu listu, AI, watchrooms i ugrađeni player zahtevaju prijavu; posle prijave vratiti korisnika na isti naslov/listu. Ne otvarati postojeće liste gostima automatski. Link može biti prosleđen drugim ljudima, a vlasnik može da ga opozove. Javni prikaz koristiti sa keširanjem i ograničenjem zahteva zbog besplatnih kvota. Ovu funkcionalnost raditi nakon prvih bezbednosnih ispravki.

## Dopuna: lokalno ručno testiranje, 27. septembar 2026.

Produkcioni preflight, konkretne migracije za odobrenje i redosled Git isporuke dokumentovani su u `PRODUCTION_RELEASE.md`. Korisnik je posebno odobrio produkcionu pripremu i isporuku: četiri nedestruktivne migracije primenjene su atomski, privatna Realtime politika proverena i produkcioni serverski ključevi konfigurisani. Git deploy još čeka push. Pripremljena je odvojena komanda `dev:production` za kasniji lokalni pristup stvarnim nalozima; lokalni Docker launcheri ostaju izolovani.

- Ponovo pokrenuti Docker Desktop, lokalni Supabase i aplikacija na `http://127.0.0.1:3000`. `local:migrate` je pronašao svih 30 migracija bez novih za primenu; obnovljeni su lokalni Realtime grantovi i pripremljeni sintetički Alice/Bob/Carol nalozi. Produkciona baza nije kontaktirana.
- Za ručno testiranje eksplicitno su dodati postojeći `TMDB_API_KEY`, `OMDB_API_KEY`, `GROQ_API_KEY` i `YOUTUBE_API_KEY` u ignorisani `.env.movievault.local`. Kopirani su samo ti servisni ključevi, bez produkcionih DB/Supabase konekcija ili kompletnog `.env` fajla. Aplikacija i dalje koristi proverene lokalne URL-ove.
- Korisnikov upload slike vratio je 500; server je zabeležio Cloudinary 401 sa porukom `cloud_name is disabled`. U lokalnom env fajlu nedostajala su sva tri Cloudinary polja. Dodati su `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` i `CLOUDINARY_API_SECRET`, pa je aplikacija restartovana. Autentifikovani read-only ping potom je vratio HTTP 200. Uspešan upload i čuvanje slike još nisu potvrđeni nakon ispravke; ping potvrđuje pristup servisu, ne kompletan upload tok.
- Provereni su lokalni enrichment keš i direktni OMDB odgovori za naslove sa korisnikovog screenshot-a. Resident Evil, Unabomber i One Last Shot imaju OMDB `Response: True`, prazne `Ratings` i `imdbRating: N/A`, zato prikazuju samo TMDB ocenu. Njihovi lokalni cache redovi nastali su 27. septembra nakon podešavanja ključeva. The Love Hypothesis dobija samo Metacritic dodatnu ocenu, dok The End of Oak Street i The Odyssey dobijaju IMDb/Rotten Tomatoes/Metacritic. Nedostatak ocene u ovim primerima nije posledica starog keša niti neuspešne autentifikacije. Ovo je stanje provajdera u trenutku provere, ne trajno pravilo za te naslove.
- Automatski testovi nisu ponovo pokretani, po zahtevu korisnika. Rezultati od 11. septembra ispod ostaju istorijski rezultati. Ručni pregled stvarnog upload-a, AI odgovora, trailera i playera ostaje otvoren; kontrolna lista je u `LOCAL_DEVELOPMENT.md`.

## Status implementacije i automatizovane provere: 11. septembar 2026.

Sedam paketa izmena i dopunska završna verifikacija implementirani su lokalno. Ovo nije oznaka da je ceo plan završen. Detalji pokretanja i ograničenja nalaze se u `LOCAL_DEVELOPMENT.md`.

**Urađeno:**

- Lokalni Supabase/Docker, izolovani env launcher, provera lokalnih URL-ova, sintetički seed i uklanjanje migracija iz Vercel build skripte. Svih 26 postojećih migracija primenjeno je samo na novu lokalnu bazu.
- I01/I10: uklonjeno slanje i primanje javnih watchroom/notifikacionih Broadcast događaja; autentifikovani HTTP polling je privremeni transport. Diskusije takođe koriste HTTP osvežavanje. Pozvani član nema pristup porukama pre prihvatanja; uklonjeni član gubi API pristup. Cursor za starije poruke uključuje datum i ID. Online/typing je privremeno isključen.
- I02: zajednički javni user select bez emaila; diskusije zahtevaju prijavu; UI nema email fallback za autora.
- I03/I04: generička greška prijave, memorijsko ograničenje prijave, serverska validacija lozinke, trenutna lozinka za promenu, profil u JWT-u iz baze, opoziv API sesija posle promene lozinke, hash reset tokena i atomska potrošnja. Prepoznaje se i Resend `{error}` odgovor; javni odgovor ne otkriva da li nalog postoji.
- I05/I06: ograničen JSON parser, integer ocene 1–10, validacija identiteta medija i tekstualnih polja u početnom skupu ruta; memorijsko ograničenje dodatih mutacija. Ovo još nije validacija svih 34 ruta niti distribuirani limiter.
- I07/I08: stabilan TMDB identitet i odvojen watchlist item ID za brisanje; normalizovani žanrovi/države; OMDB `Response: False` ne osvežava keš; neuspeh zadržava poslednje dobre podatke; timeout enrichment poziva i osvežena TMDB ocena iz svežeg odgovora.
- I11: ograničena veličina/broj AI poruka, validacija null/role/content i prosleđivanje request abort signala Groq streaming pozivu. Konfiguracija modela i sekvencijalni alati sačuvani.
- I12/I17: regresioni testovi, lokalni DB test konkurentnog reseta i watchroom pristupa, CI workflow bez servisnih tajni; profil vraća dugme u normalno stanje posle mrežne greške; notifikacije proveravaju HTTP status i ponovo čitaju stanje pri neuspehu.

**Drugi paket, nastavak implementacije:**

- I09: POST radi u transakciji uz zaključavanje roditeljske liste, pa istovremena dodavanja iste kombinacije medija daju jedan uspeh i HTTP 409 za duplikate. Film i serija sa istim ID-em su različite stavke. Dodata je migracija `20260910000000_watchlist_media_identity`, primenjena samo lokalno, kao 27. migracija. Unique indeks ne prepisuje niti briše postojeće podatke. Udaljena primena ostaje zabranjena bez posebnog pregleda i odobrenja; postojeći duplikati bi zaustavili kreiranje indeksa.
- I09/I05: PUT validira sve stavke, odbija duplirane ID-eve i nepotpun/zastareo spisak, proverava vlasnika u transakciji i atomski osvežava podatke i serverski `lastUpdated`. Greška ili tuđa stavka poništava sve prethodne upise u transakciji. Ograničenje: 500 stavki i 2 MB po osvežavanju. Metapodaci se i dalje dobijaju preko postojećeg klijentskog refresh toka, ali su serverski validirani; server ne tretira klijentski datum kao autoritativan. Neuspešan media odgovor u klijentu zaustavlja refresh umesto označavanja neuspeha kao svežeg podatka.
- I11: zatvaranje/unmount AI modala prekida fetch; otkazivanje response stream-a prekida Groq i TMDB alate, uz sačuvan timeout od 8 s. Abort se ne prikazuje kao greška asistenta. Skrol prati odgovor samo dok je korisnik pri dnu razgovora. Model, broj rundi i sekvencijalni alati nisu menjani.
- Nove regresije: šest konkurentnih dodavanja, direktno DB odbijanje duplikata, film/TV kolizija, rollback podataka i datuma liste, odbijanje tuđih/nepotpunih stavki, neispravni refresh payloadi i prekid upstream AI/TMDB zahteva. Ukupno 15 jediničnih/regresionih i 3 lokalna DB testa.

**Treći paket, nastavak implementacije:**

- I04/I12: dodat lokalni Mailpit email adapter bez fallback-a na Resend i bez praćenja redirect-a. Integracioni test poziva forgot-password, čita email iz lokalnog Mailpit-a, proverava hash u lokalnoj bazi i koristi link tačno jednom. Nepostojeći nalog ima isti javni odgovor. Greška isporuke uklanja samo token te konkretne operacije, tako da ne poništava noviji paralelni zahtev. Poruka je sintetička i ostaje u lokalnom inbox-u radi pregleda.
- I05/I06: ograničen JSON parser sada pokriva i kreiranje watchrooma, pozivanje članova, promene medija/sezone, kreiranje watchliste, upvote i označavanje notifikacija. Dodate su granice tekstualnih polja, tipova akcija, brojeva epizoda i poster URL-a, uz memorijska ograničenja dodatnih mutacija. Promena epizode se odbija ako nije aktivna serija; nepostojeći korisnik/poziv dobija 404, a konkurentni duplirani upvote 409. Validacija query parametara i multipart upload-a još nije kompletna.
- I17: neispravan notification payload više ne postaje komanda za označavanje svih notifikacija. Očuvana je podrška za nameran POST bez tela, uz ograničenje na trenutnog korisnika.
- Prolazi 20 jediničnih/regresionih i 4 lokalna integraciona testa. Email test koristi stvarni lokalni Mailpit i Postgres, ali direktne route handlere; nije browser E2E niti provera stvarne Resend isporuke.

**Četvrti paket, nastavak implementacije:**

- I06: memorijski limiter zamenjen je zajedničkim PostgreSQL brojačem sa atomskim upsert-om i vremenom baze. Sve postojeće integracije sada čekaju rezultat. Test sa 30 paralelnih zahteva kroz tri nezavisna Prisma klijenta i limitom 5 daje tačno 5 uspeha i 25 odbijanja. U tabeli su HMAC ključevi; `anon`/`authenticated` nemaju pristup. Greška store-a odbija mutaciju sa 503 umesto uklanjanja zaštite.
- Nova aditivna migracija `20260910010000_rate_limit_buckets` primenjena je samo lokalno, kao 28. migracija. Nema produkcione konekcije, izmene ili brisanja. Budući deploy zavisi od posebno odobrenog postavljanja produkcione tabele, jer bez nje prijava i mutacije sa limiterom neće proći.
- I05: JSON i multipart dele ograničeno čitanje stream-a. Upload ukupnog tela je ograničen pre parsiranja, uključujući zahteve bez Content-Length, uz per-user limiter; veliki payload se odbija pre Cloudinary poziva. Dodata je validacija identiteta za prosečnu ocenu i maksimalne dužine pretrage korisnika. Preostali query parametri i provera dekodiranja/dimenzija slike nisu završeni.
- Održavanje limiter tabele nije automatizovano: istekli ključ se ponovo koristi, ali stari različiti ključevi ostaju. Potrebni su pregled retencije i DB troška pre produkcionog puštanja. Nema dodatnog plaćenog servisa. Trust proxy zaglavlja ostaje operativni uslov IP limita.
- Prolaze 24 jedinična/regresiona i 5 lokalnih integracionih testova, typecheck, lint i build. Preostali rad grupišemo u približno tri veća paketa: privatni Realtime/oporavak poruka; dependency provera i preostala validacija/operativa; završni browser E2E i pregled spremnosti za deploy. Ovo je procena grupisanja, ne obećanje fiksnog broja iteracija.

**Peti paket, privatni Realtime i oporavak poruka:**

- I01: NextAuth endpoint izdaje JWT na 120 s za posebnu `movievault_realtime` ulogu i privatnu temu jednog korisnika. Tema uključuje HMAC vezan za trenutni hash lozinke. Broker prenosi samo signal za ponovno čitanje sobe/notifikacija; sadržaj se dobija kroz postojeći autentifikovani API. Server bira trenutno prihvaćene članove i vlasnika. Uklonjeni član dobija signal da odbaci prikaz, a ne naredne događaje sobe. Promena lozinke menja temu za buduće signale. Već poslati signal može stići sa zakašnjenjem, ali ne sadrži privatni sadržaj.
- Lokalna 29. migracija `20260910020000_private_realtime` dodaje ograničenu ulogu i SELECT Broadcast politiku, bez INSERT politike. `npm run local:realtime` lokalnom schema-owner ulogom daje neophodan USAGE nad `realtime`/`auth`, preuzima isključivo lokalne ključeve i uključuje flag. Prisma postgres uloga lokalno nema grant option nad tim šemama, pa sama migracija nije dovoljna. Produkcione privilegije i JWT konfiguracija nisu proverene niti menjane.
- I10: jedna Realtime komponenta obnavlja kredencijale, čisti pretplate i ponovo čita podatke nakon povezivanja/fokusa. HTTP polling ostaje rezervni transport. Oporavak poruka prolazi kroz sve propuštene strane koristeći datum + ID; optimistički poslata poruka ne pomera potvrđeni cursor. Promena thread-a odbacuje zastarele odgovore. Slanje sa starim thread-om daje 409 bez upisa; transakcija zaključava sobu i članstvo dok proverava pristup i upisuje poruku.
- Online/typing je vraćen preko serverom potvrđene aktivnosti prihvaćenog člana. Lokalna 30. migracija `20260910030000_watchroom_activity` dodaje dva nullable timestamp polja na članstvo, bez prepisivanja postojećih redova. Vidljiv tab šalje heartbeat na 20 s; online prikaz ističe posle 45 s, typing posle 4 s. Server koristi identitet sesije i svoje vreme, uz limit 60 zahteva/min po korisniku. Nema klijentskog Broadcast/Presence upisa. Obični heartbeat ne šalje signal svima; typing i povratak online šalju invalidaciju. Ovo povećava DB/API opterećenje i zahteva praćenje besplatnih kvota.
- Stvarni lokalni WebSocket testovi proveravaju svoju/tuđu temu, anoniman pristup, pokušaj falsifikovanja događaja, isključenje uklonjenog člana, promenu teme posle promene lozinke i odbijanje pristupa aplikacionoj tabeli preko custom JWT-a. API test oporavlja 125 propuštenih poruka sa istim timestamp-om kroz tri strane. Provereni su zastareli thread i pravo slanja aktivnosti.

**Šesti paket, zavisnosti i query validacija:**

- I13: Next.js i eslint-config-next 15.5.25, React/React DOM 19.0.8, NextAuth 4.24.15, bcrypt 6.0.0 i kompatibilne tranzitivne security ispravke. PostCSS 8.5.28 i brace-expansion 1.1.18 imaju uske override-e, proverene i posle čistog `npm ci`. Prisma/Client ostaju 6.5.0. Nema nove migracije ili promene šeme u ovom paketu.
- npm audit: 30 početnih nalaza smanjeno na jedan low nalaz za Quill 2.0.3 bez objavljene ispravke. Nema preostalih critical/high/moderate nalaza u trenutnom audit rezultatu. Nalaz nije sakriven niti zatvoren downgrade-om; postojeća DOMPurify zaštita i odsustvo direktnog HTML export poziva provereni su u kodu, a ceo editor tok zahteva browser test. Detalji, verzije i izvori nalaze se u `DEPENDENCY_REVIEW.md`.
- I13: `.nvmrc` i CI usklađeni na Node 22.23.2; package engines navodi 22.x. Dodat `.env.example` sa lokalnim adresama i praznim spoljnim ključevima. Sistemski Node i Vercel podešavanja nisu menjani. Čista instalacija i provere izvršene su zasebnim Node 22 runtime-om.
- I05: zajednički strogi integer/boolean query parser, ograničena paginacija reviews/watchlists/discussion ruta i provera media identiteta reviews upita. `all=false` bira sopstvene liste; parcijalni brojevi, nepoznati flagovi i oversized stranice daju 400 pre DB poziva. Zadržani su postojeći array ugovori bez paginacije; ograničavanje svih kolekcija ostaje F4 backlog.
- I05: media detail/recommendations/external-review rute proveravaju numeric TMDB ID i movie/tv; trending/top-rated odbijaju nepoznat tip, bez promene Bayesian rangiranja. TMDB/YouTube query je ograničen na 200 znakova. Dodati su 8 s timeout-i search/detail/recommendations/external-review/YouTube poziva i provera YouTube HTTP greške. Mock testovi potvrđuju odbijanje neispravnih parametara bez upstream poziva.
- Test potvrđuje da bcrypt 6 proverava sintetički bcrypt 5 hash, bez prepisivanja lozinke ili podataka. Operativni dokument predlaže pregled retencije limiter-a, ali nije uvedeno automatsko brisanje niti produkcioni maintenance posao.

**Sedmi paket, lokalni browser E2E i pronađene regresije:**

- I12: dodat Playwright i `npm run test:e2e`. Launcher proverava lokalni env, pravi poseban `.next-e2e` build i pokreće server na `127.0.0.1:3001`. Postojeći server na 3000 se ne preuzima niti zaustavlja. Testovi imaju zasebne Chrome kontekste, privremene sintetičke korisnike i lokalni DB. Browser HTTP zahtevi van lokalnih app/Supabase portova se blokiraju, a media servisi mockuju. Produkciona baza nije korišćena.
- Dve browser sesije proveravaju prihvatanje poziva, prikaz typing-a, stvarne privatne WebSocket invalidacije, prekid veze i svih 65 propuštenih poruka, pa uklanjanje člana i HTTP 403. Mobilni test na 360 px proverava potvrdu brisanja filma, očuvanje serije sa istim TMDB ID-em, ostanak na listi i odsustvo horizontalnog overflow-a.
- Browser reset koristi stvarni lokalni Mailpit link, proverava novu lozinku, opoziv stare sesije i odbijanje ponovne potrošnje tokena. Discussion test proverava sanitizaciju uskladištenog malicioznog HTML-a, Quill unos i izmenu poruke. Ovo ne zatvara sve Quill export/paste scenarije niti njegov upstream advisory.
- I01/I17: pozvani član više ne vidi chat composer dok ne prihvati poziv. API je već odbijao slanje. I17: uspešno slanje diskusione poruke sada odmah osvežava istu stranicu, umesto čekanja sledećeg polling-a.
- I05/I17: upload sada proverava stvarni JPEG/PNG/GIF/WebP potpis, podudaranje MIME tipa, metadata i dekodiranje piksela, sa ukupnim limitom 16 megapiksela uključujući učitane frame-ove. Sharp 0.35.4 je eksplicitna direktna zavisnost. Oštećen ili maskiran sadržaj daje 400 pre Cloudinary-ja. Profile upload vraća loading stanje u `finally`; Save je onemogućen dok operacija traje. Browser test potvrđuje odbijanje lažne slike i oporavak kontrola posle prekinutog zahteva, bez stvarnog Cloudinary upload-a.
- Pregledani su sačuvani screenshot-i mobilne liste i desktop watchroom-a. To nije kompletan accessibility audit, pregled svih viewport-a ili test stvarnog video provajdera.

**Dopunska završna verifikacija, 11. septembar:**

- AI modal sada ima vidljivo dugme **Stop**. Prekid čuva delimičan odgovor i dozvoljava sledeći zahtev; kasni odgovor prekinutog zahteva ne sme da prepiše novi. Chrome test koristi pravi lokalni HTTP stream i potvrđuje zatvaranje konekcije preko Stop i Escape, povratak fokusa i oporavak posle HTTP 429. Upstream abort se zasebno proverava sa mock Groq/TMDB adapterima. Ovo nije test stvarne Groq generacije.
- Profil koristi zajednički modal sa fokusom, Tab/Shift+Tab i Escape; kartica recenzije može da se otvori Enter/Space tasterom. Zajednički modal filtrira skrivene/onemogućene kontrole, obrađuje tastaturu samo za poslednji modal i zadržava body scroll lock dok postoje otvoreni modali. Browser proverava profil i read-only recenziju, uključujući povratak fokusa. Nije izvršen kompletan accessibility audit niti zaseban test svih kombinacija ugnježdenih modala.
- Dodat je Quill paste test sa malicioznim HTML-om, proverom editora, sačuvanog prikaza i ponovne izmene. Read-only review proverava sanitizaciju uskladištenog sadržaja. Time su provereni konkretni aplikacioni putevi; upstream Quill low advisory ostaje otvoren. Aplikacija nema zasebnu HTML export funkciju.
- `npm run test:restore` pravi dve nove, strogo imenovane lokalne baze. U prvu vraća samo lokalnu public šemu i dodaje sintetičke podatke, zatim backup vraća u drugu. Proverava identične redove/veze, unique/FK ograničenja i RLS flagove. Na kraju uklanja samo te dve baze i privremene arhive. Postojeći lokalni podaci nisu kopirani; produkcija nije kontaktirana. Ovo ne proverava kompletan Supabase Auth/Realtime/ACL backup.
- Pripremljena je funkcija za retenciju limiter-a: najviše 500 redova po pozivu, istek stariji od sedam dana, `FOR UPDATE SKIP LOCKED` i ponovna provera isteka pri brisanju. Test na privremenoj vraćenoj bazi potvrđuje batch limit i očuvanje aktivnih/nedavno isteklih brojača. Nema automatskog poziva, rute, cron-a ili produkcionog čišćenja; sedam dana je lokalno provereni predlog.
- Novi adapter testovi proveravaju uspešan upload stvarno dekodirane slike uz mock Cloudinary i Resend uspeh, vraćenu grešku i mrežni izuzetak bez slanja poruke. Direktni read-only pozivi stvarnim servisima vraćaju validan HTTP 200 za TMDB/OMDB metapodatke, Groq katalog modela i Cloudinary autentifikovani ping. Resend pregled domena vraća 401 `restricted_api_key`; tim ključem ovaj administrativni endpoint nije potvrđen. To nije dokaz da slanje emaila ne radi. Nije bilo stvarnog upload-a, slanja emaila ili AI generacije.

**Aktuelne provere:** 34 unit/regresiona + 8 lokalnih integracionih + 8 Chrome E2E testova = **50 prolaznih testova**, uz zasebnu uspešnu backup/restore i retention probu. Prolaze typecheck, lint, izolovani E2E production build i `git diff --check`, na Node 22.23.2. Izveštaji o restore-u i read-only servisnim proverama nalaze se u ignorisanom `local-verification/`, browser rezultati u `test-results/`. GitHub CI nije pokrenut.

**Granice završene provere:** lokalni sigurnosni/funkcionalni ciklus i navedene dopunske regresije završeni su. Stvarna email isporuka, Cloudinary upload, Groq generacija i video reprodukcija nisu end-to-end potvrđeni; ping/katalog i mock adapter nisu zamena za te provere. Produkcione migracije, privilegije, JWT/runtime konfiguracija i odluka o retenciji zahtevaju zaseban pregled i odobrenje. Kod nije spreman za direktan deploy bez pripreme novih tabela i Realtime konfiguracije. F4/F5 širi backlog i deljenje lista gostima nisu implementirani.

**Kompatibilnost za budući deploy:** postojeće sesije bez novog credential binding-a zahtevaju ponovnu prijavu. Ranije izdati plaintext reset linkovi zahtevaju ponovno slanje. Ove promene su samo u kodu; produkciona baza nije korišćena, migrirana ili menjana. Nema commita, pusha ili deploya.

Raniji nalazi, brojevi linija i polazne provere ispod ostaju istorija analize, a ne opis stanja posle ovog paketa.

## 1. Zaključak i obuhvat

MovieVault ima dobru osnovu za manju aplikaciju: Next.js App Router, jasno odvojene API rute, Prisma, SWR, TMDB/OMDB podatke, korisničke recenzije i watchliste, watchrooms i AI asistenta. Najveća vrednost sledeće iteracije je u zaštiti pristupa, pouzdanosti podataka i oporavku od grešaka. Veliki redizajn ili promena kompletnog stacka trenutno nisu potrebni.

Prvo treba zatvoriti javne real-time kanale i ukloniti email adrese iz community odgovora. Zatim rešiti serversku validaciju, autentifikaciju, pogrešno brisanje watchlist stavki i ponašanje pri nedostupnom OMDB-u. Testove dodavati uz ove ispravke, pre većih refaktorisanja.

Analiza obuhvata svih 34 API route fajlova, ključne stranice i komponente, biblioteke, Prisma šemu i migracije, konfiguraciju i dokumentaciju. Putanje i brojevi linija u nastavku odnose se na polazni commit, relativno u odnosu na root projekta.

### Šta je provereno

| Provera | Rezultat |
| --- | --- |
| Početni Git status | Čist radni direktorijum |
| `npm run lint` | Prolazi, bez ESLint upozorenja i grešaka |
| `./node_modules/.bin/tsc --noEmit --incremental false` | Prolazi |
| `npm run build` | Prolazi, uključujući generisanje 35 statičkih stranica |
| Build upozorenja | Node `punycode` deprecation warning, nije blokirao build |
| Postojeći automatizovani testovi i CI | Nisu pronađeni projektni testovi, test skripte ni verzionisan CI workflow |
| Izolovane provere problematične logike | Potvrđeni slučajevi navedeni ispod |

Izolovane provere izvršavale su postojeći TypeScript kod sa mock bazom, sesijom i spoljnim servisima, kao i React render nad sintetičkim podacima. Potvrđeno je:

- Ocene `-1`, `0`, `11` i `999` prolaze do upisa u mock bazu i dobijaju HTTP 200.
- Promena profila prihvata lozinku `x` i prosleđuje je na hashiranje.
- OMDB odgovor HTTP 200 sa `Response: "False"` izaziva upis u keš kao da je uspešan.
- Pri OMDB mrežnoj grešci, sirovi TMDB žanrovi ostaju objekti i ruše React render kada se prikažu kao u `DetailsPage`.
- Pozvani član sa `accepted: false` može da pošalje watchroom poruku kroz postojeću serversku proveru.
- Pretraga stavke za brisanje bira prvi zapis sa istim TMDB ID-em, bez provere da li je film ili serija.

Ovo nisu testovi nad produkcionom bazom. Nisu provereni produkcioni Supabase RLS/grants, Realtime podešavanja, Vercel konfiguracija, realni promet, API kvote ni ponašanje u dva prijavljena browsera. Nisu slati emailovi, pokretane migracije ili menjani korisnički podaci. Nije izvršen kompletan registry vulnerability audit. Bezbednosne preporuke za zavisnosti i Supabase proverene su u zvaničnoj dokumentaciji.

### Šta već radi dobro i treba sačuvati

- Izmene i brisanja recenzija i watchlisti proveravaju vlasništvo. Brisanje stavke proverava i pripadnost konkretnoj listi.
- Profili i user search koriste ograničene `select` projekcije. Lozinke i reset tokeni nisu uključeni u pregledane community odgovore, iako email jeste na nekoliko mesta.
- Postoje unique ograničenja za korisničku ocenu, recenziju, upvote i članstvo u watchroomu.
- Enrichment keš već razlikuje `tmdbId` i `mediaType`, a lista radi grupno čitanje keša.
- Trending, top-rated i preporuke već imaju serversko keširanje. Top-rated ima svesno izabran prag broja glasova i Bayesian rangiranje.
- AI poziva TMDB alate, obrađuje ih sekvencijalno i ograničava broj rundi. Markdown prikaz već postoji.
- `BaseModal` već ima Escape, focus trap i vraćanje fokusa. HTML diskusija i recenzija se sanitizuje pri relevantnom prikazu.
- Postoje skeleton komponente, globalne error granice i zajednički fetcher.

## 2. Prioriteti

`P0` znači rešiti pre širenja pristupa aplikaciji. `P1` je sledeći implementacioni ciklus zbog bezbednosti, ispravnosti ili pouzdanosti. `P2` povećava kvalitet i kapacitet nakon osnovnih ispravki. `P3` je opcioni razvoj proizvoda.

| ID | Prioritet | Poboljšanje | Glavna posledica sadašnjeg stanja |
| --- | --- | --- | --- |
| I01 | P0 | Autorizacija Realtime kanala | Privatni događaji se šalju na javne teme |
| I02 | P0 | Privatnost community API-ja | Diskusije bez prijave vraćaju email autora |
| I03 | P1 | Prijava i promena lozinke | Neujednačena pravila, bez provere stare lozinke |
| I04 | P1 | Pouzdan reset lozinke | Neprepoznate email greške i neatomarna potrošnja tokena |
| I05 | P1 | Serverska validacija API-ja | Neispravne ocene i nekontrolisani payloadi |
| I06 | P1 | Rate limiting i kvote | Zaštićene samo tri rute, brojači po instanci |
| I07 | P1 | Jedinstveni identitet i format medija | Pogrešno brisanje i render greške |
| I08 | P1 | Pouzdan enrichment i keš | Greške se tretiraju kao sveži podaci |
| I09 | P1 | Integritet watchlist upisa | Duplikati i delimično osvežene liste |
| I10 | P1 | Oporavak i redosled Realtime događaja | Propuštene ili pomešane poruke |
| I11 | P1 | Granice i prekid AI zahteva | Neograničen ulaz i rad nakon zatvaranja modala |
| I12 | P1 | Testovi i CI | Zelen build ne proverava poslovna pravila |
| I13 | P1 | Zavisnosti, konfiguracija i operativa | Zastareli paketi i neponovljiva podešavanja |
| I14 | P2 | Trošak i latencija media API-ja | Mnogo poziva za rezultate koji se ne prikazuju |
| I15 | P2 | Potpuna i predvidiva pretraga | Filtrira se samo deo rezultata |
| I16 | P2 | Paginacija, projekcije i indeksi | Payload i upiti rastu sa kompletnim kolekcijama |
| I17 | P2 | UX grešaka i pristupačnost | Prazna stanja prikrivaju greške, zaglavljeni loaderi |
| I18 | P2 | Organizacija klijentskog koda | Velike stranice i više izvora istog stanja |

## 3. Zaštita pristupa i naloga

### I01. Autorizovati watchroom i notification kanale

**Dokaz:** `src/lib/watchroomBroadcast.ts:33` šalje poruke koristeći anon ključ i `private: false`. `src/app/(protected)/watchrooms/[watchroomId]/page.tsx:155` i `src/app/components/NotificationBell.tsx:36` otvaraju javne teme. `src/lib/supabaseClient.ts` nema povezivanje identiteta sa NextAuth sesijom.

**Problem:** API provera članstva ne štiti zaseban WebSocket kanal. Kada su javni kanali dozvoljeni na serveru, poznavanje teme omogućava prijem događaja bez provere članstva; isti transport ne razlikuje pouzdane serverske događaje od klijentskih. Notification teme sadrže korisničke ID-eve, a ti ID-evi se već vraćaju u profilima. RLS nad `Watchroom` tabelama ne rešava autorizaciju Broadcast kanala. Tačno produkciono podešavanje i mogućnost zloupotrebe nisu provereni.

**Implementacija:**

1. Kao brzu meru isključiti emitovanje privatnih podataka na javne teme. Privremeno koristiti ograničen polling postojećih autentifikovanih ruta dok je tab vidljiv.
2. Dodati serverski endpoint za kratkotrajan Realtime identitet, izveden iz proverene NextAuth sesije. NextAuth cookie nije automatski Supabase identitet. Izabrati podržan potpis/verifikaciju JWT-a za konkretan Supabase projekat; klijent ne bira `sub`, ulogu ili dozvole. [Supabase JWT dokumentacija](https://supabase.com/docs/guides/auth/jwts).
3. Uvesti privatne kanale i politike nad `realtime.messages`: korisnik čita svoje notifikacije, a prihvaćeni članovi događaje svoje sobe. Autoritativne događaje šalje isključivo server, uz serverski kredencijal. Typing/presence odvojiti od tema koje prenose promene sobe i poruke. [Realtime autorizacija](https://supabase.com/docs/guides/realtime/authorization).
4. U `GET room` i `GET/POST messages` zahtevati prihvaćeno članstvo. Pozvanom korisniku vratiti samo podatke potrebne za prihvatanje/odbijanje poziva. Trenutno `accepted` proverava UI, dok serverska provera gleda samo postojanje člana.
5. Definisati opoziv pristupa za već otvorenu vezu. Uklanjanje iz baze i preusmeravanje UI-ja nisu dovoljni. Za neposredno uskraćivanje novih događaja razmotriti rotaciju verzije teme sobe pri izbacivanju člana; stari kanal prestaje da dobija nove podatke. Implementaciju proveriti zajedno sa kratkim životnim vekom i obnovom tokena.

**Kriterijumi:** anoniman korisnik i nečlan ne mogu da se pretplate; pozvani član ne čita istoriju pre prihvatanja; običan član ne može da falsifikuje `room:update`, `member:removed` ili `notification:new`; izbačeni član prestaje da prima nove događaje i sa ranije otvorenom vezom. Testirati i direktan pristup transportu, nezavisno od UI-ja.

### I02. Ukloniti email iz community podataka i uskladiti javne rute

**Dokaz:** `src/app/api/discussion/route.ts:9` i `src/app/api/discussion/[messageId]/route.ts:8` uključuju `email: true`; njihovi GET handleri ne proveravaju sesiju. `src/app/api/reviews/route.ts:8` takođe uključuje email, iako sama ruta zahteva prijavu. Middleware ne obuhvata `/api/*`.

**Implementacija:** definisati `publicUserSelect` sa `id`, `username`, `image`; email vratiti samo vlasniku naloga. Uskladiti `UserReview` i `DiscussionMessage` tipove i fallback za autore bez username-a. Za community čitanja podrazumevati prijavu, u skladu sa trenutnim zaštićenim stranicama. Javne katalog rute eksplicitno dokumentovati i ograničiti. Javnost watchlisti je postojeća funkcija, nije sama po sebi IDOR.

**Kriterijumi:** list/single/create/update community odgovori nikada ne sadrže email, hash ili token. Matrica anonimni korisnik / vlasnik / drugi korisnik proverava svaku relevantnu rutu. Direktan API poziv ima istu politiku kao korisnički tok.

### I03. Ujednačiti prijavu, profil i promenu lozinke

**Dokaz:** `src/lib/auth.ts:16` razlikuje nepostojeći email od pogrešne lozinke i nema limiter. `src/app/api/user/update/route.ts:21` prihvata novu lozinku bez provere postojeće i bez primene `profileSchema`. JWT update u `src/lib/auth.ts:59` preuzima username/image iz klijentskog payload-a.

**Implementacija:**

- Deliti serversku i klijentsku validaciju. Promenu lozinke odvojiti od izmene javnog profila, zahtevati trenutnu lozinku i ograničiti broj pokušaja.
- Vraćati jedinstvenu poruku za neuspešnu prijavu. Validirati tipove i dužine pre bcrypt operacija, uključujući granicu ulaza u bajtovima primerenu korišćenom bcrypt-u.
- Definisati normalizaciju email adresa. Pre uvođenja lowercase/trim pravila proveriti moguće kolizije postojećih naloga i pripremiti migraciju, bez tihog spajanja naloga.
- Posle promene profila osvežiti JWT vrednostima potvrđenim u bazi. Trenutno klijentski update ne menja `user.id`, pa ovo nije dokaz preuzimanja tuđeg naloga, već nekonzistentan izvor profila.
- Definisati poništavanje starih sesija posle promene/resetovanja lozinke, npr. `sessionVersion` ili `passwordChangedAt` uz proveru na serveru. Samo dodavanje polja u JWT bez poređenja sa autoritativnim stanjem ne poništava stari token.

**Kriterijumi:** API odbija lozinku `x`, netačnu trenutnu lozinku i nevažeći image URL; profil ostaje isti posle odbijenog zahteva; stare sesije gube pristup prema definisanoj politici; korisnički update ne može da falsifikuje podatke koje server koristi za prikaz autora.

### I04. Učiniti reset lozinke pouzdanim i atomarnim

**Dokaz:** `src/app/api/forgot-password/route.ts:77` ignoriše povratnu vrednost `resend.emails.send`. Instalirani Resend 4.1.2 vraća `{ data, error }`, uključujući neuspeh bez bacanja exception-a. Token se čuva u otvorenom obliku (`:65`). `src/app/api/reset-password/route.ts:27` prvo čita token, pa kasnije menja korisnika, bez atomarnog uslova da token još postoji.

**Implementacija:** proveriti Resend `error`, zabeležiti redigovanu grešku i omogućiti kontrolisan ponovni pokušaj; sačuvati generički javni odgovor koji ne otkriva postojanje naloga. Čuvati hash reset tokena, ograničiti format i dužinu ulaza, a token potrošiti uslovnim atomarnim upisom koji proverava hash i rok važenja. Posle uspešnog resetovanja primeniti opoziv sesija iz I03. `EMAIL_FROM` prebaciti u proverenu konfiguraciju. [Resend API ugovor](https://resend.com/docs/api-reference/emails/send-email).

**Kriterijumi:** dva istovremena zahteva sa istim tokenom daju tačno jedan uspeh; istekao token ne menja lozinku; simulirani Resend `{ error }` postaje vidljiv u operativnoj evidenciji; token i lozinka ne završavaju u logovima.

### I05. Validirati podatke na svakoj serverskoj granici

**Dokaz:** `src/app/api/ratings/route.ts:18` proverava samo `typeof rating === "number"`. Reviews/watchlists uglavnom proveravaju prisustvo polja. Više ruta poziva `request.json()` izvan `try` bloka. `src/app/api/watchrooms/[watchroomId]/route.ts:123` prihvata sezonu/epizodu bez provere konkretne serije. TypeScript assertion nad JSON-om ne validira ulaz.

**Implementacija:** proširiti postojeći Yup sloj, bez uvođenja drugog validation framework-a bez potrebe. Deliti parsere za `mediaType`, pozitivan TMDB ID, resource ID, paginaciju i ograničene stringove. Ocena mora biti ceo broj 1–10; nazivi i rich-text sadržaj moraju imati dužinske limite i smislen sadržaj posle normalizacije. Validirati profile URL-ove, notification ID listu i batch watchlist izmene. Za TV proveravati dozvoljen season/episode i odbiti episode-only promenu kada se reprodukuje film. Malformed JSON vratiti kao 400, a preveliki body kao 413. Uvesti zajedničko mapiranje očekivanih DB grešaka u 404/409.

**Kriterijumi:** negativna, decimalna i prevelika ocena, `null` objekti, pogrešni tipovi, nevažeći datumi i preveliki nizovi odbijaju se pre upisa ili spoljnog poziva. Baza dodatno ima CHECK za opseg ocene. Odbijen zahtev ne menja ni deo podataka.

### I06. Proširiti zaštitu od prekomernih zahteva

**Dokaz:** `rateLimit()` se poziva samo u register, forgot-password i AI chat rutama. `src/lib/rateLimit.ts` koristi lokalni `Map`, što komentar ispravno opisuje kao zaštitu po serverskoj instanci. Login, upload, YouTube search, community upisi i watchroom pozivi nisu pokriveni.

**Implementacija:** prvo dodati granice na postojeće rute, zatim zameniti produkciono skladište deljenim atomarnim brojačem, uz procenu troška postojećeg PostgreSQL-a naspram zasebnog servisa. Koristiti kombinaciju korisnika i pouzdano izvedenog IP-a; za prijavu dodatno ograničenje po normalizovanom identifikatoru naloga. Definisati dnevni budžet za AI/email/upload i granice broja soba, članova i veličine batch operacija. Najskuplje katalog/proxy pozive podrazumevano vezati za sesiju; javni katalog, ako bude potreban, dobija poseban ograničen ugovor.

**Kriterijumi:** paralelne instance dele limit; 429 ima `Retry-After`; nova instanca ne resetuje dnevnu kvotu; neuspeh limitera ima dokumentovanu politiku po ruti. Proveriti poreklo proxy headera u stvarnom deploymentu, bez pretpostavke da proizvoljan prvi `x-forwarded-for` uvek predstavlja korisnika.

## 4. Ispravnost podataka i komunikacije

### I07. Razdvojiti identitet medija od ID-a watchlist stavke

**Dokaz:** `src/types/MediaDetail.ts` opisuje `genres` kao `string[]`, TMDB vraća objekte, a OMDB enrichment upisuje string. `src/app/(protected)/[media]/[id]/DetailsPage.tsx:235` direktno prikazuje `genres`. `src/lib/helpers/typeConversion.ts` stavlja UUID watchlist zapisa u `id`. Brisanje u `src/app/(protected)/watchlists/[watchlistId]/page.tsx:145` traži samo `tmdbId`. `MediaCard` link koristi `tmdbId`, koji raw TMDB fallback ne mora da sadrži.

**Implementacija:** uvesti odvojene tipove za TMDB payload, OMDB payload i stabilan interni model, npr. `MediaSummary`, `MediaDetails`, `WatchlistItem`. Identitet naslova uvek je par `mediaType + tmdbId`, a `watchlistItemId` ostaje zaseban. Normalizovati žanrove u listu stringova i prikazati preko `join`, datume u dogovoreni format, a poster u gotov bezbedan URL ili lokalni placeholder. Brisati direktno po ID-u izabrane stavke. Ukloniti fallback putanje koje proizvode `/movie/undefined` ili dodaju TMDB prefiks lokalnoj slici.

**Kriterijumi:** film i serija sa istim numeričkim ID-em mogu da koegzistiraju, a briše se tačno izabrana stavka. Detalji i kartice rade bez OMDB-a, bez IMDb ID-a i bez postera. Nijedan validan naslov ne proizvodi link sa `undefined` ili UUID-em umesto TMDB ID-a.

### I08. Popraviti semantiku enrichment keša

**Dokaz:** `src/lib/helpers/mediaEnrichment.ts:40` proverava HTTP status, ali ne OMDB `Response`. Na `:148` svaki truthy JSON tretira se kao uspešan. Na `:119` sveži cache vraća i ranije izračunatu TMDB ocenu, dok aktuelni `vote_average` može biti drugačiji. Pri neuspelom osvežavanju ne vraćaju se dosledno poslednji dobri enrichment podaci.

**Implementacija:**

1. Razlikovati validan OMDB odgovor, potvrđeno odsustvo naslova i privremenu grešku/kvotu. Samo validan rezultat ažurira vreme uspešnog osvežavanja.
2. Zadržati poslednji dobar keš pri privremenoj grešci. Negativan rezultat keširati kratko i odvojeno od uspešnih podataka.
3. Aktuelnu TMDB ocenu izvesti iz aktuelnog TMDB payload-a, nezavisno od roka OMDB keša.
4. Dodati timeout i ograničen retry za privremene greške. Grupisati identične zahteve i ograničiti konkurentnost, da hladan keš ne pokrene nekontrolisan talas poziva.
5. Izlaz uvek normalizovati kroz I07. Ako je baza keša nedostupna, osnovni TMDB rezultat treba i dalje da bude upotrebljiv.

**Kriterijumi:** HTTP 200 + `Response: "False"` ne osvežava uspešan keš; OMDB timeout ne ruši stranicu; postojeće dobre ocene ostaju dostupne; više paralelnih zahteva za isti naslov ne izaziva proporcionalan broj enrichment poziva. Postojeći keš popravljati ciljano i postepeno, bez potpunog brisanja i nagle potrošnje kvote.

### I09. Obezbediti atomarne watchlist operacije

**Dokaz:** `prisma/schema.prisma:106` nema unique ograničenje za medij unutar watchliste. `src/app/api/watchlists/[watchlistId]/route.ts:87` radi find-then-create. PUT na `:191` prvo ažurira `lastUpdated`, zatim nezavisno menja stavke kroz `Promise.all`. Klijent dostavlja i podatke i vreme osvežavanja.

**Implementacija:** prvo izvesti izveštaj o duplikatima, definisati koji zapis se zadržava, pa dodati `@@unique([watchlistId, mediaType, tmdbId])`. Očekivani konflikt mapirati na 409 ili idempotentan rezultat. Osvežavanje voditi na serveru iz proverenih media podataka, sa ograničenim brojem stavki. Vreme uspešnog osvežavanja postavlja server. Povezane upise izvršiti u transakciji ili eksplicitno pratiti uspeh po stavci; mrežne pozive obaviti pre kratke DB transakcije. Zadržati postojeće provere vlasništva i pripadnosti stavke listi.

**Kriterijumi:** dva paralelna dodavanja daju jednu stavku; neuspeh tokom refresh-a ne ostavlja listu lažno označenu kao potpuno osveženu; tuđi item ID ne menja podatke; `released` i drugi dogovoreni atributi osvežavaju se dosledno.

### I10. Učiniti Realtime otporan na prekide i promenu naslova

**Dokaz:** watchroom stranica (`:121`, `:155`, `:243`) inicijalizuje poruke jednom, a pretplata nema naknadno usaglašavanje sa serverom. Broadcast append ne proverava medij poruke. Older-messages ruta filtrira samo `createdAt < before` (`messages/route.ts:62`). Klijent pri svakoj promeni broja poruka skroluje na dno (`page.tsx:128`). Discussion koristi odvojeni `postgres_changes` model (`discussion/page.tsx:181`) i dopunski HTTP poziv po događaju.

**Implementacija:** posle uspostavljanja/obnavljanja veze ponovo učitati autoritativan snapshot, uz deduplikaciju poruka pristiglih tokom učitavanja. Uvesti verziju stanja sobe i eksplicitni thread key; klijent odbacuje zakasnele događaje za stari naslov. Slanje i učitavanje starijih poruka vezati za očekivani thread/verziju, sa 409 ako je domaćin u međuvremenu promenio naslov. Koristiti stabilan cursor `(createdAt, id)` i isti redosled u upitu. Sačuvati poziciju skrola pri prepend-u i prikazati indikator novih poruka kada korisnik čita istoriju.

Za diskusije proveriti stvarne publication/RLS politike: trenutno ne postoji dokumentovan identitet klijenta za zaštićene Postgres Changes. Zatim uskladiti transport sa privatnim kanalima ili dokumentovanim javnim sadržajem, bez otvaranja tabela samo da bi pretplata proradila. Obraditi i izmene postojećih poruka.

**Kriterijumi:** scenario A → prekid mreže → B → reconnect vraća tačno trenutno stanje; zakašnjela poruka za A ne upada u B; više poruka sa istim timestamp-om nije preskočeno; učitavanje istorije ne vraća korisnika na dno; dve kartice vide isti potvrđeni sadržaj.

### I11. Ograničiti AI ulaz, trajanje i potrošnju

**Dokaz:** `src/app/api/ai/chat/route.ts:30` filtrira role bez provere pojedinačnih objekata, sadržaja, ukupne veličine i dužine istorije. `src/lib/groqClient.ts:224` ograničava runde na pet, ali nema ukupni deadline i propagaciju prekida. Modal (`MovieAssistantModal.tsx:114`) nema abort na zatvaranje, a svaki token izaziva render i automatski smooth scroll.

**Implementacija:** dodati runtime šemu za messages i alatne argumente, dozvoljene role, maksimalnu dužinu poruke i ukupan ulazni budžet. Kao početne projektne granice uzeti najviše 20 poruka, 4.000 karaktera po poruci i 24.000 ukupno, pa podesiti prema merenjima. Ograničiti i broj alata i veličinu njihovih rezultata. Propagirati `AbortSignal` kroz browser, API, Groq i TMDB; ukupno trajanje podesiti ispod stvarnog Vercel limita. Dodati Stop/Retry i tipizovane stream događaje za tekst, grešku i završetak. Grupisati UI ažuriranja i skrolovati samo kada korisnik već prati kraj razgovora.

Sačuvati postojeći model i TMDB grounding, `reasoning_format: "hidden"`, `reasoning_effort: "low"`, sekvencijalne alate i ograničenje rundi. Promena modela nije uslov za ovo poboljšanje. Rezultate alata tretirati kao podatke, a ne instrukcije. Linkove ka naslovima izvesti iz proverenih TMDB ID-eva. Bez posebnog pristupa korisnikovim ocenama/watchlistama asistent nema stvarnu personalizaciju istorijom, uprkos širokom opisu u README-u.

**Kriterijumi:** `[null]`, ne-string sadržaj i prevelika istorija daju 400/413 pre Groq poziva; zatvaranje/Stop prekida dalji rad; upstream 429 i timeout daju razumljivo stanje; prekinuti odgovor se razlikuje od dovršenog; postojeća ograničenja alata ostaju pokrivena testom.

## 5. Razvojni proces, performanse i iskustvo korisnika

### I12. Uvesti testove i automatizovane provere

**Dokaz:** `package.json` ima dev/build/start/lint i Prisma skripte, bez test i typecheck skripti. U repozitorijumu nisu pronađeni projektni testovi ni CI workflow. Lint i build već prolaze, iako su konkretne poslovne greške reprodukovane.

**Implementacija:** dodati Vitest za parsere, normalizaciju i poslovnu logiku; integration testove ruta i transakcija sa izdvojenim PostgreSQL-om; Playwright za ključne korisničke tokove i dve nezavisne sesije. CI redosled: `npm ci`, Prisma generate, lint, typecheck, unit/integration, build i mali E2E skup. Test baze i korisnike kreirati deterministički. Spoljne servise u redovnim testovima simulirati, a stvarne integracije proveravati u zasebnom ograničenom smoke koraku. [Next.js vodič za testiranje](https://nextjs.org/docs/app/guides/testing).

**Kriterijumi:** nova instalacija može da ponovi provere; kritični regresioni test pada na starom ponašanju i prolazi sa ispravkom; CI ne koristi produkcionu bazu ili realne email primaoce. Prioritet je pokrivenost kritičnih tokova, bez proizvoljnog zahteva za 100% line coverage.

### I13. Ažurirati zavisnosti i učiniti okruženje ponovljivim

**Dokaz:** lockfile sadrži Next.js `15.1.11`, React `19.0.0`, NextAuth `4.24.11`, Prisma `6.5.0` i sharp `0.33.5`. Nema `engines` ni verzije Node-a u projektu; lokalni build je izvršen na Node `23.4.0`. README ne navodi `NEXT_PUBLIC_SUPABASE_URL` i `NEXT_PUBLIC_SUPABASE_ANON_KEY`, iako su obavezni pri inicijalizaciji klijenta. `vercel-build` izvršava migracije pre build-a.

**Implementacija:**

- Odvojiti dependency update od refaktorisanja funkcionalnosti. Zvanično izdanje od 25. avgusta 2026. navodi `15.5.24` i `16.3.3` kao verzije sa novim bezbednosnim ispravkama. Za ovaj projekat prvo razmotriti kompatibilnu ažuriranu 15.5.x granu, uz ponovnu proveru aktuelnog patch-a pri implementaciji. Pregledati Next/React/sharp zajedno i uskladiti `eslint-config-next`. [Next.js bezbednosno izdanje](https://nextjs.org/blog/august-2026-security-release).
- To izdanje opisuje AVIF obradu i poseban Windows/mixed-router problem. Ne proglašavati ovaj deployment ranjivim na oba slučaja bez provere konfiguracije, platforme i tranzitivnih paketa. Proveriti konkretne advisory-je i kompletan lockfile, pa dati prioritet primenljivim nalazima.
- Fiksirati podržanu Node verziju koju koriste i lokalni razvoj, CI i Vercel. Dodati skriptu `typecheck`, a lint pripremiti za direktan ESLint CLI kada izabrana Next verzija to zahteva. Sadašnji `next lint` radi na trenutnoj verziji.
- Dodati `.env.example` bez vrednosti i izuzetak `!.env.example` u `.gitignore`. Dokumentovati Supabase, email sender, aplikacioni/auth URL, pooling i migracionu konekciju, kao i nove promenljive iz plana.
- Uvesti eksplicitnu validaciju env promenljivih i jasno odvojiti serverske module od javnih konstanti. `NotificationBell` trenutno uvozi `userTopic` iz modula za serversko emitovanje; izdvojiti topic helper pre dodavanja serverskog kredencijala.
- Verzionisati potrebne RLS/grants/publication politike za sve tabele. Migracije trenutno eksplicitno uključuju RLS za watchroom tabele i Notification; komentari o ostalim tabelama nisu dokaz stvarnog produkcionog stanja.
- Proveriti koji build command Vercel zaista koristi. Preview i CI baze moraju biti odvojene od produkcije. Migracije voditi kroz kontrolisan korak sa backup/restore procedurom i kompatibilnošću prethodne aplikacione verzije.
- Uvesti strukturisane logove sa request ID-em, statusom i trajanjem, uz redakciju emailova, tokena, ključeva u URL-ovima i sadržaja razgovora. Meriti upstream greške, cache hit ratio, broadcast neuspehe i AI potrošnju. Početi postojećim hosting logovima, a dodatni servis birati tek kada je potreban.

**Kriterijumi:** čist checkout ima dokumentovan put do lokalnog starta; pogrešna konfiguracija daje jasnu grešku; preview ne migrira produkcionu bazu; poznati primenljivi kritični advisory-ji su zatvoreni; restore je uvežban na izdvojenom okruženju. Monitoring alarmira na stvarni kvar, bez sirovih poverljivih payload-a.

### I14. Smanjiti broj spoljnih poziva i čekanje

**Dokaz:** `src/app/api/tmdb/search/route.ts:37` obogaćuje sve rezultate pre odgovora. `getEnrichedMediaList` koristi `Promise.all` preko svih stavki. Recommendations ruta obogaćuje ceo rezultat, dok `RecommendedWatch.tsx` prikazuje samo šest naslova. Watchlist refresh iz browsera radi po jedan detail zahtev za svaku stavku. Većina TMDB/OMDB/YouTube/broadcast poziva nema timeout, za razliku od AI TMDB helpera.

**Implementacija:** autocomplete koristiti sa laganim TMDB summary odgovorom i eventualnim postojećim kešom, bez obaveznog novog OMDB poziva po rezultatu. Za listu preporuka prvo izabrati šest naslova, pa obogatiti samo njih. Uvesti zajednički HTTP transport sa timeout-om, ograničenim retry-jem i semantičkom obradom grešaka; zadržati zasebne formate za AI i UI. Keširati stabilne detail/external-review/trailer lookup rezultate, uz eksplicitne ključeve i TTL. YouTube fallback pozvati tek kada korisnik zatraži trailer, proveriti `res.ok` i keširati po naslovu/medijumu. Broj istovremenih enrichment poziva držati ograničenim, početno npr. četiri po operaciji, uz zajedničke kvote iz I06.

**Kriterijumi:** novi autocomplete upit ne zahteva OMDB; sekcija od šest preporuka obogaćuje najviše šest naslova; timeout jednog servisa ne blokira ceo prikaz; upis korisničkih ocena ne koristi globalni cache korisničkih podataka. Pre/posle broj poziva, payload i p95 latencija mere se na istim scenarijima.

### I15. Pretragu obavljati nad celim skupom rezultata

**Dokaz:** media search ruta ne prima `page` i vraća samo `results` prve `/search/multi` strane. Search stranica (`src/app/(protected)/search/page.tsx:30`) naknadno filtrira movie/tv i sortira po broju rating izvora. Community watchlist pretraga (`src/app/(protected)/watchlists/page.tsx:78`) filtrira samo već učitane liste.

**Implementacija:** definisati `query`, `mediaType`, `page`, `sort` i kasnije `year/genre` u URL-u i serverskom ugovoru. Za movie/tv filter koristiti odgovarajući TMDB search endpoint i vratiti paginacione metapodatke. Sačuvati relevantnost kao podrazumevani redosled; popularnost/ocenu ponuditi kao eksplicitni izbor, bez vezivanja relevantnosti za raspoloživost OMDB podataka. Watchlist pretragu preneti u Prisma `where` pre paginacije i count-a. Uskladiti input sa promenama URL-a pri Back/Forward navigaciji.

**Kriterijumi:** naslov sa druge strane postaje dostupan kroz paginaciju; TV filter radi nezavisno od broja filmova na prvoj multi strani; watchlista izvan prve učitane strane može da se pronađe; stanje se vraća iz URL-a; servisna greška se ne prikazuje kao „nema rezultata“.

### I16. Ograničiti liste i optimizovati upite

**Dokaz:** `/api/reviews` i `/api/watchlists?all=true` još imaju nepaginiran legacy odgovor. Sopstvene watchliste i watchrooms vraćaju kompletne kolekcije. Watchlist kartice učitavaju sva `mediaItems` i `upvotes`, a reviews takođe sve upvote zapise. Profil ima fiksni `take: 50` bez načina da se učita ostatak. `MediaRating` nema indeks sa vodećim `(mediaType, tmdbId)` za agregaciju proseka.

**Implementacija:**

- Prebaciti sve pozivaoce na jedinstven bounded odgovor, pa ukloniti nepaginirani legacy ugovor. Summary liste neka vraćaju count, `viewerHasUpvoted` i ograničen broj postera; detalje paginirati odvojeno.
- Koristiti stabilan redosled sa ID-em kao tie-breaker-om. Za rastuće feedove razmotriti cursor paginaciju; jednostavne numerisane liste mogu zadržati offset uz jasne granice.
- Kandidati za indekse: `MediaRating(mediaType, tmdbId)`, `Upvote(reviewId)`, `Upvote(watchlistId)`, `MediaReview(userId, createdAt, id)` i indeks diskusije koji pokriva filter i redosled. Unique indeks iz I09 pokriva pristup po watchlisti; ne dodavati redundantne indekse.
- Upvote count računati agregacijom, a create race mapirati na očekivani konflikt. Za `Upvote` dodati CHECK da je popunjen tačno jedan target. Indekse potvrditi kroz `EXPLAIN (ANALYZE, BUFFERS)` na reprezentativnoj test bazi pre produkcione migracije.

**Kriterijumi:** nijedan kolekcioni endpoint ne raste neograničeno; lista od 12 kartica ne vraća kompletnu istoriju glasanja i sve detalje svih naslova; sledeća strana profila je dostupna; planovi upita opravdavaju dodate indekse.

### I17. Popraviti stanja grešaka, pristupačnost i prikaz

**Dokaz:** search i single-watchlist stranice ne koriste SWR `error`. `ProfileDrawer.tsx:59` i `:101` nemaju `try/finally`, pa mrežna greška ostavlja `updating=true`. `NotificationBell.tsx:69` optimistički označava sve kao pročitano, bez provere HTTP uspeha i rollback-a. Profile drawer ima sopstveni modalni kod bez focus trap-a. `MediaCard` stavlja Delete dugme unutar Link-a. Search kartice se renderuju i u desktop i u mobile grani, a TopBar montira dva NotificationBell-a.

**Implementacija:** standardizovati loading/empty/error/retry prikaz i mutation helper sa rollback-om; svaki loading flag osloboditi kroz `finally`. Razlikovati 401, 403, 404, 429 i prekid veze. Profile drawer uskladiti sa postojećim modalnim mehanizmom. Proveriti imenovanje dialoga, vidljiv fokus, keyboard navigaciju, `aria-live` za status i ponašanje ugnježdenih modala. Link i destruktivnu akciju razdvojiti. Jednim responsive rasporedom prikazati kartice i jednim izvorom upravljati notification pretplatom. Background slike prilagoditi potrebnoj rezoluciji umesto uvek `original`.

Video provider izdvojiti u konfiguraciju sa jasnim loading/failure/retry prikazom. Postojeći komentar navodi da provider odbija iframe sandbox; ne dodavati ga naslepo. Pregledati potreban `allow`, referrer i `frame-src` policy uz stvarnu proveru reprodukcije. Bezbednosne headere najpre proveriti u report-only režimu gde je primenljivo.

**Kriterijumi:** offline tokom save/upload ne zaglavljuje UI; notification 500 vraća prethodno stanje; sve glavne akcije dostupne su tastaturom; modal vraća fokus; nema duplog feed rendera ni duplih notification potrošača. Proveriti viewport 360px i desktop, uvećanje teksta i reduced-motion. Ovo su ciljevi za browser proveru, ne već izvršena vizuelna validacija.

### I18. Smanjiti složenost stranica i dupliranje stanja

**Dokaz:** watchroom detail ima 1.101 liniju, discussion 731, a media details 562. U istim fajlovima su mreža, permission logika, streaming/realtime, forme i prikaz. `UserContext` kopira session podatke. Protected layout pri gubitku sesije ne prazni taj kontekst. Globalni SWR podrazumevano isključuje `revalidateOnFocus` za sve podatke. Postoje i ručni fetch/useEffect tokovi pored SWR-a.

**Implementacija:** izdvojiti feature komponente i hookove, npr. `useWatchroom`, `useWatchroomMessages`, `useWatchroomRealtime`, `WatchroomPlayer`, `MemberList`, `MessageComposer`. Za server state dosledno koristiti SWR, a lokalno stanje zadržati za forme i prikaz. Sesiju koristiti kao jedini izvor identiteta ili eksplicitno čistiti izvedeni kontekst na sign-out. Autentifikovane SWR ključeve/cache vezati za korisnika i prazniti pri promeni naloga. Politiku revalidacije podesiti po resursu; za notifikacije i sobe koristiti reconnect/focus oporavak.

Postepeno zameniti `context: unknown` i castove ispravnim Next route tipovima, odvojiti transportne DTO modele od Prisma modela i smanjiti ponavljanje handler boilerplate-a. Teške modale učitavati kada su potrebni. Razmotriti serverski session bootstrap i SWR fallback za prvi prikaz, uz merenje stvarne koristi. Strict Mode uključiti nakon ispravki cleanup-a efekata, uz test duplog mount-a i bez ponovljenih upisa.

**Kriterijumi:** izdvojeni hookovi mogu da se testiraju bez cele stranice; promena naloga ne prikazuje tuđi prethodno keširani sadržaj; efekti se uredno odjavljuju; funkcionalni E2E testovi prolaze pre i posle refaktorisanja. Sam broj linija nije kriterijum kvaliteta.

## 6. Predloženi redosled implementacije

Pre F0 uspostaviti lokalni Supabase i provere izolacije ili raditi samo sa mockovima. Sve faze u tabeli prvo se izvršavaju van produkcije. Prvi dogovoreni ciklus pokriva bezbednosne/funkcionalne delove F0–F3 i potrebne testove; F4/F5 ostaju backlog, osim male ispravke neophodne za konkretan potvrđeni kvar. Pominjanje staginga dalje u planu znači lokalno test okruženje.

Procene su okvirni aktivni radni dani jednog developera upoznatog sa stackom. Uključuju ciljane testove i code review, ali ne čekanje na pristupe, release termine ili spoljne servise. Faze se završavaju navedenim izlaznim kriterijumom; redosled je važniji od kalendara.

| Faza | Obim i manje isporuke | Zavisnosti | Procena | Izlazni kriterijum |
| --- | --- | --- | --- | --- |
| F0: početna zaštita | I02, privremeno gašenje javnih privatnih događaja iz I01, minimalni smoke testovi I12, dependency trijaža I13 | Pristup konfiguraciji za proveru produkcije | 1–2 dana | Email uklonjen, nema novih privatnih broadcast podataka na javnim temama, osnovni tokovi imaju proveru |
| F1: nalog i API pravila | I03–I06, accepted članstvo iz I01, input/deadline deo I11, primenljivi security update I13 | F0, test osnova | 5–8 dana | Autentifikacija, reset, validacija i kvote prolaze negativne testove |
| F2: media i integritet | I07, I08, I09, DB ograničenja iz I05/I16 | F1 parseri, izolovana baza | 4–6 dana | Ispravno brisanje, nema duplikata, TMDB-only prikaz radi, nema lažno svežeg keša |
| F3: pouzdan Realtime i AI | Trajno rešenje I01, I10, preostali streaming/UI deo I11 | F1 identitet i validacija; F2 stabilni DTO-i | 4–6 dana | Dve sesije prolaze dozvole, opoziv, reconnect i promenu thread-a; AI se može prekinuti |
| F4: odziv i skaliranje | I14–I16, merenja i logovi I13 | F2, stabilni API ugovori | 4–6 dana | Pretraga je potpuna, payload i broj upstream poziva su ograničeni i izmereni |
| F5: održavanje i UX | I17, I18, završetak CI/runbook dokumentacije I12/I13 | Regresioni testovi prethodnih faza | 3–5 dana | Browser testovi, pristupačnost ključnih tokova i ponovljiv deploy postupak prolaze |

Ukupno: približno **21–33 aktivna radna dana**, plus 20–30% rezerve za stvarno stanje podataka i integraciona iznenađenja. Procena je za navedeno jezgro poboljšanja; opcione funkcionalnosti iz odeljka 9 nisu uključene. Ako je raspoloživo vreme kratko, završiti F0 i F1, pa iz F2 prvo grešku brisanja i fallback prikaz. Ne odlagati P0 ispravke do završetka kompletnog plana.

### Predlog granica pojedinačnih izmena

1. Community user DTO + API auth matrica i testovi privatnosti.
2. Privremeni Realtime prekidač/polling i zatvaranje neprihvaćenog članstva.
3. Security dependency update, zasebno od poslovnih izmena.
4. Login/profile/reset ugovor, session invalidation i email error handling.
5. Zajednički parseri, limiter adapter i zaštita najskupljih ruta.
6. Media DTO i ispravno brisanje, bez promene rangiranja.
7. Enrichment semantika, fallback i kontrola konkurentnosti.
8. Unique/transaction migracija watchlisti sa pripremom postojećih podataka.
9. Privatni Realtime identitet, politike, revokacija i testovi sa dve sesije.
10. Thread/version/reconnect/cursor ispravke i prekid AI stream-a.
11. Search/pagination/summary endpointi i merenje performansi.
12. UX popravke i izdvajanje feature hookova, u manjim celinama.

Svaka izmena treba da sadrži odgovarajući test, opis promene API ugovora i migracioni korak ako menja podatke. Velike promene autentifikacije, baze i UI strukture ne spajati u jednu teško preglednu isporuku.

## 7. Test-plan i merljivi rezultati

### Obavezni regresioni scenariji

| Oblast | Minimalni scenariji | Nivo provere |
| --- | --- | --- |
| Pristup | Anonymous/owner/other/invited/accepted/removed za rute i kanale; bez emaila u community odgovoru | API integration + dva browser konteksta |
| Nalog | Pogrešna trenutna lozinka; preslaba nova; generička login greška; stari JWT posle resetovanja | Integration |
| Reset | HTTP uspeh sa Resend `error`; expired/reused token; dva paralelna reseta | Integration sa kontrolisanim vremenom i PostgreSQL-om |
| Validacija | Ocene 0/11/decimal, prazni objekti, malformed JSON, oversized string/array, nevažeći season/episode | Unit + API |
| Watchlist | Movie/tv sa istim ID-em; pogrešan item; paralelno dodavanje; neuspeh u sredini refresh-a | PostgreSQL integration + E2E brisanje |
| Media | Bez OMDB-a, HTTP 200/Response False, quota, timeout, nema postera/IMDb ID-a, zastareo cache | Adapter unit + render/E2E |
| Realtime | Propušten događaj tokom inicijalnog fetch-a; reconnect; zakašnjeli događaj; promena filma tokom send/load-older; isti timestamp | Integration + dva browser konteksta |
| AI | Neispravan messages payload, alatni JSON, tool timeout, ukupni deadline, upstream 429, Stop/unmount | Unit + streaming integration |
| Pretraga | Druga strana, movie/tv filter pre paginacije, watchlist izvan učitanog skupa, Back/Forward | API + E2E |
| UX | Save/upload offline, notification rollback, keyboard/focus, 360px, skrol pri učitavanju istorije | Playwright + ručni keyboard pregled |

### Polazne vrednosti i ciljevi

Build prijavljuje 106 kB zajedničkog First Load JS, približno 164 kB za media detail, 192 kB za discussion i 190 kB za watchroom detail. To su build procene, ne Lighthouse rezultati niti merenje iskustva stvarnih korisnika.

- U stagingu izmeriti hladan i topao cache za home, search, detail i listu sa 100 stavki. Beležiti p50/p95, broj DB i upstream poziva i veličinu odgovora.
- Cilj za autocomplete: nula novih OMDB poziva na kritičnoj putanji. Cilj za šest prikazanih preporuka: najviše šest enrichment obrada pre odgovora.
- Svaka kolekcija ima maksimalnu stranicu i dokumentovan ukupan payload. Početno zadržati postojeći maksimum od 50 gde odgovara, umesto uvođenja jednog ogromnog zajedničkog limita.
- Kao početni cilj, meriti da p95 prihvaćenog watchroom događaja stigne do drugog klijenta za manje od dve sekunde u istom test okruženju; posebno meriti reconnect i pouzdanost, ne samo brzinu.
- Nula neobrađenih grešaka u navedenim ključnim E2E tokovima; nema trajno zaglavljenih loading stanja nakon simuliranog prekida mreže.
- Za realne web performanse uspostaviti LCP/INP/CLS baseline na mobilnom uređaju i proveravati da promene ne prave regresiju. Ne obećavati procenat ubrzanja pre merenja.

## 8. Migracije, uvođenje i povratak prethodne verzije

Sledeći postupak prvo važi za lokalnu bazu sa sintetičkim podacima. Produkcione migracije i izmene podataka nisu odobrene. Brisanje duplikata, uklanjanje polja i ostali destruktivni koraci ne izvršavaju se nad produkcijom. Produkcioni deployment je zaseban korak nakon pregleda konkretne promene.

1. Pre promene proveriti lokalnu destinaciju baze. Scenarije sa duplikatima, nevalidnim ocenama i email kolizijama napraviti sa test podacima; lokalno proveriti RLS/grants, publication konfiguraciju, indekse i migracioni status.
2. Backup/restore postupak uvežbati isključivo lokalno. Kasniji produkcioni backup ili read-only pregled planirati odvojeno, bez pretpostavke da kopija produkcije već postoji.
3. Lokalno prvo dodati kompatibilna polja i nove ugovore, zatim proveriti klijente i tranziciju podataka. Za invalidne ocene ne primenjivati tiho clamp-ovanje koje menja značenje korisničkog glasa bez dogovorene politike.
4. RLS politike koje čitaju membership moraju moći bezbedno da dođu do potrebnog podatka i kada sama tabela članstva nije javno čitljiva. Ako je potrebna ograničena SQL funkcija, pregledati privilegije, `search_path` i testirati je pod stvarnim `anon/authenticated` ulogama. Ne rešavati problem širokim GRANT-om.
5. Novi Realtime transport uključiti iza feature flag-a posle testa sa dve sesije. Pri kvaru vratiti autentifikovan polling. Povratak na javno slanje privatnog sadržaja nije prihvatljiv rollback.
6. Za DB promene preferirati kompatibilan roll-forward. Povratak aplikacione verzije mora imati proveru da razume novu šemu; down migracija koja briše korisničke podatke nije rutinski rollback.
7. Nakon isporuke pratiti auth 401/403 promene, 429 stopu, DB/upstream greške, vreme odgovora, uspešnost email zahteva i Realtime reconnect. Porediti sa baseline-om, uz dokumentovan prag za zaustavljanje uvođenja.

### Preostale odluke pre zavisnih izmena

- Da li prihvatiti predlog javnog prikaza podeljene liste i osnovnih detalja naslova iz početnog odeljka? Community pisanje i lične funkcije ostaju zaštićeni.
- Koji je stvarni Vercel runtime/build command? Lokalna baza nije dostupna udaljenom Vercel preview-u, pa preview ne sme da koristi produkcionu kao zamenu.
- Da li je watchroom zamišljen kao zajednički izbor naslova i chat ili kao sinhronizovan play/pause/seek? Trenutni model čuva naslov i epizodu, ne poziciju reprodukcije.

Ove odluke ne blokiraju uklanjanje emaila, osnovnu validaciju, ispravku brisanja ili testove. Blokiraju samo funkcionalnosti koje zavise od izabrane politike ili infrastrukture.

## 9. Opciona poboljšanja proizvoda (P3)

Posle stabilizacije razmotriti sledeće, redom prema stvarnoj upotrebi:

| Ideja | Korist | Preduslov i granica obima |
| --- | --- | --- |
| Status naslova: planirano/gledam/pogledano | Watchliste postaju evidencija gledanja | Odlučiti da li je status po korisniku i naslovu ili po stavci liste; izbeći neusaglašen status istog filma na dve liste |
| Spoiler oznake i skrivanje sadržaja | Bezbednije čitanje diskusija i recenzija | Jedan flag i dosledan prikaz pre proširenja editor-a |
| Napredni filteri i sortiranje | Lakše pronalaženje naslova | Tek nakon ispravne serverske pretrage i paginacije |
| Privatne i deljene watchliste | Veća kontrola korisničkih kolekcija | Novi model vidljivosti i autorizacija svih list/detail/profile/upvote ruta, bez oslanjanja samo na sakriveno dugme |
| AI preporuke prema korisnikovim ocenama | Stvarna personalizacija | Ograničen, eksplicitan pristup sopstvenim podacima i kontrola ulaznog budžeta; prvo preporuke i interni linkovi, bez automatskih upisa |
| Izvoz sopstvenih ocena i lista | Prenosivost korisničkih podataka | Bounded export iz autentifikovanog endpointa |
| Precizniji metadata i deljivi linkovi | Jasniji browser naslov i preview | Prvo odluka o javnom katalogu; ne izlagati privatne podatke radi Open Graph-a |
| Sinhronizovana reprodukcija | Pravo zajedničko gledanje | Odvojeni projekat ako provider nema proverljiv player API; potreban playback state, autorizovan host, korekcija vremena i reconnect pravila |

Ne uvoditi mikroservise, Redux, novi ORM, sopstveni WebSocket server ili zamenu auth sistema bez konkretnog zahteva koji postojeća arhitektura ne može da ispuni. Najveći napredak sada donose jasni API ugovori, testirane dozvole, pouzdan media adapter i kontrolisana komunikacija.
