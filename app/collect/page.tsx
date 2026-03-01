'use client'
import { useState, useEffect } from 'react'
import { GoogleGenerativeAI } from '@google/generative-ai'
import { Trash2, MapPin, CheckCircle, Clock, Upload, Loader, Calendar, Weight, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from 'react-hot-toast'
import dynamic from 'next/dynamic'
import WasteMap from '@/components/WasteMap'

// Dynamically import WasteMap to avoid SSR issues
const DynamicWasteMap = dynamic(() => Promise.resolve(WasteMap), { 
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 flex items-center justify-center bg-gray-100 rounded-lg">
      <div className="text-center">
        <Loader className="animate-spin h-8 w-8 text-gray-500 mx-auto mb-2" />
        <p className="text-sm text-gray-500">Loading map...</p>
      </div>
    </div>
  )
})

// India waste collection sites (major cities)
const wasteCollectionSites = [
  { lat: 28.6139, lon: 77.2090, name: 'Delhi Collection Center', type: 'plastic' },
  { lat: 19.0760, lon: 72.8777, name: 'Mumbai Collection Center', type: 'paper' },
  { lat: 12.9716, lon: 77.5946, name: 'Bangalore Collection Center', type: 'metal' },
  { lat: 13.0827, lon: 80.2707, name: 'Chennai Collection Center', type: 'plastic' },
  { lat: 22.5726, lon: 88.3639, name: 'Kolkata Collection Center', type: 'paper' },
  { lat: 17.3850, lon: 78.4867, name: 'Hyderabad Collection Center', type: 'metal' },
  { lat: 26.9124, lon: 75.7873, name: 'Jaipur Collection Center', type: 'plastic' },
  { lat: 18.5204, lon: 73.8567, name: 'Pune Collection Center', type: 'paper' },
  { lat: 23.0225, lon: 72.5714, name: 'Ahmedabad Collection Center', type: 'metal' },
  { lat: 30.7333, lon: 76.7794, name: 'Chandigarh Collection Center', type: 'plastic' },
  { lat: 25.3176, lon: 82.9739, name: 'Varanasi Collection Center', type: 'paper' },
  { lat: 11.0168, lon: 76.9558, name: 'Coimbatore Collection Center', type: 'metal' },
  { lat: 24.5854, lon: 73.7125, name: 'Udaipur Collection Center', type: 'plastic' },
  { lat: 15.2993, lon: 74.1240, name: 'Goa Collection Center', type: 'paper' },
  { lat: 9.9312, lon: 76.2673, name: 'Kochi Collection Center', type: 'metal' },
]

type CollectionTask = {
  id: number
  location: string
  wasteType: string
  amount: string
  status: 'pending' | 'in_progress' | 'completed' | 'verified'
  date: string
  collectorId: number | null
}

const ITEMS_PER_PAGE = 5

export default function CollectPage() {
  const [mapLoaded, setMapLoaded] = useState(false)
  const [tasks, setTasks] = useState<CollectionTask[]>([])
  const [loading, setLoading] = useState(true)
  const [hoveredWasteType, setHoveredWasteType] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  
  // Image classification states
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [classificationStatus, setClassificationStatus] = useState<'idle' | 'classifying' | 'success' | 'error'>('idle')
  const [classificationResult, setClassificationResult] = useState<{
    wasteType: string;
    quantity: string;
    confidence: number;
  } | null>(null)

  useEffect(() => {
    // Mock tasks data
    setTasks([
      { id: 1, location: 'Delhi Collection Center', wasteType: 'plastic', amount: '2 kg', status: 'pending', date: '2024-11-12', collectorId: null },
      { id: 2, location: 'Mumbai Collection Center', wasteType: 'paper', amount: '1.5 kg', status: 'pending', date: '2024-11-12', collectorId: null },
      { id: 3, location: 'Bangalore Collection Center', wasteType: 'metal', amount: '3 kg', status: 'pending', date: '2024-11-12', collectorId: null },
    ])
    setLoading(false)
  }, [])

  const filteredTasks = tasks.filter(task =>
    task.location.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const pageCount = Math.ceil(filteredTasks.length / ITEMS_PER_PAGE)
  const paginatedTasks = filteredTasks.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  )

  const readFileAsBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result as string)
      reader.onerror = reject
      reader.readAsDataURL(file)
    })
  }

  const handleClassify = async () => {
    if (!file) return
    setClassificationStatus('classifying')
    try {
      const base64Data = await readFileAsBase64(file)
      const imageBase64 = base64Data.split(',')[1]
      const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY || ''
      if (!apiKey) {
        throw new Error('Missing Gemini API key')
      }
      const genAI = new GoogleGenerativeAI(apiKey)
      const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' })
      const prompt = 'Classify the waste in the image as one of: plastic, paper, metal. Estimate quantity in kg as a short string, and return JSON with keys wasteType, quantity, confidence (0-1). Only return JSON.'
      const result = await model.generateContent([
        { text: prompt },
        { inlineData: { mimeType: file.type || 'image/jpeg', data: imageBase64 } }
      ])
      const text = result.response.text()
      let parsed
      try {
        parsed = JSON.parse(text)
      } catch {
        const match = text.match(/\{[\s\S]*\}/)
        if (!match) throw new Error('Invalid response format')
        parsed = JSON.parse(match[0])
      }
      setClassificationResult({
        wasteType: (parsed.wasteType || 'unknown').toLowerCase(),
        quantity: parsed.quantity || 'unknown',
        confidence: parsed.confidence ?? 0
      })
      setClassificationStatus('success')
      toast.success(`Waste classified as: ${parsed.wasteType}`)
    } catch (error: any) {
      setClassificationStatus('error')
      toast.error(error.message || 'Classification failed')
    }
  }

  

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
      <h1 className="text-3xl font-semibold mb-6 text-gray-800">Waste Collection Tasks</h1>
      
      {/* Leaflet Map */}
      <div className="mb-6">
        <h2 className="text-xl font-semibold mb-3 text-gray-800">Waste Collection Sites Across India</h2>
        <div className="relative w-full rounded-lg shadow-lg border border-gray-200 overflow-hidden" style={{ minHeight: '500px', height: '500px', position: 'relative' }}>
            <DynamicWasteMap 
              sites={wasteCollectionSites}
              onMapLoad={() => setMapLoaded(true)}
            />
        </div>
      </div>



      <div className="mb-4 flex items-center">
        <Input
          type="text"
          placeholder="Search by area..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="mr-2"
        />
        <Button variant="outline" size="icon">
          <Search className="h-4 w-4" />
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center items-center h-64">
          <Loader className="animate-spin h-8 w-8 text-gray-500" />
        </div>
      ) : (
        <>
          <div className="space-y-4">
            {paginatedTasks.map(task => (
              <div key={task.id} className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
                <div className="flex justify-between items-center mb-2">
                  <h2 className="text-lg font-medium text-gray-800 flex items-center">
                    <MapPin className="w-5 h-5 mr-2 text-gray-500" />
                    {task.location}
                  </h2>
                  <StatusBadge status={task.status} />
                </div>
                <div className="grid grid-cols-3 gap-2 text-sm text-gray-600 mb-3">
                  <div className="flex items-center relative">
                    <Trash2 className="w-4 h-4 mr-2 text-gray-500" />
                    <span 
                      onMouseEnter={() => setHoveredWasteType(task.wasteType)}
                      onMouseLeave={() => setHoveredWasteType(null)}
                      className="cursor-pointer"
                    >
                      {task.wasteType.length > 8 ? `${task.wasteType.slice(0, 8)}...` : task.wasteType}
                    </span>
                    {hoveredWasteType === task.wasteType && (
                      <div className="absolute left-0 top-full mt-1 p-2 bg-gray-800 text-white text-xs rounded shadow-lg z-10">
                        {task.wasteType}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center">
                    <Weight className="w-4 h-4 mr-2 text-gray-500" />
                    {task.amount}
                  </div>
                  <div className="flex items-center">
                    <Calendar className="w-4 h-4 mr-2 text-gray-500" />
                    {task.date}
                  </div>
                </div>
                <div className="flex justify-end">
                  {task.status === 'pending' && (
                    <Button onClick={() => {
                      setTasks(tasks.map(t => t.id === task.id ? { ...t, status: 'in_progress' } : t))
                      toast.success('Collection started!')
                    }} variant="outline" size="sm">
                      Start Collection
                    </Button>
                  )}
                  {task.status === 'in_progress' && (
                    <span className="text-blue-600 text-sm font-medium">In Progress</span>
                  )}
                  {task.status === 'verified' && (
                    <span className="text-green-600 text-sm font-medium">Reward Earned</span>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 flex justify-center">
            <Button
              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
              className="mr-2"
            >
              Previous
            </Button>
            <span className="mx-2 self-center">
              Page {currentPage} of {pageCount}
            </span>
            <Button
              onClick={() => setCurrentPage(prev => Math.min(prev + 1, pageCount))}
              disabled={currentPage === pageCount}
              className="ml-2"
            >
              Next
            </Button>
          </div>
        </>
      )}
    </div>
  )
}

function StatusBadge({ status }: { status: CollectionTask['status'] }) {
  const statusConfig = {
    pending: { color: 'bg-yellow-100 text-yellow-800', icon: Clock },
    in_progress: { color: 'bg-blue-100 text-blue-800', icon: Trash2 },
    completed: { color: 'bg-green-100 text-green-800', icon: CheckCircle },
    verified: { color: 'bg-purple-100 text-purple-800', icon: CheckCircle },
  }

  const { color, icon: Icon } = statusConfig[status]

  return (
    <span className={`px-2 py-1 rounded-full text-xs font-medium ${color} flex items-center`}>
      <Icon className="mr-1 h-3 w-3" />
      {status.replace('_', ' ')}
    </span>
  )
}

