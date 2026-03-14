import { useState, useRef, useCallback } from 'react';
import { MapContainer, TileLayer, useMapEvents, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import { useAuth } from '../context/AuthContext';
import 'leaflet/dist/leaflet.css';
import '../css/global.css';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'kn', label: 'Kannada' },
  { value: 'hi', label: 'Hindi' },
  { value: 'ta', label: 'Tamil' },
  { value: 'te', label: 'Telugu' },
];
const SLA_OPTIONS = [7, 15, 30];

function MapClick({ onSelect }) {
  useMapEvents({
    click(e) {
      onSelect(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

export default function RegisterComplaint() {
  const { API, getHeaders, user } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [language, setLanguage] = useState('en');
  const [sla_days, setSlaDays] = useState(15);
  const [reporter_email, setReporterEmail] = useState(user?.email || '');
  const [lat, setLat] = useState(null);
  const [lng, setLng] = useState(null);
  const [locationSelected, setLocationSelected] = useState(false);
  const [files, setFiles] = useState([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState(null);
  const fileInputRef = useRef(null);

  const handleLocationSelect = useCallback((latitude, longitude) => {
    setLat(latitude);
    setLng(longitude);
    setLocationSelected(true);
  }, []);

  const analyzeDescription = useCallback(async () => {
    if (!description.trim()) {
      setResult({ valid: false, error: 'Enter a description first.' });
      return;
    }
    setAnalyzing(true);
    setResult(null);
    try {
      const res = await fetch(`${API}/api/complaints/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: description.trim() }),
      });
      const data = await res.json();
      setResult(data);
    } catch (_) {
      setResult({ valid: false, error: 'Analysis failed.' });
    } finally {
      setAnalyzing(false);
    }
  }, [description, API]);

  const handleFileChange = (e) => {
    const list = Array.from(e.target.files || []).filter((f) => {
      const ext = (f.name || '').split('.').pop().toLowerCase();
      return ['png', 'jpg', 'jpeg'].includes(ext);
    });
    setFiles(list);
  };

  const speak = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      setSubmitError('Speech recognition is not supported in this browser.');
      return;
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SpeechRecognition();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = language === 'en' ? 'en-IN' : language;
    rec.onresult = (e) => {
      const text = (e.results[0] && e.results[0][0]) ? e.results[0][0].transcript : '';
      setDescription((prev) => (prev ? prev + ' ' + text : text));
    };
    rec.onerror = () => setSubmitError('Speech recognition failed.');
    rec.start();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    setSubmitSuccess(null);
    if (!title.trim()) {
      setSubmitError('Complaint title is required.');
      return;
    }
    if (!description.trim()) {
      setSubmitError('Complaint description is required.');
      return;
    }
    const formData = new FormData();
    formData.set('title', title.trim());
    formData.set('description', description.trim());
    formData.set('language', language);
    formData.set('sla_days', String(sla_days));
    if (reporter_email) formData.set('reporter_email', reporter_email);
    if (lat != null && lng != null) {
      formData.set('latitude', String(lat));
      formData.set('longitude', String(lng));
    }
    files.forEach((f, i) => formData.append('image' + i, f));
    try {
      const res = await fetch(`${API}/api/complaints/register`, {
        method: 'POST',
        headers: getHeaders(),
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSubmitError(data.error || 'Registration failed.');
        return;
      }
      setSubmitSuccess({
        complaint_id: data.complaint_id,
        category: data.category,
        confidence: data.confidence,
        sla_deadline: data.sla_deadline,
      });
    } catch (_) {
      setSubmitError('Request failed.');
    }
  };

  return (
    <main className="app-main">
      <h2 className="section-title">Register Complaint</h2>
      {submitSuccess && (
        <div className="panel" style={{ background: '#e8f5e9', borderColor: '#2e7d32' }}>
          <p style={{ margin: 0, fontWeight: 600 }}>Complaint registered.</p>
          <p style={{ margin: '0.5rem 0 0 0' }}>
            Complaint ID: <strong>{submitSuccess.complaint_id}</strong><br />
            Detected Category: <strong>{submitSuccess.category}</strong><br />
            Confidence: <strong>{submitSuccess.confidence != null ? (submitSuccess.confidence * 100).toFixed(1) + '%' : '—'}</strong><br />
            SLA Deadline: <strong>{submitSuccess.sla_deadline ? new Date(submitSuccess.sla_deadline).toLocaleDateString() : '—'}</strong>
          </p>
        </div>
      )}
      <form onSubmit={handleSubmit}>
        <div className="form-grid">
          <div>
            <div className="panel">
              <div className="form-group">
                <label>Complaint Title</label>
                <input value={title} onChange={(e) => setTitle(e.target.value)} required />
              </div>
              <div className="form-group">
                <label>Complaint Description</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the issue in detail."
                  required
                />
                <button type="button" className="btn btn-secondary" onClick={speak} style={{ marginTop: '0.5rem' }}>
                  Voice input (speech-to-text)
                </button>
              </div>
              <div className="form-group">
                <label>Language</label>
                <select value={language} onChange={(e) => setLanguage(e.target.value)}>
                  {LANGUAGES.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Map – click to set location</label>
                <div style={{ height: 280, border: '1px solid #ccc', borderRadius: 4, overflow: 'hidden' }}>
                  <MapContainer
                    center={[12.9716, 77.5946]}
                    zoom={12}
                    style={{ height: '100%', width: '100%' }}
                    scrollWheelZoom
                  >
                    <TileLayer
                      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    <MapClick onSelect={handleLocationSelect} />
                    {lat != null && lng != null && (
                      <Marker position={[lat, lng]}>
                        <Popup>Location selected</Popup>
                      </Marker>
                    )}
                  </MapContainer>
                </div>
                <p style={{ margin: '0.35rem 0 0', fontSize: '0.9rem' }}>
                  {locationSelected ? 'Location selected' : 'Click on the map to select location.'}
                </p>
              </div>
              <div className="form-group">
                <label>Image upload (PNG / JPG)</label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".png,.jpg,.jpeg"
                  multiple
                  onChange={handleFileChange}
                />
                {files.length > 0 && <span style={{ fontSize: '0.85rem' }}> {files.length} file(s) selected.</span>}
              </div>
              <div className="form-group">
                <label>SLA (days)</label>
                <select value={sla_days} onChange={(e) => setSlaDays(Number(e.target.value))}>
                  {SLA_OPTIONS.map((d) => (
                    <option key={d} value={d}>{d} days</option>
                  ))}
                </select>
              </div>
              {!user && (
                <div className="form-group">
                  <label>Your email (for notifications)</label>
                  <input
                    type="email"
                    value={reporter_email}
                    onChange={(e) => setReporterEmail(e.target.value)}
                  />
                </div>
              )}
              {submitError && <p style={{ color: '#c62828' }}>{submitError}</p>}
              <button type="submit" className="btn btn-primary">Submit complaint</button>
            </div>
          </div>
          <div>
            <div className="panel">
              <h2>AI Analysis</h2>
              <p style={{ fontSize: '0.9rem', color: '#666', marginBottom: '0.75rem' }}>
                Analysis is based on complaint text only. Images are stored as evidence.
              </p>
              <button type="button" className="btn btn-secondary" onClick={analyzeDescription} disabled={analyzing}>
                {analyzing ? 'Analyzing…' : 'Analyze description'}
              </button>
              {result && (
                <div style={{ marginTop: '1rem' }}>
                  {result.valid ? (
                    <p style={{ margin: 0 }}>
                      Predicted category: <strong>{result.category}</strong><br />
                      Confidence: <strong>{result.confidence != null ? (result.confidence * 100).toFixed(1) + '%' : '—'}</strong>
                    </p>
                  ) : (
                    <p style={{ margin: 0, color: '#c62828' }}>{result.error || 'Invalid or too short.'}</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </form>
    </main>
  );
}
