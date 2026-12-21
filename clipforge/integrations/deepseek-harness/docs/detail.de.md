![Deutsch](banner.de.jpg)

Ein DeepSeek Harness-Plugin, das einen Produktlink oder ein paar Produktbilder in ein kurzes Verkaufsvideo verwandelt. Die Ausgabe erfolgt in 720P mit 56 Sprachen und optionalen Untertiteln.

## Fünf Modi

|  Modus  |  Was es macht  |  Länge  |
| --- | --- | --- |
|  Sprechender Kopf  |  Ein Moderator hält das Produkt in der Hand und erklärt seine Verkaufsargumente mit nativer Lippensynchronisation  |  15–30 s  |
|  Mode  |  Streetstyle-Mode-Einrahmung und Material-Nahaufnahmen, keine Erzählung  |  6–30 s  |
|  Neuauflage  |  Nimmt die Szene, Beleuchtung und Kameraführung eines Referenzvideos mit einem neuen Produkt und Moderator wieder auf  |  6–120 s  |
|  Übergangsshow  |  Ordnet 2–9 vorhandene Clips mit Übergängen in einem Video an; Es wird kein Generationsmodell aufgerufen  |  2–10 s pro Clip  |
|  Web-Promotion  |  Analysiert Funktionen und visuellen Stil einer öffentlichen Webseite, klassifiziert die Quelle und erstellt ein Briefing, sammelt Screenshot und Markenmaterial, wählt 1 von 3 Kreativkonzepten, schreibt ein getaktetes Storyboard und erzeugt dann ein Werbevideo  |  6–30 s  |

Fertige Beispiele für jeden Modus finden Sie in der Vitrine unten auf dieser Seite. Platzieren Sie den Mauszeiger auf einem Clip, um ihn abzuspielen.

## Installieren

1. Öffnen Sie die Plugins-Seite in Harness und klicken Sie auf Plugin hinzufügen.
2. Geben Sie die Paketadresse ein und bestätigen Sie: `https://github.com/GZ-AI-Native-Dev/dsh-commerce-plugin/releases/latest/download/dsh-commerce-plugin-universal.tgz`.

Das Paket enthält nur den Plugin-Code und sein Manifest. FFmpeg und die Image-Komponenten werden bei der ersten Verwendung für das aktuelle System heruntergeladen (ca. 47–66 MB, Prüfsummen-verifiziert und anschließend zwischengespeichert). Es ist kein manueller Schritt erforderlich.

## Installation über die Befehlszeile

Installieren Sie die neueste Version von der Plugin-Quelle nach Paketnamen:

```sh
dsh plugin --profile web add dsh-clipforge-commerce@latest --registry https://spicy-cc-us.oss-us-west-1.aliyuncs.com/plugins/registry
```

## Aktualisieren

- **In Harness**: Öffnen Sie die Detailseite dieses Plugins auf der Seite „Plugins“ und klicken Sie unten im Abschnitt „Version“ auf „Aktualisieren“.
- **Über die Befehlszeile**: Führen Sie den Installationsbefehl erneut aus, um auf die neueste Version zu wechseln:

```sh
dsh plugin --profile web add dsh-clipforge-commerce@latest --registry https://spicy-cc-us.oss-us-west-1.aliyuncs.com/plugins/registry
```

Durch die Aktualisierung wird zunächst das neue Paket heruntergeladen und überprüft, und das Plugin funktioniert in der Zwischenzeit weiter. Fügen Sie zum Aktualisieren nicht erneut dieselbe Paketadresse hinzu: Einige Harness-Versionen melden dann, dass sie nicht erkennen können, welches Paket durch die Abhängigkeitsänderung installiert wurde. Wenn Sie diese Meldung sehen, entfernen Sie dieses Plugin und fügen Sie es erneut hinzu oder verwenden Sie die Schaltfläche „Aktualisieren“ oben.

## Verwenden

1. Wählen Sie im Bereich „Commerce Ads“ auf der linken Seite den Modus, die Sprache, das Geschlecht des Moderators, die Länge und die Untertitel aus.
2. Geben Sie im Gespräch einen Produktlink an oder laden Sie Produktbilder und ein Referenzbild des Moderators hoch.
3. Vor jedem kostenpflichtigen Schritt (Bild- oder Videogenerierung) listet das Plugin Modell, Zweck und Kosten auf und läuft erst nach Ihrer Bestätigung.

Der Fortschritt wird im Produktionsfenster rechts angezeigt. Das fertige Video und sein Qualitätsbericht werden im Gespräch übermittelt. Hintergrundmusik und Untertitel sind standardmäßig deaktiviert.

## Konfiguration

Füllen Sie die Modelle und Endpunkte im Bereich „Commerce Ads“ aus oder schreiben Sie sie in die lokale `.env`-Datei (`CLIPFORGE_ENV_FILE` wählt ihren Pfad aus). Modellnamen, Endpunkte und Parameter sind alle anpassbar und nicht an einen Anbieter gebunden. Die Schlüssel verbleiben auf diesem Computer und werden niemals mit dem Plugin geliefert. Die Benutzeroberfläche unterstützt 17 gängige Sprachen (vereinfachtes Chinesisch, traditionelles Chinesisch, Englisch, Japanisch, Koreanisch, Spanisch, Französisch, Deutsch, Portugiesisch, Russisch, Italienisch, Arabisch, Hindi, Thailändisch, Vietnamesisch, Indonesisch und Türkisch), folgt standardmäßig dem Gebietsschema Harness und kann im Bedienfeld unter „Schnittstellensprache“ manuell umgeschaltet werden. Auch die Plugin-Detailseite richtet sich nach der gewählten Oberflächensprache.

|  Zweck  |  Panelfelder/Umgebungspräfix  |
| --- | --- |
|  Skripte, Rezension, Analyse  |  `llm*` / `CLIPFORGE_LLM_*`  |
|  Bildübersetzung  |  `CLIPFORGE_TRANSLATION_*`  |
|  Verfeinerung des Referenzbildes  |  `CLIPFORGE_IMAGE_*`  |
|  Video  |  `CLIPFORGE_VIDEO_*`  |

Anforderungen: Node 22 oder neuer; Windows x64, macOS (Intel / Apple-Silizium), Linux x64 / arm64.
