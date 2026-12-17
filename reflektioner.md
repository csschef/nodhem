# Reflektioner

### Idén

Min första idé var att föreslå en prenumeration när en kund handlat samma sak fyra eller fem gånger, med ett intervall räknat från kundens egen takt. Riktiga prenumerationer är dock tunga att bygga i Shopify, så jag jämförde med gruppköp, en rea-funktion för produkter som inte säljer och prisskydd. Gruppköpet hade för många delar och rea-idén var inte ny. Jag valde prisskydd: sänker admin priset får kunder som köpt produkten de senaste 14 dagarna mellanskillnaden som rabattkod. Där är batchen kärnan i funktionen och inte något jag lägger till i efterhand.

Jag valde rabattkod i stället för återbetalning eftersom varje återbetalning blir en kreditering med momsjustering, medan en rabattkod bokförs som en vanlig rabatt när den används. Kunden måste dessutom handla igen för att använda den. 14 dagar är lika lång tid som ångerrätten, då kunden ändå kan returnera varan och köpa om den till det nya priset. Idén är inte ny. Target har den, och det finns en Shopify-app sedan juni 2026, men i min version sker det automatiskt när admin ändrar priser i batch. Den påminner om Länsförsäkringars återbäring: kunden får något tillbaka i efterhand och behöver inte vara rädd för att betala för mycket.

### Fusk med returer

Prisskyddet går att utnyttja. Om jag köper något för 500 kr och priset sänks till 400 kr får jag en kod på 100 kr. Då kan jag returnera varan och köpa den igen för 300 kr med koden. Därför tas koden bort när varan returneras, och den gäller först ungefär 21 dagar efter köpet så att returen hinner komma in. Varje produkt får en egen kod, så att en delretur bara tar bort den varans rabatt.

### Sortiment och bilder

Butiken säljer smarta hem-prylar som sensorer, Zigbee och ESP-kort. Det är mitt största intresse, och elektronik ändrar pris ofta, så prisskyddet gör mest nytta där. Jag ville ha riktiga produktbilder eftersom butiken också blir ett portfolioprojekt, men alla foton är skyddade av upphovsrätten, även om butiken bara är en demo. Därför bad jag elva tillverkare om lov. Espressif och Raspberry Pi har bilder med fri licens, och säger någon nej tar jag egna foton.

### Plattform

Jag valde Shopify främst för att det är den största plattformen, vilket gör kunskapen värdefull. Kursen bygger också på Shopify, och Admin API har allt prisskyddet behöver.

### Betalningen

Betalningen talar för Shopify. Kunden skickas vidare till Shopifys kassa, och då är det Shopify som ansvarar för att betalningen fungerar. WooCommerce ger mer kontroll eftersom betalningen sköts på den egna servern, men då ligger också ansvaret där.

### Tema

Jag valde ett Liquid-tema byggt på Shopifys Skeleton-mall i stället för Hydrogen. Jag utgick från vad butiksägaren behöver kunna ändra utan att ringa en utvecklare. I ett Liquid-tema byter man texter och bilder i temaredigeraren, medan allt som ska gå att ändra i Hydrogen måste byggas som egna fält i admin. En Hydrogen-butik på en utvecklingsbutik kräver dessutom inloggning i butiken för att visas. Kontrollen behöver jag främst i prisskyddet, så det får en egen adminsida i React där administratören väljer produkter, sänker priser och läser loggen.

### Produkterna

Tillverkarna svarade inte på frågan om bilder, så jag gjorde egna påhittade produkter med GPT under märket Nodhem. Då slipper jag frågan om upphovsrätt helt. Produkterna lades in i admin med en CSV-fil och sköts sedan därifrån som i en riktig butik.

### Kategori- och produktsida

Sorteringen är en egen meny i stället för webbläsarens inbyggda väljare, som ser olika ut i olika webbläsare och knappt går att styla. På mobilen öppnas den som ett ark nerifrån, där den är lätt att nå med tummen. Varianter visas som knappar som laddar om sidan med rätt variant, så de fungerar utan JavaScript. Ingen produkt har varianter än, men temat ska klara det.

På produktsidan står prisskyddet direkt under köpknappen, där kunden bestämmer sig. Lagerstatusen visar "Bara 3 kvar" när det är få kvar. Under produkten visas fler produkter från samma kategori. Jag valde det i stället för Shopifys automatiska rekommendationer, eftersom jag då vet vad som visas.

### Startkommando

Jag lade till `npm run dev` som startar temat. Butikens lösenord läses från `.env`, så det hamnar aldrig i git, och samma kommando kan senare starta prisskyddets server också.

### Varukorg

Varukorgen är en vanlig sida där antalet skickas med ett formulär, så den fungerar även utan JavaScript. Med JavaScript uppdateras sidan direkt när kunden ändrar antalet. Antalsväljaren är samma som på produktsidan. Sammanfattningen visar hur mycket kunden sparar på kampanjpriser, och att rabattkoder läggs till i kassan, eftersom det är där prisskyddets koder används.

Den lokala förhandsvisningen kunde inte lägga varor i varukorgen, så varukorgen testades via Shopifys förhandsvisningslänk i stället.

### Prisskyddet som egen app

Prisskyddet blir en egen server med en egen React-sida i stället för en inbäddad Shopify-app. Jag vill ha kontroll över koden, och stacken är densamma som i min förra e-handel. En inbäddad app hade gett inloggning via Shopify, men också ett ramverk med mycket färdig kod som inte är min. Servern pratar med Shopify via Admin API och GraphQL.

### Databas

Prisskyddets logg och skydd sparas i Postgres hos Neon. Jag föredrar Postgres, och Neons gratisnivå räcker gott för min användning. Det som avgjorde mot Supabase var att Neon inte pausar projekt som inte används. Supabase pausar gratisprojekt efter sju dagar utan aktivitet, och butiken ska fungera även när någon tittar på den långt senare (t.ex. en rekryterare). Shopify är fortfarande källan för produkter, ordrar och rabattkoder.

### Drift

Servern och adminsidan läggs på Vercel. Jag har deployat där förut, gratisnivån räcker och funktionerna somnar inte när ingen använder dem.

### Hur kunden får koden

Kunden får rabattkoden i ett mejl genom Resend. Från början skulle koden också synas på kontot i butiken, så att den finns kvar även om mejlet försvinner i inkorgen, vilket är en risk om jag inte har en verifierad domän med SPF, DKIM och DMARC. Men Shopifys nya kundkonton går inte att ändra med temat, och en egen sida för koderna fick stå tillbaka för kraven i uppgiften. Eftersom jag inte har en egen domän kommer dessutom Resend-mejlet endast till min inkorg. Men det räcker för testsyfte.

### Inloggning

Adminsidan skyddas med ett eget lösenord i stället för en färdig tjänst som Clerk, eftersom butiken bara har en administratör. Lösenordet skickas bara över HTTPS och sparas som en hash, så det står aldrig i klartext någonstans. Inloggningen ger en signerad cookie som JavaScript inte kan läsa och som bara skickas från den egna sidan. Efter några felaktiga försök spärras inloggningen en stund, så att ingen kan gissa sig fram.

### Loggen och personuppgifter

Loggen ligger bakom samma inloggning som adminsidan, eftersom den handlar om kunders köp och kunduppgifter aldrig ska visas för någon obehörig.

Jag sparar bara det som behövs. Databasen har inga namn eller mejladresser, bara Shopifys id:n för kund, order och produkt tillsammans med belopp och datum. Mejladressen hämtas från Shopify först när mejlet ska skickas, och loggen visar ordernummer i stället för namn. Skydd som inte längre behövs raderas efter tolv månader. Skulle databasen läcka finns det inget där som pekar ut en person utan tillgång till Shopify.

### Mappstruktur

Repot är uppdelat efter var delarna körs i stället för i frontend och backend. Temat i `theme/` laddas upp till Shopify, och allt som hör till prisskyddet ligger i `price-protection/` och deployas som ett projekt på Vercel. Adminsidan och servern måste ligga på samma adress för att den säkra cookien ska fungera, så de hör ihop i samma mapp.

### Flera koder i kassan

Eftersom varje orderrad får en egen kod kan en kund ha flera koder samtidigt. Därför skapas koderna så att de går att kombinera med varandra och med andra rabatter. Annars hade kunden bara kunnat använda en kod per köp och blivit besviken i kassan. Koderna gäller hela ordern och inte bara samma produkt, så kunden kan använda dem på vad som helst i butiken. Shopify tillåter högst fem rabattkoder per order, men det räcker gott.

### Skelettet först

Innan jag byggde något av prisskyddet satte jag upp ett minimalt skelett som gick hela vägen: en Express-route, en React-sida som anropar den och en deploy till Vercel. Hur Express och Vite samsas i samma Vercel-projekt stod inte i dokumentationen, och det visade sig mycket riktigt inte fungera på första försöket. Vercel servade inte React-sidan när projektet kördes som Express. Lösningen blev att låta Vercel bygga projektet som en Vite-sida och köra Express som en funktion under `/api`. Dessutom fick jag gå tillbaka från TypeScript 7 till 6, eftersom Vercel inte klarade den nya versionen än. Det var mycket lättare att lösa medan projektet bara bestod av några filer.

### Logga och favicon

Loggan är ett hus som består av noder och streck, alltså nod och hem som i namnet. Först provade jag ett N av noder, men huset var enklare och säger direkt att butiken handlar om hemmet. Märket är ritat som SVG och ligger direkt i headern, där det tar textfärgen från temat i stället för en egen färg. Faviconen är en förenklad version på mörk bakgrund, eftersom mellanrummen mellan noderna och strecken försvinner i 16 pixlar. Butiksägaren kan byta faviconen i temaredigeraren utan att röra koden.

### Recensioner

Kunderna kan skriva egna recensioner på produktsidan, ungefär som hos Clas Ohlson. Jag byggde det själv i stället för att installera en färdig app som Judge.me, eftersom jag ville att koden och utseendet skulle höra till mitt eget tema.

Recensionerna sparas som metaobjekt i Shopify. En ny recension blir ett utkast som inte syns i butiken förrän butiksägaren har godkänt den i admin. Då behövs ingen egen databas eller adminsida för recensionerna, och spam eller olämpliga texter når aldrig butiken.

Formuläret skickas via Shopifys app proxy till samma server som prisskyddet. Shopify signerar varje anrop och skickar med vilken kund som är inloggad, så servern kan lita på att det är en riktig kund. Bara inloggade kunder kan skriva, och varje kund kan bara recensera samma produkt en gång. Har kunden köpt produkten får recensionen märket Verifierat köp. Innan jag byggde resten testade jag att kundens id verkligen följde med.

### Namnet på recensionen

Först tänkte jag hämta kundens namn från Shopify och visa det som "Anna L.". Men appen får inte läsa namn utan en särskild behörighet för skyddade kunduppgifter. I stället skriver kunden själv vilket namn som ska visas, och fältet är förifyllt när kontot har ett namn. Det blev bättre än min första plan. Appen behöver inte läsa några personuppgifter alls, och kunden bestämmer själv vad som publiceras.

### Påhittade recensioner

Produkterna är påhittade, och då blir recensionerna det också. Jag lade in några per produkt med ett script så att butiken inte ser tom ut, och under listan står det att de är påhittade. Produktsidan visar fem recensioner åt gången och har en knapp för att visa fler.

### Inloggningen i praktiken

Lösenordet hashas med scrypt, som är långsam med flit och kräver mycket minne, så att den som får tag i hashen inte kan gissa sig fram i hög takt. Hashen och nyckeln till cookien ligger i miljövariabler, och ett litet script tar fram dem utan att lösenordet syns i terminalen. Cookien innehåller bara när inloggningen går ut och en signatur, så servern behöver inte spara några sessioner. Spärren räknar felaktiga försök per IP-adress, men adressen sparas bara som en hash och raderas efter ett dygn.

### Databasanslutningen

Servern pratar med Neon genom vanliga `pg` och Neons poolade adress. Neons egen drivrutin är gjord för miljöer utan vanliga databasanslutningar, men Vercels funktioner klarar det, och då kunde jag testa allt mot en lokal Postgres innan något gick mot Neon. Vercel får stänga anslutningar som inte används innan funktionen somnar, så att de inte blir hängande.

### Adminsidans utseende

Adminsidan har samma färger, typsnitt och avstånd som butiken, men som egna design tokens i React-delen eftersom temats inställningar bara finns i Shopify. Typsnittet följer med adminsidan i stället för att hämtas från Google Fonts, så att webbläsaren inte skickar något till Google.

### Loggen

Loggen har en egen adress, `/log`, bakom samma inloggning som resten av adminsidan. Redan nu loggas inloggningar, utloggningar och spärrar, och resten av prisskyddet skriver till samma logg när det byggs.

### Batchflödet

Prisändringen görs i fyra steg: välja produkter, välja ändring, förhandsgranska och bekräfta. Förhandsgranskningen visar vad ändringen kostar i rabattkoder innan något händer. När administratören bekräftar räknar servern om allt en gång till, så att en order eller ett pris som ändrats under tiden inte missas. Nya priser avrundas nedåt till hela kronor, så att en sänkning aldrig blir mindre än den procent som administratören valde. Batchen kan både höja och sänka, men bara sänkningar ger rabattkoder. Ett fast nytt pris räknas på samma sätt, så hamnar det under vad kunden betalade får kunden en kod även då.

Det gamla priset kan visas som jämförpris, men det är ett val i batchen. Enligt prisinformationslagen ska jämförpriset vara det lägsta priset de senaste 30 dagarna, och det vet bara administratören. Koder under 1 kr skapas inte, och en kod gäller i ett år från att den börjar gälla, så att gamla koder inte ligger kvar i Shopify för alltid.

### Mejlet

Varje kund får ett mejl per prisändring med alla sina koder, i stället för ett mejl per kod. Mejlet skickas direkt när koderna är skapade. Går något fel ligger mejlet kvar som väntande och kan skickas igen med en knapp på loggsidan. Varje utskick har en nyckel som Resend känner igen, så samma mejl kan inte gå ut två gånger även om man trycker två gånger. Resends felmeddelanden innehåller mottagarens adress, så loggen sparar bara felkoden. Mejlen når bara min egen inkorg eftersom jag saknar domän, så README har en skärmdump av ett riktigt mejl.

### Delreturer

Först tänkte jag att hela koden skulle stängas av vid en retur. Men om en kund köper fyra lampor och lämnar tillbaka en, skulle kunden förlora rabatten även för de tre som är kvar. Nu sänks koden i stället så att den bara gäller varorna kunden behåller, och först när allt är returnerat eller ordern avbruten stängs koden av. Shopify kan skicka samma webhook mer än en gång, så servern räknar inte returer. Den frågar Shopify hur många varor kunden har kvar och jämför, och då ändrar en dubblett ingenting. Varje webhook kontrolleras med Shopifys signatur, så ingen annan kan ändra en kod.

Kunden får också ett kort mejl när koden sänks eller stängs av. Kunden har fått ett mejl med ett belopp, och om koden sedan är värd mindre i kassan utan förklaring ser det ut som att butiken lurat kunden. Det är precis den känslan prisskyddet ska ta bort. Mejlet skickas efter att Shopify fått sitt svar, eftersom Shopify bara väntar fem sekunder.

### När koden är större än köpet

En rabattkod i Shopify kan bara användas en gång och gäller varorna, inte frakten. Har kunden en kod på 165 kr och köper något för 99 kr går resten förlorad. Ett presentkort hade sparat det som blir över, men då bokförs det som pengar i stället för som en rabatt, och det var just därför jag valde rabattkod. Jag behöll rabattkoden och skriver i stället rakt ut i mejlet att resten går förlorad, så att kunden kan spara koden till ett större köp.

### Kassan och kontosidan

Kassan och kundkontot är Shopifys egna sidor som temat inte når, så där fungerar varken Liquid eller min CSS. I stället ställde jag in samma logotyp, färger och typsnitt i Shopifys redigerare. Kassan känns nu som en del av butiken, men kontosidan ändrades knappt. Den har samma layout i alla butiker sedan Shopify bytte till nya kundkonton, och det kan jag inte påverka från ett tema vilket stör mig enormt. Inställningarna sparas i Shopify och inte i repot, så i repot finns bara logotypen som PNG med genomskinlig bakgrund.

### Google Analytics via Tag Manager

Temat laddar bara Tag Manager, och Google Analytics ligger som en tagg i containern. Då kan fler taggar läggas till eller ändras i Tag Manager utan att temat behöver ändras. Container-id:t är en temainställning, så butiksägaren kan byta id eller stänga av mätningen i temaredigeraren utan att röra koden.

Mätningen startar med allt samtycke nekat och släpps på först när kunden har godkänt statistik i Shopifys cookie-banner, så kallad Consent Mode v2. Det är samma tanke som i resten av projektet: ingen data samlas in om kunden inte har sagt ja. Jag valde bort Tag Managers noscript-del, eftersom den skickar besök till Google utan att fråga. I temaredigeraren mäts ingenting, så mina egna klick där räknas inte. Kassan är Shopifys egen sida och kör inte temats kod, så köp mäts inte. Det hade krävt en egen pixel i Shopify.
