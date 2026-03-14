import { useRef, useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import LocationMapPicker from '../components/LocationMapPicker.jsx'
import VoiceInput, { useVoiceInput } from '../components/VoiceInput.jsx'
import { AREAS } from '../constants/areas.js'

const API_BASE = '/api'
const CATEGORIES = ['Sanitation', 'Roads', 'Infrastructure', 'Streetlight', 'Normal', 'Other']
const LOCATION_MODES = [
  { id: 'gps', label: 'Use GPS / current location', desc: 'Get coordinates from your device' },
  { id: 'map', label: 'Pick location on map', desc: 'Click on the map to set the spot' },
  { id: 'manual', label: 'Enter address manually', desc: 'Area, landmark, pincode, district, exact details' },
]

export default function Report() {
  const { fetchWithCreds } = useAuth()
  const nav = useNavigate()

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('')
  const [locationMode, setLocationMode] = useState('manual')

  const [location, setLocation] = useState('')
  const [latitude, setLatitude] = useState(null)
  const [longitude, setLongitude] = useState(null)
  const [locationLoading, setLocationLoading] = useState(false)

  const [area, setArea] = useState('') // Required: one of AREAS
  const [locationArea, setLocationArea] = useState('')
  const [locationLandmark, setLocationLandmark] = useState('')
  const [locationPincode, setLocationPincode] = useState('')
  const [locationDistrict, setLocationDistrict] = useState('')
  const [locationExactDetails, setLocationExactDetails] = useState('')

  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [similarIssues, setSimilarIssues] = useState([])
  const fileRef = useRef(null)

  const voice = useVoiceInput('en-IN')
  const handleVoiceTitle = () => {
    voice.startListening({
      onResult: (text, append) => setTitle((prev) => (append ? prev + ' ' + text : text)),
      append: false,
    })
  }
  const handleVoiceDescription = () => {
    voice.startListening({
      onResult: (text, append) => setDescription((prev) => (append ? (prev ? prev + ' ' + text : text) : text)),
      append: true,
    })
  }

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.')
      return
    }
    setLocationLoading(true)
    setError('')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude
        const lng = pos.coords.longitude
        setLatitude(lat)
        setLongitude(lng)
        setLocation((prev) => prev.trim() || `GPS: ${lat.toFixed(5)}, ${lng.toFixed(5)}`)
        setLocationLoading(false)
      },
      () => {
        setError('Could not get your location. Check permissions or enter address manually.')
        setLocationLoading(false)
      },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  const onFileChange = (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    setFile(f)
    const url = URL.createObjectURL(f)
    setPreview((p) => {
      if (p) URL.revokeObjectURL(p)
      return url
    })
  }

  useEffect(() => {
    if (!title.trim() && !area.trim()) {
      setSimilarIssues([])
      return
    }
    const t = setTimeout(async () => {
      try {
        const params = new URLSearchParams()
        if (title.trim()) params.set('title', title.trim().substring(0, 80))
        if (area.trim()) params.set('locationArea', area.trim())
        const res = await fetchWithCreds(`${API_BASE}/issues/duplicate-check?${params}`)
        const data = await res.json()
        if (res.ok && data.similar?.length) setSimilarIssues(data.similar)
        else setSimilarIssues([])
      } catch {
        setSimilarIssues([])
      }
    }, 500)
    return () => clearTimeout(t)
  }, [title, area])

  const buildLocationString = () => {
    const parts = []
    if (area?.trim()) parts.push(area.trim())
    if (locationLandmark?.trim()) parts.push(locationLandmark.trim())
    if (locationDistrict?.trim()) parts.push(locationDistrict.trim())
    if (locationPincode?.trim()) parts.push(`Pincode: ${locationPincode.trim()}`)
    if (locationExactDetails?.trim()) parts.push(`Exact: ${locationExactDetails.trim()}`)
    return parts.join(', ')
  }

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    if (!title.trim() || !description.trim()) {
      setError('Title and description are required.')
      return
    }

    let finalLocation = location.trim()
    if (!area.trim()) {
      setError('Please select an area.')
      return
    }
    if (locationMode === 'manual') {
      const built = buildLocationString()
      if (built) finalLocation = built
    }
    if (!finalLocation && !latitude && locationMode !== 'manual') {
      setError('Please set a location (GPS, map, or fill manual fields).')
      return
    }
    if (locationMode === 'manual' && !finalLocation) {
      setError('Please fill at least one location field (area, landmark, pincode, district, or exact details).')
      return
    }

    setLoading(true)
    try {
      const form = new FormData()
      form.append('title', title.trim())
      form.append('description', description.trim())
      if (category) form.append('category', category)
      form.append('location', finalLocation)
      form.append('locationArea', area.trim())

      if (locationMode === 'manual') {
        if (locationLandmark.trim()) form.append('locationLandmark', locationLandmark.trim())
        if (locationPincode.trim()) form.append('locationPincode', locationPincode.trim())
        if (locationDistrict.trim()) form.append('locationDistrict', locationDistrict.trim())
        if (locationExactDetails.trim()) form.append('locationExactDetails', locationExactDetails.trim())
      }

      if (latitude != null) form.append('latitude', String(latitude))
      if (longitude != null) form.append('longitude', String(longitude))
      if (file) form.append('image', file)

      const res = await fetchWithCreds(`${API_BASE}/issues`, { method: 'POST', body: form })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to submit report')

      setSuccess('Report submitted successfully.')
      setTitle('')
      setDescription('')
      setCategory('')
      setLocation('')
      setLatitude(null)
      setLongitude(null)
      setArea('')
      setLocationArea('')
      setLocationLandmark('')
      setLocationPincode('')
      setLocationDistrict('')
      setLocationExactDetails('')
      setFile(null)
      setPreview((p) => {
        if (p) URL.revokeObjectURL(p)
        return null
      })
      if (fileRef.current) fileRef.current.value = ''

      setTimeout(() => nav('/my-complaints'), 600)
    } catch (err) {
      setError(err.message || 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  const inputCls = 'w-full rounded-lg border border-slate-300 bg-white dark:bg-slate-700 dark:border-slate-600 dark:text-slate-100 px-3 py-2 text-slate-900 placeholder-slate-400 dark:placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20'

  return (
    <div className="rounded-2xl border border-slate-200 bg-white dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100 p-6 shadow-sm">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Report an issue</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">Add details and location so the issue can be found and resolved easily.</p>
      </div>

      <form onSubmit={submit} className="grid gap-4">
        <VoiceInput
          language={voice.language}
          setLanguage={voice.setLanguage}
          isListening={voice.isListening}
          error={voice.error}
          onStartTitle={handleVoiceTitle}
          onStartDescription={handleVoiceDescription}
          supported={voice.supported}
          languages={voice.languages}
        />

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Title</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Short title for the issue" className={inputCls} required />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Description</label>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe the issue in detail. Priority is auto-set from your words (e.g. urgent, emergency → higher priority)." rows={4} className={inputCls} required />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Area <span className="text-red-500">*</span></label>
          <select value={area} onChange={(e) => setArea(e.target.value)} className={inputCls} required>
            <option value="">Select area</option>
            {AREAS.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Complaints are routed by area. Select the area where the issue is.</p>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">How do you want to set the location?</label>
          <div className="grid gap-2 sm:grid-cols-3">
            {LOCATION_MODES.map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setLocationMode(mode.id)}
                className={`rounded-xl border-2 px-4 py-3 text-left transition ${
                  locationMode === mode.id
                    ? 'border-blue-500 bg-blue-50 text-blue-900'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                }`}
              >
                <span className="block text-sm font-medium">{mode.label}</span>
                <span className="block text-xs opacity-80 mt-0.5">{mode.desc}</span>
              </button>
            ))}
          </div>
        </div>

        {locationMode === 'gps' && (
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
            <p className="text-sm text-slate-700 mb-2">Use your device&apos;s GPS to set the exact spot.</p>
            <div className="flex gap-2 flex-wrap">
              <button type="button" onClick={useMyLocation} disabled={locationLoading} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">
                {locationLoading ? 'Getting location…' : 'Use my current location'}
              </button>
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Optional: add a short label (e.g. Near sector 62)"
                className="flex-1 min-w-[200px] rounded-lg border border-slate-300 bg-white dark:bg-slate-700 dark:border-slate-600 dark:text-slate-100 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            {(latitude != null && longitude != null) && (
              <p className="mt-2 text-xs text-slate-500">Coordinates: {latitude.toFixed(5)}, {longitude.toFixed(5)}</p>
            )}
          </div>
        )}

        {locationMode === 'map' && (
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
            <p className="text-sm text-slate-700 mb-2">Click on the map where the issue is. You can zoom and pan to find the spot.</p>
            <LocationMapPicker
              latitude={latitude}
              longitude={longitude}
              onSelect={(lat, lng) => {
                setLatitude(lat)
                setLongitude(lng)
                setLocation(`Map: ${lat.toFixed(5)}, ${lng.toFixed(5)}`)
              }}
            />
          </div>
        )}

        {locationMode === 'manual' && (
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
            <p className="text-sm text-slate-700 dark:text-slate-300">Fill in as many details as you can. Area is already selected above.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Landmark</label>
                <input value={locationLandmark} onChange={(e) => setLocationLandmark(e.target.value)} placeholder="e.g. Near bus stop, opposite temple" className={inputCls} />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Pincode</label>
                <input value={locationPincode} onChange={(e) => setLocationPincode(e.target.value)} placeholder="e.g. 201309" className={inputCls} type="text" inputMode="numeric" maxLength={10} />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">District</label>
                <input value={locationDistrict} onChange={(e) => setLocationDistrict(e.target.value)} placeholder="e.g. Gautam Buddha Nagar" className={inputCls} />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Exact location details</label>
              <textarea value={locationExactDetails} onChange={(e) => setLocationExactDetails(e.target.value)} placeholder="e.g. Near pole no. 5, 50m from the main gate, next to the red building" rows={2} className={inputCls} />
            </div>
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Category</label>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls}>
            <option value="">Category (leave empty for AI suggestion if you upload a photo)</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <div>
          <label className="block text-xs text-slate-500 mb-1">Photo evidence (optional)</label>
          <div className="flex gap-3 flex-wrap items-start">
            <input ref={fileRef} type="file" accept="image/*" onChange={onFileChange} className="block w-full max-w-xs text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-blue-100 file:px-4 file:py-2 file:text-blue-800 file:hover:bg-blue-200" />
            {preview && <img src={preview} alt="Preview" className="h-32 w-full max-w-[220px] rounded-lg border border-slate-200 object-cover" />}
          </div>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}
        {success && <p className="text-sm text-green-600">{success}</p>}
        {similarIssues.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 mt-3">
            <p className="text-xs font-medium text-amber-800">Similar issues already reported — consider supporting or checking if yours is a duplicate:</p>
            <ul className="mt-2 space-y-1">
              {similarIssues.map((s) => (
                <li key={s._id}>
                  <Link to={`/issue/${s._id}`} className="text-sm text-amber-900 underline hover:no-underline">{s.title}</Link>
                  <span className="text-xs text-amber-700 ml-2">{s.locationArea || s.location} · {s.status}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex gap-2">
          <button type="submit" disabled={loading} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">
            {loading ? 'Submitting…' : 'Submit report'}
          </button>
          <button type="button" onClick={() => nav('/community')} className="rounded-lg border border-slate-300 dark:border-slate-600 px-4 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700">
            Cancel
          </button>
        </div>
      </form>
    </div>
  )
}
