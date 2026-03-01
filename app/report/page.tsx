'use client'
import { useState, useCallback, useEffect } from 'react'
import { classifyWasteWithGemini } from '@/utils/gemini'
import {  MapPin, Upload, CheckCircle, Loader, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { createReport, getRecentReports } from '@/utils/db/actions';
import { toast } from 'react-hot-toast'



// Common Indian cities for location suggestions
const commonLocations = [
  'New Delhi, Delhi',
  'Mumbai, Maharashtra',
  'Bangalore, Karnataka',
  'Chennai, Tamil Nadu',
  'Kolkata, West Bengal',
  'Hyderabad, Telangana',
  'Pune, Maharashtra',
  'Ahmedabad, Gujarat',
  'Jaipur, Rajasthan',
  'Surat, Gujarat',
  'Lucknow, Uttar Pradesh',
  'Kanpur, Uttar Pradesh',
  'Nagpur, Maharashtra',
  'Indore, Madhya Pradesh',
  'Thane, Maharashtra',
  'Bhopal, Madhya Pradesh',
  'Visakhapatnam, Andhra Pradesh',
  'Patna, Bihar',
  'Vadodara, Gujarat',
  'Ghaziabad, Uttar Pradesh'
]

export default function ReportPage() {
  const [reports, setReports] = useState<Array<{
    id: number;
    location: string;
    wasteType: string;
    amount: string;
    createdAt: string;
  }>>([]);

  const [newReport, setNewReport] = useState({
    location: '',
    type: '',
    amount: '',
  })

  const [locationQuery, setLocationQuery] = useState('')
  const [locationSuggestions, setLocationSuggestions] = useState<string[]>([])
  const [isFetchingSuggestions, setIsFetchingSuggestions] = useState(false)

  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [verificationStatus, setVerificationStatus] = useState<'idle' | 'verifying' | 'success' | 'failure'>('idle')
  const [verificationResult, setVerificationResult] = useState<{
    wasteType: string;
    quantity: string;
    confidence: number;
  } | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const fetchLocationSuggestions = useCallback(
    (query: string) => {
      const trimmedQuery = query.trim().toLowerCase();
      if (trimmedQuery.length < 2) {
        setLocationSuggestions([]);
        return;
      }

      setIsFetchingSuggestions(true);
      
      // Filter common locations based on query
      const filtered = commonLocations
        .filter(location => location.toLowerCase().includes(trimmedQuery))
        .slice(0, 5);
      
      setLocationSuggestions(filtered);
      setIsFetchingSuggestions(false);
    },
    []
  );

  useEffect(() => {
    const handler = setTimeout(() => {
      fetchLocationSuggestions(locationQuery);
    }, 350);

    return () => clearTimeout(handler);
  }, [locationQuery, fetchLocationSuggestions]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setNewReport({ ...newReport, [name]: value })
    if (name === 'location') {
      setLocationQuery(value)
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    try {
      if (!e.target.files || e.target.files.length === 0) {
        return;
      }

      const selectedFile = e.target.files[0];
      
      // Validate file type
      const validTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
      if (!validTypes.includes(selectedFile.type)) {
        toast.error('Please upload a valid image file (JPEG, PNG, GIF, or WebP)');
        return;
      }

      // Validate file size (10MB max)
      const maxSize = 10 * 1024 * 1024; // 10MB in bytes
      if (selectedFile.size > maxSize) {
        toast.error('File size should be less than 10MB');
        return;
      }

      setFile(selectedFile);
      
      const reader = new FileReader();
      reader.onloadstart = () => {
        // Show loading state if needed
      };
      
      reader.onload = (event) => {
        if (event.target?.result) {
          setPreview(event.target.result as string);
          // Reset verification status when a new file is uploaded
          setVerificationStatus('idle');
          setVerificationResult(null);
        }
      };
      
      reader.onerror = () => {
        toast.error('Error reading the file. Please try again.');
      };
      
      reader.readAsDataURL(selectedFile);
      
    } catch (error) {
      console.error('Error handling file upload:', error);
      toast.error('Failed to process the uploaded file');
    }
  }

  const readFileAsBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleSuggestionSelect = (suggestion: string) => {
    setNewReport(prev => ({ ...prev, location: suggestion }));
    setLocationQuery(suggestion);
    setLocationSuggestions([]);
  };

  const verifyWithGemini = async () => {
    if (!file) return;
    setVerificationStatus('verifying');
    
    try {
      const base64Data = await readFileAsBase64(file);
      
      const result = await classifyWasteWithGemini(base64Data, file.type);
      
      setVerificationResult({
        wasteType: result.wasteType,
        quantity: result.quantity,
        confidence: result.confidence
      });
      
      setVerificationStatus('success');
      setNewReport({
        ...newReport,
        type: result.wasteType,
        amount: result.quantity
      });
    } catch (error: any) {
      console.error('Verification error:', error);
      setVerificationStatus('failure');
      toast.error(error.message || 'Failed to verify waste with Gemini');
    }
  };

  const handleVerify = () => {
    verifyWithGemini();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verificationStatus !== 'success') {
      toast.error('Please verify the waste before submitting.');
      return;
    }
    
    if (!newReport.location || !newReport.type || !newReport.amount) {
      toast.error('Please fill in all required fields.');
      return;
    }
    
    setIsSubmitting(true);
    try {
      // Store report in localStorage (demo mode)
      const newReportData = {
        id: Date.now(),
        location: newReport.location,
        wasteType: newReport.type,
        amount: newReport.amount,
        createdAt: new Date().toISOString().split('T')[0]
      };
      
      // Save to localStorage
      const existingReports = JSON.parse(localStorage.getItem('reports') || '[]');
      existingReports.unshift(newReportData);
      localStorage.setItem('reports', JSON.stringify(existingReports));
      
      setReports([newReportData, ...reports]);
      setNewReport({ location: '', type: '', amount: '' });
      setFile(null);
      setPreview(null);
      setVerificationStatus('idle');
      setVerificationResult(null);
      
      // Update balance
      const currentBalance = parseFloat(localStorage.getItem('balance') || '0');
      const newBalance = currentBalance + 10;
      localStorage.setItem('balance', newBalance.toString());
      window.dispatchEvent(new CustomEvent('balanceUpdated', { detail: newBalance }));

      toast.success(`Report submitted successfully! You've earned 10 points.`);
    } catch (error) {
      console.error('Error submitting report:', error);
      toast.error('Failed to submit report. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    // Load reports from localStorage
    try {
      const storedReports = localStorage.getItem('reports');
      if (storedReports) {
        const reportsData = JSON.parse(storedReports);
        setReports(reportsData);
      }
    } catch (error) {
      console.error('Error loading reports:', error);
    }
  }, []);

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <h1 className="text-3xl font-semibold mb-6 text-gray-800">Report waste</h1>
      
      <form onSubmit={handleSubmit} className="bg-white p-8 rounded-2xl shadow-lg mb-12">
        <div className="mb-8">
          <label htmlFor="waste-image" className="block text-lg font-medium text-gray-700 mb-2">
            Upload Waste Image
          </label>
          <div 
            className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 border-dashed rounded-xl hover:border-green-500 transition-colors duration-300"
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
              e.currentTarget.classList.add('border-green-500');
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              e.stopPropagation();
              e.currentTarget.classList.remove('border-green-500');
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              e.currentTarget.classList.remove('border-green-500');
              if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                const input = document.getElementById('waste-image') as HTMLInputElement;
                if (input) {
                  input.files = e.dataTransfer.files;
                  const event = new Event('change', { bubbles: true });
                  input.dispatchEvent(event);
                }
              }
            }}
          >
            <div className="space-y-1 text-center">
              <Upload className="mx-auto h-12 w-12 text-gray-400" />
              <div className="flex flex-col items-center text-sm text-gray-600">
                <label
                  htmlFor="waste-image"
                  className="relative cursor-pointer bg-white rounded-md font-medium text-green-600 hover:text-green-500 focus-within:outline-none focus-within:ring-2 focus-within:ring-green-500"
                >
                  <span className="text-base">Choose a file</span>
                  <input 
                    id="waste-image" 
                    name="waste-image" 
                    type="file" 
                    className="sr-only" 
                    onChange={handleFileChange} 
                    accept="image/jpeg, image/png, image/gif, image/webp"
                  />
                </label>
                <p className="mt-1">or drag and drop</p>
              </div>
              <p className="text-xs text-gray-500">PNG, JPG, GIF, WebP up to 10MB</p>
              {file && (
                <p className="mt-2 text-sm text-green-600">
                  Selected: {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
                </p>
              )}
            </div>
          </div>
        </div>
        
        {preview && (
          <div className="mt-4 mb-8">
            <img src={preview} alt="Waste preview" className="max-w-full h-auto rounded-xl shadow-md" />
          </div>
        )}
        
        <Button 
          type="button" 
          onClick={handleVerify} 
          className="w-full mb-8 bg-blue-600 hover:bg-blue-700 text-white py-3 text-lg rounded-xl transition-colors duration-300" 
          disabled={!file || verificationStatus === 'verifying'}
        >
          {verificationStatus === 'verifying' ? (
            <>
              <Loader className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" />
              Verifying...
            </>
          ) : 'Verify with AI'}
        </Button>

        {verificationStatus === 'success' && verificationResult && (
          <div className="bg-green-50 border-l-4 border-green-400 p-4 mb-8 rounded-r-xl">
            <div className="flex items-center">
              <CheckCircle className="h-6 w-6 text-green-400 mr-3" />
              <div>
                <h3 className="text-lg font-medium text-green-800">Verification Successful</h3>
                <div className="mt-2 text-sm text-green-700">
                  <p>Waste Type: {verificationResult.wasteType}</p>
                  <p>Quantity: {verificationResult.quantity}</p>
                  <p>Confidence: {(verificationResult.confidence * 100).toFixed(2)}%</p>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
          <div>
            <label htmlFor="location" className="block text-sm font-medium text-gray-700 mb-1">Location</label>
            <div className="relative">
              <input
                type="text"
                id="location"
                name="location"
                value={newReport.location}
                onChange={handleInputChange}
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 transition-all duration-300"
                placeholder="Search for a location"
                autoComplete="off"
              />
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              {isFetchingSuggestions && (
                <div className="absolute right-9 top-1/2 -translate-y-1/2">
                  <Loader className="h-4 w-4 animate-spin text-gray-400" />
                </div>
              )}
              {locationSuggestions.length > 0 && (
                <ul className="absolute z-10 mt-2 w-full bg-white border border-gray-200 rounded-xl shadow-lg max-h-60 overflow-y-auto">
                  {locationSuggestions.map((suggestion, index) => (
                    <li
                      key={`${suggestion}-${index}`}
                      className="px-4 py-2 text-sm text-gray-700 hover:bg-green-50 cursor-pointer"
                      onMouseDown={(event) => {
                        event.preventDefault();
                        handleSuggestionSelect(suggestion);
                      }}
                    >
                      {suggestion}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <div>
            <label htmlFor="type" className="block text-sm font-medium text-gray-700 mb-1">Waste Type</label>
            <input
              type="text"
              id="type"
              name="type"
              value={newReport.type}
              onChange={handleInputChange}
              required
              className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 transition-all duration-300 bg-gray-100"
              placeholder="Verified waste type"
              readOnly
            />
          </div>
          <div>
            <label htmlFor="amount" className="block text-sm font-medium text-gray-700 mb-1">Estimated Amount</label>
            <input
              type="text"
              id="amount"
              name="amount"
              value={newReport.amount}
              onChange={handleInputChange}
              required
              className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 transition-all duration-300 bg-gray-100"
              placeholder="Verified amount"
              readOnly
            />
          </div>
        </div>
        <Button 
          type="submit" 
          className="w-full bg-green-600 hover:bg-green-700 text-white py-3 text-lg rounded-xl transition-colors duration-300 flex items-center justify-center"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <Loader className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" />
              Submitting...
            </>
          ) : 'Submit Report'}
        </Button>
      </form>

      <h2 className="text-3xl font-semibold mb-6 text-gray-800">Recent Reports</h2>
      <div className="bg-white rounded-2xl shadow-lg overflow-hidden">
        <div className="max-h-96 overflow-y-auto">
          <table className="w-full">
            <thead className="bg-gray-50 sticky top-0">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Location</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {reports.map((report) => (
                <tr key={report.id} className="hover:bg-gray-50 transition-colors duration-200">
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    <MapPin className="inline-block w-4 h-4 mr-2 text-green-500" />
                    {report.location}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{report.wasteType}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{report.amount}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{report.createdAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
