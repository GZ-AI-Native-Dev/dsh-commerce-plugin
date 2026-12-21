![Italiano](banner.it.jpg)

Un plugin DeepSeek Harness che trasforma il collegamento di un prodotto o alcune immagini di prodotto in un breve video di vendita. L'output è 720P, con 56 lingue e sottotitoli opzionali.

## Cinque modalità

|  Modalità  |  Cosa fa  |  Lunghezza  |
| --- | --- | --- |
|  Testa parlante  |  Un presentatore tiene in mano il prodotto e ne spiega i punti di forza, con la sincronizzazione labiale nativa  |  15-30 secondi  |
|  Moda  |  Inquadrature di moda street-style e primi piani materici, nessuna narrazione  |  6–30 secondi  |
|  Remake  |  Riprende la scena, l'illuminazione e il lavoro della telecamera di un video di riferimento con un nuovo prodotto e presentatore  |  6–120 secondi  |
|  Spettacolo di transizione  |  Dispone da 2 a 9 clip esistenti in un video con transizioni; non viene chiamato alcun modello di generazione  |  2–10 s per clip  |
|  Promozione web  |  Analizza le funzioni e lo stile visivo di una pagina web pubblica, classifica la fonte e crea un brief, raccoglie lo screenshot e gli asset del marchio, sceglie 1 di 3 concetti creativi, scrive uno storyboard temporizzato e poi genera un video promozionale  |  6–30 secondi  |

Gli esempi finiti di ciascuna modalità sono nella vetrina in fondo a questa pagina. Posiziona il puntatore su una clip per riprodurla.

## Installare

1. Apri la pagina Plugin in Harness e fai clic su Aggiungi plugin.
2. Inserisci l'indirizzo del pacco e conferma: `https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/releases/latest/download/dsh-commerce-plugin-universal.tgz`.

Il pacchetto contiene solo il codice del plugin e il suo manifest; FFmpeg e i componenti dell'immagine vengono scaricati per il sistema corrente al primo utilizzo (circa 47–66 MB, verificati con checksum e successivamente memorizzati nella cache). Non è necessario alcun passaggio manuale.

## Installa dalla riga di comando

Installa la versione più recente dall'origine del plugin in base al nome del pacchetto:

```sh
dsh plugin --profile web add dsh-clipforge-commerce@latest --registry https://spicy-cc-us.oss-us-west-1.aliyuncs.com/plugins/registry
```

## Aggiornamento

- **Nel Harness**: apri la pagina dei dettagli di questo plugin nella pagina Plugin e fai clic su Aggiorna nella sezione Versione in basso.
- **Dalla riga di comando**: esegui nuovamente il comando di installazione per passare alla versione più recente:

```sh
dsh plugin --profile web add dsh-clipforge-commerce@latest --registry https://spicy-cc-us.oss-us-west-1.aliyuncs.com/plugins/registry
```

L'aggiornamento scarica e verifica prima il nuovo pacchetto e nel frattempo il plug-in continua a funzionare. Non aggiungere nuovamente lo stesso indirizzo di pacchetto per l'aggiornamento: alcune versioni Harness segnalano quindi di non essere in grado di individuare quale pacchetto è stato installato dalla modifica della dipendenza. Se vedi questo messaggio, rimuovi questo plug-in e aggiungilo di nuovo oppure utilizza il pulsante Aggiorna in alto.

## Utilizzo

1. Nel pannello Annunci commerciali a sinistra, scegli la modalità, la lingua, il sesso del presentatore, la durata e i sottotitoli.
2. Fornisci un collegamento al prodotto nella conversazione o carica le immagini del prodotto e un'immagine di riferimento del presentatore.
3. Prima di ogni passaggio a pagamento (generazione di immagini o video) il plug-in elenca il modello, lo scopo e il costo e viene eseguito solo dopo la tua conferma.

L'avanzamento viene mostrato nel pannello Produzione a destra. Il video finito e il relativo rapporto sulla qualità vengono consegnati nella conversazione. La musica di sottofondo e i sottotitoli sono disattivati ​​per impostazione predefinita.

## Configurazione

Compila i modelli e gli endpoint nel pannello Annunci commerciali o scrivili nel file `.env` locale (`CLIPFORGE_ENV_FILE` ne seleziona il percorso). I nomi dei modelli, gli endpoint e i parametri sono tutti personalizzabili e non legati a un unico provider. Le chiavi rimangono su questa macchina e non vengono mai spedite con il plugin. L'interfaccia supporta 17 lingue comuni (cinese semplificato, cinese tradizionale, inglese, giapponese, coreano, spagnolo, francese, tedesco, portoghese, russo, italiano, arabo, hindi, tailandese, vietnamita, indonesiano e turco), segue la locale Harness per impostazione predefinita e può essere cambiata manualmente in Lingua interfaccia nel pannello. Anche la pagina dei dettagli del plugin segue la lingua dell'interfaccia selezionata.

|  Scopo  |  Campi del pannello/prefisso dell'ambiente  |
| --- | --- |
|  Script, revisione, analisi  |  `llm*` / `CLIPFORGE_LLM_*`  |
|  Traduzione di immagini  |  `CLIPFORGE_TRANSLATION_*`  |
|  Perfezionamento dell'immagine di riferimento  |  `CLIPFORGE_IMAGE_*`  |
|  Video  |  `CLIPFORGE_VIDEO_*`  |

Requisiti: Node 22 o successivo; Windows x64, macOS (silicio Intel/Apple), Linux x64/arm64.
