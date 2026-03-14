import { useEffect, useState } from 'react'
import { MapContainer, TileLayer, useMapEvents, useMap, Marker, Popup } from 'react-leaflet'
import L from 'leaflet'

import 'leaflet/dist/leaflet.css'

const defaultCenter = [28.5355, 77.3910]

function MapCenterUpdater({ center }) {
  const map = useMap()
  useEffect(() => {
    if (center) map.setView(center, map.getZoom())
  }, [map, center])
  return null
}

function LocationMarker({ position, onPositionChange }) {
  useMapEvents({
    click(e) {
      onPositionChange(e.latlng.lat, e.latlng.lng)
    },
  })
  if (!position) return null
  return (
    <Marker position={position}>
      <Popup>Selected location. Click elsewhere to change.</Popup>
    </Marker>
  )
}

const DefaultIcon = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
})
L.Marker.prototype.options.icon = DefaultIcon

export default function LocationMapPicker({ latitude, longitude, onSelect }) {
  const [center, setCenter] = useState(defaultCenter)
  const [position, setPosition] = useState(
    latitude != null && longitude != null ? [latitude, longitude] : null
  )

  useEffect(() => {
    if (latitude != null && longitude != null) {
      setPosition([latitude, longitude])
      setCenter([latitude, longitude])
    } else {
      setPosition(null)
    }
  }, [latitude, longitude])

  const handlePositionChange = (lat, lng) => {
    setPosition([lat, lng])
    setCenter([lat, lng])
    onSelect(lat, lng)
  }

  return (
    <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-100">
      <p className="text-xs text-slate-600 bg-white px-3 py-2 border-b border-slate-200">
        Click on the map to set the issue location. You can drag the map to pan.
      </p>
      <div className="h-64 w-full">
        <MapContainer
          center={center}
          zoom={13}
          className="h-full w-full"
          scrollWheelZoom
        >
          <MapCenterUpdater center={center} />
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <LocationMarker position={position} onPositionChange={handlePositionChange} />
        </MapContainer>
      </div>
      {position && (
        <p className="text-xs text-slate-500 px-3 py-2 bg-white border-t border-slate-200">
          Coordinates: {position[0].toFixed(5)}, {position[1].toFixed(5)}
        </p>
      )}
    </div>
  )
}
