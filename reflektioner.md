# Reflektioner

## 30 november

### Idén

Min första idé var att föreslå en prenumeration när en kund handlat samma sak fyra eller fem gånger, med ett intervall räknat från kundens egen takt. Riktiga prenumerationer är dock tunga att bygga i Shopify, så jag jämförde med gruppköp, en rea-funktion för produkter som inte säljer och prisskydd. Gruppköpet hade för många delar och rea-idén var inte ny. Jag valde prisskydd: sänker admin priset får kunder som köpt produkten de senaste 14 dagarna mellanskillnaden som rabattkod. Där är batchen kärnan i funktionen och inte något jag lägger till i efterhand.

Jag valde rabattkod i stället för återbetalning eftersom varje återbetalning blir en kreditering med momsjustering, medan en rabattkod bokförs som en vanlig rabatt när den används. Kunden måste dessutom handla igen för att använda den. 14 dagar är lika lång tid som ångerrätten, då kunden ändå kan returnera varan och köpa om den till det nya priset. Idén är inte ny. Target har den, och det finns en Shopify-app sedan juni 2026, men i min version sker det automatiskt när admin ändrar priser i batch. Den påminner om Länsförsäkringars återbäring: kunden får något tillbaka i efterhand och behöver inte vara rädd för att betala för mycket.

### Fusk med returer

Prisskyddet går att utnyttja. Om jag köper något för 500 kr och priset sänks till 400 kr får jag en kod på 100 kr. Då kan jag returnera varan och köpa den igen för 300 kr med koden. Därför tas koden bort när varan returneras, och den gäller först ungefär 21 dagar efter köpet så att returen hinner komma in. Varje produkt får en egen kod, så att en delretur bara tar bort den varans rabatt.

### Sortiment och bilder

Butiken säljer smarta hem-prylar som sensorer, Zigbee och ESP-kort. Det är mitt största intresse, och elektronik ändrar pris ofta, så prisskyddet gör mest nytta där. Jag ville ha riktiga produktbilder eftersom butiken också blir ett portfolioprojekt, men alla foton är skyddade av upphovsrätten, även om butiken bara är en demo. Därför bad jag elva tillverkare om lov. Espressif och Raspberry Pi har bilder med fri licens, och säger någon nej tar jag egna foton.

### Plattform

Jag valde Shopify främst för att det är den största plattformen, vilket gör kunskapen värdefull. Kursen bygger också på Shopify, och Admin API har allt prisskyddet behöver.

## 8 december

### Betalningen

Betalningen talar för Shopify. Kunden skickas vidare till Shopifys kassa, och då är det Shopify som ansvarar för att betalningen fungerar. WooCommerce ger mer kontroll eftersom betalningen sköts på den egna servern, men då ligger också ansvaret där.

### Tema

Jag valde ett Liquid-tema byggt på Shopifys Skeleton-mall i stället för Hydrogen. Jag utgick från vad butiksägaren behöver kunna ändra utan att ringa en utvecklare. I ett Liquid-tema byter man texter och bilder i temaredigeraren, medan allt som ska gå att ändra i Hydrogen måste byggas som egna fält i admin. En Hydrogen-butik på en utvecklingsbutik kräver dessutom inloggning i butiken för att visas. Kontrollen behöver jag främst i prisskyddet, så det får en egen adminsida i React där administratören väljer produkter, sänker priser och läser loggen.
