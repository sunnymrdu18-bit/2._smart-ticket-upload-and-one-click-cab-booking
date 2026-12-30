import { useRef, useState } from "react";
import {
  Activity, ArrowRight, BusFront, CalendarDays, CheckCircle2, Clock3,
  FileImage, FileText, LocateFixed, MapPin, Navigation, ScanLine,
  ShieldCheck, Sparkles, Ticket, UploadCloud, UserRound, X, Zap
} from "lucide-react";
import { scanTicket, extractTicketFields } from "./ocr";

const emptyFields = { passenger: "", pnr: "", destination: "", date: "", time: "" };

export default function App() {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [fields, setFields] = useState(emptyFields);
  const [raw, setRaw] = useState("");
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const [stations, setStations] = useState([]);
  const [searching, setSearching] = useState(false);
  const [coords, setCoords] = useState(null);
  const [selected, setSelected] = useState(null);

  function chooseFile(next) {
    if (!next) return;
    if (!["application/pdf", "image/png", "image/jpeg", "image/webp"].includes(next.type)) {
      setError("Supported formats: PDF, PNG, JPG and WEBP."); return;
    }
    if (next.size > 10 * 1024 * 1024) { setError("File size must be 10 MB or less."); return; }
    setError(""); setFile(next); setFields(emptyFields); setRaw(""); setStations([]); setSelected(null); setStatus("ready");
  }

  async function runScan() {
    if (!file) return;
    setStatus("scanning"); setError(""); setProgress(0);
    try {
      const text = await scanTicket(file, setProgress);
      setRaw(text);
      setFields(extractTicketFields(text));
      setStatus("done");
    } catch (e) {
      setError(e.message || "OCR could not read this ticket."); setStatus("ready");
    }
  }

  async function findStations() {
    if (!fields.destination.trim()) { setError("Enter the destination before searching."); return; }
    setSearching(true); setError(""); setStations([]); setSelected(null);
    try {
      const response = await fetch("/api/stations/nearby", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ destination: fields.destination.trim() })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Station search failed.");
      setStations(data.stations || []);
      if (!data.stations?.length) setError("No nearby bus stations were found. Try adding the city or a more specific destination.");
    } catch (e) { setError(e.message || "Could not find stations. Please try again."); }
    finally { setSearching(false); }
  }

  function getLocation() {
    if (!navigator.geolocation) { setError("Geolocation is not supported by this browser."); return; }
    navigator.geolocation.getCurrentPosition(
      p => setCoords({ lat: p.coords.latitude, lon: p.coords.longitude }),
      () => setError("Location permission was not granted. You can still open a map manually."),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function bookCab(station) {
    const destination = `${station.lat},${station.lon}`;
    const pickup = coords ? `${coords.lat},${coords.lon}` : "my_location";
    const uber = `https://m.uber.com/ul/?action=setPickup&pickup=${encodeURIComponent(pickup)}&drop[latitude]=${station.lat}&drop[longitude]=${station.lon}&drop[nickname]=${encodeURIComponent(station.name)}`;
    window.open(uber, "_blank", "noopener,noreferrer");
  }

  const canSearch = status === "done" && fields.destination.trim();

  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="#"><span className="brand-icon"><Navigation size={20}/></span><span>smart<span className="brand-accent">route</span><small>AI TRAVEL ASSISTANT</small></span></a>
      <div className="top-actions"><span className="secure"><ShieldCheck size={15}/> Private on-device OCR</span><span className="avatar">SR</span></div>
    </header>

    <main>
      <section className="hero">
        <div className="eyebrow"><Sparkles size={14}/> YOUR JOURNEY, SIMPLIFIED</div>
        <h1>From ticket to <span>takeoff.</span></h1>
        <p>Scan your travel ticket. Discover the nearest station. Get moving with a smarter cab handoff.</p>
        <div className="hero-pills"><span><ScanLine size={15}/> AI ticket scanning</span><span><MapPin size={15}/> Nearby stations</span><span><Zap size={15}/> Quick cab handoff</span></div>
      </section>

      <div className="steps">
        <div className="step active"><span>01</span><b>Upload ticket</b></div><div className="step-line"/>
        <div className={`step ${status === "done" ? "active" : ""}`}><span>02</span><b>Review details</b></div><div className="step-line"/>
        <div className={`step ${stations.length ? "active" : ""}`}><span>03</span><b>Find & go</b></div>
      </div>

      <div className="workspace">
        <section className="panel upload-panel">
          <div className="panel-heading"><div><div className="section-kicker">STEP 01</div><h2>Upload your ticket</h2><p>Start with your bus or train ticket.</p></div><div className="heading-icon"><Ticket/></div></div>
          <div className={`dropzone ${file ? "has-file" : ""}`} onClick={() => inputRef.current?.click()} onDragOver={e => e.preventDefault()} onDrop={e => {e.preventDefault(); chooseFile(e.dataTransfer.files?.[0]);}}>
            <input ref={inputRef} type="file" hidden accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp" onChange={e => chooseFile(e.target.files?.[0])}/>
            <div className="upload-icon">{file?.type === "application/pdf" ? <FileText/> : <UploadCloud/>}</div>
            {file ? <><b>{file.name}</b><span>{(file.size / 1024 / 1024).toFixed(2)} MB · Ready to scan</span></> : <><b>Drop your ticket here</b><span>or <strong>browse files</strong> from your device</span></>}
            <div className="file-types"><span>PDF</span><span>JPG</span><span>PNG</span><span>MAX 10 MB</span></div>
          </div>
          {status === "scanning" && <div className="progress-wrap"><div className="progress-label"><span>Reading ticket with OCR…</span><b>{progress}%</b></div><div className="progress"><i style={{width: `${progress}%`}}/></div></div>}
          <button className="primary full" disabled={!file || status === "scanning"} onClick={runScan}><ScanLine size={17}/>{status === "scanning" ? "Scanning ticket…" : "Scan ticket with AI"}<ArrowRight size={17}/></button>
          <div className="privacy-note"><ShieldCheck size={15}/> Your ticket is processed in this browser. The file is not uploaded to our server.</div>
          <div className="feature-mini"><div><ScanLine/><span><b>Smart OCR</b><small>Extracts ticket text</small></span></div><div><ShieldCheck/><span><b>Privacy first</b><small>Local file processing</small></span></div></div>
        </section>

        <section className="panel details-panel">
          <div className="panel-heading"><div><div className="section-kicker">STEP 02</div><h2>Travel details</h2><p>Review and correct the information.</p></div><div className="heading-icon"><FileText/></div></div>
          {status !== "done" ? <div className="empty-state"><div className="empty-illustration"><Ticket size={34}/><Sparkles size={18}/></div><b>Your ticket details will appear here</b><p>Upload a ticket and run the AI scan to extract passenger and journey information.</p><div className="empty-tags"><span>Passenger</span><span>Destination</span><span>Date & time</span></div></div> :
          <div className="fields">
            <label><span><UserRound size={14}/> Passenger name</span><input value={fields.passenger} onChange={e=>setFields({...fields,passenger:e.target.value})} placeholder="Passenger name"/></label>
            <label><span><Ticket size={14}/> PNR / Ticket number</span><input value={fields.pnr} onChange={e=>setFields({...fields,pnr:e.target.value})} placeholder="Ticket reference"/></label>
            <label className="wide"><span><MapPin size={14}/> Destination <em>Required</em></span><input value={fields.destination} onChange={e=>setFields({...fields,destination:e.target.value})} placeholder="e.g. Secunderabad, Hyderabad"/></label>
            <label><span><CalendarDays size={14}/> Departure date</span><input value={fields.date} onChange={e=>setFields({...fields,date:e.target.value})} placeholder="DD/MM/YYYY"/></label>
            <label><span><Clock3 size={14}/> Departure time</span><input value={fields.time} onChange={e=>setFields({...fields,time:e.target.value})} placeholder="HH:MM AM/PM"/></label>
            <div className="ocr-confirm"><CheckCircle2 size={16}/> OCR complete. Please verify details against your original ticket.</div>
            <button className="primary full wide" disabled={!canSearch || searching} onClick={findStations}><LocateFixed size={17}/>{searching ? "Finding nearby stations…" : "Find nearest bus stations"}<ArrowRight size={17}/></button>
          </div>}
        </section>
      </div>

      {stations.length > 0 && <section className="panel results-panel">
        <div className="panel-heading"><div><div className="section-kicker">STEP 03</div><h2>Nearby bus stations</h2><p>Stations found around {fields.destination}. Select one to continue.</p></div><div className="heading-icon"><BusFront/></div></div>
        <div className="location-row"><span><MapPin size={15}/> Destination search results</span><button className="text-button" onClick={getLocation}><LocateFixed size={15}/> Use my current location for pickup</button></div>
        <div className="station-list">{stations.map((s,i)=><div className={`station ${selected?.id===s.id?"selected":""}`} key={s.id} onClick={()=>setSelected(s)}><div className="station-symbol"><BusFront/></div><div className="station-info"><b>{s.name}</b><span>{s.type || "Bus station"} · OpenStreetMap</span></div><div className="station-distance">{s.distanceKm} km</div><button className="outline small" onClick={e=>{e.stopPropagation();setSelected(s);}}>Select</button></div>)}</div>
        {selected && <div className="cab-card"><div className="cab-copy"><div className="section-kicker">YOUR NEXT MOVE</div><h3>Ready to get there?</h3><p>Open a cab provider with your current location as pickup and the selected station as drop-off. Review the trip and fare in the provider app.</p><div className="route-preview"><span><i className="dot green"/>Your pickup</span><ArrowRight size={15}/><span><i className="dot blue"/>{selected.name}</span></div></div><button className="cab-button" onClick={()=>bookCab(selected)}><Navigation size={17}/> Continue to Uber <ArrowRight size={16}/></button></div>}
        <p className="data-note">Station results are sourced from OpenStreetMap community data and may be incomplete. Verify the station before travelling.</p>
      </section>}

      {error && <div className="error-banner"><X size={17}/>{error}<button onClick={()=>setError("")}>Dismiss</button></div>}
      <section className="trust-strip"><div><ShieldCheck/><span><b>Privacy-aware by design</b><small>Ticket OCR runs locally in your browser.</small></span></div><div><Activity/><span><b>Human-verified details</b><small>You can edit every extracted field.</small></span></div><div><Navigation/><span><b>Booking handoff</b><small>Final booking happens with the cab provider.</small></span></div></section>
    </main>
    <footer><span>© 2026 SmartRoute AI</span><span>Built for smarter, simpler journeys.</span></footer>
  </div>;
}