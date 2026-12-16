# Mondo aperto

Documento di progetto completo: "Vaultrift — Mondo aperto" (documento condiviso). Qui c'è lo stato dell'implementazione sul ramo `openworld`.

## OW1-A — Generazione del mondo (server)

Il mondo si genera da un seme, tutto sul server; non si salva la mappa, solo i cambiamenti (OW1-B).

| Parte | Dove | Cosa fa |
|---|---|---|
| `OverworldRules` | `Engine/Overworld` | 9×9 zone da 60×60 caselle (540×540), centro a 270; macchie da 45 caselle; pesi dei biomi per distanza; livello per bioma (Foresta 1–8, Palude 8–15, Neve 15–22, Castello 22–30, Deserto 30–38, Vulcano 38–45) che sale con la distanza |
| `WorldNoise` | `Engine/Overworld` | Rumore a valori deterministico (hash splitmix, interpolazione smoothstep, 3 ottave) |
| `BiomeField` | `Engine/Overworld` | Macchie alla Valheim: una griglia 12×12 di centri spostati a caso (diagramma di Voronoi) con le coordinate deformate da un rumore (±16 caselle). Ogni macchia estrae il bioma con pesi per distanza: ogni bioma ha un picco (Palude 0,3, Neve 0,48, Castello 0,64, Deserto 0,8, Vulcano 0,98 della distanza massima) più una piccola probabilità ovunque, quindi anche un vulcano vicino alla partenza. Entro 60 caselle dal centro sempre foresta; se un bioma manca, prende la macchia dove pesa di più. Vicino al confine tra due macchie `Blend` sale fino a 0,5 e `BiomeAt` sceglie a caso, casella per casella: il passaggio è graduale |
| `WorldPlan` | `Engine/Overworld` | Per ogni zona il bioma prevalente (campionato ogni 6 caselle); altari, dungeon e Squarcio in una zona dove il loro bioma prevale, o dove ce n'è di più, e sempre su una casella di quel bioma; un altare e un dungeon per ognuno dei 5 biomi, lo Squarcio nel vulcano, 4–5 villaggi (il primo accanto alla partenza, poi uno per palude, neve, castello, deserto) |
| `ZoneGenerator` | `Engine/Overworld` | Terreno per bioma, sentieri verso le 4 zone vicine, siti, campi di mostri |
| `OverworldCatalog` | `Infrastructure/Overworld` | Bioma → mostri, boss dell'altare, offerta (mostro, quantità, probabilità) |
| `OverworldPopulation` | `Infrastructure/Overworld` | 2–4 mostri per campo e un mostro per ogni solitario, del bioma del punto, al livello del bioma e della distanza; rarità come nei piani |

### Terreno per bioma

| Bioma | Ostacoli |
|---|---|
| Foresta | Macchie di alberi (rumore > 0,63) e alberi sparsi |
| Palude | Stagni d'acqua (rumore > 0,6), pochi ostacoli |
| Neve | Massi e pini a gruppi (rumore > 0,67) |
| Castello | Mura in rovina su una griglia di 18 caselle, con brecce |
| Deserto | Guglie di roccia rade (rumore > 0,73) |
| Vulcano | Fiumi di lava (fascia stretta del rumore) e rocce |

### Garanzie

- **Sentieri:** da ogni zona parte un sentiero largo 3 verso il punto centrale di ogni lato con una zona vicina. Il sentiero serpeggia (±6 caselle) ma parte dal centro e arriva al bordo sempre nello stesso punto, quindi le zone vicine si incontrano su terreno libero. Il centro della zona è sempre sgombro.
- **Siti raggiungibili:** ogni sito (fuoco, letto, mercante, deposito, pietra dei poteri, altare, dungeon, Squarcio) ha uno spiazzo libero e un corridoio fino al centro della zona.
- **Campi di mostri:** 3–5 per zona (2 nei villaggi, lontani dal centro), solo su caselle raggiungibili, ad almeno 10 caselle tra loro e 8 dai siti.
- **Mostri solitari:** 3–6 per zona (1–2 nei villaggi, a più di 14 caselle dal centro), ad almeno 6 caselle da campi, siti e altri solitari. Per la stanza sono campi da un mostro: anche loro tornano dopo 20 minuti.
- **Bordo del mondo:** un muro.
- **Determinismo:** stesso seme e stessa zona danno la stessa zona; 81 zone si generano in circa 0,5 s.

### Siti

| Zona | Siti |
|---|---|
| Partenza (4,4) | fuoco, punto di comparsa, letto, pietra dei poteri |
| Villaggio | mercante, deposito, letto, pietra dei poteri |
| Altare | altare del bioma, a 12–20 caselle dal centro |
| Dungeon | entrata del dungeon del bioma |
| Squarcio | entrata dello Squarcio del Custode |

### Vulcano chiuso

Il vulcano può comparire presto, ma resta chiuso da un velo di fuoco finché nel mondo non è stato battuto lo scorpione delle dune. Ogni casella di vulcano che tocca (anche in diagonale, anche oltre il bordo della zona) una casella di un altro bioma diventa `TileType.Veil` (simbolo `F`): non si attraversa, come un muro. Battuto lo scorpione (`OverworldSession.Beat`), le zone si rigenerano senza velo.

## OW1-B — Stanza del mondo aperto (server)

| Parte | Dove | Cosa fa |
|---|---|---|
| `OverworldClock` | `Engine/Overworld` | Giorno 16 min, notte 8 min (ciclo 24 min di gioco); vista 22 caselle di giorno, 4 di notte o il raggio della lanterna; di notte i mostri hanno +25% vita e danni (`LiveFloor.SetMight`) |
| `LiveFloor.Place` · `SetMight` | `Engine/Realtime` | Sposta un eroe (cambio zona, risveglio nel letto); forza dei mostri, si somma al bilanciamento per gruppo |
| `OverworldSession` | `Infrastructure/Overworld` | Seme, piano del mondo, tempo di gioco, letti, boss battuti, stato delle zone visitate; genera le zone (le ultime 12 restano in memoria) |
| `ZoneState` | `Infrastructure/Overworld` | Campi ripuliti, tombe, `LeftAt`; i campi tornano dopo 20 min di gioco senza eroi nella zona (`Generation` cambia i mostri) |
| `OverworldMerchant` | `Infrastructure/Overworld` | Lanterna di ferro battuto sempre in vendita (illimitata) e 3 pezzi tirati al livello della zona + 5 |
| `OverworldSeed` | `Infrastructure/Overworld` | Seme facoltativo: un numero si usa così com'è, una parola diventa un numero (FNV-1a, maiuscole indifferenti) |
| `OverworldRoom` | `Api/Realtime` | Una `LiveFloor` per zona con almeno un eroe; gli eroi possono stare in zone diverse; al bordo l'eroe passa alla zona vicina (casella libera più vicina entro 2); le zone vuote si chiudono e si salvano |
| `ILiveRoom` | `Api/Realtime` | Interfaccia comune a `Room` e `OverworldRoom`: registro, ticker e hub non cambiano |

### Regole

| Regola | Valore |
|---|---|
| Entrata | `CreateOverworld(eroe, mondo, condiviso)`; si entra nel proprio letto o, senza letto, al fuoco della partenza |
| Cooperativa | come i mondi: codice di 6 caratteri, fino a 6 eroi, se esce l'ospite il mondo si chiude; nessun vincolo di difficoltà |
| Morte | tomba (regola Hard) dove si cade; si rinasce nel proprio letto, anche in un'altra zona |
| Letto | `Rest()` entro 1,7 caselle: diventa il punto di rinascita; di notte, se tutti gli eroi sono a un letto, si dorme fino all'alba |
| Deposito | `Stash(entryId)` e `Unstash(index)` entro 1,7 caselle dal deposito del villaggio; è lo stesso deposito dell'account (24 posti) |
| Lanterna | slot `Belt` (`EquipmentKind.Lantern`), effetto `Light` = caselle di luce: ferro battuto 6 (mercante), bronzo 7 (banco, OW3), spirito 7 + `SpiritSight` (leggendaria); non cadono nei dungeon |
| Livello della zona | `LevelOf` del piano; bottino e prezzi usano il piano equivalente (livello, al massimo 20) |

### Salvataggio

Un documento per mondo (`VaultKind.Overworld`), scritto ogni 60 s, a ogni campo ripulito (al massimo ogni 15 s), al letto e alla chiusura. Contiene solo i cambiamenti: seme, tempo di gioco, boss battuti, letti, zone visitate e, per le zone toccate, campi ripuliti, generazione, `LeftAt` e tombe. Una zona mai cambiata non scrive nulla; la mappa si rigenera dal seme. Ho scelto un documento solo invece di uno per zona: con 81 zone al massimo resta sotto i 30 KB e costa una scrittura invece di tante.

La nebbia della minimappa resta nel browser (`localStorage`, come nei piani): non pesa sul database.

### Compatibilità

Enum allungati in coda (`TileType.Veil`, `EquipmentKind.Lantern`, `EquipmentSlot.Belt`, `EffectKind.Light/SpiritSight`, `VaultKind.Overworld`): i salvataggi esistenti si leggono come prima. `VaultResponse.Overworlds` è facoltativo. Il protocollo della stanza passa a 4: un client vecchio chiede di ricaricare la pagina.

## OW1-C — Client

| Parte | Cosa fa |
|---|---|
| Schermata iniziale | "Open world" (in solitaria) e "Host an open world" (cooperativa): elenco dei mondi aperti con seme, regioni esplorate e tempo; nuovo mondo con seme facoltativo |
| `Outdoors` | Terreno all'aperto casella per casella dal bioma della casella (le sfumature tra biomi vengono dal server): erba, fango, neve, pietra, sabbia, cenere; acqua e lava; alberi, pini, alberi morti, guglie, rocce per bioma; erba e oggetti sparsi; letto, fuoco, deposito, pietra dei poteri, altare, dungeon e Squarcio; il velo è una cortina di fiamme |
| Luce | Cielo e luce di giorno; di notte cielo scuro, luce lunare e, con la lanterna, una luce calda attorno all'eroe |
| Vista | All'aperto niente nebbia nera: si vede fino all'orizzonte, coperto da una foschia color cielo (40–105 unità, di notte 16–60). I mostri si vedono entro 22 caselle di giorno, 4 o la lanterna di notte |
| Orizzonte | Il benvenuto porta anche una fascia di 24 caselle di ognuna delle 8 zone vicine (`Neighbours`), disegnata attorno alla zona: al bordo il paesaggio continua senza vuoto |
| Telecamera | All'aperto più bassa e più indietro (altezza 6,4, distanza 14,5) e guarda 5 caselle avanti: si vede l'orizzonte, come in Valheim |
| Minimappa | 120 px in alto a destra: zona attuale con nebbia, siti, compagni; la mappa (M) aggiunge la griglia 9×9 del mondo con le regioni visitate e i loro luoghi (partenza, villaggio, altare, dungeon, Squarcio) |
| HUD | Giorno o notte, bioma sotto i piedi, livello della zona, lanterna; Rest (B) al letto, Deposit (G) al deposito; messaggi all'entrata in una zona, al tramonto e all'alba |

La vista 2D usa ancora i colori del bioma prevalente della zona.

## OW2 — Progressione: altari, boss, dungeon e bottino

| Parte | Dove | Cosa fa |
|---|---|---|
| `MaterialDefinition` | `Engine/Items` | Nuovo tipo di oggetto impilabile: `Offering`, `Relic`, `Trophy`; si vende a poco, non si usa |
| `HeroBoon` · `LiveFloor.SetBoons` | `Engine/Realtime` | I 5 poteri come flag dell'eroe: `Swift` (corsa +25%), `MossSkin` (niente veleno), `WinterHeart` (metà danno dagli attacchi di gelo), `Banner` (−15% danno a te e agli alleati entro 6 caselle), `DesertEye` (forzieri sulla mappa, lato client) |
| `LiveFloor.ReplaceTiles` | `Engine/Realtime` | Toglie il velo dalle zone aperte quando cade lo scorpione, con `TilesChanged` al client |
| `OverworldProgress` | `Infrastructure/Overworld` | Per bioma: offerta, reliquia, trofeo, dungeon, boss richiesto, potere, materiale del bottino |
| `OverworldGear` | `Infrastructure/Overworld` | Equipaggiamento a materiale + rarità; i bonus stanno nell'id (`ow-iron-sword-rare-critical5`) e `ItemCatalog.Get` lo ricostruisce |
| `OverworldLoot` | `Infrastructure/Overworld` | Avvolge `VaultLoot`: i mostri delle offerte le lasciano cadere (probabilità della tabella), i pezzi Comuni/Rari/Epici diventano pezzi del materiale della zona; Leggendari, Exotic, pozioni, pergamene e oggetti di classe restano come sono |
| `OverworldDungeon` | `Infrastructure/Overworld` | Piani dei dungeon con il generatore di oggi: 3–5 piani (fissi per seme), mostri del bioma del dungeon al livello della zona + piano, 2 forzieri, scale, uscita accanto all'ingresso; in fondo il guardiano. Lo Squarcio è l'arena del Custode |
| `OverworldRoom` (partial) | `Api/Realtime` | Le "aree" sono zone in superficie o piani di dungeon (`AreaKey(zona, piano)`); `Areas`, `Progress`, `Views` in file separati |

### Tabella dei biomi

| Bioma | Dungeon | Guardiano | Reliquia | Boss all'altare | Offerta | Trofeo → potere | Si apre dopo | Bottino |
|---|---|---|---|---|---|---|---|---|
| Foresta | Grotta fungina | Re fungo | Cuore di spora | Troll | 5 sete di ragno | Passo del bosco | — | Selce (grado 1) |
| Palude | Rovine sommerse | Kraken | Perla annegata | Regina ragno | 6 scaglie d'anguilla | Pelle di muschio | Troll | Ferro (3) |
| Neve | Miniere di cristallo | Golem di cristallo | Cristallo del cuore | Yeti del gelo | 8 occhi di ciclope | Cuore d'inverno | Regina ragno | Ferro (3) |
| Castello | Cripta | Re dei ratti | Sigillo nero | Cavaliere nero | 8 frammenti di gargoyle | Stendardo | Yeti | Acciaio (4) |
| Deserto | Torre del cielo | Grifone | Occhio del grifone | Scorpione delle dune | 10 ghiandole di salamandra | Occhio del deserto | Cavaliere nero | Acciaio (4) |
| Vulcano | Squarcio | Custode | — | — | — | — | Scorpione | Acciaio (4) |

### Regole

| Regola | Valore |
|---|---|
| Chiavi | Non sono oggetti ma sblocchi del mondo: battere il boss di un bioma apre i dungeon del bioma dopo per tutti gli eroi del mondo |
| Dungeon | `EnterDungeon()` vicino all'entrata; ogni eroe scende da solo (le scale portano al piano dopo, quelle dell'ultimo piano riportano fuori dopo il guardiano); la pietra accanto all'ingresso del piano (`Travel(0)`) riporta in superficie. I piani si rigenerano uguali se nessuno è dentro |
| Guardiano | Torna una volta per giorno di gioco (24 min); battuto, ognuno degli eroi sul piano riceve la reliquia se l'altare non è ancora sveglio e non ce l'ha già |
| Altare | `Summon()`: la prima volta servono reliquia + offerte (consumate), poi solo le offerte; il boss compare a 3 caselle dall'altare, rarità Epica, livello della zona + 3 |
| Boss battuto | Il mondo lo segna (`BossesBeaten`); ogni eroe nella zona riceve il trofeo (zaino pieno → deposito). Lo scorpione toglie il velo subito anche nelle zone aperte |
| Pietra dei poteri | `ChoosePower(potere)`: posare un trofeo sveglia il potere per il mondo, poi ogni eroe sceglie quale usare fra quelli svegli |
| Potere | `UsePower()` (Z): 5 min attivo, poi riposa fino a 20 min dall'uso; durata e ricarica sono in tempo di gioco e restano nel salvataggio |
| Custode | Nello Squarcio; battuto dà le armi del drago al grado massimo (III), come chiede il documento |
| Tombe nei dungeon | Quando il piano si chiude, le tombe passano in superficie accanto all'entrata |

### Salvataggio

Al documento del mondo si aggiungono, facoltativi: altari svegli, poteri svegli, potere scelto con fine e ricarica per eroe, ultima sconfitta dei guardiani. I pezzi a materiale si salvano come oggi (Id ed elemento): i bonus sono nell'Id. I salvataggi di OW1 si leggono senza cambiamenti.

### Client

Altare: carta con reliquia e offerte e pulsante Summon (X). Entrata: nome del dungeon, Enter (X) o il boss che la sigilla. Pietra: elenco dei 5 poteri (posa il trofeo, scegli). Potere scelto: pulsante con il tempo che resta o la ricarica (Z). Nel dungeon la scena torna quella dei piani, con nome e piano in alto. Icone nuove per le 15 offerte, reliquie e trofei.

Fuori da OW2, come previsto: banco, miglioramento a Epica e materiali di sblocco delle ricette (fatti in OW3).

## OW3 — Sopravvivenza: raccolta, banco, costruzione, cibo e freddo

| Parte | Dove | Cosa fa |
|---|---|---|
| `TileType.Structure` · `TileType.Door` | `Engine/Dungeon` | Due caselle nuove: `B` è un pezzo costruito pieno (muro, letto, baule, fuoco, banco), `D` è una porta. Gli eroi passano dalla porta, i mostri no (`Collision.Touches`, `FlowField`) |
| `HeroBoon.WellFed` · `HeroBoon.Chilled` | `Engine/Realtime` | Sazio: −10% danni subiti e +1% vita al secondo. Infreddolito: velocità ×0,85 |
| `MaterialKind` | `Engine/Items` | Si aggiungono `Resource`, `Tool`, `Food` |
| `OverworldCraft` | `Infrastructure/Overworld` | Risorse, nodi (albero, roccia), resa della raccolta, pezzi da costruire con il loro costo, ricette del banco e del fuoco, costi del miglioramento |
| `ZoneState` | `Infrastructure/Overworld` | Alberi e rocce raccolti (con l'ora della ricrescita) e pezzi costruiti della zona |
| `OverworldRoom.Survival` | `Api/Realtime` | `Build`, `Dismantle`, `Craft`, `Upgrade`, `Eat`, `StoreChest`, `TakeChest`, `StoreLocker`, `TakeLocker`; i pezzi costruiti diventano siti (letto, fuoco, banco, baule) |

### Raccolta

| Nodo | Resa | Note |
|---|---|---|
| Albero | 2–3 legna | Più alberi in foresta e palude, pochi in neve e deserto |
| Roccia | 2 pietra, selce al 35% | Con il piccone anche il minerale del bioma: rame o stagno (foresta), ferro (palude, neve), ferro e carbone (castello, deserto, vulcano) |
| Mostri | 15% carne cruda | Solo in superficie |

Alberi e rocce si rompono come gli ostacoli di oggi (attacco). Tornano dopo 30 minuti di tempo di gioco, quando la zona viene riaperta.

### Banco

| Ricetta | Costo | Si apre dopo |
|---|---|---|
| Piccone | 3 legna + 4 selce | Troll |
| Barra di bronzo | 1 rame + 1 stagno | Troll |
| Barra di ferro | 2 ferro | Regina ragno |
| Barra d'acciaio | 2 ferro + 1 carbone | Yeti del gelo |
| Lanterna di bronzo | 2 barre di bronzo + 1 legna | Troll |
| Armi e scudi (selce, bronzo, ferro, acciaio) | Barre (o selce) + legna, Comune | Come la barra del grado |

Miglioramento (scheda Improve): Comune → Rara → Epica, una rarità per volta. Il costo è 3 × il passo in offerte del bioma del grado (selce e bronzo: seta di ragno; ferro: scaglie d'anguilla; acciaio: frammenti di gargoyle), più il passo in barre. Il pezzo tiene materiale e tipo, cambia rarità; i bonus si tirano di nuovo.

### Costruzione

| Pezzo | Costo | Strato |
|---|---|---|
| Pavimento | 2 legna | Sotto (si cammina) |
| Muro | 4 legna | Pieno |
| Porta | 4 legna | Porta |
| Tetto | 3 legna | Sopra (si cammina sotto) |
| Letto | 6 legna | Pieno |
| Baule | 6 legna | Pieno, 12 posti, contenuto del mondo (condiviso) |
| Baule personale | 6 legna + 2 pietra | Pieno, 12 posti, solo per chi l'ha costruito |
| Fuoco | 3 pietra + 2 legna | Pieno |
| Banco | 10 legna | Pieno |

| Regola | Valore |
|---|---|
| Dove | Solo in superficie, a non più di 4 caselle dall'eroe, su terreno libero; i pezzi pieni non vanno su eroi, mostri o siti del mondo |
| Banco | Si costruisce per primo: ogni altro pezzo chiede un banco entro 10 caselle |
| Smontare | Restituisce tutto il costo; i bauli si smontano solo vuoti. Può smontare anche l'amico in co-op, tranne il baule personale |
| Letto | `Rest` accanto a un letto costruito lo imposta; alla morte si rinasce accanto. Se il letto viene smontato si torna al falò |
| Cibo | La carne si cuoce al fuoco (arrosto); mangiare dà Sazio per 10 minuti di gioco |
| Freddo | Su una casella di neve, a più di 5 caselle da un fuoco o dal falò della zona: Infreddolito. Il Cuore d'inverno attivo lo annulla |

### Salvataggio

Al documento del mondo si aggiungono, facoltativi: per zona alberi e rocce raccolti e pezzi costruiti (tipo, casella, rotazione, contenuto del baule, proprietario del baule personale); per eroe la fine di Sazio. I salvataggi di OW1 e OW2 si leggono senza cambiamenti.

### Client

C apre la costruzione: 1–9 sceglie il pezzo, R ruota, Invio posa, Canc smonta, C o Esc chiude. Il pezzo fantasma è verde se si può posare, rosso se no. Il tetto sparisce quando l'eroe ci sta sotto. X vicino al banco apre il pannello Make/Improve per gradi; vicino al fuoco la cottura; vicino a un baule (personale prima del condiviso) lo scambio con lo zaino. Il cibo nello zaino ha "Eat". Nell'HUD: Sazio e Infreddolito.

### Sblocchi dei gradi

Ogni boss apre il grado del metallo che si scava nel bioma successivo, così il minerale si accumula prima e lo si lavora quando il boss cade.

| Boss | Bioma aperto | Al banco | Perché |
|---|---|---|---|
| — | Foresta | Selce: armi e scudi, pezzi da costruire | Si parte con legna, pietra e selce |
| Troll | Palude | Piccone, barre di bronzo, armi di bronzo, lanterna di bronzo | Rame e stagno stanno nelle rocce della foresta, ma solo col piccone |
| Regina ragno | Neve | Barre e armi di ferro | Il ferro è nelle rocce di palude e neve |
| Yeti del gelo | Castello | Barre e armi d'acciaio | Il carbone c'è solo dal castello in poi |
| Cavaliere nero · Scorpione | Deserto · Vulcano | — | Danno potere e bioma; il premio di gioco resta il bottino d'acciaio e lo Squarcio |

### Scelte prese

| Scelta | Perché |
|---|---|
| Le offerte servono anche per migliorare | Evita un'altra famiglia di materiali |
| La porta ferma solo i mostri | Niente apri/chiudi da gestire in co-op |
| Due bauli: condiviso (del mondo) e personale (di chi lo costruisce) | In co-op serve sia la cassa comune sia un posto proprio |
| I pezzi stanno nel documento del mondo | Come la scelta di OW1: un solo documento per mondo |

### Correzioni dopo OW3

| Problema | Causa | Correzione |
|---|---|---|
| Errore `removeChild` entrando in un dungeon | Le etichette 3D di drei (`Html`) creano una radice React per etichetta e la smontano in modo sincrono mentre React sta già facendo il commit del cambio di scena | `SceneLabel` sostituisce `Html` ovunque: stesso posizionamento proiettato, ma lo smontaggio della radice è rimandato a dopo il commit |
| X non apriva il banco appena posato | La vicinanza ai siti si ricalcolava solo al tick dopo, mentre la risposta di `Build` era già partita | `Progress` ricalcola la vicinanza prima di rispondere |

## Punti d'interesse

Ogni zona ha da 2 a 4 luoghi da scoprire (1–2 nelle zone sicure), generati dal seme insieme al terreno: tornano identici a ogni apertura e non pesano sul salvataggio.

| Parte | Dove | Cosa fa |
|---|---|---|
| `ZoneFeature` · `ZoneChest` | `Engine/Overworld` | Luogo (tipo, centro, raggio, bioma, caselle piene da disegnare a parte) e forziere di superficie (con eventuale mimic) |
| `ZoneGenerator.PlaceFeatures` | `Engine/Overworld` | Sceglie e stampa i luoghi dopo i siti e prima dei campi; i campi e i mostri solitari ne stanno lontani, tranne le guardie dei luoghi sorvegliati |
| `ZoneSiteKind.Shrine` | `Engine/Overworld` | Santuario, al massimo uno per zona, collegato al centro da un sentiero |
| `ZoneState.Loot` · `Restock` | `Infrastructure/Overworld` | Forzieri aperti per zona, si riempiono di nuovo dopo 3 giorni di gioco (72 min) |
| `OverworldSession.Pray` | `Infrastructure/Overworld` | Ultima preghiera per eroe e zona |
| `OverworldPopulation.Mimic` | `Infrastructure/Overworld` | Il mimic dei cimiteri: Raro, al livello del punto |
| `OverworldRoom.Pray` | `Api/Realtime` | X vicino al santuario: vita e mana pieni, poi il santuario tace per un giorno di gioco (24 min) per quell'eroe |

| Luogo | Biomi | Cosa c'è |
|---|---|---|
| Laghetto · Oasi · Laghetto ghiacciato · Pozza di lava | tutti | Acqua (lava nel vulcano) dai bordi irregolari; canne e ninfee, palme, cumuli di neve e punte di ghiaccio, rocce magmatiche; lucciole di notte |
| Rovine | tutti | Quadrato di mura spezzate con un varco verso il centro, colonne e macerie, forziere al centro; sorvegliate nel 65% dei casi |
| Cerchio di pietre | foresta, neve | 7 menhir, runa luminosa al centro, forziere |
| Accampamento abbandonato | foresta, neve, castello, deserto | Tre tende, fuoco spento, tronchi, forziere; a volte i mostri ci sono ancora |
| Cimitero | palude, castello | Sei lapidi, recinto, teschi; il forziere è un mimic una volta su tre; spesso sorvegliato |
| Boschetto | foresta, palude | Fiori e funghi giganti, lucciole di notte |
| Santuario | tutti | Pietra con sfera luminosa; X per pregare |

| Regola | Valore |
|---|---|
| Distanze | Mai nel cerchio sicuro del centro (raggio + 12 nelle zone sicure), lontano dai siti e tra loro; nelle zone sicure niente luoghi sorvegliati |
| Forzieri | Si aprono colpendoli come nei dungeon; tutti raggiungibili dal centro (il generatore scarta quelli chiusi). Con l'Occhio del deserto si vedono sulla mappa |
| Scoperta | Avvicinandosi compare "You find …"; la minimappa segna i luoghi scoperti con un rombo colorato |
| Salvataggio | Facoltativi: per zona i forzieri aperti con l'ora, per eroe le preghiere in attesa. I salvataggi precedenti si leggono senza cambiamenti |
| Mondi già creati | I luoghi compaiono anche nei mondi esistenti, perché nascono dal seme. Un pezzo costruito dove ora c'è un luogo resta dov'è e vince sulla casella |

## Stile illustrato

| Parte | Dove | Cosa fa |
|---|---|---|
| `PaintedLook` | `scene3d` | Passaggio a schermo intero: inchiostro dai bordi di profondità, luce calda e ombre lavanda, grana di carta, vignetta |
| `PaintedSky` · `skyColors` | `scene3d` | Cielo dipinto con raggi, nuvole, uccelli; stelle di notte |
| Terreno dipinto | `Outdoors.tsx` | Una superficie per zona con colori fusi agli angoli e texture a pennellate; rive con bordo di terra |
| `Cutouts` · `cutoutLooks` | `scene3d` | Alberi, rocce, cespugli, erba e oggetti dei biomi sono ritagli illustrati sempre rivolti alla telecamera, con ondeggiamento al vento e ombra morbida a terra |
| `assets/cutouts/nature.webp` | `web/src` | Atlante di 42 disegni (6 per bioma più sottobosco), generati in Figma nel file "Vaultrift - illustrazioni" e scontornati con uno script |
| `Painted` · `flora` | `scene3d` | Alberi, massi e muri sono modelli 3D generati da codice (chiome a palle morbide, tronchi curvi, abeti a strati, massi con muschio o neve), luce a fasce (toon) e contorno a inchiostro; i ritagli restano solo per fiori, funghi e oggetti piccoli |
| `Grass` | `scene3d` | Prato di ciuffi d'erba istanziati che ondeggiano al vento, con densità e colori per bioma; non scrive profondità, così l'inchiostro non sporca i fili |
| Terreno a rilievo | `Outdoors.tsx` | Una griglia 3×3 per casella con altezza che scende verso l'acqua: rive tonde con spiaggia, laghi senza spigoli |
| Atmosfera per bioma | `skyColors.ts` | Cielo, foschia e luce caldi, freddi (neve) o di brace (vulcano) secondo il bioma in cui si trova l'eroe |
| Personaggi | `Actor.tsx` | Eroi e mostri usano la stessa luce a fasce del mondo |
| Texture dipinte | `assets/textures` · `groundTextures.ts` | Prato, neve, sabbia e cenere generati in Figma (seamless), fusi per bioma nel terreno con due scale per non far vedere la ripetizione; le rive diventano spiaggia. Pietra dipinta sui muri e sulle rovine |
| Riempimento | `flora.ts` · `Outdoors.tsx` | Felci e cespugli in foresta e palude; cumuli, cristalli di ghiaccio e arbusti innevati in montagna; guglie di ossidiana, rocce fumanti con bocca di brace, arbusti carbonizzati ed erba di cenere nel vulcano |
| Castello lastricato | `paving.webp` · `groundTextures.ts` | Nel castello il terreno alterna prato e lastricato in chiazze ampie; sul lastricato non cresce l'erba |
| Velo di fuoco | `FlameWall.tsx` | Fiamme dipinte animate da rumore (due piani incrociati per fiamma, due fiamme per casella) al posto dei coni |
| Oggetti dei luoghi | `Decor.tsx` · `paintedMaterials.ts` | Tende, lapidi, recinti, menhir, letti e santuari usano la stessa luce a fasce e il contorno del resto del mondo |
| Telecamera libera | `LiveGame.tsx` · `LiveTouchControls.tsx` | Nel mondo aperto il mouse muove sempre la telecamera, come in Valheim: il cursore viene catturato appena si entra o si preme un tasto, Esc lo libera e i pannelli lo liberano da soli. Su telefono c'è un pad dedicato per girare la telecamera |
| Boschi percorribili | `ZoneGenerator.Terrain` | Le macchie di bosco hanno alberi sparsi (circa uno su tre caselle) invece di blocchi pieni: ci si entra e ci si muove tra i tronchi |
| Alberi a grandezza naturale | `flora.ts` · `occlusion.ts` | Alberi alti tre o quattro volte l'eroe, con tronchi slanciati; le chiome tra telecamera ed eroe si aprono con un taglio netto, così nel bosco si vede sempre il personaggio. Le fasce delle zone vicine non hanno contorno né erba, per non pesare |
| Acqua guadabile | `LiveFloor.SlowInWater` · `terrainDepth.ts` | In superficie laghi e paludi si attraversano a guado: l'eroe affonda fino alla vita seguendo il fondale arrotondato e rallenta (×0,65). Nei dungeon l'acqua resta bassa come prima |
| Notte | `PaintedLook.tsx` | Di notte l'inchiostro si spegne già a media distanza, così le sagome lontane non restano disegnate sopra il buio |
| Collisioni | `Collision.cs` · `prediction.ts` | In superficie alberi e rocce bloccano solo col tronco (cerchio di 0,3 caselle al centro), non con tutta la casella: tra due alberi vicini si passa e non ci sono muri invisibili. Il client prevede lo stesso, anche il rallentamento in acqua |
| Solo 3D | `flora.ts` | Spariti i ritagli 2D: cespugli di more, funghi, ceppi, fiori e canne sono modelli 3D come il resto |
| Passaggi tra biomi | `MoodBlend.tsx` · `PaintedSky` · `PaintedLook` · `Weather` | Cielo, nebbia, luce e colore sfumano in un secondo circa quando si cambia bioma; neve, braci, foglie e lucciole cadono solo sopra il loro bioma, così il confine è nello spazio e non uno scatto |
| Mondo più grande | `OverworldRules` | 13×13 zone (prima 9×9) e macchie di bioma più ampie (72 caselle invece di 45) |
| Oggetti a terra | `Scene3D.FloorItem` | Sopra ogni oggetto a terra fluttua la sua icona |
| Leggendarie del mondo | `OverworldGear.Attune` | Una Leggendaria trovata in superficie tiene nome ed effetto, ma la base (attacco, o difesa e parata) diventa quella del materiale della zona +3. Id `ow-legendary-{materiale}-{id originale}`, icona dell'originale |
| Animali | `EnemyKind.IsTimid` · `OverworldPopulation.Herd` | Alpaca (foresta, neve, castello) e granchi delle sabbie (palude, deserto) in branchi da 2 a 4: scappano dall'eroe, non attaccano e lasciano sempre carne cruda |
| Livello dei campi | `OverworldPopulation.LevelOf` | Un campo su una macchia di bioma più forte non supera il livello della zona +3 |
| Tasto X | `LiveGame.interact` | Con più siti vicini apre il più vicino |
| Stile ovunque | `Scene3D.Piece` · `Decor.KitInstances` · `PaintedLook` | Forzieri, mercante, siti e arredi dei dungeon usano luce a fasce e contorno; l'effetto dipinto è attivo anche nei dungeon e nel gioco a turni, con toni da interno |
| Mura del castello | `Outdoors.CastleWalls` | Blocchi di muratura con merli al posto dei massi; i tratti più bassi sono crollati |
| Oggetti a terra | `resourceModels.ts` | Legna, pietre e minerali, barre, carne, arrosto e piccone hanno un modellino proprio |
| Nuoto | `LiveFloor.IsSwimming` · `DungeonMap.IsDeepWater` | Una casella d'acqua circondata da acqua è profonda: si nuota al 45% della velocità e non si attacca; l'eroe affonda fino alle spalle. I laghetti sono più grandi (raggio 4–6) per avere un centro profondo |
| Cervi | `creatures.buildDeer` | Gli animali di foresta, neve e castello sono cervi costruiti da codice, al posto del re alpaca |
| Mondo e mappa | `OverworldRules` · `OverworldHud` | 49×49 zone da 60×60 caselle (2940×2940); la mappa del mondo (M) ha due schede, Mondo e Questa regione |
| Test end-to-end | `web/e2e` · `playwright.config.ts` | `npm run e2e` con l'API e Vite avviati (E2E_URL per un indirizzo diverso); prima volta `npx playwright install chromium` |

## Fame, aspetto dell'eroe e icone 3D

| Parte | Dove | Cosa fa |
|---|---|---|
| Fame | `OverworldSession.SinceMeal` · `OverworldCraft.HungryAfter/StarvingAfter` | Il tempo dall'ultimo pasto decide lo stato: sazio per 10 min dopo un arrosto, affamato dopo 30 min (niente rigenerazione naturale, velocità ×0,9), allo stremo dopo 50 min (perde il 2% della vita al secondo, mai sotto il 15%) |
| Stati | `HeroBoon.Hungry` (128) · `HeroBoon.Starving` (256) · `LiveFloor` | Applicati ogni tick da `OverworldRoom.ApplyBoons`; passando di zona l'eroe tiene i suoi stati |
| Cibo | `OverworldCraft` · `OverworldRoom.Survival.Eat` | Carne cruda (mangiabile: azzera quasi tutta la fame), bacche (dagli alberi di foresta e palude, 30%: tolgono un quarto d'ora di fame) e arrosto (sazio) |
| Obiettivi | `OverworldRoom.Views.Goals` · `OverworldGoals` | Sei passi mostrati in alto a destra: legna, banco, piccone, rifugio (3 muri, porta, tetto nella stessa zona), letto, pasto cotto. Calcolati dallo stato del mondo, niente da salvare |
| Barra della fame | `OverworldHud.HungerMeter` | Barra con colori per stato; avvisi quando si diventa affamati o allo stremo |
| Aspetto | `HeroLook` (Engine) · `HeroSave.Look` · `LiveHero.Look` | Pelle, 12 acconciature, 5 frange, 12 colori di capelli, occhi, naso, bocca, barba, colore dei vestiti. Salvato nell'eroe, mandato a tutti nelle viste dal vivo come codice di 9 numeri separati da punti (i codici vecchi da 8 valgono come frangia 0) |
| API | `POST /api/vault/heroes` (`look` facoltativo) · `PUT /api/vault/heroes/{id}/look` | Valori fuori intervallo → 400. Cambio aspetto rifiutato se l'eroe è in un mondo (409) |
| Testa | `heroHead.ts` · `Actor.tsx` | Testa costruita da codice e attaccata all'osso `head` del modello; la testa originale si nasconde, i vestiti prendono il colore scelto. Con elmo o cappello i capelli non si disegnano. Eroi senza aspetto restano come prima |
| Creazione | `HomeScreen` · `LookEditor` · `HomeBackdrop` | "+ Nuovo eroe" apre prima l'aspetto con la telecamera vicina all'eroe al fuoco, poi nome e classe. "Appearance" cambia l'aspetto di un eroe esistente |
| Icone 3D | `itemIcons.ts` · `ItemIcon` | Ogni icona di oggetto è il modello 3D dell'oggetto renderizzato una volta fuori schermo (128 px) e tenuto in memoria; armi e scudi orientati di piatto e in diagonale. Finché il modello non è pronto, e nei test senza WebGL, resta lo sprite |
| Aura a terra | `Scene3D.ItemAura` | Anello pulsante, disco e colonna di luce additivi, visibili anche dietro l'erba |
| Biomi più grandi | `OverworldRules` | Macchie di bioma da 430 caselle (prima 190, area ×5), radura iniziale di foresta 330, mondo 49×49 zone |
| Passaggio di zona | `DungeonMap.Beyond` · `Collision` · `OverworldRoom.Areas.Cross` · `prediction.tileAt` | Senza bordi: oltre l'ultima casella la collisione dell'eroe usa le caselle vere della zona vicina (server: mappa della zona accanto; client: fascia delle vicine). L'eroe esce dalla mappa come su terreno normale e, superato il confine reale (mezza casella oltre l'ultima), passa alla zona vicina nello stesso punto del mondo, senza salti. Prima l'esterno era un muro: l'eroe si fermava contro il confine, aspettava il server e veniva spostato in un punto fisso |
| Boschetti | `ZoneGenerator` · `Collision.TrunkRadius` | Boschi meno fitti e tronco di collisione da 0,18 caselle, anche nel client |
| Mappa del mondo | `OverworldWorldMap` · `atlas.ts` | Come in Valheim: mostra il terreno vero delle parti esplorate. Ogni zona visitata diventa un'immagine (2 px per casella, solo le caselle viste) salvata nel browser per mondo; le zone note ma non viste hanno il colore del bioma sbiadito. Rotella o +/− per lo zoom, trascinamento per spostarsi, Me per tornare all'eroe |
| Costruzione | `OverworldCraftPanels.BuildPalette` | Pannello leggibile: icona, descrizione e costo per ogni pezzo, avviso se il fantasma è rosso |
| Zoom della telecamera | `LiveScene` | La rotella ascolta il contenitore del gioco: con il mouse catturato gli eventi arrivano lì e non più alla scena |
| Costruzione come Valheim | `LiveGame.buildTarget` · `LiveScene.FollowCamera` | Il fantasma segue il centro dello schermo (raggio dalla telecamera al terreno, tra 1,2 e 3,6 caselle dall'eroe) con un mirino; rotella per girare, clic per piazzare, clic centrale per smontare, Q/E o 1–9 per cambiare pezzo, C o clic destro per uscire |
| Classi in 3D | `ClassPortrait3D` · `ClassSelect` | Ogni scheda di classe mostra il modello 3D della classe con le sue armi e l'aspetto appena scelto, che gira lentamente (più veloce al passaggio del mouse) |
| Armi del Drago | `ItemCatalog` | Nomi in inglese: Dragon Axes, Dragon Blade, Dragon Aegis, Dragon Bow, Dragon Fangs, Dragon Staff |
| Aggirare i tronchi | `Collision.SkirtTrunk` · `prediction.skirtTrunk` | In superficie, se un tronco ferma l'eroe quasi del tutto, l'eroe scivola lungo il tronco (tangente) invece di fermarsi: camminando dritto nel bosco non ci si inchioda più contro gli alberi. Client e server fanno lo stesso calcolo |
| Simulazione dei passaggi | `tests/Vaultrift.Api.Tests` · `ZoneCrossingTests` | Stanza vera, 5×5 zone attorno all'inizio, 4 casi (semi 42, 2026, 7; dritto, in diagonale, di corsa): l'eroe parte 3 caselle prima di ogni bordo libero e deve passare entro 4 secondi. Oltre 2300 passaggi; gli unici fermi ammessi sono i mostri in mezzo (meno del 10%) |
| Velo di fuoco | `LiveGame` | Vicino al velo del vulcano compare il messaggio che spiega come aprirlo (Scorpione delle dune) |
| Zone continue | `Outdoors` · `Features` · `LiveScene` | Alberi, rocce, erba, oggetti dei luoghi e texture del terreno si scelgono con le coordinate del mondo e non più con quelle locali della zona. Prima una zona vista da fuori (fascia della zona vicina, soprattutto a ovest e a nord) aveva alberi e rocce diversi da quelli che si trovavano entrando: il bosco visto da lontano "spariva" al passaggio e le zone sembravano separate. Ora la fascia e la zona coincidono casella per casella |
| Orizzonte più ampio | `OverworldRoom.HorizonBand` | La fascia delle zone vicine passa da 24 a 40 caselle, oltre la distanza della nebbia: il mondo non finisce più a 24 caselle dal bordo |
| Passaggio senza scatti nel client | `LiveGame.enterFloor` · `FrameBuffer.shift` · `Predictor.shift` | Quando si cambia zona a piedi, le posizioni già ricevute (eroi, mostri, proiettili) e la previsione dell'eroe si spostano di una zona. Prima per un istante l'eroe veniva disegnato con le coordinate della zona vecchia sulla mappa nuova: la telecamera saltava dall'altra parte della zona (il lampo del lago nel video) |
| Simulazione senza salti | `ZoneCrossingTests` | Oltre al passaggio, controlla che la posizione nel mondo non cambi di più di 0,35 caselle nel tick del passaggio |
| Caselle oltre il bordo | `OverworldRoom.Areas.BorderMap` | Per le zone vicine non aperte il server usa le stesse righe aggiornate (costruzioni, alberi tagliati) che manda al client come fascia: client e server vedono le stesse caselle oltre il confine |
| Versione del protocollo | `RoomHub.Protocol` · `roomConnection.liveProtocol` | Portata a 5: un client nuovo con un server vecchio non entra e mostra il messaggio "restart the server". Con il bordo aperto un server vecchio farebbe tornare indietro l'eroe a ogni confine |
| Telecamera e mira come Valheim | `LiveScene.FollowCamera` · `LiveGame.crosshairHeading` | In terza persona all'aperto la telecamera sta sopra la spalla destra e al centro c'è un mirino. Mentre si attacca l'eroe si gira verso il punto del terreno sotto il mirino (armi da mischia, arco e incantesimi), anche camminando di lato; senza attacco si gira dove cammina |
| Zone intere attorno all'eroe | `LiveScene.stableZones` · `OverworldRoom.HorizonBand` | Il server manda le 8 zone vicine intere (fascia = 60 caselle). Il client disegna le 9 zone con una chiave del mondo (coordinate della zona) e riusa quelle già costruite: passando il confine 6 zone su 9 restano identiche e solo la fila nuova si costruisce. Prima la zona nuova veniva ricostruita da capo e per un attimo si vedeva tutt'altra vegetazione |
| Erba attorno all'eroe | `Outdoors.meadowChunks` · `GrassField.reach` | L'erba alta si divide in blocchi fissi di 12×12 caselle in tutte le zone; ogni blocco si mostra solo entro 110 unità dalla telecamera. Prima si rifiltrava e si ricaricava l'erba di tutte le zone ogni 6 caselle percorse |
| Direzione della mira visibile | `LiveFloor` | Quando la mira gira l'eroe, il server lo comunica subito a tutti (prima l'eroe colpiva nella direzione giusta ma restava disegnato girato dall'altra parte) |
| Niente scatti al cambio di zona | `OverworldSession.Warm` · `OverworldRoom.Prefetch` · `LiveScene.useStaggeredZones` · `GrassField` | Server: a 24 caselle dal bordo le zone fino a due passi avanti si generano in un thread a parte, così al passaggio sono già pronte (tick del passaggio ~10-15 ms). Client: le zone nuove (sempre oltre la nebbia) si costruiscono una ogni 250 ms invece che tutte nello stesso fotogramma; il terreno non crea più un colore per ogni vertice; l'erba riusa lo stesso blocco di istanze (capienza fissa) invece di ricrearlo ogni 6 caselle; la mappa del mondo salva una zona per chiave invece di riscrivere tutto l'atlante |

## Prestazioni del mondo aperto

Misure con `PROFILE=1` nel browser di prova (fotogramma medio, eroe al centro della zona iniziale, 9 zone caricate):

| | Prima | Dopo |
|---|---|---|
| Triangoli per fotogramma | 5,3 milioni | 0,73 milioni |
| Tempo JS per creare elementi React in 14 s di cammino con passaggio di zona | 449 ms | 49 ms |
| Garbage collector nello stesso tratto | 178 ms | 27 ms |

| Parte | Dove | Cosa fa |
|---|---|---|
| Vegetazione a blocchi | `Painted.PaintedChunks` · `PaintedKitInstances` · `PaintedFlora` · `Decor.PartInstances` | Alberi, rocce, cespugli, fiori e sassi sparsi non sono più un unico gruppo di istanze per zona ma blocchi di 64 unità (16 caselle), ognuno con la sua sfera di ingombro. Prima la sfera copriva tutta la zona (raggio ~170) e quindi tutto veniva disegnato anche fuori dallo schermo e nel passaggio delle ombre |
| Livello di dettaglio per distanza | `ChunkInstances` (`useFrame`) | Per ogni blocco: contorno disegnato solo entro 110 unità, ombra proiettata solo entro 120, blocco nascosto oltre la distanza della nebbia. Nessun ridisegno React: cambia solo `visible` / `castShadow` |
| Terreno | `Outdoors.subdivisions` | Suddivisioni per casella da 3 a 2: 28.800 triangoli per zona invece di 64.800, nessuna differenza visibile con la pittura del terreno |
| Risoluzione | `LiveScene` `Canvas dpr` | Massimo 1,5 (1,25 su dispositivi deboli) invece di 2: su schermi ad alta densità il passaggio di pittura e contorni lavora su metà dei pixel |
| Zone senza ridisegno | `Outdoors` con `memo` | Le 9 zone non si ricalcolano più a ogni istantanea del server (20 al secondo): le loro proprietà arrivano dalla cache delle zone e restano identiche |
| Campo visivo | `LiveGame` | La visibilità e la memoria delle caselle esplorate si ricalcolano solo quando l'eroe cambia casella (o la mappa cambia), non a ogni istantanea; il salvataggio nel browser segue lo stesso ritmo |

Salvataggi: nessun cambiamento. Server: nessun cambiamento in questo passo.

## Zone vicine vive

Prima il server teneva in vita solo la zona in cui stava un eroe: le zone accanto avevano terreno e alberi (dalla fascia delle vicine) ma nessun mostro, e i mostri comparivano di colpo al passaggio del confine.

| Parte | Dove | Cosa fa |
|---|---|---|
| Zone osservate | `OverworldRoom.Nearby.Watch` | Ogni tick, per ogni eroe in superficie, le 8 zone attorno entro 44 caselle (`WatchReach`) vengono aperte e simulate anche senza eroi. Al massimo una zona aperta per tick e solo se è già generata (altrimenti `Warm` la prepara in un thread a parte), così non ci sono picchi. Una zona osservata resta aperta finché l'eroe è entro 52 caselle (`KeepReach`): lo scarto evita di aprire e chiudere di continuo stando sulla soglia. Oltre, `Unload` la ritira come prima |
| Visitata solo entrando | `OverworldRoom.Transfer` · `Enter` | `Visit` non è più in `OpenSurface`: una zona solo osservata non risulta visitata sulla mappa del mondo né nel conteggio dei mondi |
| Mostri e eroi vicini nell'istantanea | `OverworldRoom.Nearby.WithNearby` | L'istantanea di una zona in superficie aggiunge i mostri delle zone accanto entro 44 caselle dal bordo e gli eroi che ci sono, con le posizioni nel sistema di coordinate della zona corrente (anche negative o oltre 59). Passano per lo stesso invio a differenze dei mostri della zona (`MonstersFor`) |
| Id dei mostri vicini | `OverworldRoom.NearbyId` · `nearby.ts` | Gli id dei mostri ripartono in ogni zona, quindi quelli vicini viaggiano codificati: `-(slot · 100.000.000 + id)`, con `slot` da 1 a 9 che dice da quale zona arrivano. Gli id veri arrivano fino a circa 2,4 milioni (campi: `(indice zona + 1) · 1000`; nati in gioco: da 1.000.000), quindi la base è 10⁸ e tutto resta in un `int` |
| Passaggio senza ricomparsa | `LiveGame.enterFloor` · `FrameBuffer.shift(dx, dy, rekey)` · `remapNearby` | Passando il confine il client sposta il buffer di una zona e cambia gli id: i mostri della zona nuova perdono la codifica, quelli della zona lasciata la prendono, quelli troppo lontani escono. Lo stesso mostro tiene la sua storia di posizioni e non ricompare |
| Solo da vedere | `LiveGame` · `TopDown` | I mostri vicini non contano per la collisione prevista, l'attacco automatico, i colpi previsti e la mappa della regione: il server non li può colpire finché sono in un'altra zona |
| Vista oltre il bordo | `vision.visibleTiles(..., lookup)` · `topDownLayout.sightFrom` | All'aperto la linea di vista legge le caselle delle zone vicine (`prediction.tileAt`) invece di trattare l'esterno come un muro: senza questo i mostri vicini sarebbero arrivati ma restati nascosti |
| Nebbia più lontana | `LiveScene` | Di giorno all'aperto la nebbia va da 70 a 175 unità (prima 60–150), in linea con le 44 caselle osservate. La vegetazione a blocchi segue la nebbia da sola |
| Protocollo | `RoomHub.Protocol` · `liveProtocol` | 6: gli id negativi dei mostri vicini sono una novità del formato |

Misure: un tick del server con 9 zone aperte costa 0,9 ms (build di debug). Nel browser di prova al centro della zona: 0,80 milioni di triangoli e 655 chiamate di disegno per fotogramma (prima 0,73 milioni e 576, per la nebbia più lontana e i mostri vicini).

Test: `NearbyZoneTests` (Api) controlla che i mostri vicini arrivino esattamente dove sono sul server per 3 semi e 4 lati, che gli id codificati non collidano con id reali, che una zona osservata non risulti visitata finché non ci si entra, che al passaggio i mostri tengano la loro identità (stesso mostro, stesso punto del mondo) e che le zone lontane vengano richiuse. `nearby.test.ts` (web) controlla codifica e ricodifica al passaggio.

Rimandato: gli oggetti a terra delle zone vicine. Il client li raccoglie per id, quindi servirebbe la stessa codifica degli id anche nei comandi di raccolta.

Salvataggi: nessun cambiamento.

