'use client'
import { useState, useEffect } from 'react'
import { Loader, Award, User, Trophy, Crown } from 'lucide-react'

type Reward = {
  id: number
  userId: number
  points: number
  level: number
  createdAt: string
  userName: string | null
}

export default function LeaderboardPage() {
  const [rewards, setRewards] = useState<Reward[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchRewards = async () => {
      setLoading(true)
      try {
        const response = await fetch('/data/leaderboard.csv')
        const text = await response.text()
        const lines = text.split('\n').filter(line => line.trim())
        const headers = lines[0].split(',')
        
        const data: Reward[] = lines.slice(1).map((line, index) => {
          const values = line.split(',')
          return {
            id: parseInt(values[0]) || index + 1,
            userId: parseInt(values[1]) || index + 1,
            userName: values[2] || 'User',
            points: parseInt(values[3]) || 0,
            level: parseInt(values[4]) || 1,
            createdAt: values[5] || new Date().toISOString()
          }
        })
        
        // Sort by points descending and take top 10
        const sortedData = data.sort((a, b) => b.points - a.points).slice(0, 10)
        setRewards(sortedData)
      } catch (error) {
        console.error('Error fetching leaderboard:', error)
        // Fallback data if CSV fails
        setRewards([])
      } finally {
        setLoading(false)
      }
    }

    fetchRewards()
  }, [])

  return (
    <div className="">
      <div className="max-w-3xl mx-auto">
      <h1 className="text-3xl font-semibold mb-6 text-gray-800">Leaderboard </h1>

        {loading ? (
          <div className="flex justify-center items-center h-64">
            <Loader className="animate-spin h-8 w-8 text-gray-600" />
          </div>
        ) : (
          <div className="bg-white shadow-xl rounded-2xl overflow-hidden">
            <div className="bg-gradient-to-r from-green-500 to-green-600 p-6">
              <div className="flex justify-between items-center text-white">
                <Trophy className="h-10 w-10" />
                <span className="text-2xl font-bold">Top Performers</span>
                <Award className="h-10 w-10" />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-green-500">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-black-400 uppercase tracking-wider">Rank</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-black-400 uppercase tracking-wider">User</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-black-400 uppercase tracking-wider">Points</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-black-400 uppercase tracking-wider">Level</th>
                  </tr>
                </thead>
                <tbody>
                  {rewards.map((reward, index) => (
                    <tr key={reward.id} className="hover:bg-gray-50 transition-colors duration-150 ease-in-out">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          {index < 3 ? (
                            <Crown className={`h-6 w-6 ${index === 0 ? 'text-yellow-400' : index === 1 ? 'text-gray-400' : 'text-yellow-600'}`} />
                          ) : (
                            <span className="text-sm font-medium text-gray-900">{index + 1}</span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="flex-shrink-0 h-10 w-10">
                            <User className="h-full w-full rounded-full bg-gray-200 text-gray-500 p-2" />
                          </div>
                          <div className="ml-4">
                            <div className="text-sm font-medium text-gray-900">{reward.userName}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <Award className="h-5 w-5 text-indigo-500 mr-2" />
                          <div className="text-sm font-semibold text-gray-900">{reward.points.toLocaleString()}</div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="px-3 py-1 inline-flex text-sm leading-5 font-semibold rounded-full bg-indigo-100 text-indigo-800">
                          Level {reward.level}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
