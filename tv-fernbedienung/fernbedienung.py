#!/usr/bin/env python3
"""
TV-Fernbedienung für Samsung Smart-TVs (Tizen, ab 2016, z. B. UE55KS9090).

Start:  python3 fernbedienung.py
Dann im Browser (Handy oder Computer, im selben WLAN) die angezeigte Adresse öffnen.

Benötigt nur Python 3 – keine zusätzlichen Pakete.
"""
import base64
import json
import os
import re
import socket
import struct
import sys
import threading
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

HIER = os.path.dirname(os.path.abspath(__file__))
CONFIG_DATEI = os.path.join(HIER, "config.json")
SEITE = os.path.join(HIER, "fernbedienung.html")
WEB_PORT = 8080
TV_PORT = 8001
APP_NAME = "Fernbedienung"

ERLAUBTE_TASTEN = re.compile(r"^KEY_[A-Z0-9_]{1,30}$")

# App-IDs für Samsung Tizen (2016). Lassen sich in config.json unter "apps" überschreiben.
STANDARD_APPS = {
    "netflix": "11101200001",
    "youtube": "111299001912",
    "prime": "3201512006785",
    "disney": "3201901017640",
}


# --------------------------------------------------------------------------
# Konfiguration & Suche nach dem Fernseher
# --------------------------------------------------------------------------
def lade_config():
    if os.path.exists(CONFIG_DATEI):
        with open(CONFIG_DATEI, encoding="utf-8") as f:
            return json.load(f)
    return {}


def speichere_config(cfg):
    with open(CONFIG_DATEI, "w", encoding="utf-8") as f:
        json.dump(cfg, f, indent=2, ensure_ascii=False)


def tv_info(ip, timeout=3):
    """Fragt die Geräteinfo des Fernsehers ab (Name, Modell, MAC-Adresse)."""
    with urllib.request.urlopen(f"http://{ip}:{TV_PORT}/api/v2/", timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8", "replace"))


def suche_fernseher(timeout=4):
    """Sucht Samsung-Fernseher im Heimnetz (SSDP)."""
    nachricht = (
        "M-SEARCH * HTTP/1.1\r\n"
        "HOST: 239.255.255.250:1900\r\n"
        'MAN: "ssdp:discover"\r\n'
        "MX: 2\r\n"
        "ST: urn:samsung.com:device:RemoteControlReceiver:1\r\n\r\n"
    ).encode()
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM, socket.IPPROTO_UDP)
    s.setsockopt(socket.IPPROTO_IP, socket.IP_MULTICAST_TTL, 2)
    s.settimeout(timeout)
    gefunden = []
    try:
        for _ in range(2):
            s.sendto(nachricht, ("239.255.255.250", 1900))
        while True:
            try:
                _, (ip, _) = s.recvfrom(4096)
            except socket.timeout:
                break
            if ip not in gefunden:
                gefunden.append(ip)
    finally:
        s.close()
    return gefunden


def eigene_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


def einrichten():
    cfg = lade_config()
    if cfg.get("ip"):
        return cfg

    print("Suche Samsung-Fernseher im WLAN … (der Fernseher muss eingeschaltet sein)")
    ip = None
    for kandidat in suche_fernseher():
        try:
            info = tv_info(kandidat)
            name = info.get("device", {}).get("name") or info.get("name")
            print(f"  Gefunden: {name} ({kandidat})")
            ip = kandidat
            break
        except Exception:
            continue

    if not ip:
        print("\nKein Fernseher automatisch gefunden.")
        print("Die IP-Adresse findest du am TV unter: Einstellungen → Allgemein → Netzwerk → Netzwerkstatus → IP-Einst.")
        ip = input("IP-Adresse des Fernsehers eingeben (z. B. 192.168.178.45): ").strip()

    cfg = {"ip": ip, "mac": ""}
    try:
        dev = tv_info(ip).get("device", {})
        cfg["mac"] = dev.get("wifiMac", "") or ""
        cfg["modell"] = dev.get("modelName", "")
        cfg["name"] = dev.get("name", "")
    except Exception as e:
        print(f"Hinweis: Geräteinfo konnte nicht gelesen werden ({e}).")

    if not cfg["mac"]:
        mac = input("MAC-Adresse des Fernsehers für das Einschalten (leer lassen = überspringen): ").strip()
        cfg["mac"] = mac
    speichere_config(cfg)
    print(f"Gespeichert in {CONFIG_DATEI}\n")
    return cfg


# --------------------------------------------------------------------------
# Einschalten per Wake-on-LAN
# --------------------------------------------------------------------------
def wake_on_lan(mac):
    roh = re.sub(r"[^0-9a-fA-F]", "", mac)
    if len(roh) != 12:
        raise ValueError("Ungültige MAC-Adresse")
    paket = b"\xff" * 6 + bytes.fromhex(roh) * 16
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    s.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
    try:
        for _ in range(3):
            for port in (9, 7):
                s.sendto(paket, ("255.255.255.255", port))
    finally:
        s.close()


# --------------------------------------------------------------------------
# Verbindung zum Fernseher (WebSocket, ohne Zusatzpakete)
# --------------------------------------------------------------------------
class SamsungTV:
    def __init__(self, ip):
        self.ip = ip
        self.sock = None
        self.lock = threading.Lock()

    def _verbinden(self):
        name = base64.b64encode(APP_NAME.encode()).decode()
        s = socket.create_connection((self.ip, TV_PORT), timeout=5)
        key = base64.b64encode(os.urandom(16)).decode()
        anfrage = (
            f"GET /api/v2/channels/samsung.remote.control?name={name} HTTP/1.1\r\n"
            f"Host: {self.ip}:{TV_PORT}\r\n"
            "Upgrade: websocket\r\n"
            "Connection: Upgrade\r\n"
            f"Sec-WebSocket-Key: {key}\r\n"
            "Sec-WebSocket-Version: 13\r\n\r\n"
        )
        s.sendall(anfrage.encode())
        antwort = b""
        while b"\r\n\r\n" not in antwort:
            teil = s.recv(1024)
            if not teil:
                raise ConnectionError("Fernseher hat die Verbindung geschlossen")
            antwort += teil
        kopf, rest = antwort.split(b"\r\n\r\n", 1)
        if b" 101 " not in kopf.split(b"\r\n", 1)[0]:
            raise ConnectionError("Fernseher hat die Verbindung abgelehnt")
        s.settimeout(None)
        self.sock = s
        threading.Thread(target=self._lesen, args=(s, rest), daemon=True).start()

    def _frame(self, opcode, daten):
        kopf = bytes([0x80 | opcode])
        n = len(daten)
        if n < 126:
            kopf += bytes([0x80 | n])
        elif n < 65536:
            kopf += bytes([0x80 | 126]) + struct.pack(">H", n)
        else:
            kopf += bytes([0x80 | 127]) + struct.pack(">Q", n)
        maske = os.urandom(4)
        return kopf + maske + bytes(b ^ maske[i % 4] for i, b in enumerate(daten))

    def _lesen(self, s, vorrat=b""):
        """Liest Nachrichten vom TV, beantwortet Pings, erkennt Verbindungsende."""
        puffer = [vorrat]

        def genau(n):
            while len(puffer[0]) < n:
                teil = s.recv(4096)
                if not teil:
                    raise ConnectionError
                puffer[0] += teil
            daten, puffer[0] = puffer[0][:n], puffer[0][n:]
            return daten
        try:
            while True:
                b1, b2 = genau(2)
                opcode = b1 & 0x0F
                n = b2 & 0x7F
                if n == 126:
                    n = struct.unpack(">H", genau(2))[0]
                elif n == 127:
                    n = struct.unpack(">Q", genau(8))[0]
                if b2 & 0x80:
                    genau(4)
                daten = genau(n)
                if opcode == 0x9:  # Ping
                    with self.lock:
                        s.sendall(self._frame(0xA, daten))
                elif opcode == 0x8:  # Schließen
                    break
                elif opcode == 0x1 and b"unauthorized" in daten:
                    print("Fernseher hat den Zugriff verweigert – bitte am TV „Zulassen“ wählen.")
        except Exception:
            pass
        with self.lock:
            if self.sock is s:
                self.sock = None
        try:
            s.close()
        except OSError:
            pass

    def app_starten(self, app_id):
        """Startet eine App: erst über die REST-Schnittstelle, sonst über die WebSocket-Verbindung."""
        try:
            req = urllib.request.Request(
                f"http://{self.ip}:{TV_PORT}/api/v2/applications/{app_id}", data=b"", method="POST")
            with urllib.request.urlopen(req, timeout=4) as r:
                if r.status in (200, 201):
                    return
        except Exception:
            pass
        self._senden(json.dumps({
            "method": "ms.channel.emit",
            "params": {
                "event": "ed.apps.launch",
                "to": "host",
                "data": {"appId": app_id, "action_type": "DEEP_LINK"},
            },
        }).encode())

    def taste(self, key):
        befehl = json.dumps({
            "method": "ms.remote.control",
            "params": {
                "Cmd": "Click",
                "DataOfCmd": key,
                "Option": "false",
                "TypeOfRemote": "SendRemoteKey",
            },
        }).encode()
        self._senden(befehl)

    def _senden(self, befehl):
        for versuch in range(2):
            with self.lock:
                try:
                    if self.sock is None:
                        self._verbinden()
                    self.sock.sendall(self._frame(0x1, befehl))
                    return
                except Exception:
                    try:
                        if self.sock:
                            self.sock.close()
                    except OSError:
                        pass
                    self.sock = None
                    if versuch == 1:
                        raise


# --------------------------------------------------------------------------
# Webserver mit der Fernbedienungs-Seite
# --------------------------------------------------------------------------
def starte_server(cfg):
    tv = SamsungTV(cfg["ip"])

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def _antwort(self, code, inhalt, typ="application/json"):
            daten = inhalt if isinstance(inhalt, bytes) else json.dumps(inhalt).encode()
            self.send_response(code)
            self.send_header("Content-Type", typ)
            self.send_header("Content-Length", str(len(daten)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(daten)

        def do_GET(self):
            pfad = urlparse(self.path).path
            if pfad in ("/", "/index.html"):
                with open(SEITE, "rb") as f:
                    self._antwort(200, f.read(), "text/html; charset=utf-8")
            elif pfad == "/status":
                try:
                    tv_info(cfg["ip"], timeout=1.5)
                    self._antwort(200, {"an": True, "name": cfg.get("name", "")})
                except Exception:
                    self._antwort(200, {"an": False, "name": cfg.get("name", "")})
            else:
                self._antwort(404, {"fehler": "nicht gefunden"})

        def do_POST(self):
            url = urlparse(self.path)
            if url.path == "/taste":
                key = parse_qs(url.query).get("k", [""])[0]
                if not ERLAUBTE_TASTEN.match(key):
                    return self._antwort(400, {"fehler": "ungültige Taste"})
                try:
                    tv.taste(key)
                    self._antwort(200, {"ok": True})
                except Exception as e:
                    self._antwort(502, {"fehler": f"Fernseher nicht erreichbar ({e})"})
            elif url.path == "/app":
                name = parse_qs(url.query).get("name", [""])[0]
                apps = {**STANDARD_APPS, **cfg.get("apps", {})}
                if name not in apps:
                    return self._antwort(400, {"fehler": "unbekannte App"})
                try:
                    tv.app_starten(apps[name])
                    self._antwort(200, {"ok": True})
                except Exception as e:
                    self._antwort(502, {"fehler": f"Fernseher nicht erreichbar ({e})"})
            elif url.path == "/einschalten":
                if not cfg.get("mac"):
                    return self._antwort(400, {"fehler": "Keine MAC-Adresse gespeichert"})
                try:
                    wake_on_lan(cfg["mac"])
                    self._antwort(200, {"ok": True})
                except Exception as e:
                    self._antwort(500, {"fehler": str(e)})
            else:
                self._antwort(404, {"fehler": "nicht gefunden"})

    server = ThreadingHTTPServer(("0.0.0.0", WEB_PORT), Handler)
    ip = eigene_ip()
    print("=" * 56)
    print("  Fernbedienung läuft!")
    print(f"  Auf diesem Computer:   http://localhost:{WEB_PORT}")
    print(f"  Auf dem Handy (WLAN):  http://{ip}:{WEB_PORT}")
    print("  Beenden mit Strg+C")
    print("=" * 56)
    print("Beim ersten Tastendruck fragt der Fernseher, ob er „Fernbedienung“")
    print("zulassen soll – dort mit der echten Fernbedienung „Zulassen“ wählen.\n")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nBeendet.")


if __name__ == "__main__":
    if "--neu" in sys.argv and os.path.exists(CONFIG_DATEI):
        os.remove(CONFIG_DATEI)
    starte_server(einrichten())
