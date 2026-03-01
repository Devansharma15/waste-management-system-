'use client'
import { useEffect, useRef } from 'react'

interface WasteSite {
  lat: number
  lon: number
  name: string
  type: string
}

interface WasteMapProps {
  sites: WasteSite[]
  onMapLoad?: () => void
}

declare global {
  interface Window {
    L: any
  }
}

export default function WasteMap({ sites, onMapLoad }: WasteMapProps) {
  const mapRef = useRef<HTMLDivElement>(null)
  const mapInstanceRef = useRef<any>(null)
  const markersRef = useRef<any[]>([])
  const resizeHandlerRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    // Load Leaflet from CDN
    const loadLeaflet = (): Promise<void> => {
      return new Promise((resolve, reject) => {
        // Check if already loaded
        if (window.L) {
          resolve()
          return
        }

        // Load CSS
        if (!document.getElementById('leaflet-css')) {
          const link = document.createElement('link')
          link.id = 'leaflet-css'
          link.rel = 'stylesheet'
          link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'
          document.head.appendChild(link)
        }

        // Load JS
        if (!document.getElementById('leaflet-js')) {
          const script = document.createElement('script')
          script.id = 'leaflet-js'
          script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
          script.async = true
          script.onload = () => resolve()
          script.onerror = reject
          document.head.appendChild(script)
        } else {
          resolve()
        }
      })
    }

    if (!mapRef.current || mapInstanceRef.current) return

    let isMounted = true

    const initMap = async () => {
      try {
        // Wait for Leaflet to load
        await loadLeaflet()

        if (!isMounted || !mapRef.current || !window.L) return

        const L = window.L

        // Fix default icon paths
        delete (L.Icon.Default.prototype as any)._getIconUrl
        L.Icon.Default.mergeOptions({
          iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
          iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
          shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
        })

        // Ensure container has explicit dimensions
        if (mapRef.current) {
          mapRef.current.style.width = '100%'
          mapRef.current.style.height = '100%'
        }

        // Initialize map centered on India (but allow world view)
        const map = L.map(mapRef.current, {
          center: [20.5937, 78.9629], // Geographic center of India
          zoom: 5,
          zoomControl: true,
          minZoom: 2,
          maxZoom: 18,
        })

        // Add MapTiler tiles
        const MAPTILER_API_KEY = 'Dg3CzLa3zzTB67EQcMQO'
        L.tileLayer(`https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png?key=${MAPTILER_API_KEY}`, {
          attribution: '&copy; <a href="https://www.maptiler.com/copyright/" target="_blank">&copy; MapTiler</a> <a href="https://www.openstreetmap.org/copyright" target="_blank">&copy; OpenStreetMap contributors</a>',
          maxZoom: 22,
          tileSize: 512,
          zoomOffset: -1,
        }).addTo(map)

        // Immediately invalidate size to fix rendering
        setTimeout(() => {
          map.invalidateSize()
        }, 0)

        // Create custom markers with different colors based on waste type
        const getMarkerColor = (type: string) => {
          const colors: { [key: string]: string } = {
            plastic: '#e74c3c',
            paper: '#3498db',
            metal: '#f39c12',
            organic: '#27ae60',
            glass: '#9b59b6',
          }
          return colors[type.toLowerCase()] || '#34495e'
        }

        // Wait for map to load before adding markers
        map.whenReady(() => {
          if (!isMounted) return

          // Add markers for each site
          sites.forEach((site) => {
            const customIcon = L.divIcon({
              className: 'custom-marker',
              html: `<div style="
                background-color: ${getMarkerColor(site.type)};
                width: 24px;
                height: 24px;
                border-radius: 50%;
                border: 3px solid white;
                box-shadow: 0 2px 6px rgba(0,0,0,0.4);
                cursor: pointer;
              "></div>`,
              iconSize: [24, 24],
              iconAnchor: [12, 12],
            })

            const marker = L.marker([site.lat, site.lon], { icon: customIcon })
              .addTo(map)
              .bindPopup(`
                <div style="min-width: 150px;">
                  <b style="font-size: 14px; color: #2c3e50;">${site.name}</b><br>
                  <span style="color: #7f8c8d; font-size: 12px;">Type: <strong>${site.type}</strong></span>
                </div>
              `)

            markersRef.current.push(marker)
          })

          // Fit map to show all markers
          if (sites.length > 0 && markersRef.current.length > 0 && map) {
            // Small delay to ensure markers are properly added to the map
            setTimeout(() => {
              try {
                // Filter out any invalid markers
                const validMarkers = markersRef.current.filter(marker => marker && marker.getLatLng);
                
                if (validMarkers.length === 0) return;

                // Create bounds from valid markers
                const bounds = L.latLngBounds(
                  validMarkers.map(marker => {
                    try {
                      const latlng = marker.getLatLng();
                      return [latlng.lat, latlng.lng] as [number, number];
                    } catch (e) {
                      console.warn('Error getting marker position:', e);
                      return null;
                    }
                  }).filter(Boolean) as [number, number][]
                );

                // Only fit bounds if we have valid coordinates
                if (bounds && typeof bounds.isValid === 'function' && bounds.isValid()) {
                  // Small delay to ensure map is fully rendered
                  setTimeout(() => {
                    map.fitBounds(bounds, {
                      maxZoom: 8,
                      padding: [50, 50]
                    });
                  }, 100);
                }
              } catch (error) {
                console.error('Error fitting bounds:', error);
              }
            }, 500); // Increased delay to ensure everything is ready
          }

          if (isMounted && onMapLoad) {
            onMapLoad()
          }
        })

        mapInstanceRef.current = map

        // Add resize listener
        const handleResize = () => {
          if (mapInstanceRef.current) {
            mapInstanceRef.current.invalidateSize()
          }
        }
        window.addEventListener('resize', handleResize)
        resizeHandlerRef.current = handleResize

      } catch (error) {
        console.error('Error initializing map:', error)
      }
    }

    // Small delay to ensure DOM is ready and container has proper size
    const timer = setTimeout(() => {
      if (mapRef.current) {
        const rect = mapRef.current.getBoundingClientRect()
        if (rect.width > 0 && rect.height > 0) {
          initMap()
        } else {
          setTimeout(initMap, 200)
        }
      }
    }, 100)

    return () => {
      isMounted = false
      clearTimeout(timer)
      if (resizeHandlerRef.current) {
        window.removeEventListener('resize', resizeHandlerRef.current)
        resizeHandlerRef.current = null
      }
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove()
        mapInstanceRef.current = null
        markersRef.current = []
      }
    }
  }, [sites, onMapLoad])

  return (
    <div 
      ref={mapRef} 
      className="w-full h-full rounded-lg" 
      style={{ 
        width: '100%', 
        height: '100%',
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0
      }} 
    />
  )
}
