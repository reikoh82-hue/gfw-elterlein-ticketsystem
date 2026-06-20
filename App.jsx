import { useState, useEffect } from "react";

// ═══════════════════════════════════════════════════════════════
// FIREBASE KONFIGURATION
// → Diese Werte aus deiner Firebase Console eintragen
// ═══════════════════════════════════════════════════════════════
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBHq-KaFefnCZ9c8rKiJzD2H_0HL5exFwc",
  authDomain: "gfw-elterlein-ticketsystem.firebaseapp.com",
  databaseURL: "https://gfw-elterlein-ticketsystem-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "gfw-elterlein-ticketsystem",
  storageBucket: "gfw-elterlein-ticketsystem.firebasestorage.app",
};

let db = null;
let storage = null;
let firebaseReady = false;

async function initFirebase() {
  if (firebaseReady) return true;
  try {
    if (FIREBASE_CONFIG.apiKey === "DEIN_API_KEY") return false;
    const { initializeApp } = await import("firebase/app");
    const { getDatabase, ref, set, onValue } = await import("firebase/database");
    const { getStorage, ref: storageRef, uploadBytes, getDownloadURL } = await import("firebase/storage");
    window._fb = { getDatabase, ref, set, onValue };
    window._fbStorage = { storageRef, uploadBytes, getDownloadURL };
    const app = initializeApp(FIREBASE_CONFIG);
    db = getDatabase(app);
    storage = getStorage(app);
    firebaseReady = true;
    return true;
  } catch (e) {
    console.error("Firebase Init Fehler:", e);
    return false;
  }
}

// Lädt eine Datei zu Firebase Storage hoch und gibt {name, groesse, url} zurück
async function dateiHochladen(datei, ticketId) {
  const { storageRef, uploadBytes, getDownloadURL } = window._fbStorage;
  const pfad = `anhaenge/${ticketId}/${Date.now()}_${datei.name}`;
  const sRef = storageRef(storage, pfad);
  await uploadBytes(sRef, datei);
  const url = await getDownloadURL(sRef);
  return { name: datei.name, groesse: `${Math.round(datei.size / 1024)} KB`, url, pfad };
}

// ═══════════════════════════════════════════════════════════════
// STRUKTUR DER GEMEINDEFEUERWEHR
// ═══════════════════════════════════════════════════════════════

// Rollen: 3 Stufen
const ROLLEN = {
  mitglied: { label: "Mitglied", icon: "👤", farbe: "#5E5E7A" },
  einheitsleiter: { label: "Einheitsleiter", icon: "🔧", farbe: "#1A6FC4" },
  gemeindewehrleiter: { label: "Gemeindewehrleiter", icon: "⭐", farbe: "#CC2200" },
};

// Einheiten der Gemeindefeuerwehr
const EINHEITEN = [
  { id: "of_elterlein",    label: "Ortsfeuerwehr Elterlein",      kurz: "OF Elterlein" },
  { id: "of_hermannsdorf", label: "Ortsfeuerwehr Hermannsdorf",   kurz: "OF Hermannsdorf" },
  { id: "of_schwarzbach",  label: "Ortsfeuerwehr Schwarzbach",    kurz: "OF Schwarzbach" },
  { id: "jf",               label: "Jugendfeuerwehr",              kurz: "Jugendfeuerwehr" },
  { id: "kf",               label: "Kinderfeuerwehr",              kurz: "Kinderfeuerwehr" },
  { id: "oel",              label: "Örtliche Einsatzleitung",      kurz: "ÖEL" },
];

// Demo-Nutzer: ein Mitglied je Ortsfeuerwehr, ein Einheitsleiter je Einheit, ein Gemeindewehrleiter
const NUTZER_DEMO = [
  { id: "u1", name: "FF Mustermann",          rolle: "mitglied",          einheit: "of_elterlein" },
  { id: "u2", name: "FF Schmidt",             rolle: "mitglied",          einheit: "of_hermannsdorf" },
  { id: "u3", name: "FF Wagner",              rolle: "mitglied",          einheit: "of_schwarzbach" },
  { id: "u4", name: "OWL Elterlein",          rolle: "einheitsleiter",    einheit: "of_elterlein" },
  { id: "u5", name: "OWL Hermannsdorf",       rolle: "einheitsleiter",    einheit: "of_hermannsdorf" },
  { id: "u6", name: "OWL Schwarzbach",        rolle: "einheitsleiter",    einheit: "of_schwarzbach" },
  { id: "u7", name: "Jugendfeuerwehrwart",    rolle: "einheitsleiter",    einheit: "jf" },
  { id: "u8", name: "Kinderfeuerwehrwart",    rolle: "einheitsleiter",    einheit: "kf" },
  { id: "u9", name: "Gemeindewehrleiter",     rolle: "gemeindewehrleiter", einheit: null },
];

// Oberkategorien (Bereiche)
const BEREICHE = [
  { id: "objekte",     label: "Objekte",     unterlabel: "Feuerwehrhäuser", icon: "🏠", farbe: "#2E7D32", hell: "#EAFAEA" },
  { id: "fahrzeuge",   label: "Fahrzeuge",   unterlabel: "",                icon: "🚒", farbe: "#CC2200", hell: "#FFEEEC" },
  { id: "personal",    label: "Personal",    unterlabel: "",                icon: "👥", farbe: "#E67E00", hell: "#FFF4E5" },
  { id: "ausruestung", label: "Ausrüstung",  unterlabel: "",                icon: "🪖", farbe: "#1A6FC4", hell: "#EAF2FF" },
];

// Meldungsarten (Gruppen) je Meldung
const MELDUNGSARTEN = [
  { id: "fehler",     label: "Fehler",            icon: "⚠️" },
  { id: "defekt",     label: "Defekt",             icon: "🔧" },
  { id: "schaden",    label: "Schaden",            icon: "🔴" },
  { id: "bedarf",     label: "Bedarf / Bestellung", icon: "📦" },
  { id: "sonstiges",  label: "Sonstiges",          icon: "📋" },
];

const PRIORITAETEN = [
  { id: "hoch",    label: "Dringend", farbe: "#CC2200", bg: "#FFEEEC" },
  { id: "mittel",  label: "Normal",   farbe: "#E67E00", bg: "#FFF4E5" },
  { id: "niedrig", label: "Gering",   farbe: "#2E7D32", bg: "#EAFAEA" },
];

// Bearbeitungsstufen — vom Mitglied gemeldet bis zur Erledigung
const STATUS = {
  offen:          { label: "Offen",            farbe: "#CC2200", bg: "#FFEEEC", naechste: ["in_bearbeitung", "abgelehnt"] },
  in_bearbeitung: { label: "In Bearbeitung",    farbe: "#E67E00", bg: "#FFF4E5", naechste: ["erledigt", "abgelehnt", "offen"] },
  erledigt:       { label: "Erledigt ✓",        farbe: "#2E7D32", bg: "#EAFAEA", naechste: ["offen"] },
  abgelehnt:      { label: "Abgelehnt",         farbe: "#5E5E7A", bg: "#F2F2F8", naechste: ["offen"] },
};

const erlaubteDateitypen = ".pdf,.doc,.docx";
const dateiIconFuer = (name) => name.toLowerCase().endsWith(".pdf") ? "📕" : "📘";

// ═══════════════════════════════════════════════════════════════
// DEMO-DATEN
// ═══════════════════════════════════════════════════════════════
const jetzt = Date.now();
const vorTagen = (n) => new Date(jetzt - n * 86400000).toISOString();
const vorStunden = (n) => new Date(jetzt - n * 3600000).toISOString();

const DEMO_TICKETS = [
  {
    id: "T-001",
    titel: "Atemschutzfilter B2P3 – Nachbestellung",
    beschreibung: "Filtervorrat für AUER-Masken kritisch – noch 2 Stk. auf Lager. Bitte 10 Stk. nachbestellen. Angebot liegt bei.",
    bereich: "ausruestung",
    art: "bedarf",
    prioritaet: "hoch",
    einheit: "of_schwarzbach",
    melder: "FF Wagner",
    melderId: "u3",
    status: "in_bearbeitung",
    erstellt: vorTagen(3),
    anhaenge: [{ name: "Angebot_Atemschutzfilter.pdf", groesse: "184 KB" }],
    verlauf: [
      { zeit: vorTagen(3), aktion: "Meldung erstellt", autor: "FF Wagner", kommentar: "Dringend – Mindestbestand unterschritten" },
      { zeit: vorTagen(2), aktion: "Status → In Bearbeitung", autor: "OWL Schwarzbach", kommentar: "Geprüft, an Gemeindewehrleiter weitergeleitet" },
    ],
  },
  {
    id: "T-002",
    titel: "Dachrinne Gerätehaus Hermannsdorf – Wasserschaden",
    beschreibung: "Bei starkem Regen läuft Wasser an der Nordwand ins Gerätehaus. Fahrzeughalle betroffen.",
    bereich: "objekte",
    art: "schaden",
    prioritaet: "mittel",
    einheit: "of_hermannsdorf",
    melder: "FF Schmidt",
    melderId: "u2",
    status: "erledigt",
    erstellt: vorTagen(10),
    anhaenge: [],
    verlauf: [
      { zeit: vorTagen(10), aktion: "Meldung erstellt", autor: "FF Schmidt", kommentar: "" },
      { zeit: vorTagen(8), aktion: "Status → In Bearbeitung", autor: "OWL Hermannsdorf", kommentar: "Dachdecker beauftragt" },
      { zeit: vorTagen(3), aktion: "Status → Erledigt", autor: "Gemeindewehrleiter", kommentar: "Reparatur abgeschlossen, Rechnung archiviert" },
    ],
  },
  {
    id: "T-003",
    titel: "HLF Elterlein – Bremsleuchte rechts defekt",
    beschreibung: "Bremsleuchte hinten rechts am HLF ausgefallen. Fahrzeug bis zur Reparatur eingeschränkt einsatzbereit.",
    bereich: "fahrzeuge",
    art: "defekt",
    prioritaet: "hoch",
    einheit: "of_elterlein",
    melder: "FF Mustermann",
    melderId: "u1",
    status: "offen",
    erstellt: vorStunden(5),
    anhaenge: [],
    verlauf: [
      { zeit: vorStunden(5), aktion: "Meldung erstellt", autor: "FF Mustermann", kommentar: "Fahrzeug bis zur Reparatur nicht für Einsatz gemeldet" },
    ],
  },
  {
    id: "T-004",
    titel: "Schutzhandschuhe Gr. 9 – Bestand unklar",
    beschreibung: "Von 8 Paar Schutzhandschuhen Gr. 9 sind nur noch 3 vorhanden. Verbleib unbekannt, evtl. bei Ausbildung verlegt.",
    bereich: "ausruestung",
    art: "fehler",
    prioritaet: "mittel",
    einheit: "jf",
    melder: "Jugendfeuerwehrwart",
    melderId: "u7",
    status: "offen",
    erstellt: vorStunden(20),
    anhaenge: [],
    verlauf: [
      { zeit: vorStunden(20), aktion: "Meldung erstellt", autor: "Jugendfeuerwehrwart", kommentar: "" },
    ],
  },
  {
    id: "T-005",
    titel: "Ausbildungstermin 15.07. – Ersatz gesucht",
    beschreibung: "Geplanter Ausbildungsabend muss verschoben werden, Ausbilder ist verhindert. Bitte Ersatztermin oder Vertretung organisieren.",
    bereich: "personal",
    art: "sonstiges",
    prioritaet: "hoch",
    einheit: "of_elterlein",
    melder: "OWL Elterlein",
    melderId: "u4",
    status: "offen",
    erstellt: vorTagen(1),
    anhaenge: [],
    verlauf: [
      { zeit: vorTagen(1), aktion: "Meldung erstellt", autor: "OWL Elterlein", kommentar: "" },
    ],
  },
];

// ═══════════════════════════════════════════════════════════════
// UTILITIES
// ═══════════════════════════════════════════════════════════════
function zeitFormatieren(iso) {
  if (!iso) return "–";
  const diff = Math.floor((Date.now() - new Date(iso)) / 1000);
  if (diff < 60) return "gerade eben";
  if (diff < 3600) return `vor ${Math.floor(diff / 60)} Min.`;
  if (diff < 86400) return `vor ${Math.floor(diff / 3600)} Std.`;
  if (diff < 604800) return `vor ${Math.floor(diff / 86400)} Tagen`;
  return new Date(iso).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
}
function datumKurz(iso) {
  if (!iso) return "–";
  return new Date(iso).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
}

// ═══════════════════════════════════════════════════════════════
// STYLES
// ═══════════════════════════════════════════════════════════════
const S = {
  app: { fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif", maxWidth: 520, margin: "0 auto", background: "#F0F1F4", minHeight: "100vh", display: "flex", flexDirection: "column" },
  btn: { border: "none", borderRadius: 10, cursor: "pointer", fontFamily: "inherit" },
  input: { width: "100%", boxSizing: "border-box", padding: "12px 14px", borderRadius: 10, border: "1.5px solid #E0E0E0", fontSize: 15, background: "#FFF", color: "#1E2023", fontFamily: "inherit", outline: "none", marginBottom: 12 },
  label: { display: "block", fontSize: 11, fontWeight: 700, color: "#888", marginBottom: 5, letterSpacing: "0.06em", textTransform: "uppercase" },
  card: { background: "#FFF", borderRadius: 14, boxShadow: "0 1px 4px rgba(0,0,0,0.07)", overflow: "hidden" },
};

function Badge({ text, farbe, bg, size = 12 }) {
  return <span style={{ fontSize: size, fontWeight: 700, color: farbe, background: bg || farbe + "18", padding: "3px 10px", borderRadius: 99, display: "inline-flex", alignItems: "center", gap: 3 }}>{text}</span>;
}
function StatusBadge({ status }) { const s = STATUS[status]; return <Badge text={s.label} farbe={s.farbe} bg={s.bg} />; }
function PriorBadge({ p }) { const pr = PRIORITAETEN.find(x => x.id === p); return <Badge text={pr.label} farbe={pr.farbe} bg={pr.bg} />; }
function BereichIcon({ bereich }) { const b = BEREICHE.find(x => x.id === bereich); return <span style={{ fontSize: 18 }}>{b?.icon || "📋"}</span>; }

// ═══════════════════════════════════════════════════════════════
// LOGIN
// ═══════════════════════════════════════════════════════════════
function LoginScreen({ onLogin }) {
  const [gruppe, setGruppe] = useState("alle");
  const sichtbar = NUTZER_DEMO.filter(n => gruppe === "alle" || n.rolle === gruppe);

  return (
    <div style={{ ...S.app, justifyContent: "center", alignItems: "center", padding: 24 }}>
      <div style={{ textAlign: "center", marginBottom: 24 }}>
        <div style={{ fontSize: 52, marginBottom: 8 }}>🚒</div>
        <h1 style={{ margin: 0, fontSize: 21, fontWeight: 900, color: "#1E2023" }}>Gemeindefeuerwehr Elterlein</h1>
        <div style={{ color: "#888", fontSize: 13, marginTop: 4 }}>Melde- und Ticketsystem</div>
      </div>

      <div style={{ ...S.card, width: "100%", padding: 18 }}>
        <div style={{ display: "flex", gap: 6, marginBottom: 14 }}>
          {[{ id: "alle", l: "Alle" }, { id: "mitglied", l: "👤 Mitglied" }, { id: "einheitsleiter", l: "🔧 Leiter" }, { id: "gemeindewehrleiter", l: "⭐ GWL" }].map(g => (
            <button key={g.id} onClick={() => setGruppe(g.id)}
              style={{ ...S.btn, flex: 1, padding: "7px 4px", fontSize: 11, fontWeight: 700, background: gruppe === g.id ? "#1E2023" : "#F2F2F4", color: gruppe === g.id ? "#FFF" : "#888" }}>
              {g.l}
            </button>
          ))}
        </div>
        <div style={{ maxHeight: 360, overflowY: "auto" }}>
          {sichtbar.map(n => {
            const r = ROLLEN[n.rolle];
            const einheit = n.einheit ? EINHEITEN.find(e => e.id === n.einheit)?.kurz : "Gesamte Gemeinde";
            return (
              <button key={n.id} onClick={() => onLogin(n)}
                style={{ ...S.btn, width: "100%", background: "#F8F9FA", border: "1.5px solid #E8E8E8", padding: "12px 14px", marginBottom: 7, display: "flex", alignItems: "center", gap: 12, textAlign: "left" }}>
                <div style={{ width: 38, height: 38, borderRadius: 11, background: r.farbe + "18", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17, flexShrink: 0 }}>{r.icon}</div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14, color: "#1E2023" }}>{n.name}</div>
                  <div style={{ fontSize: 11, color: "#888" }}>{r.label} · {einheit}</div>
                </div>
                <div style={{ marginLeft: "auto", color: "#CCC", fontSize: 18 }}>›</div>
              </button>
            );
          })}
        </div>
        <div style={{ fontSize: 11, color: "#BBB", textAlign: "center", marginTop: 4 }}>Demo-Modus · Mit Firebase werden echte Logins verwendet</div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// DATEI-UPLOAD KOMPONENTE (Browser-seitig, Demo: Dateinamen + Größe)
// ═══════════════════════════════════════════════════════════════
function DateiUpload({ anhaenge, setAnhaenge, firebaseAktiv }) {
  const [hochladen, setHochladen] = useState(false);
  const [fehler, setFehler] = useState("");

  const handleFiles = (e) => {
    const dateien = Array.from(e.target.files || []);
    const maxBytes = 10 * 1024 * 1024; // 10 MB pro Datei, schützt vor versehentlich großen Uploads
    const zuGross = dateien.filter(f => f.size > maxBytes);
    if (zuGross.length) {
      setFehler(`Datei zu groß (max. 10 MB): ${zuGross.map(f => f.name).join(", ")}`);
    } else {
      setFehler("");
    }
    const gueltige = dateien.filter(f => f.size <= maxBytes);
    // Im Demo-Modus (ohne Firebase) nur Metadaten übernehmen; mit Firebase wird die echte Datei mitgeführt
    const neue = gueltige.map(f => ({ name: f.name, groesse: `${Math.round(f.size / 1024)} KB`, datei: f, hochgeladen: false }));
    setAnhaenge([...anhaenge, ...neue]);
    e.target.value = "";
  };
  const entfernen = (i) => setAnhaenge(anhaenge.filter((_, idx) => idx !== i));

  return (
    <div style={{ marginBottom: 16 }}>
      <label style={S.label}>Anlagen (PDF, Word)</label>
      <label style={{ ...S.btn, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, border: "2px dashed #D5D5DA", padding: "16px", background: "#FAFAFB", color: "#888", fontSize: 13, fontWeight: 600, marginBottom: anhaenge.length ? 8 : 0, cursor: "pointer" }}>
        📎 Datei auswählen (.pdf, .doc, .docx)
        <input type="file" accept={erlaubteDateitypen} multiple onChange={handleFiles} style={{ display: "none" }} />
      </label>
      {fehler && <div style={{ fontSize: 12, color: "#CC2200", marginBottom: 8 }}>⚠️ {fehler}</div>}
      {!firebaseAktiv && anhaenge.length > 0 && (
        <div style={{ fontSize: 11, color: "#E67E00", marginBottom: 8 }}>Hinweis: Demo-Modus – Dateien werden nicht dauerhaft gespeichert, nur Name/Größe übernommen.</div>
      )}
      {anhaenge.map((a, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, background: "#F5F5F7", borderRadius: 8, padding: "8px 10px", marginBottom: 6 }}>
          <span style={{ fontSize: 16 }}>{dateiIconFuer(a.name)}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: "#333", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{a.name}</div>
            <div style={{ fontSize: 10, color: "#999" }}>{a.groesse}</div>
          </div>
          <button onClick={() => entfernen(i)} style={{ ...S.btn, background: "transparent", color: "#CC2200", fontSize: 16, padding: "2px 6px" }}>✕</button>
        </div>
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// NEUES TICKET
// ═══════════════════════════════════════════════════════════════
function NeuesTicket({ nutzer, onSpeichern, onAbbrechen, firebaseAktiv }) {
  const [form, setForm] = useState({
    titel: "", beschreibung: "", bereich: "", art: "", prioritaet: "mittel",
    einheit: nutzer.einheit || "of_elterlein",
  });
  const [anhaenge, setAnhaenge] = useState([]);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const ok = form.titel.trim() && form.bereich && form.art;

  const [speichertGerade, setSpeichertGerade] = useState(false);

  const absenden = async () => {
    if (!ok || speichertGerade) return;
    setSpeichertGerade(true);
    await onSpeichern({ ...form, anhaenge });
    setSpeichertGerade(false);
  };

  return (
    <div style={{ flex: 1, overflowY: "auto", paddingBottom: 100 }}>
      <div style={{ background: "#CC2200", padding: "16px 20px" }}>
        <button onClick={onAbbrechen} style={{ ...S.btn, background: "rgba(255,255,255,0.2)", color: "#FFF", padding: "6px 14px", fontSize: 13, fontWeight: 600, marginBottom: 10 }}>← Zurück</button>
        <h2 style={{ margin: 0, color: "#FFF", fontSize: 19, fontWeight: 800 }}>Neue Meldung</h2>
        <div style={{ color: "rgba(255,255,255,0.7)", fontSize: 12, marginTop: 2 }}>
          von {nutzer.name} · {nutzer.einheit ? EINHEITEN.find(e => e.id === nutzer.einheit)?.kurz : "Gesamte Gemeinde"}
        </div>
      </div>

      <div style={{ padding: 20 }}>
        {/* Bereich */}
        <label style={S.label}>Bereich *</label>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 16 }}>
          {BEREICHE.map(b => (
            <button key={b.id} onClick={() => set("bereich", b.id)}
              style={{ ...S.btn, border: `2px solid ${form.bereich === b.id ? b.farbe : "#E0E0E0"}`, background: form.bereich === b.id ? b.hell : "#FFF", color: form.bereich === b.id ? b.farbe : "#666", fontSize: 13, fontWeight: 700, padding: "12px 8px", textAlign: "center" }}>
              <div style={{ fontSize: 20, marginBottom: 2 }}>{b.icon}</div>
              {b.label}
              {b.unterlabel && <div style={{ fontSize: 10, fontWeight: 500, opacity: 0.75 }}>{b.unterlabel}</div>}
            </button>
          ))}
        </div>

        {/* Meldungsart */}
        <label style={S.label}>Art der Meldung *</label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
          {MELDUNGSARTEN.map(a => (
            <button key={a.id} onClick={() => set("art", a.id)}
              style={{ ...S.btn, border: `2px solid ${form.art === a.id ? "#CC2200" : "#E0E0E0"}`, background: form.art === a.id ? "#FFEEEC" : "#FFF", color: form.art === a.id ? "#CC2200" : "#666", fontSize: 13, fontWeight: 600, padding: "8px 14px" }}>
              {a.icon} {a.label}
            </button>
          ))}
        </div>

        {/* Titel */}
        <label style={S.label}>Kurzbeschreibung *</label>
        <input value={form.titel} onChange={e => set("titel", e.target.value)}
          placeholder="Was ist das Problem / die Anforderung?" style={S.input} />

        {/* Beschreibung */}
        <label style={S.label}>Details</label>
        <textarea value={form.beschreibung} onChange={e => set("beschreibung", e.target.value)}
          rows={3} placeholder="Weitere Infos, Hintergrund, Dringlichkeit..."
          style={{ ...S.input, resize: "vertical", fontFamily: "inherit" }} />

        {/* Priorität */}
        <label style={S.label}>Priorität</label>
        <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
          {PRIORITAETEN.map(p => (
            <button key={p.id} onClick={() => set("prioritaet", p.id)}
              style={{ ...S.btn, flex: 1, border: `2px solid ${form.prioritaet === p.id ? p.farbe : "#E0E0E0"}`, background: form.prioritaet === p.id ? p.bg : "#FFF", color: form.prioritaet === p.id ? p.farbe : "#888", fontWeight: 700, fontSize: 13, padding: "10px 4px" }}>
              {p.label}
            </button>
          ))}
        </div>

        {/* Einheit */}
        <label style={S.label}>Einheit</label>
        <select value={form.einheit} onChange={e => set("einheit", e.target.value)}
          style={S.input} disabled={!!nutzer.einheit}>
          {EINHEITEN.map(e => <option key={e.id} value={e.id}>{e.kurz}</option>)}
        </select>

        {/* Anlagen */}
        <DateiUpload anhaenge={anhaenge} setAnhaenge={setAnhaenge} firebaseAktiv={firebaseAktiv} />
      </div>

      <div style={{ position: "fixed", bottom: 0, left: 0, right: 0, maxWidth: 520, margin: "0 auto", background: "#FFF", padding: "12px 20px 24px", borderTop: "1px solid #EEE", boxShadow: "0 -4px 20px rgba(0,0,0,0.08)" }}>
        <button onClick={absenden} disabled={!ok || speichertGerade}
          style={{ ...S.btn, width: "100%", background: ok ? "#CC2200" : "#DDD", color: "#FFF", fontWeight: 800, fontSize: 16, padding: 15, opacity: speichertGerade ? 0.7 : 1 }}>
          {speichertGerade ? "Wird gespeichert…" : "Meldung absenden →"}
        </button>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// TICKET DETAIL
// ═══════════════════════════════════════════════════════════════
function TicketDetail({ ticket, nutzer, onStatusAendern, onZurueck }) {
  const [kommentar, setKommentar] = useState("");
  const bereich = BEREICHE.find(b => b.id === ticket.bereich);
  const art = MELDUNGSARTEN.find(a => a.id === ticket.art);
  const einheit = EINHEITEN.find(e => e.id === ticket.einheit);

  // Wer darf bearbeiten: Gemeindewehrleiter immer; Einheitsleiter nur für die eigene Einheit
  const kannBearbeiten = nutzer.rolle === "gemeindewehrleiter" ||
    (nutzer.rolle === "einheitsleiter" && nutzer.einheit === ticket.einheit);

  const statusAendern = (neuerStatus) => {
    onStatusAendern(ticket.id, neuerStatus, kommentar || `Status geändert zu: ${STATUS[neuerStatus].label}`, nutzer.name);
    setKommentar("");
  };

  return (
    <div style={{ flex: 1, overflowY: "auto", paddingBottom: 40 }}>
      <div style={{ background: bereich.farbe, padding: "16px 20px" }}>
        <button onClick={onZurueck} style={{ ...S.btn, background: "rgba(255,255,255,0.2)", color: "#FFF", padding: "6px 14px", fontSize: 13, fontWeight: 600, marginBottom: 12 }}>← Zurück</button>
        <div style={{ fontSize: 11, color: "rgba(255,255,255,0.8)", fontWeight: 600, marginBottom: 4 }}>{ticket.id} · {bereich.icon} {bereich.label} · {art.icon} {art.label}</div>
        <h2 style={{ margin: "0 0 10px", color: "#FFF", fontSize: 18, fontWeight: 800, lineHeight: 1.35 }}>{ticket.titel}</h2>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <StatusBadge status={ticket.status} />
          <PriorBadge p={ticket.prioritaet} />
          <Badge text={`📍 ${einheit?.kurz}`} farbe="#FFF" bg="rgba(255,255,255,0.2)" />
        </div>
      </div>

      <div style={{ padding: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "#888", marginBottom: 16 }}>
          <span>👤 {ticket.melder}</span>
          <span>📅 {datumKurz(ticket.erstellt)}</span>
        </div>

        {ticket.beschreibung && (
          <div style={{ ...S.card, padding: 14, marginBottom: 16 }}>
            <div style={S.label}>Beschreibung</div>
            <p style={{ margin: 0, fontSize: 14, color: "#333", lineHeight: 1.65 }}>{ticket.beschreibung}</p>
          </div>
        )}

        {ticket.anhaenge?.length > 0 && (
          <div style={{ ...S.card, padding: 14, marginBottom: 16 }}>
            <div style={S.label}>Anlagen</div>
            {ticket.anhaenge.map((a, i) => {
              const inhalt = (
                <>
                  <span style={{ fontSize: 18 }}>{dateiIconFuer(a.name)}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: a.url ? "#1A6FC4" : "#333" }}>{a.name}</div>
                    <div style={{ fontSize: 11, color: "#999" }}>{a.groesse}{a.url ? " · zum Öffnen tippen" : ""}</div>
                  </div>
                </>
              );
              return a.url ? (
                <a key={i} href={a.url} target="_blank" rel="noopener noreferrer"
                  style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 0", borderTop: i > 0 ? "1px solid #F0F0F0" : "none", textDecoration: "none" }}>
                  {inhalt}
                </a>
              ) : (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 0", borderTop: i > 0 ? "1px solid #F0F0F0" : "none" }}>
                  {inhalt}
                </div>
              );
            })}
          </div>
        )}

        {kannBearbeiten && STATUS[ticket.status].naechste.length > 0 && (
          <div style={{ ...S.card, padding: 16, marginBottom: 16 }}>
            <div style={S.label}>Status ändern</div>
            <textarea value={kommentar} onChange={e => setKommentar(e.target.value)}
              rows={2} placeholder="Kommentar hinzufügen (optional)..."
              style={{ ...S.input, fontSize: 14, marginBottom: 10 }} />
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {STATUS[ticket.status].naechste.map(s => (
                <button key={s} onClick={() => statusAendern(s)}
                  style={{ ...S.btn, flex: "1 1 30%", background: STATUS[s].farbe, color: "#FFF", fontWeight: 700, padding: "11px 8px", fontSize: 13 }}>
                  {STATUS[s].label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div style={S.label}>Verlauf</div>
        <div style={{ position: "relative", paddingLeft: 22 }}>
          <div style={{ position: "absolute", left: 8, top: 6, bottom: 6, width: 2, background: "#E8E8E8", borderRadius: 2 }} />
          {[...ticket.verlauf].reverse().map((v, i) => (
            <div key={i} style={{ position: "relative", marginBottom: 16 }}>
              <div style={{ position: "absolute", left: -22, top: 5, width: 10, height: 10, borderRadius: "50%", background: i === 0 ? "#CC2200" : "#CCC", border: "2px solid #F0F1F4" }} />
              <div style={{ ...S.card, padding: "10px 14px" }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#1E2023" }}>{v.aktion}</div>
                {v.kommentar && <div style={{ fontSize: 13, color: "#555", marginTop: 4, fontStyle: "italic" }}>„{v.kommentar}"</div>}
                <div style={{ fontSize: 11, color: "#AAA", marginTop: 4 }}>{v.autor} · {zeitFormatieren(v.zeit)}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// DASHBOARD
// ═══════════════════════════════════════════════════════════════
function Dashboard({ tickets, nutzer }) {
  const sichtbareTickets = nutzer.rolle === "gemeindewehrleiter"
    ? tickets
    : tickets.filter(t => t.einheit === nutzer.einheit);

  const stats = {
    gesamt: sichtbareTickets.length,
    offen: sichtbareTickets.filter(t => t.status === "offen").length,
    inArbeit: sichtbareTickets.filter(t => t.status === "in_bearbeitung").length,
    erledigt: sichtbareTickets.filter(t => t.status === "erledigt").length,
    dringend: sichtbareTickets.filter(t => t.prioritaet === "hoch" && !["erledigt", "abgelehnt"].includes(t.status)).length,
  };

  const bereichStats = BEREICHE.map(b => ({
    ...b,
    anzahl: sichtbareTickets.filter(t => t.bereich === b.id && !["erledigt", "abgelehnt"].includes(t.status)).length,
  })).filter(b => b.anzahl > 0).sort((a, b) => b.anzahl - a.anzahl);

  const einheitStats = nutzer.rolle === "gemeindewehrleiter" ? EINHEITEN.map(e => ({
    ...e,
    offen: tickets.filter(t => t.einheit === e.id && t.status === "offen").length,
    gesamt: tickets.filter(t => t.einheit === e.id).length,
  })) : [];

  const dringendeTickets = sichtbareTickets.filter(t => t.prioritaet === "hoch" && !["erledigt", "abgelehnt"].includes(t.status)).slice(0, 3);

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "16px 16px 100px" }}>
      <div style={{ marginBottom: 16 }}>
        <div style={{ fontSize: 20, fontWeight: 800, color: "#1E2023" }}>Auswertung</div>
        <div style={{ fontSize: 13, color: "#888" }}>
          {nutzer.rolle === "gemeindewehrleiter" ? "Gesamte Gemeindefeuerwehr Elterlein" : EINHEITEN.find(e => e.id === nutzer.einheit)?.label} · {new Date().toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" })}
        </div>
      </div>

      {stats.dringend > 0 && (
        <div style={{ background: "#CC2200", borderRadius: 12, padding: "14px 16px", marginBottom: 14, display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: 28 }}>⚠️</span>
          <div>
            <div style={{ color: "#FFF", fontWeight: 800, fontSize: 16 }}>{stats.dringend} dringende Meldung{stats.dringend > 1 ? "en" : ""}</div>
            <div style={{ color: "rgba(255,255,255,0.75)", fontSize: 12 }}>Sofortige Aufmerksamkeit erforderlich</div>
          </div>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
        {[
          { label: "Gesamt", wert: stats.gesamt, farbe: "#1E2023", icon: "📋" },
          { label: "Offen", wert: stats.offen, farbe: "#CC2200", icon: "🔴" },
          { label: "In Bearbeitung", wert: stats.inArbeit, farbe: "#E67E00", icon: "🟡" },
          { label: "Erledigt", wert: stats.erledigt, farbe: "#2E7D32", icon: "✅" },
        ].map(k => (
          <div key={k.label} style={{ ...S.card, padding: "14px 16px" }}>
            <div style={{ fontSize: 11, color: "#AAA", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>{k.icon} {k.label}</div>
            <div style={{ fontSize: 32, fontWeight: 900, color: k.farbe, lineHeight: 1.2, marginTop: 4 }}>{k.wert}</div>
          </div>
        ))}
      </div>

      {bereichStats.length > 0 && (
        <div style={{ ...S.card, padding: "14px 16px", marginBottom: 14 }}>
          <div style={{ ...S.label, marginBottom: 10 }}>Offene Meldungen nach Bereich</div>
          {bereichStats.map(b => (
            <div key={b.id} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
              <span style={{ fontSize: 18, width: 24 }}>{b.icon}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: "#333", marginBottom: 3 }}>{b.label}</div>
                <div style={{ height: 6, background: "#F0F1F4", borderRadius: 99, overflow: "hidden" }}>
                  <div style={{ height: "100%", width: `${Math.min(100, (b.anzahl / Math.max(stats.gesamt, 1)) * 100 * 2)}%`, background: b.farbe, borderRadius: 99 }} />
                </div>
              </div>
              <div style={{ fontSize: 15, fontWeight: 800, color: b.farbe, width: 24, textAlign: "right" }}>{b.anzahl}</div>
            </div>
          ))}
        </div>
      )}

      {nutzer.rolle === "gemeindewehrleiter" && einheitStats.length > 0 && (
        <div style={{ ...S.card, padding: "14px 16px", marginBottom: 14 }}>
          <div style={{ ...S.label, marginBottom: 10 }}>Übersicht nach Einheit</div>
          {einheitStats.map(e => (
            <div key={e.id} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
              <div style={{ fontWeight: 700, color: "#1E2023", fontSize: 12, width: 118, flexShrink: 0 }}>{e.kurz}</div>
              <div style={{ flex: 1, height: 8, background: "#F0F1F4", borderRadius: 99, overflow: "hidden" }}>
                <div style={{ height: "100%", width: e.gesamt > 0 ? `${(e.offen / e.gesamt) * 100}%` : "0%", background: e.offen > 0 ? "#CC2200" : "#2E7D32", borderRadius: 99 }} />
              </div>
              <div style={{ fontSize: 11, color: "#888", width: 56, textAlign: "right", flexShrink: 0 }}>{e.offen} / {e.gesamt}</div>
            </div>
          ))}
        </div>
      )}

      {dringendeTickets.length > 0 && (
        <div>
          <div style={S.label}>Dringende Meldungen</div>
          {dringendeTickets.map(t => {
            const bereich = BEREICHE.find(b => b.id === t.bereich);
            const einheit = EINHEITEN.find(e => e.id === t.einheit);
            return (
              <div key={t.id} style={{ ...S.card, marginBottom: 8, borderLeft: `4px solid ${bereich.farbe}`, padding: "12px 14px" }}>
                <div style={{ fontSize: 11, color: "#AAA", marginBottom: 2 }}>{t.id} · {einheit?.kurz}</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: "#1E2023" }}>{t.titel}</div>
                <div style={{ fontSize: 12, color: "#888", marginTop: 4 }}>{zeitFormatieren(t.erstellt)} · {t.melder}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// TICKET-LISTE
// ═══════════════════════════════════════════════════════════════
function TicketListe({ tickets, nutzer, onOpen }) {
  const [filterStatus, setFilterStatus] = useState("alle");
  const [filterEinheit, setFilterEinheit] = useState("alle");
  const [suche, setSuche] = useState("");

  const sichtbar = tickets.filter(t => {
    if (nutzer.rolle === "mitglied" && t.melderId !== nutzer.id) return false;
    if (nutzer.rolle === "einheitsleiter" && t.einheit !== nutzer.einheit) return false;
    if (filterStatus !== "alle" && t.status !== filterStatus) return false;
    if (filterEinheit !== "alle" && t.einheit !== filterEinheit) return false;
    if (suche && !t.titel.toLowerCase().includes(suche.toLowerCase())) return false;
    return true;
  });

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
      <div style={{ padding: "10px 16px", background: "#FFF", borderBottom: "1px solid #EEE" }}>
        <input value={suche} onChange={e => setSuche(e.target.value)}
          placeholder="🔍 Meldungen durchsuchen..."
          style={{ ...S.input, marginBottom: 0, background: "#F5F5F7" }} />
      </div>

      <div style={{ background: "#1E2023", padding: "8px 14px", overflowX: "auto", flexShrink: 0 }}>
        <div style={{ display: "flex", gap: 6, minWidth: "max-content" }}>
          {[{ id: "alle", label: "Alle" }, ...Object.entries(STATUS).map(([id, v]) => ({ id, label: v.label }))].map(f => (
            <button key={f.id} onClick={() => setFilterStatus(f.id)}
              style={{ ...S.btn, padding: "6px 12px", fontSize: 12, fontWeight: 600, background: filterStatus === f.id ? "#FFF" : "rgba(255,255,255,0.1)", color: filterStatus === f.id ? "#1E2023" : "rgba(255,255,255,0.7)", border: "none" }}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {nutzer.rolle === "gemeindewehrleiter" && (
        <div style={{ background: "#2A2D32", padding: "6px 14px", overflowX: "auto", flexShrink: 0 }}>
          <div style={{ display: "flex", gap: 6, minWidth: "max-content" }}>
            <button onClick={() => setFilterEinheit("alle")}
              style={{ ...S.btn, padding: "5px 10px", fontSize: 11, fontWeight: 600, background: filterEinheit === "alle" ? "#CC2200" : "rgba(255,255,255,0.08)", color: "#FFF", border: "none" }}>
              Alle
            </button>
            {EINHEITEN.map(e => (
              <button key={e.id} onClick={() => setFilterEinheit(e.id)}
                style={{ ...S.btn, padding: "5px 10px", fontSize: 11, fontWeight: 600, background: filterEinheit === e.id ? "#CC2200" : "rgba(255,255,255,0.08)", color: "#FFF", border: "none" }}>
                {e.kurz}
              </button>
            ))}
          </div>
        </div>
      )}

      <div style={{ flex: 1, overflowY: "auto", padding: "12px 16px 100px" }}>
        {sichtbar.length === 0 ? (
          <div style={{ textAlign: "center", padding: "60px 20px", color: "#BBB" }}>
            <div style={{ fontSize: 40, marginBottom: 10 }}>📋</div>
            <div style={{ fontWeight: 600, fontSize: 15 }}>Keine Meldungen gefunden</div>
          </div>
        ) : sichtbar.map(t => {
          const bereich = BEREICHE.find(b => b.id === t.bereich);
          const art = MELDUNGSARTEN.find(a => a.id === t.art);
          const einheit = EINHEITEN.find(e => e.id === t.einheit);
          return (
            <div key={t.id} onClick={() => onOpen(t)}
              style={{ ...S.card, marginBottom: 10, borderLeft: `4px solid ${bereich.farbe}`, cursor: "pointer" }}>
              <div style={{ padding: "12px 14px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
                  <div style={{ fontSize: 11, color: "#AAA", fontWeight: 600 }}>{t.id} · {art?.icon} {art?.label}</div>
                  <PriorBadge p={t.prioritaet} />
                </div>
                <div style={{ display: "flex", alignItems: "flex-start", gap: 8, marginBottom: 8 }}>
                  <BereichIcon bereich={t.bereich} />
                  <div style={{ fontSize: 15, fontWeight: 700, color: "#1E2023", lineHeight: 1.3 }}>{t.titel}</div>
                  {t.anhaenge?.length > 0 && <span style={{ fontSize: 13, color: "#999", flexShrink: 0 }}>📎{t.anhaenge.length}</span>}
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
                  <StatusBadge status={t.status} />
                  <div style={{ fontSize: 11, color: "#AAA" }}>📍 {einheit?.kurz} · {zeitFormatieren(t.erstellt)}</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// HAUPTAPP
// ═══════════════════════════════════════════════════════════════
export default function App() {
  const [nutzer, setNutzer] = useState(null);
  const [tickets, setTickets] = useState(DEMO_TICKETS);
  const [tab, setTab] = useState("liste");
  const [offenTicket, setOffenTicket] = useState(null);
  const [zaehler, setZaehler] = useState(6);
  const [firebaseAktiv, setFirebaseAktiv] = useState(false);

  useEffect(() => {
    initFirebase().then(ok => {
      if (ok) {
        setFirebaseAktiv(true);
        const { ref, onValue } = window._fb;
        onValue(ref(db, "tickets"), snap => {
          if (snap.exists()) setTickets(Object.values(snap.val()));
        });
      }
    });
  }, []);

  const ticketSpeichern = async (form) => {
    const nr = `T-${String(zaehler).padStart(3, "0")}`;
    setZaehler(z => z + 1);

    let anhaenge = form.anhaenge || [];
    // Echte Dateien zu Firebase Storage hochladen (nur wenn Firebase aktiv ist)
    if (firebaseAktiv && anhaenge.some(a => a.datei)) {
      anhaenge = await Promise.all(anhaenge.map(async (a) => {
        if (!a.datei) return a; // bereits hochgeladen / kein File-Objekt
        const ergebnis = await dateiHochladen(a.datei, nr);
        return ergebnis;
      }));
    } else {
      // Demo-Modus: nur Metadaten behalten, File-Objekt nicht serialisierbar
      anhaenge = anhaenge.map(({ name, groesse }) => ({ name, groesse }));
    }

    const neu = {
      id: nr, ...form, anhaenge, status: "offen",
      melder: nutzer.name, melderId: nutzer.id,
      erstellt: new Date().toISOString(),
      verlauf: [{ zeit: new Date().toISOString(), aktion: "Meldung erstellt", autor: nutzer.name, kommentar: "" }],
    };
    if (firebaseAktiv) {
      const { ref, set } = window._fb;
      await set(ref(db, `tickets/${nr}`), neu);
    } else {
      setTickets(t => [neu, ...t]);
    }
    setTab("liste");
  };

  const statusAendern = async (id, neuerStatus, kommentar, autor) => {
    const eintrag = { zeit: new Date().toISOString(), aktion: `Status → ${STATUS[neuerStatus].label}`, autor, kommentar };
    const updated = tickets.map(t => t.id !== id ? t : { ...t, status: neuerStatus, verlauf: [...t.verlauf, eintrag] });
    if (firebaseAktiv) {
      const { ref, set } = window._fb;
      const t = updated.find(x => x.id === id);
      await set(ref(db, `tickets/${id}`), t);
    } else {
      setTickets(updated);
      if (offenTicket?.id === id) setOffenTicket(updated.find(t => t.id === id));
    }
  };

  if (!nutzer) return <LoginScreen onLogin={setNutzer} />;

  const r = ROLLEN[nutzer.rolle];

  if (offenTicket) {
    const aktuell = tickets.find(t => t.id === offenTicket.id) || offenTicket;
    return (
      <div style={S.app}>
        <TicketDetail ticket={aktuell} nutzer={nutzer} onStatusAendern={statusAendern} onZurueck={() => setOffenTicket(null)} />
      </div>
    );
  }

  if (tab === "neu") {
    return (
      <div style={S.app}>
        <NeuesTicket nutzer={nutzer} onSpeichern={ticketSpeichern} onAbbrechen={() => setTab("liste")} firebaseAktiv={firebaseAktiv} />
      </div>
    );
  }

  const kannDashboard = nutzer.rolle !== "mitglied";
  const offeneAnzahl = tickets.filter(t => {
    if (t.status !== "offen") return false;
    if (nutzer.rolle === "gemeindewehrleiter") return true;
    if (nutzer.rolle === "einheitsleiter") return t.einheit === nutzer.einheit;
    return t.melderId === nutzer.id;
  }).length;

  return (
    <div style={S.app}>
      <div style={{ background: "#CC2200", padding: "14px 16px 12px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 26 }}>🚒</span>
            <div>
              <div style={{ color: "#FFF", fontWeight: 800, fontSize: 14 }}>Gemeindefeuerwehr Elterlein</div>
              <div style={{ color: "rgba(255,255,255,0.7)", fontSize: 11 }}>{r.icon} {nutzer.name}</div>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {offeneAnzahl > 0 && <div style={{ background: "#FFD700", color: "#7A3A00", borderRadius: 99, padding: "3px 10px", fontSize: 12, fontWeight: 800 }}>{offeneAnzahl} offen</div>}
            <button onClick={() => setNutzer(null)} style={{ ...S.btn, background: "rgba(255,255,255,0.15)", color: "#FFF", padding: "6px 10px", fontSize: 12 }}>↩</button>
          </div>
        </div>
      </div>

      <div style={{ background: "#1E2023", display: "flex" }}>
        {[
          { id: "liste", label: "📋 Meldungen" },
          ...(kannDashboard ? [{ id: "dashboard", label: "📊 Auswertung" }] : []),
        ].map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            style={{ ...S.btn, flex: 1, padding: "11px 8px", fontSize: 13, fontWeight: 700, background: "transparent", color: tab === t.id ? "#FFF" : "rgba(255,255,255,0.45)", borderBottom: tab === t.id ? "2px solid #CC2200" : "2px solid transparent", borderRadius: 0 }}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === "liste" && <TicketListe tickets={tickets} nutzer={nutzer} onOpen={t => setOffenTicket(t)} />}
      {tab === "dashboard" && kannDashboard && <Dashboard tickets={tickets} nutzer={nutzer} />}

      <div style={{ position: "fixed", bottom: 0, left: 0, right: 0, maxWidth: 520, margin: "0 auto", background: "rgba(255,255,255,0.97)", backdropFilter: "blur(8px)", padding: "10px 16px 20px", borderTop: "1px solid #EEE" }}>
        {!firebaseAktiv && (
          <div style={{ fontSize: 11, color: "#AAA", textAlign: "center", marginBottom: 6 }}>
            Demo-Modus · Daten werden nicht dauerhaft gespeichert
          </div>
        )}
        <button onClick={() => setTab("neu")}
          style={{ ...S.btn, width: "100%", background: "#CC2200", color: "#FFF", fontWeight: 800, fontSize: 16, padding: 14 }}>
          + Neue Meldung erstellen
        </button>
      </div>
    </div>
  );
}
