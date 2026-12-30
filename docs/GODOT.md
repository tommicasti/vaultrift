# Client Godot (Summer Engine)

Il client Godot sta in `godot/` ed è scritto in GDScript, per Godot 4.6 (la base di Summer Engine). Il server ASP.NET resta autoritativo: il client manda solo i comandi e disegna quello che il server racconta. `Vaultrift.Engine`, il server e il database non sono cambiati.

## Come provarlo

1. Avvia il server come sempre (`dotnet run` in `src/Vaultrift.Api`, porta 5219).
2. In Summer Engine: **Projects → Open Folder → `C:\Progetti\vaultrift\godot`**. La prima apertura importa i modelli e ci mette qualche minuto.
3. Premi **Play**. Nella schermata di accesso il campo *Server* è già `http://localhost:5219`; per giocare contro Azure scrivi l'indirizzo del sito.

Comandi, gli stessi del client web: WASD per muoversi, Shift per correre, Spazio o clic sinistro per attaccare verso il mouse, 1–4 per scegliere l'incantesimo, E per l'abilità di classe, Q/R/F per la barra rapida, X per usare quello che hai vicino, B per riposare, G per il deposito, C per costruire, Z per il potere, M per la mappa del mondo, Tab o I per lo zaino, tasto destro trascinato per girare la telecamera, rotella per lo zoom, Esc per il menu.

## Struttura

| Cartella | File | Cosa fa |
|---|---|---|
| `net/` | `signalr_protocol.gd` | Il protocollo JSON di SignalR: handshake, invocazioni, ping, chiusura, messaggi separati dal carattere `0x1E` |
| | `signalr_client.gd` | Client SignalR sopra `WebSocketPeer`: `invoke` aspetta la risposta con `await`, `send` manda senza risposta, ping ogni 5 s, timeout a 15 s come il server |
| | `api_client.gd` (autoload `Api`) | Chiamate REST con `HTTPRequest`: account, vault, classi, eroi, mondi |
| `game/` | `session.gd` (autoload `Session`) | Indirizzo del server, cookie di accesso, account, vault, eroe scelto; salva indirizzo e cookie in `user://settings.cfg` |
| | `room.gd` | La partita: `CreateOverworld`, `Join`, `Leave`, `Input` solo quando cambia, mostri ricostruiti dagli snapshot parziali (`full`, `gone`) |
| | `main.gd` | Passa da una schermata all'altra |
| `ui/` | `login_screen.gd`, `home_screen.gd`, `ui_kit.gd` | Accesso, eroi e mondi, tema e mattoncini dell'interfaccia (costruita in codice) |
| `world/` | `world_screen.gd` | Il mondo: telecamera, input, snapshot, eventi, etichette, popup del danno, luce del giorno e della notte |
| | `terrain.gd` | Zona e zone vicine con `MultiMesh`: terreno per bioma, acqua, lava, muri, alberi (forma per bioma), rocce, cristalli |
| | `models.gd` | Modelli glTF di eroi e mostri, stesse scale del client web; le animazioni di `animations.glb` vengono riadattate allo scheletro degli eroi |
| | `actor.gd` | Un personaggio: insegue la posizione del server, gira verso la direzione, sceglie l'animazione |
| | `prediction.gd` | Previsione del movimento del proprio eroe, con le stesse regole del client web (muri, tronchi rotondi, acqua bassa e profonda) |
| | `hud.gd`, `backpack_panel.gd` | Barre, gruppo, registro, menu, barra delle azioni (incantesimi, abilità, barra rapida, potere); zaino con equipaggiamento, punti statistica, mercante |
| | `station_panel.gd` | Pannello di quello che hai vicino (tasto X): ingresso del dungeon, altare, pietra dei poteri, santuario, banco da lavoro con potenziamenti, fuoco, essiccatoio, baule, armadietto, orto, missioni; e il deposito (tasto G) |
| | `minimap.gd` | Minimappa della zona con te, alleati, mostri e luoghi |
| | `world_map.gd` | Mappa del mondo (tasto M): le zone intorno alla tua, con bioma, livello e luoghi; quelle non ancora esplorate restano scure |
| | `dialogue_panel.gd` | Dialoghi del mercante (si apre quando lo raggiungi) e dell'altare (dal pannello X), con le scelte che dipendono dallo stato della missione |
| `game/` | `dialogue.gd`, `dialogue/*.json` | I grafi dei dialoghi e le frasi, copiati dal client web; `Dialogue.problems` controlla che ogni grafo sia completo |
| | `sounds.gd` (autoload `Sounds`) | Gli stessi 13 suoni del client web, sintetizzati all'avvio con gli stessi parametri (toni e rumore filtrato) |
| `tests/` | `unit_tests.tscn` | Test del protocollo, degli snapshot e della previsione |
| | `live_smoke.tscn` | Prova completa contro un server acceso: registrazione, eroe, mondo, ingresso, movimento, passaggio di zona, errori del server |

## Scelte

- **Accesso con il cookie, non con un token Bearer.** Il server usa il cookie `vaultrift.account`. Sul PC e su Android il client lo legge dalla risposta e lo rimanda a mano (`Cookie:`), sia nelle chiamate REST sia nell'apertura del WebSocket. Nel browser ci pensa il browser, perché la build web sta sullo stesso sito del server. Così il server non è cambiato e non serve il CORS.
- **Modelli decompressi.** I `.glb` del client web sono compressi con `EXT_meshopt_compression` e `KHR_mesh_quantization`, che Godot non legge. Le copie in `godot/assets/models` sono decompresse con `gltf-transform dequantize`; l'aspetto è identico.
- **Colori del terreno in lineare.** Nel renderer Compatibility i colori per istanza delle `MultiMesh` non vengono convertiti da sRGB: `terrain.gd` li converte prima (`srgb_to_linear`), altrimenti il prato sembra quasi bianco.
- **Protocollo 7.** Il client controlla `protocol` nel benvenuto: se il server è di un'altra versione lo dice invece di comportarsi in modo strano.

## Cosa c'è e cosa manca

Già giocabile: accesso e registrazione, eroi (creare, scegliere, cancellare), mondi aperti (creare, cancellare, entrare da soli o in co-op, unirsi con il codice), mondo con zona e vicine, alberi e rocce, luoghi (falò, mercante, letto, deposito, altare, dungeon, pietra, santuario), eroi e mostri animati, attacco, danni, esperienza, morte e rinascita, passaggio da una zona all'altra, oggetti a terra, proiettili, barre verdi sotto i mostri, nome e livello degli alleati, gruppo, zaino, equipaggiamento, punti statistica, pozioni, cibo, compravendita col mercante, giorno e notte, ingresso nei dungeon con scale e casse, costruzione (fantasma sul terreno, rotazione, costi, smontaggio), banco da lavoro, cucina al fuoco, essiccatoio, baule, armadietto, orto, altare e guardiano, pietra dei poteri, santuario, missioni da accettare e consegnare, dialoghi del mercante e dell'altare, telegrafi dei boss (schianto, carica, raffica) e barra del boss con la furia, suoni, mappa del mondo, barra rapida assegnabile dallo zaino, rune da imparare, deposito, riposo, incantesimi, abilità, barra rapida, potere, pioggia, neve, tempesta di sabbia e cenere, fame e freddo nello stato, minimappa.

Ancora da portare: anteprima delle statistiche prima di equipaggiare, segni sugli oggetti e vendita della spazzatura, trofei, aspetto dell'eroe, passi e ambienti sonori, prima persona, riconnessione automatica, controlli touch per Android, export.

## Test

Dalla cartella `godot`, con Godot 4.6 o l'eseguibile di Summer:

```
godot --headless --path . --import
godot --headless --path . res://tests/unit_tests.tscn
godot --headless --path . res://tests/live_smoke.tscn
```

Il secondo test vuole il server acceso su `http://localhost:5219` (o l'indirizzo in `VAULTRIFT_SERVER`).
