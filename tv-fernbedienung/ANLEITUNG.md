# TV-Fernbedienung für Samsung UE55KS9090

Steuere deinen Samsung-Fernseher über das WLAN, vom Handy oder vom Computer aus.

## Was du brauchst
- Einen Computer (Windows oder Mac), der im **selben WLAN** ist wie der Fernseher
- **Python 3**: kostenlos auf https://www.python.org/downloads/
  (Windows: beim Installieren das Häkchen **„Add Python to PATH“** setzen)

## Einmalig am Fernseher einstellen
1. **Einstellungen → Allgemein → Netzwerk → Experteneinstellungen → „Über Mobilgerät einschalten“** auf **Ein**.
   Das wird zum Einschalten über die App gebraucht.
2. **Einstellungen → Allgemein → „Samsung Instant On“** auf **Ein**, falls vorhanden.

## Starten
1. Den Ordner `tv-fernbedienung` auf den Computer laden.
2. **Windows:** Doppelklick auf `Start-Windows.bat`
   **Mac:** Rechtsklick auf `Start-Mac.command` → Öffnen
3. Beim ersten Start muss der **Fernseher an sein**. Das Programm sucht ihn automatisch.
   Wird er nicht gefunden, gib die IP-Adresse ein
   (am TV unter Einstellungen → Allgemein → Netzwerk → Netzwerkstatus → IP-Einst.).
4. Das Programm zeigt zwei Adressen an:
   - **Auf dem Computer:** `http://localhost:8080`
   - **Auf dem Handy:** z. B. `http://192.168.178.20:8080`
5. Beim **ersten Tastendruck** erscheint auf dem Fernseher die Frage, ob „Fernbedienung“ zugelassen
   werden soll. Wähle dort mit der normalen Fernbedienung **„Zulassen“**.

Tipp fürs Handy: Seite öffnen → Teilen → **„Zum Home-Bildschirm“**. Dann hast du ein App-Symbol.

## Gut zu wissen
- Das Fenster mit dem Programm muss **geöffnet bleiben**, solange du die Fernbedienung benutzt.
- **Ausschalten** funktioniert immer. **Einschalten** klappt nur, wenn der Fernseher
  die Einstellung oben unterstützt. Bei manchen Geräten geht es nur mit LAN-Kabel. Einfach ausprobieren.
- Lauter, leiser, Pfeiltasten und Kanal: **gedrückt halten** wiederholt die Taste.
- Falls die Windows-Firewall fragt, auf **„Zugriff zulassen“** (privates Netzwerk) klicken,
  sonst klappt es vom Handy nicht.
- **App-Buttons** (Netflix, YouTube, Prime Video, Disney+): Die App muss auf dem Fernseher installiert sein.
  Startet eine App nicht, kann ihre ID in `config.json` geändert werden, z. B.
  `"apps": {"netflix": "3201907018807"}`.
- **HDMI 1** schaltet direkt auf den ersten HDMI-Eingang.
- Neuen Fernseher einrichten: Datei `config.json` löschen oder mit `--neu` starten.
