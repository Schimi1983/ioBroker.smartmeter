![Logo](../../admin/smartmeter.png)
# ioBroker.smartmeter

**Dieser Adapter meldet Abstürze und Programmfehler automatisch über Sentry an die Entwickler.** Wie sich das abschalten lässt, steht in der [Dokumentation des Sentry-Plugins](https://github.com/ioBroker/plugin-sentry#plugin-sentry) (auf Englisch).

Dieser Adapter liest Strom-, Wärme-, Gas- und andere Zähler aus, die ihre Werte mit OBIS-Kennzahlen senden, zum Beispiel `1.8.0` für die bezogene Energie. Es wird nur gelesen, am Zähler wird nie etwas verändert.

Englische Anleitung: [English guide](../../README.md)

## Was wird benötigt?

- Ein Zähler mit Datenschnittstelle. Bei den meisten Stromzählern ist das eine Infrarot-Schnittstelle an der Vorderseite.
- Ein passendes Kabel oder ein passender Lesekopf, zum Beispiel ein Infrarot-Lesekopf mit USB-Stecker. Er wird an den Rechner angeschlossen, auf dem ioBroker läuft.
- Node.js 22, js-controller 6.0.11 und Admin 7.6.20, jeweils diese oder eine neuere Version.

Der Adapter wird über den ioBroker Admin installiert.

### Stromzähler vorbereiten

Moderne Messeinrichtungen, also die neuen digitalen Stromzähler in Deutschland, senden ihre Daten etwa einmal pro Sekunde von selbst. Viele senden ab Werk aber nur den Zählerstand in ganzen kWh und **keine aktuelle Leistung**. So kommen alle Werte an:

1. Beim Messstellenbetreiber (oft der örtliche Netzbetreiber) die PIN des Zählers anfordern. Sie kommt meist per Post.
2. Die PIN am Zähler eingeben. Je nach Modell geht das mit einer Taschenlampe, die kurz auf den Lichtsensor leuchtet, oder mit einer Taste. Der Sensor sitzt meist in der Infrarot-Schnittstelle, ein Lesekopf muss dafür abgenommen werden. Die einzelnen Schritte stehen in der Anleitung des Zählers.
3. Bis zum Menüpunkt `InF` weiterblättern. Steht dort `OFF`, länger als fünf Sekunden leuchten oder die Taste gedrückt halten, bis `on` erscheint. Manche Zähler haben diesen Menüpunkt nicht, dort reicht die PIN.

Manche Zähler senden nach einem Stromausfall wieder nur die verkürzten Daten. Fehlt die aktuelle Leistung plötzlich, die PIN neu eingeben und `InF` wieder auf `on` stellen.

## Erste Schritte

1. Den Lesekopf auf die Infrarot-Schnittstelle des Zählers setzen, die meisten Leseköpfe halten dort magnetisch. Danach den USB-Stecker in den Rechner stecken, auf dem ioBroker läuft.
2. Die Einstellungen der Instanz öffnen und **Datenübertragung** und **Daten-Protokoll** nach dieser Tabelle wählen:

   | Zähler | Datenübertragung | Daten-Protokoll |
   |---|---|---|
   | Moderne Messeinrichtung und andere Zähler, die SML-Daten senden | Serielle Daten werden nur gelesen | Smart Message Language |
   | Zähler, der von selbst Text sendet, zum Beispiel niederländische Zähler (DSMR) | Serielle Daten werden nur gelesen | D0 |
   | Zähler, der nur auf Anfrage antwortet, zum Beispiel viele Wärmezähler und ältere Stromzähler | Serielles Gerät mit bidir. Komm. | D0 |
   | EFR Smart Grid Hub | Daten von einer HTTP-URL auslesen | JSON-Format für EFR SmartGridHub |
   | Zähler an einem Seriell-Netzwerk-Wandler, der von selbst sendet | Netzwerk/TCP-Daten werden nur gelesen | das Protokoll des Zählers |

   Manche Zähler brauchen zusätzlich andere Einstellungen der Schnittstelle:

   - Manche modernen Messeinrichtungen senden Text statt SML, zum Beispiel einige Logarex LK13BE und eBZ DD3. Kommen mit SML keine Werte an, das **Daten-Protokoll** auf D0, **Serielles Gerät: Data-Bits** auf `7` und **Serielles Gerät: Parität** auf `even` stellen.
   - Niederländische Zähler ab DSMR 4 brauchen bei **Serielles Gerät: Baudrate** den Wert `115200`. Ältere brauchen `9600`, Data-Bits `7` und Parität `even`.

3. Bei **Serielles Gerät: Name** die Schnittstelle wählen, am besten einen Eintrag, der mit `/dev/serial/by-id/` beginnt. Er bleibt auch nach einem Neustart gleich. Namen wie `/dev/ttyUSB0` können sich ändern, wenn mehrere USB-Geräte angeschlossen sind.
4. Sendet der Zähler von selbst, das **Datenabfrageintervall** auf `0` stellen. Sonst werden die Werte nur alle fünf Minuten aktualisiert.
5. Speichern. Kurz danach steht im Reiter **Objekte** der Datenpunkt `smartmeter.0.info.connection` auf `true` und die Werte erscheinen unter `smartmeter.0`. Kommt an der seriellen Schnittstelle nichts an, steht nach zwei Minuten die Warnung „No or too long answer from Serial Device after last request“ im Log.

### ioBroker in Docker

Der Container sieht nur Geräte, die beim Anlegen des Containers angegeben wurden, zum Beispiel mit `--device=/dev/serial/by-id/<Name des Lesekopfs>:/dev/ttyUSB0`. Der Name vor dem Doppelpunkt bleibt auch nach einem Neustart gleich, im Container heißt der Lesekopf dann `/dev/ttyUSB0`. Das offizielle ioBroker-Image braucht außerdem die Umgebungsvariable `USBDEVICES` mit dem Pfad im Container, hier `/dev/ttyUSB0`, siehe [Dokumentation des Images](https://docs.buanet.de/iobroker-docker-image/docs/).

Fehlt die Schnittstelle in der Liste, den Eintrag „Custom / benutzerdefiniert“ wählen und den Pfad so eingeben, wie er im Container heißt.

## Einstellungen

Bei leeren Feldern gilt der Standardwert. Angezeigt werden nur die Einstellungen, die zur gewählten Übertragung und zum gewählten Protokoll gehören.

### Allgemein

| Einstellung | Bedeutung |
|---|---|
| Datenabfrageintervall | Sekunden zwischen zwei Ablesungen, Standard 300. Mit `0` liest der Adapter ohne Pause. Das passt zu Zählern, die von selbst senden: Die Schnittstelle bleibt geöffnet und die aktuelle Leistung ist immer auf dem neuesten Stand. |
| Datenübertragung, Daten-Protokoll | Siehe Tabelle oben. |
| Sprache der Datenpunktnamen | Sprache, in der die Datenpunkte benannt werden, Standard Deutsch. Sie gilt nur beim Anlegen eines Datenpunkts, eine spätere Änderung benennt vorhandene Datenpunkte nicht um. |
| D0: Ersatz OBIS-Medium | Art des Zählers, falls ein D0-Zähler sie nicht mitsendet. **Sie wird Teil der Objekt-IDs**, eine spätere Änderung legt neue Objekte an. |

### Datenübertragung

| Einstellung | Bedeutung |
|---|---|
| Serielles Gerät: Name, Benutzerdefinierter Pfad der seriellen Schnittstelle | Die Schnittstelle des Lesekopfs. |
| Serielles Gerät: Baudrate, Data-Bits, Stop-Bits, Parität | Standard: 9600 Baud, 8 Datenbits, keine Parität bei „werden nur gelesen“ und 300 Baud, 7 Datenbits, gerade Parität (even) bei „bidir. Komm.“. In beiden Fällen 1 Stoppbit. Bei „bidir. Komm.“ gilt die Baudrate nur für die erste Anfrage, danach gibt der Zähler die Baudrate für die Daten vor. |
| Wartezeit auf serielle Antwort | Zeit in Sekunden, die der Adapter auf eine vollständige Nachricht wartet, Standard 120. |
| HTTP-URL, Wartezeit auf HTTP-Antwort | Adresse, von der gelesen wird, und Wartezeit auf die Antwort in ms, Standard 2000. |
| Absoluter Pfad zur Datei | Datei, aus der gelesen wird. |
| TCP Server, TCP Port | Adresse und Port des Netzwerk-Wandlers. |
| Startverzögerung | Zeit in Sekunden, die der Adapter nach seinem Start wartet, bevor er die Verbindung öffnet. Das hilft zum Beispiel, wenn ein USB-Gerät nach einem Neustart etwas Zeit braucht. |

### Protokoll D0

| Einstellung | Bedeutung |
|---|---|
| Anzahl WakeUp-Zeichen | Zähler mit Batterie müssen oft erst geweckt werden. Die Anzahl steht in der Anleitung des Zählers. |
| Geräteadresse | Nur nötig, wenn mehrere Zähler an einer Leitung hängen. |
| Kommando SignOn-Nachricht | Befehl, mit dem die Daten angefordert werden, Standard `?`. Mehrere Befehle werden durch Kommas getrennt und nacheinander gesendet. Der Wärmezähler 2WR5 sendet zum Beispiel mit `#` deutlich mehr Werte. |
| Überschreiben des Modus | Der Zähler teilt dem Adapter mit, wie die Übertragung ablaufen soll. Diese Einstellung ist nur für Zähler gedacht, die dabei etwas Falsches melden. **A**: feste Baudrate, **B**: Baudrate wechselt ohne Bestätigung, **C**: Baudrate wechselt mit Bestätigung, **D**: Zähler, der von selbst sendet, normalerweise mit 2400 Baud. Für so einen Zähler stattdessen „Serielle Daten werden nur gelesen“ wählen und die Baudrate auf `2400`, die Data-Bits auf `7` und die Parität auf `even` stellen. **E**: wird nicht unterstützt. |
| Überschreiben der Baudrate-Änderung | Baudrate für die Daten, falls der Zähler eine falsche meldet. |
| Verzögerung zwischen zwei SignOn-Nachrichten | Nur bei mehreren Befehlen: Pause zwischen zwei Befehlen in ms, Standard 1000, mindestens 500. |

### Protokoll SML

| Einstellung | Bedeutung |
|---|---|
| CRC-Prüfsummenfehler ignorieren | Verwendet auch Nachrichten mit falscher Prüfsumme. Die Werte können dann falsch sein, deshalb besser zuerst den Sitz des Lesekopfs prüfen. |
| Kodierung der SML Daten | Nur nötig, wenn die Daten nicht als Binärdaten ankommen, zum Beispiel bei manchen Netzwerk-Wandlern. |

## Datenpunkte

Für jeden Wert, den der Zähler sendet, gibt es einen Kanal. Die ID ist die OBIS-Kennzahl, nicht erlaubte Zeichen sind durch `_` ersetzt. Häufige Werte:

| OBIS-Kennzahl | Bedeutung | Beispiel-ID |
|---|---|---|
| 1.8.0 | Zählerstand Bezug, Energie aus dem Netz | `smartmeter.0.1-0:1_8_0__255.value` |
| 1.8.1, 1.8.2 | dasselbe für Tarif 1 und Tarif 2 | `smartmeter.0.1-0:1_8_1__255.value` |
| 2.8.0 | Zählerstand Einspeisung, Energie ins Netz | `smartmeter.0.1-0:2_8_0__255.value` |
| 16.7.0 | Aktuelle Leistung, negativ bei Einspeisung | `smartmeter.0.1-0:16_7_0__255.value` |
| 36.7.0, 56.7.0, 76.7.0 | Aktuelle Leistung von L1, L2 und L3 | `smartmeter.0.1-0:36_7_0__255.value` |
| 32.7.0, 52.7.0, 72.7.0 | Spannung von L1, L2 und L3 | `smartmeter.0.1-0:32_7_0__255.value` |
| 31.7.0, 51.7.0, 71.7.0 | Strom von L1, L2 und L3 | `smartmeter.0.1-0:31_7_0__255.value` |

- `value` enthält den Wert, `value2` und folgende enthalten weitere Werte mit derselben OBIS-Kennzahl.
- `rawvalue` enthält den Text, den der Zähler gesendet hat. Diesen Datenpunkt gibt es nur beim Protokoll D0.
- Viele D0-Zähler senden nur die kurze Kennzahl, die ID lautet dann zum Beispiel `smartmeter.0.1_8_0.value`.
- `smartmeter.0.info.connection` wird `true`, sobald Werte ankommen, und `false`, wenn der Zähler an der seriellen Schnittstelle nicht antwortet.

## Hilfe bei Problemen

| Problem | Lösung |
|---|---|
| Keine Werte, `info.connection` bleibt `false` | Den Sitz des Lesekopfs prüfen, wenige Millimeter können entscheidend sein. Danach Schnittstelle, Datenübertragung, Daten-Protokoll und die Einstellungen der Schnittstelle aus den [ersten Schritten](#erste-schritte) prüfen. |
| Nur Zählerstände in ganzen kWh, keine aktuelle Leistung | Siehe [Stromzähler vorbereiten](#stromzähler-vorbereiten). |
| Die Werte werden nur alle fünf Minuten aktualisiert | Das Datenabfrageintervall auf `0` stellen, wenn der Zähler von selbst sendet. |
| Keine Werte nach einem Neustart des Rechners | Der Name der Schnittstelle hat sich geändert. Den Eintrag mit `/dev/serial/by-id/` wählen, bei Docker siehe [ioBroker in Docker](#iobroker-in-docker). |
| Meldungen mit „CRC“ im Log | Die Daten kommen fehlerhaft an. Den Sitz des Lesekopfs und die Einstellungen der Schnittstelle prüfen. |
| Der Speicherbedarf des Adapters steigt langsam | Bei Zählern, die von selbst senden, das Datenabfrageintervall auf `0` stellen. Die Schnittstelle bleibt dann geöffnet, statt für jede Ablesung neu geöffnet zu werden. |
| DZG DVS74 und DWS7412.1T: falsche oder negative Leistung | Fehler in der Firmware des Zählers. Er lässt sich mit einem Skript korrigieren, siehe [diesen Kommentar](https://github.com/Apollon77/smartmeter-obis/issues/75#issuecomment-581650736). |

Bleibt das Problem bestehen, hilft ein [GitHub-Issue](https://github.com/Apollon77/ioBroker.smartmeter/issues), am besten auf Englisch. Dafür im Reiter **Instanzen** die Details der Instanz aufklappen und die Protokollstufe auf `debug` stellen. In älteren Versionen des Admin ist sie nur im Expertenmodus sichtbar. Sobald das Problem wieder aufgetreten ist, die Logdatei direkt von der Festplatte nehmen (Verzeichnis `log` von ioBroker), da der Admin die Zeilen kürzt. Danach die Protokollstufe wieder zurückstellen. Soll das Log nicht öffentlich sein, kann es mit Link zum Issue per E-Mail an iobroker@fischer-ka.de geschickt werden. Bitte beschreiben, was zu welcher Uhrzeit im Log passiert.

Weitere Fragen und Antworten: [ioBroker-Forum](https://forum.iobroker.net/viewtopic.php?f=23&t=5047&p=54973)

## Getestete Zähler

- DZG DWS7412.1T
- EFR Smart Grid Hub
- Elster AS1440
- EMH-Stromzähler
- Hager eHZ, zum Beispiel eHZ-IW8E2A5L0EK2P und EHZ363W5
- Iskraemeco MT174 und MT175
- Itron EM214 Typ 720
- Landis & Gyr E220
- Niederländische Zähler (DSMR)
- Siemens 2WR5 (Wärmezähler)

Viele weitere funktionieren ebenfalls. Ein kurzes GitHub-Issue zu einem Zähler, der hier fehlt, hilft, die Liste zu ergänzen.

## Was ist Sentry und was wird übertragen?

Sentry ist ein Dienst, der Entwicklern einen Überblick über Fehler in ihren Programmen gibt. Stürzt der Adapter ab oder tritt ein anderer Programmfehler auf, wird die Fehlermeldung, die auch im ioBroker-Log steht, an einen Sentry-Server in Deutschland gesendet. Ist in ioBroker das Senden von Diagnosedaten erlaubt, wird zusätzlich die Installations-ID übertragen. Das ist nur eine eindeutige Kennung **ohne** weitere Angaben wie Name oder E-Mail-Adresse. So lassen sich gleiche Fehler zusammenfassen, und es ist erkennbar, wie viele Installationen betroffen sind.
