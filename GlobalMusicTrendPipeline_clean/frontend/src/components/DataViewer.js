import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Database, RefreshCw, Download, Eye, EyeOff } from 'lucide-react';

const DataViewer = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showFullData, setShowFullData] = useState(false);

  // Fetch data from API
  const fetchDashboardData = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('http://localhost:8000/api/pipeline/dashboard-data');
      const result = await response.json();
      
      if (result.success) {
        setData(result.data);
      } else {
        setError('No data available. Run pipeline first.');
      }
    } catch (err) {
      setError(`Error fetching data: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Fetch database stats
  const fetchDatabaseStats = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('http://localhost:8000/api/pipeline/database-stats');
      const result = await response.json();
      
      if (result.success) {
        setData(result.statistics);
      } else {
        setError('Could not fetch database stats');
      }
    } catch (err) {
      setError(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Download data as JSON
  const downloadData = () => {
    if (!data) return;
    
    const dataStr = JSON.stringify(data, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `music-data-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-gradient-to-r from-purple-500/20 to-cyan-500/20 p-6 rounded-xl border border-purple-500/30"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Database className="w-8 h-8 text-purple-400" />
            <div>
              <h2 className="text-2xl font-bold text-white">📊 Data Viewer</h2>
              <p className="text-gray-400 text-sm mt-1">View all processed data from pipeline</p>
            </div>
          </div>
          <div className="flex gap-2">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={fetchDashboardData}
              className="px-4 py-2 bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/50 rounded-lg text-cyan-400 flex items-center gap-2 transition"
            >
              <RefreshCw className="w-4 h-4" />
              Refresh
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={downloadData}
              disabled={!data}
              className="px-4 py-2 bg-green-500/20 hover:bg-green-500/30 border border-green-500/50 rounded-lg text-green-400 flex items-center gap-2 transition disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              Export
            </motion.button>
          </div>
        </div>
      </motion.div>

      {/* Loading State */}
      {loading && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex justify-center items-center py-12"
        >
          <div className="text-center">
            <div className="animate-spin mb-3">
              <Database className="w-8 h-8 text-purple-400" />
            </div>
            <p className="text-gray-400">Loading data...</p>
          </div>
        </motion.div>
      )}

      {/* Error State */}
      {error && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-red-500/20 border border-red-500/50 p-4 rounded-lg"
        >
          <p className="text-red-400">❌ {error}</p>
        </motion.div>
      )}

      {/* Data Summary Cards */}
      {data && !loading && (
        <>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-1 md:grid-cols-3 gap-4"
          >
            {/* Total Tracks */}
            <div className="bg-dark-100 border border-cyan-500/30 p-6 rounded-lg">
              <p className="text-gray-400 text-sm mb-2">📊 Total Tracks</p>
              <p className="text-3xl font-bold text-cyan-400">{data.total_tracks || 0}</p>
              <p className="text-xs text-gray-500 mt-2">Records processed</p>
            </div>

            {/* Database Records */}
            <div className="bg-dark-100 border border-purple-500/30 p-6 rounded-lg">
              <p className="text-gray-400 text-sm mb-2">💾 Database Records</p>
              <p className="text-3xl font-bold text-purple-400">{data.database_records || 0}</p>
              <p className="text-xs text-gray-500 mt-2">Stored in SQLite</p>
            </div>

            {/* Avg Popularity */}
            <div className="bg-dark-100 border border-green-500/30 p-6 rounded-lg">
              <p className="text-gray-400 text-sm mb-2">⭐ Avg Popularity</p>
              <p className="text-3xl font-bold text-green-400">{(data.avg_popularity || 0).toFixed(1)}</p>
              <p className="text-xs text-gray-500 mt-2">Score out of 100</p>
            </div>
          </motion.div>

          {/* Top Tracks Table */}
          {data.top_tracks && data.top_tracks.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-dark-100 border border-cyan-500/30 rounded-lg overflow-hidden"
            >
              <div className="p-4 border-b border-dark-100">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <span>🎵 Top Tracks</span>
                  <span className="text-sm text-gray-400">({data.top_tracks.length} tracks)</span>
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-dark-100/50 border-b border-dark-100">
                    <tr>
                      <th className="px-4 py-3 text-left text-cyan-400">#</th>
                      <th className="px-4 py-3 text-left text-cyan-400">Song Name</th>
                      <th className="px-4 py-3 text-left text-cyan-400">Artist</th>
                      <th className="px-4 py-3 text-left text-cyan-400">Language</th>
                      <th className="px-4 py-3 text-center text-cyan-400">Popularity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.top_tracks.map((track, index) => (
                      <motion.tr
                        key={index}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: index * 0.05 }}
                        className="border-b border-dark-100/30 hover:bg-dark-100/50 transition"
                      >
                        <td className="px-4 py-3 text-gray-400">{index + 1}</td>
                        <td className="px-4 py-3 text-white font-semibold">{track.song_name}</td>
                        <td className="px-4 py-3 text-gray-300">{track.artist_name}</td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-1 bg-purple-500/20 text-purple-300 rounded text-xs">
                            {track.language}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="text-green-400 font-bold">{track.popularity_score.toFixed(1)}</span>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}

          {/* Languages Breakdown */}
          {data.languages && Object.keys(data.languages).length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-dark-100 border border-orange-500/30 rounded-lg p-6"
            >
              <h3 className="text-lg font-bold text-white mb-4">🌍 Language Distribution</h3>
              <div className="space-y-2">
                {Object.entries(data.languages).map(([lang, count], index) => (
                  <div key={index} className="flex items-center justify-between">
                    <span className="text-gray-300 capitalize">{lang}</span>
                    <div className="flex items-center gap-2">
                      <div className="w-32 h-2 bg-dark-100 rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${(count / (data.total_tracks || 1)) * 100}%` }}
                          transition={{ duration: 0.5, delay: index * 0.1 }}
                          className="h-full bg-gradient-to-r from-orange-500 to-yellow-500 rounded-full"
                        />
                      </div>
                      <span className="text-orange-400 font-bold w-8 text-right">{count}</span>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* Full JSON Data Toggle */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-dark-100 border border-blue-500/30 rounded-lg p-6"
          >
            <button
              onClick={() => setShowFullData(!showFullData)}
              className="flex items-center gap-2 text-blue-400 hover:text-blue-300 font-semibold mb-4 transition"
            >
              {showFullData ? (
                <>
                  <EyeOff className="w-4 h-4" />
                  Hide Full Data
                </>
              ) : (
                <>
                  <Eye className="w-4 h-4" />
                  Show Full JSON Data
                </>
              )}
            </button>
            
            {showFullData && (
              <motion.pre
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="bg-black/50 p-4 rounded overflow-x-auto text-xs text-gray-300 font-mono border border-blue-500/20 max-h-96 overflow-y-auto"
              >
                {JSON.stringify(data, null, 2)}
              </motion.pre>
            )}
          </motion.div>
        </>
      )}
    </div>
  );
};

export default DataViewer;
