# Analys av e-handelsutveckling

## Vilka var de viktigaste punkterna som gjorde att du valde den e-handelsplattformen?

Jag valde Shopify främst för att det är den största plattformen, så kunskapen är mest värdefull framåt, men också för att kursen byggde mest på den. Det andra var betalningen. Konsumenten skickas till Shopifys egen kassa, och då är det Shopify som ansvarar för att betalningen fungerar och är säker. Med t.ex. WooCommerce får man mer kontroll, men då ligger också ansvaret hos en själv. Sist kollade jag att Admin API hade allt min funktion behövde: ändra priser, läsa ordrar och skapa rabattkoder.

## Hur väl passade den valda plattformen för det projektet som du gjorde?

För själva butiken passade den bra. Produkterna sköts i admin som i en riktig butik, och uppdragsgivaren kan ändra texter, bilder och färger i temaredigeraren utan att behöva en utvecklare. Admin API räckte till allt prisskyddet gör: ändra priser i batch, hitta ordrar från de senaste 14 dagarna, skapa rabattkoder som är låsta till konsumenten och få en webhook när något returneras. Det som skavde (skaver fortfarande) var allt som ligger utanför temat. Jag ville visa konsumentens koder på kontosidan, men den går inte att ändra från temat, så koden skickas bara med mejl. Shopify skyddar också konsumenternas uppgifter hårt, så min app fick inte läsa konsumentens namn till recensionerna. Jag fick lösa det med att konsumenten får skriva vilket namn som ska visas. Eftersom ingen recension publiceras innan den har granskats är risken liten att olämpligt innehåll hamnar i butiken.

## Vilken begränsning på den valda plattformen kan du se att det skulle kunna bli problem vid vidare utveckling?

Den största begränsningen är att Shopify äger kassan och kontosidorna. Vill butiken längre fram visa konsumentens prisskydd på kontot eller ändra något i kassan går det inte från temat. Det kräver tillägg via en app, och i kassan krävs för det mesta Shopify Plus. Rabattkoderna har också begränsningar. En kod kan bara användas en gång och gäller inte frakt, så har konsumenten en kod på 165 kr och handlar för 99 kr går resten förlorad. Ett presentkort hade löst det och jag funderade på det, men det bokförs som pengar och inte som en rabatt.

Sedan är man beroende av Shopifys egna beslut, vilket betyder att det man har byggt kan behöva göras om när Shopify ändrar något. Så även om de lockar med enkla lösningar så blir det aldrig helt underhållsfritt.

## Vilken del av e-handelsutveckling (förutom själva affären) är mest intressant för dig att lära dig mer om för att få en expertis?

Jag kan säga att jag INTE är intresserad av att ställa in hex-värden i ett GUI. Jag tycker heller inte om att försöka följa utdaterad dokumentation för att hitta rätt inställning. Det intressanta i så fall är nog mer riktat mot SEO, marknadsföring, konsumentbeteende, flödet genom butiken och att skapa smarta lösningar för att generera merförsäljning, t.ex. var man sätter gränsen för fri frakt så att fler konsumenter köper en produkt till för att få gratis frakt. Med A/B-tester kan man mäta om en sådan gräns faktiskt får konsumenten att köpa mer. Eller som jag gjorde, där konsumenten kan handla utan att vara orolig för en kommande kampanj. Dessutom lockar rabattkoden tillbaka konsumenterna till fler köp, och kanske köper de då mer än de tänkt från början. Det är smart, tycker jag.

## Vad av det som vi gått igenom på lektionerna har överraskat dig mest inom e-handel?

Det kanske inte är från en specifik lektion, men jag är rätt förvånad och fascinerad över hur vanligt det är med e-handelsplattformar. Jag kan absolut se att det finns en nytta i att använda etablerade system där någon annan äger eventuella problem som uppstår. Samtidigt ger man avkall på så mycket som jag tycker är viktigt: kontrollen över att kunna skapa något exakt så som man vill, utan restriktioner. Men med det sagt så är jag varken uppdragsgivaren som ska driva butiken eller konsumenten som ska handla i den, och jag tror det kan bli en stor utmaning i arbetslivet: avvägningen mellan vad uppdragsgivaren vill, vad konsumenten behöver och vad jag tror är bästa lösningen, och dialogen däremellan. Jag hade personligen hellre haft skräddarsydda lösningar. En sådan sak som att alla "Mitt konto"-sidor har samma layout för alla butiker som använder Shopify är för mig ofattbar.
