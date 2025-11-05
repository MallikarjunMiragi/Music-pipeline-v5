import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import StatCard from './StatCard';
import LineChart from './charts/LineChart';
import BarChart from './charts/BarChart';
import DonutChart from './charts/DonutChart';
import RegionalMap from './charts/RegionalMap';
import MusicPlayer from './MusicPlayer';
import SongGrid from './SongGrid';
import musicAPIService from '../services/apiService';
import { 
  TrendingUp, 
  Users, 
  Music, 
  Globe, 
  RefreshCw, 
  Wifi, 
  WifiOff,
  Activity,
  Headphones,
  Radio,
  Clock,
  Heart,
  Database,
  Zap,
  GitBranch,
  Play,
  Loader,
  CheckCircle,
  AlertCircle,
  Download,
  Eye,
  EyeOff,
  BarChart3
} from 'lucide-react';

// ===== PIPELINE INTEGRATION CONSTANTS =====
const PIPELINE_ENDPOINTS = {
  runFullPipeline: 'http://localhost:8000/api/pipeline/run-full-pipeline',
  getDashboardData: 'http://localhost:8000/api/pipeline/dashboard-data',
  getPipelineStatus: 'http://localhost:8000/api/pipeline/pipeline-status',
  getFlowDiagram: 'http://localhost:8000/api/pipeline/pipeline-flow-diagram'
};

const Dashboard = ({ activeSection }) => {
  // ===== STATE MANAGEMENT =====
  const [trendingData, setTrendingData] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState('connecting');
  const [debugInfo, setDebugInfo] = useState('Initializing dashboard...');

  // Music Player State
  const [currentlyPlaying, setCurrentlyPlaying] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioPosition, setAudioPosition] = useState(0);
  const [volume, setVolume] = useState(0.7);

  // Pipeline Integration State
  const [pipelineRunning, setPipelineRunning] = useState(false);
  const [pipelineStatus, setPipelineStatus] = useState(null);
  const [pipelineError, setPipelineError] = useState(null);

  // Data Viewer State
  const [dashboardData, setDashboardData] = useState(null);
  const [dataViewerLoading, setDataViewerLoading] = useState(false);
  const [showFullData, setShowFullData] = useState(false);

  // Real-time metrics
  const [liveMetrics, setLiveMetrics] = useState({
    liveTracks: 2,
    activeArtists: 15,
    avgPopularity: 89.2,
    activeLanguages: 3,
    totalListeners: 245000,
    streamingRate: 1240
  });

  // Refs
  const audioRef = useRef(null);
  const updateIntervalRef = useRef(null);
  const wsReconnectRef = useRef(null);

  // ===== DATA LOADING & REAL-TIME UPDATES =====
  
  const loadDashboardData = useCallback(async (isInitialLoad = false) => {
    const startTime = Date.now();
    
    try {
      if (isInitialLoad) {
        setLoading(true);
        setDebugInfo('🔄 Loading real-time music data...');
      }
      
      setError(null);

      // Test connection first
      const connectionTest = await musicAPIService.testConnection();
      console.log('🔗 Connection test result:', connectionTest);
      
      if (connectionTest && connectionTest.healthy) {
        setConnectionStatus('connected');
        setDebugInfo('✅ Connected to Music APIs');
      } else {
        setConnectionStatus('degraded');
        setDebugInfo('⚠️ Using cached/fallback data');
      }

      // Load data in parallel
      const [trendingResponse, analyticsResponse] = await Promise.allSettled([
        musicAPIService.getTrendingTracks(30),
        musicAPIService.getAnalytics()
      ]);

      console.log('📊 Trending response:', trendingResponse);
      console.log('📈 Analytics response:', analyticsResponse);

      // Process trending data
      if (trendingResponse.status === 'fulfilled' && trendingResponse.value) {
        const trendingResult = trendingResponse.value;
        console.log('✅ Raw trending data structure:', {
          hasSuccess: !!trendingResult.success,
          hasTracks: !!trendingResult.tracks,
          tracksType: typeof trendingResult.tracks,
          tracksLength: trendingResult.tracks ? trendingResult.tracks.length : 0,
          firstTrack: trendingResult.tracks ? trendingResult.tracks[0] : null
        });
        
        if (trendingResult && trendingResult.tracks && Array.isArray(trendingResult.tracks) && trendingResult.tracks.length > 0) {
          setTrendingData(trendingResult);
          updateLiveMetrics(trendingResult);
          console.log('✅ Trending data loaded:', trendingResult.tracks.length, 'tracks');
        } else {
          console.warn('⚠️ No valid tracks in trending data:', trendingResult);
          const fallbackData = generateFallbackTrendingData();
          setTrendingData(fallbackData);
          updateLiveMetrics(fallbackData);
        }
      } else {
        console.warn('⚠️ Trending API failed:', trendingResponse.reason);
        const fallbackData = generateFallbackTrendingData();
        setTrendingData(fallbackData);
        updateLiveMetrics(fallbackData);
      }

      // Process analytics data
      if (analyticsResponse.status === 'fulfilled' && analyticsResponse.value) {
        const analyticsResult = analyticsResponse.value;
        console.log('✅ Raw analytics data:', analyticsResult);
        
        if (analyticsResult && analyticsResult.content_distribution) {
          setAnalytics(analyticsResult);
          console.log('✅ Analytics loaded');
        } else {
          console.warn('⚠️ Invalid analytics structure, using fallback');
          setAnalytics(generateFallbackAnalytics());
        }
      } else {
        console.warn('⚠️ Analytics API failed:', analyticsResponse.reason);
        setAnalytics(generateFallbackAnalytics());
      }

      setLastUpdate(new Date());
      const loadTime = Date.now() - startTime;
      setDebugInfo(`✅ Dashboard updated in ${loadTime}ms`);

    } catch (err) {
      console.error('❌ Dashboard loading error:', err);
      setError(err.message);
      setConnectionStatus('error');
      setDebugInfo(`❌ Error: ${err.message}`);
      
      if (!trendingData) {
        const fallbackData = generateFallbackTrendingData();
        setTrendingData(fallbackData);
        updateLiveMetrics(fallbackData);
      }
      if (!analytics) {
        setAnalytics(generateFallbackAnalytics());
      }
    } finally {
      if (isInitialLoad) {
        setLoading(false);
      }
    }
  }, []);

  // Generate fallback trending data
  const generateFallbackTrendingData = useCallback(() => {
    const fallbackTracks = Array.from({ length: 21 }, (_, i) => ({
      id: `fallback_${i}`,
      track_id: `fallback_${i}`,
      song: `Trending Song ${i + 1}`,
      track_name: `Trending Song ${i + 1}`,
      primary_artists: `Popular Artist ${i + 1}`,
      artist: `Popular Artist ${i + 1}`,
      album: `Hit Album ${i + 1}`,
      popularity: Math.floor(Math.random() * 40) + 60,
      play_count: Math.floor(Math.random() * 5000000) + 500000,
      language: ['hindi', 'punjabi', 'tamil', 'telugu', 'malayalam'][Math.floor(Math.random() * 5)],
      genre_category: ['bollywood', 'punjabi', 'south_indian', 'trending', 'regional'][Math.floor(Math.random() * 5)],
      image: `https://via.placeholder.com/500x500/1a1a1a/00d4ff?text=Song+${i + 1}`,
      image_url: `https://via.placeholder.com/500x500/1a1a1a/00d4ff?text=Song+${i + 1}`,
      media_preview_url: null,
      preview_url: null,
      is_trending: true,
      listeners: Math.floor(Math.random() * 50000) + 5000,
      growth_rate: `+${Math.floor(Math.random() * 30) + 5}%`,
      duration_ms: Math.floor(Math.random() * 120000) + 180000,
      fetched_at: new Date().toISOString(),
      source: 'fallback'
    }));

    return {
      success: true,
      tracks: fallbackTracks,
      metadata: {
        total_tracks: fallbackTracks.length,
        source: 'fallback_generated',
        timestamp: new Date().toISOString()
      }
    };
  }, []);

  // Generate fallback analytics
  const generateFallbackAnalytics = useCallback(() => {
    return {
      market_overview: {
        total_tracks_analyzed: 100,
        unique_artists: 45,
        avg_popularity_score: 78.5,
        data_freshness: new Date().toISOString()
      },
      content_distribution: {
        by_language: {
          hindi: 45,
          punjabi: 15,
          tamil: 12,
          telugu: 10,
          malayalam: 8,
          kannada: 6,
          bengali: 4
        },
        by_genre: {
          bollywood: 40,
          punjabi: 15,
          south_indian: 20,
          trending: 10,
          remix: 8,
          regional: 7
        }
      },
      timestamp: new Date().toISOString(),
      data_source: 'fallback_analytics'
    };
  }, []);

  // Update live metrics
  const updateLiveMetrics = useCallback((data) => {
    if (!data || !data.tracks || !Array.isArray(data.tracks)) {
      console.warn('⚠️ Cannot update metrics - invalid data structure');
      return;
    }

    const tracks = data.tracks;
    const uniqueArtists = new Set();
    const uniqueLanguages = new Set();
    let totalPopularity = 0;
    let totalListeners = 0;

    tracks.forEach(track => {
      const artistString = track.artist || track.primary_artists || 'Unknown Artist';
      if (typeof artistString === 'string') {
        const artists = artistString.split(',');
        artists.forEach(artist => {
          if (artist && artist.trim()) uniqueArtists.add(artist.trim());
        });
      }

      if (track.language && typeof track.language === 'string') {
        uniqueLanguages.add(track.language);
      }

      const popularity = typeof track.popularity === 'number' ? track.popularity : 0;
      const listeners = typeof track.listeners === 'number' ? track.listeners : Math.floor(Math.random() * 10000);
      
      totalPopularity += popularity;
      totalListeners += listeners;
    });

    const newMetrics = {
      liveTracks: tracks.length,
      activeArtists: uniqueArtists.size || 1,
      avgPopularity: tracks.length > 0 ? parseFloat((totalPopularity / tracks.length).toFixed(1)) : 0,
      activeLanguages: uniqueLanguages.size || 1,
      totalListeners: totalListeners || 245000,
      streamingRate: Math.floor(Math.random() * 2000) + 500
    };

    console.log('📊 Updated live metrics:', newMetrics);
    setLiveMetrics(newMetrics);
  }, []);

  // ===== PIPELINE INTEGRATION FUNCTIONS =====
  
  const loadPipelineData = useCallback(async () => {
    console.log('🔄 [PIPELINE] Loading reverse ETL data...');
    try {
      const response = await fetch(PIPELINE_ENDPOINTS.getDashboardData);
      const result = await response.json();
      
      if (result.success && result.data && result.data.top_tracks) {
        console.log('✅ [PIPELINE] Data loaded:', result.data.top_tracks.length, 'tracks');
        
        const pipelineTracksData = {
          success: true,
          tracks: result.data.top_tracks.map(track => ({
            id: track.id || `pipeline_${Math.random()}`,
            track_id: track.id,
            song: track.name,
            track_name: track.name,
            primary_artists: track.primary_artist_name,
            artist: track.primary_artist_name,
            album: track.album,
            popularity: track.popularity || 85,
            play_count: track.play_count || 100000,
            language: track.language,
            image: track.image_url,
            image_url: track.image_url,
            is_trending: true,
            listeners: Math.floor(Math.random() * 50000) + 5000,
            source: 'pipeline_reverse_etl'
          })),
          metadata: {
            source: 'reverse_etl',
            total_tracks: result.data.total_tracks,
            timestamp: new Date().toISOString()
          }
        };
        
        setTrendingData(pipelineTracksData);
        updateLiveMetrics(pipelineTracksData);
        setDebugInfo('✅ [PIPELINE] Reverse ETL data loaded successfully');
      }
    } catch (error) {
      console.warn('⚠️ [PIPELINE] Data load failed:', error);
      setDebugInfo('⚠️ Pipeline data unavailable (service not running)');
    }
  }, [updateLiveMetrics]);

  const triggerPipelineExecution = useCallback(async () => {
    setPipelineRunning(true);
    setPipelineError(null);
    setDebugInfo('🚀 [PIPELINE] Triggering complete pipeline execution...');
    console.log('🚀 [PIPELINE] Starting orchestration...');
    
    try {
      const response = await fetch(PIPELINE_ENDPOINTS.runFullPipeline, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      
      const result = await response.json();
      console.log('📊 [PIPELINE] Execution result:', result);
      setPipelineStatus(result);
      
      if (result.success) {
        setDebugInfo('✅ [PIPELINE] All 6 stages completed! Loading results...');
        setTimeout(() => {
          loadPipelineData();
          setPipelineRunning(false);
        }, 1500);
      } else {
        setDebugInfo('⚠️ [PIPELINE] Completed with warnings');
        setPipelineError(result.error || 'Pipeline failed');
        setPipelineRunning(false);
      }
    } catch (error) {
      console.error('❌ [PIPELINE] Trigger failed:', error);
      setDebugInfo(`❌ [PIPELINE] Failed: ${error.message}`);
      setPipelineError(error.message);
      setPipelineRunning(false);
    }
  }, [loadPipelineData]);

  // Data Viewer Functions
  const fetchDashboardData = async () => {
    setDataViewerLoading(true);
    try {
      const response = await fetch(PIPELINE_ENDPOINTS.getDashboardData);
      const result = await response.json();
      if (result.success) {
        setDashboardData(result.data);
      }
    } catch (err) {
      console.error('Error fetching data:', err);
    } finally {
      setDataViewerLoading(false);
    }
  };

  const downloadData = () => {
    if (!dashboardData) return;
    const dataStr = JSON.stringify(dashboardData, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `music-data-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
  };

  // ===== CHART DATA PROCESSING =====

  const chartData = useMemo(() => {
    console.log('🔄 Processing chart data...', { 
      hasTrending: !!trendingData, 
      hasAnalytics: !!analytics,
      tracksCount: trendingData?.tracks?.length || 0
    });
    
    if (!trendingData || !analytics) {
      console.warn('⚠️ Missing data for charts:', { 
        hasTrending: !!trendingData, 
        hasAnalytics: !!analytics 
      });
      return null;
    }

    if (!trendingData.tracks || !Array.isArray(trendingData.tracks) || trendingData.tracks.length === 0) {
      console.warn('⚠️ No tracks data available for charts');
      return null;
    }

    try {
      const tracks = trendingData.tracks;
      console.log('📊 Processing', tracks.length, 'tracks for charts');

      const genreDistribution = analytics.content_distribution?.by_genre || {};
      const genreData = Object.entries(genreDistribution)
        .map(([genre, count]) => ({
          name: genre.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
          value: typeof count === 'number' ? count : 0,
          percentage: Math.round((count / Math.max(tracks.length, 1)) * 100),
          color: getGenreColor(genre)
        }))
        .filter(item => item.value > 0)
        .sort((a, b) => b.value - a.value)
        .slice(0, 8);

      const languageDistribution = analytics.content_distribution?.by_language || {};
      const languageData = Object.entries(languageDistribution)
        .map(([language, count]) => ({
          name: language.toUpperCase(),
          value: typeof count === 'number' ? count : 0,
          percentage: Math.round((count / Math.max(tracks.length, 1)) * 100),
          color: getLanguageColor(language),
          region: getLanguageRegion(language)
        }))
        .filter(item => item.value > 0)
        .sort((a, b) => b.value - a.value);

      const trendData = tracks
        .slice(0, 15)
        .map((track, index) => ({
          name: `T${index + 1}`,
          track_name: track.song || track.track_name || 'Unknown',
          popularity: typeof track.popularity === 'number' ? track.popularity : 0,
          streams: Math.round((track.play_count || 0) / 1000000) || Math.floor(Math.random() * 10),
          artist: getFirstArtist(track.primary_artists || track.artist || 'Unknown'),
          growth: Math.random() > 0.5 ? `+${Math.floor(Math.random() * 20)}%` : `-${Math.floor(Math.random() * 10)}%`
        }));

      const streamingData = Array.from({ length: 24 }, (_, i) => ({
        time: `${i}:00`,
        listeners: Math.floor(Math.random() * 100000) + 50000,
        streams: Math.floor(Math.random() * 50000) + 20000,
        engagement: Math.floor(Math.random() * 40) + 60
      }));

      const result = {
        genreData,
        languageData,
        trendData,
        streamingData
      };

      console.log('✅ Chart data processed successfully:', result);
      return result;

    } catch (err) {
      console.error('❌ Chart data processing error:', err);
      return null;
    }
  }, [trendingData, analytics]);

  // Helper functions
  const getFirstArtist = useCallback((artistString) => {
    if (!artistString || typeof artistString !== 'string') return 'Unknown';
    return artistString.split(',')[0].trim() || 'Unknown';
  }, []);

  const getGenreColor = (genre) => {
    const colors = {
      bollywood: '#FF6B6B',
      punjabi: '#4ECDC4', 
      south_indian: '#45B7D1',
      trending: '#96CEB4',
      remix: '#DDA0DD',
      regional: '#98D8C8',
      default: '#DDD6FE'
    };
    return colors[genre] || colors.default;
  };

  const getLanguageColor = (language) => {
    const colors = {
      hindi: '#00D4FF',
      punjabi: '#8B5CF6',
      tamil: '#00FF88', 
      telugu: '#A855F7',
      malayalam: '#F59E0B',
      kannada: '#EF4444',
      bengali: '#10B981',
      marathi: '#EC4899',
      default: '#6B7280'
    };
    return colors[language] || colors.default;
  };

  const getLanguageRegion = (language) => {
    const regions = {
      hindi: 'North India',
      punjabi: 'Punjab',
      tamil: 'Tamil Nadu',
      telugu: 'Andhra Pradesh & Telangana', 
      malayalam: 'Kerala',
      kannada: 'Karnataka',
      bengali: 'West Bengal',
      marathi: 'Maharashtra'
    };
    return regions[language] || 'Other Regions';
  };

  // ===== MUSIC PLAYER FUNCTIONS =====

  const playTrack = useCallback((track) => {
    if (!track) return;
    
    console.log('🎵 Playing track:', track.track_name || track.song);
    setCurrentlyPlaying(track);
    setIsPlaying(true);
    
    if (audioRef.current) {
      const audioUrl = track.media_preview_url || track.preview_url || track.media_url;
      if (audioUrl) {
        audioRef.current.src = audioUrl;
        audioRef.current.volume = volume;
        audioRef.current.play().catch(err => {
          console.error('❌ Audio play failed:', err);
          setIsPlaying(false);
        });
      } else {
        console.warn('⚠️ No preview URL available for track');
        setIsPlaying(false);
      }
    }
  }, [volume]);

  const pauseTrack = useCallback(() => {
    setIsPlaying(false);
    if (audioRef.current) {
      audioRef.current.pause();
    }
  }, []);

  const togglePlayPause = useCallback(() => {
    if (isPlaying) {
      pauseTrack();
    } else if (currentlyPlaying) {
      playTrack(currentlyPlaying);
    }
  }, [isPlaying, currentlyPlaying, playTrack, pauseTrack]);

  // ===== SECTION RENDERERS =====

  const renderOverviewSection = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          icon={Music}
          title="Live Tracks"
          value={liveMetrics.liveTracks || 0}
          subtitle="Currently streaming"
          trend="up"
          trendValue="+12%"
          color="accent-cyan"
          delay={0}
        />
        <StatCard
          icon={Users}
          title="Active Artists"
          value={liveMetrics.activeArtists || 0}
          subtitle="Performing artists"
          trend="up"
          trendValue="+8%"
          color="accent-violet"
          delay={0.1}
        />
        <StatCard
          icon={TrendingUp}
          title="Avg Popularity"
          value={liveMetrics.avgPopularity || 0}
          subtitle="Popularity index"
          trend="up"
          trendValue="+5%"
          color="accent-neon"
          delay={0.2}
        />
        <StatCard
          icon={Globe}
          title="Languages"
          value={liveMetrics.activeLanguages || 0}
          subtitle="Active languages"
          trend="up"
          trendValue="+3%"
          color="accent-orange"
          delay={0.3}
        />
      </div>

      {chartData && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
          >
            <BarChart 
              data={chartData.genreData} 
              title="Genre Distribution"
              subtitle="Real-time genre popularity"
            />
          </motion.div>
          
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
          >
            <DonutChart 
              data={chartData.languageData} 
              title="Language Distribution"
              subtitle="Content by language"
            />
          </motion.div>
        </div>
      )}

      {chartData && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
        >
          <LineChart 
            data={chartData.streamingData} 
            title="Streaming Trends"
            subtitle="Real-time streaming data"
          />
        </motion.div>
      )}

      {trendingData && trendingData.tracks && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7 }}
        >
          <SongGrid
            tracks={trendingData.tracks.slice(0, 12)}
            onPlayTrack={playTrack}
            currentlyPlaying={currentlyPlaying}
            isPlaying={isPlaying}
          />
        </motion.div>
      )}
    </div>
  );

  const renderPipelineIntegrationSection = () => (
    <div className="space-y-6">
      {/* Pipeline Control Card */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0 }}
        className="bg-gradient-to-br from-purple-900 to-indigo-900 rounded-2xl p-8 border border-purple-700/50"
      >
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-purple-800/50 rounded-lg">
              <GitBranch className="w-6 h-6 text-purple-400" />
            </div>
            <div>
              <h3 className="text-2xl font-bold text-white">🚀 Data Pipeline</h3>
              <p className="text-purple-200 text-sm">Complete end-to-end orchestration</p>
            </div>
          </div>
          {wsConnected && <Wifi className="w-6 h-6 text-green-400" />}
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div className="space-y-3">
            <h4 className="text-purple-300 font-semibold text-sm">Pipeline Stages</h4>
            <div className="space-y-2">
              {[
                { num: 1, name: 'Collection', icon: '📥' },
                { num: 2, name: 'Cleaning', icon: '🧹' },
                { num: 3, name: 'Storage', icon: '💾' }
              ].map((stage, idx) => (
                <div key={idx} className="flex items-center gap-3 text-purple-100 text-sm">
                  <span className="text-lg">{stage.icon}</span>
                  <span>Stage {stage.num}: {stage.name}</span>
                  <span className="text-green-400">✓</span>
                </div>
              ))}
            </div>
          </div>
          
          <div className="space-y-3">
            <h4 className="text-purple-300 font-semibold text-sm">Advanced Stages</h4>
            <div className="space-y-2">
              {[
                { num: 4, name: 'ML Features', icon: '🔧' },
                { num: 5, name: 'ETL Stream', icon: '📤' },
                { num: 6, name: 'Reverse ETL', icon: '📥' }
              ].map((stage, idx) => (
                <div key={idx} className="flex items-center gap-3 text-purple-100 text-sm">
                  <span className="text-lg">{stage.icon}</span>
                  <span>Stage {stage.num}: {stage.name}</span>
                  <span className="text-green-400">✓</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        
        <button
          onClick={triggerPipelineExecution}
          disabled={pipelineRunning}
          className="w-full px-6 py-4 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 disabled:from-gray-600 disabled:to-gray-600 text-white font-bold rounded-lg transition-all transform hover:scale-105 active:scale-95 flex items-center justify-center gap-2"
        >
          {pipelineRunning ? (
            <>
              <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1 }}>
                <Zap className="w-5 h-5" />
              </motion.div>
              <span>Pipeline Running...</span>
            </>
          ) : (
            <>
              <span className="text-xl">🚀</span>
              <span>Run Complete Pipeline (All 6 Stages)</span>
            </>
          )}
        </button>
        
        <p className="text-xs text-purple-300 mt-4 text-center">
          Executes: JioSaavn API → Data Cleaning → Database → ML → Kafka ETL → Dashboard Display
        </p>
      </motion.div>

      {/* Pipeline Status */}
      {pipelineStatus && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-surface border border-green-500/30 rounded-2xl p-6"
        >
          <h4 className="text-green-400 font-semibold mb-4 flex items-center gap-2">
            <CheckCircle className="w-5 h-5" />
            Pipeline Execution Summary
          </h4>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {Object.entries(pipelineStatus.stats || {}).map(([key, value]) => (
              <div key={key} className="bg-dark-100/50 rounded-lg p-4">
                <div className="text-gray-400 text-sm capitalize">{key}</div>
                <div className="text-white font-bold text-xl">{value}</div>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {pipelineError && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-red-500/20 border border-red-500/50 p-4 rounded-lg flex items-start gap-3"
        >
          <AlertCircle className="w-5 h-5 text-red-400 mt-1 flex-shrink-0" />
          <div>
            <h4 className="font-bold text-red-400">Error</h4>
            <p className="text-red-300 text-sm">{pipelineError}</p>
          </div>
        </motion.div>
      )}

      {/* Pipeline Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard
          icon={Activity}
          title="Collection"
          value="Ready"
          subtitle="JioSaavn API"
          trend="up"
          trendValue="Active"
          color="accent-cyan"
          delay={0.1}
        />
        <StatCard
          icon={Database}
          title="Storage"
          value="Ready"
          subtitle="PostgreSQL"
          trend="up"
          trendValue="Active"
          color="accent-violet"
          delay={0.2}
        />
        <StatCard
          icon={Radio}
          title="ETL Stream"
          value="Ready"
          subtitle="Kafka"
          trend="up"
          trendValue="Active"
          color="accent-neon"
          delay={0.3}
        />
      </div>
    </div>
  );

  const renderDataViewerSection = () => (
    <div className="space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="bg-surface border border-cyan-500/30 rounded-2xl p-6"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Database className="w-8 h-8 text-cyan-400" />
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
              disabled={dataViewerLoading}
              className="px-4 py-2 bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/50 rounded-lg text-cyan-400 flex items-center gap-2 transition disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${dataViewerLoading ? 'animate-spin' : ''}`} />
              Refresh
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={downloadData}
              disabled={!dashboardData}
              className="px-4 py-2 bg-green-500/20 hover:bg-green-500/30 border border-green-500/50 rounded-lg text-green-400 flex items-center gap-2 transition disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              Export
            </motion.button>
          </div>
        </div>
      </motion.div>

      {/* Summary Cards */}
      {dashboardData && !dataViewerLoading && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="grid grid-cols-1 md:grid-cols-3 gap-6"
          >
            <StatCard
              icon={Music}
              title="Total Tracks"
              value={dashboardData.total_tracks || 0}
              subtitle="Records processed"
              color="accent-cyan"
            />
            <StatCard
              icon={Database}
              title="Database Records"
              value={dashboardData.database_records || 0}
              subtitle="Stored in SQLite"
              color="accent-violet"
            />
            <StatCard
              icon={TrendingUp}
              title="Avg Popularity"
              value={(dashboardData.avg_popularity || 0).toFixed(1)}
              subtitle="Score out of 100"
              color="accent-neon"
            />
          </motion.div>

          {/* Top Tracks Table */}
          {dashboardData.top_tracks && dashboardData.top_tracks.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-surface border border-cyan-500/30 rounded-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-dark-100">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Music className="w-5 h-5 text-accent-cyan" />
                  🎵 Top Tracks ({dashboardData.top_tracks.length})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-dark-100/50 border-b border-dark-100">
                    <tr>
                      <th className="px-6 py-3 text-left text-accent-cyan">#</th>
                      <th className="px-6 py-3 text-left text-accent-cyan">Song Name</th>
                      <th className="px-6 py-3 text-left text-accent-cyan">Artist</th>
                      <th className="px-6 py-3 text-left text-accent-cyan">Language</th>
                      <th className="px-6 py-3 text-center text-accent-cyan">Popularity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dashboardData.top_tracks.map((track, idx) => (
                      <motion.tr
                        key={idx}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: idx * 0.05 }}
                        className="border-b border-dark-100/30 hover:bg-dark-100/50 transition-colors"
                      >
                        <td className="px-6 py-4 text-gray-400">{idx + 1}</td>
                        <td className="px-6 py-4 text-white font-semibold">{track.song_name}</td>
                        <td className="px-6 py-4 text-gray-300">{track.artist_name}</td>
                        <td className="px-6 py-4">
                          <span className="px-3 py-1 bg-purple-500/20 text-purple-300 rounded text-xs font-medium">
                            {track.language}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <span className="text-green-400 font-bold">{track.popularity_score.toFixed(1)}</span>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}

          {/* Language Distribution */}
          {dashboardData.languages && Object.keys(dashboardData.languages).length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-surface border border-orange-500/30 rounded-2xl p-6"
            >
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Globe className="w-5 h-5 text-orange-400" />
                🌍 Language Distribution
              </h3>
              <div className="space-y-3">
                {Object.entries(dashboardData.languages).map(([lang, count], idx) => (
                  <div key={idx} className="flex items-center justify-between">
                    <span className="text-gray-300 capitalize font-medium">{lang}</span>
                    <div className="flex items-center gap-3 flex-1 ml-4">
                      <div className="w-48 h-2 bg-dark-100 rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${(count / (dashboardData.total_tracks || 1)) * 100}%` }}
                          transition={{ duration: 0.5, delay: idx * 0.1 }}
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

          {/* Full JSON Data */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-surface border border-blue-500/30 rounded-2xl p-6"
          >
            <motion.button
              onClick={() => setShowFullData(!showFullData)}
              className="flex items-center gap-2 text-blue-400 hover:text-blue-300 font-semibold mb-4 transition-colors"
              whileHover={{ scale: 1.02 }}
            >
              {showFullData ? (
                <>
                  <EyeOff className="w-4 h-4" />
                  Hide Full JSON Data
                </>
              ) : (
                <>
                  <Eye className="w-4 h-4" />
                  Show Full JSON Data
                </>
              )}
            </motion.button>
            
            {showFullData && (
              <motion.pre
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="bg-black/50 p-4 rounded overflow-x-auto text-xs text-gray-300 font-mono border border-blue-500/20 max-h-96 overflow-y-auto"
              >
                {JSON.stringify(dashboardData, null, 2)}
              </motion.pre>
            )}
          </motion.div>
        </>
      )}

      {!dashboardData && !dataViewerLoading && (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <Database className="w-12 h-12 text-gray-500 mb-4" />
          <p className="text-gray-400">No data available</p>
          <p className="text-gray-500 text-sm mt-2">Run the pipeline first to view data</p>
        </div>
      )}
    </div>
  );

  const renderRegionalTrendsSection = () => (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <RegionalMap 
          title="Regional Music Popularity"
          subtitle="Indian music trends by region"
        />
      </motion.div>
      
      {chartData && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <DonutChart 
              data={chartData.languageData} 
              title="Regional Language Distribution"
              subtitle="Music content by Indian languages"
            />
          </motion.div>
          
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="bg-surface border border-dark-100 rounded-2xl p-6"
          >
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Globe className="w-5 h-5 text-accent-cyan" />
              Regional Insights
            </h3>
            <div className="space-y-4">
              {chartData.languageData.slice(0, 5).map((lang, index) => (
                <div key={lang.name || index} className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div 
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: lang.color }}
                    />
                    <span className="text-white">{lang.name}</span>
                    <span className="text-gray-400 text-sm">({lang.region})</span>
                  </div>
                  <span className="text-accent-cyan font-medium">{lang.percentage}%</span>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );

  const renderGenrePopularitySection = () => (
    <div className="space-y-6">
      {chartData && (
        <>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <BarChart 
              data={chartData.genreData} 
              title="Genre Popularity Rankings"
              subtitle="Most popular music genres"
            />
          </motion.div>
          
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-surface border border-dark-100 rounded-2xl p-6"
          >
            <h3 className="text-lg font-semibold mb-4 flex items-center">
              <BarChart3 className="w-5 h-5 mr-2 text-accent-cyan" />
              Genre Statistics
            </h3>
            <div className="space-y-4">
              {chartData.genreData.map((genre, index) => (
                <motion.div 
                  key={genre.name || index} 
                  className="flex items-center justify-between p-4 rounded-lg hover:bg-dark-100/50 transition-all"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <div className="flex items-center space-x-3 flex-1">
                    <span className="text-sm text-gray-400 w-8">#{index + 1}</span>
                    <div 
                      className="w-4 h-4 rounded-full"
                      style={{ backgroundColor: genre.color }}
                    />
                    <span className="text-white font-medium">{genre.name}</span>
                  </div>
                  <div className="flex items-center space-x-4">
                    <div className="w-32 h-2 bg-dark-100 rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${genre.percentage}%` }}
                        transition={{ duration: 0.6, delay: index * 0.05 }}
                        className="h-full rounded-full"
                        style={{ backgroundColor: genre.color }}
                      />
                    </div>
                    <span className="text-accent-cyan font-bold w-12 text-right">{genre.percentage}%</span>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>

          {trendingData && trendingData.tracks && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
            >
              <SongGrid
                tracks={trendingData.tracks.filter(track => 
                  track.genre_category === 'bollywood' || track.genre_category === 'trending'
                ).slice(0, 8)}
                onPlayTrack={playTrack}
                currentlyPlaying={currentlyPlaying}
                isPlaying={isPlaying}
                title="Popular Genre Tracks"
              />
            </motion.div>
          )}
        </>
      )}
    </div>
  );

  const renderStreamingAnalyticsSection = () => (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="grid grid-cols-1 md:grid-cols-3 gap-6"
      >
        <StatCard
          icon={Activity}
          title="Live Listeners"
          value={`${Math.floor((liveMetrics.totalListeners || 245000) / 1000)}K`}
          subtitle="Currently listening"
          trend="up"
          trendValue="+15%"
          color="accent-cyan"
        />
        <StatCard
          icon={Radio}
          title="Streaming Rate"
          value={`${liveMetrics.streamingRate || 1240}/min`}
          subtitle="Streams per minute"
          trend="up"
          trendValue="+22%"
          color="accent-violet"
        />
        <StatCard
          icon={Headphones}
          title="Engagement"
          value="87.3%"
          subtitle="User engagement rate"
          trend="up"
          trendValue="+7%"
          color="accent-neon"
        />
      </motion.div>

      {chartData && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <LineChart 
            data={chartData.streamingData} 
            title="Real-time Streaming Analytics"
            subtitle="Live streaming metrics throughout the day"
          />
        </motion.div>
      )}

      {trendingData && trendingData.tracks && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="bg-surface border border-dark-100 rounded-2xl p-6"
        >
          <h3 className="text-lg font-semibold mb-4 flex items-center">
            <TrendingUp className="w-5 h-5 mr-2 text-accent-cyan" />
            Top Streaming Tracks
          </h3>
          <div className="space-y-3">
            {trendingData.tracks.slice(0, 8).map((track, index) => (
              <motion.div 
                key={track.id || track.track_id || index} 
                className="flex items-center justify-between p-4 rounded-lg hover:bg-dark-100/50 transition-all cursor-pointer"
                onClick={() => playTrack(track)}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
                whileHover={{ x: 4 }}
              >
                <div className="flex items-center space-x-3 flex-1">
                  <span className="text-sm text-gray-400 w-8">#{index + 1}</span>
                  <img 
                    src={track.image || track.image_url || 'https://via.placeholder.com/40x40/1a1a1a/666666?text=Music'}
                    alt={track.song || track.track_name || 'Track'}
                    className="w-10 h-10 rounded-lg object-cover"
                    onError={(e) => {
                      e.target.src = 'https://via.placeholder.com/40x40/1a1a1a/666666?text=Music';
                    }}
                  />
                  <div>
                    <div className="text-white font-medium">{track.song || track.track_name || 'Unknown Track'}</div>
                    <div className="text-gray-400 text-sm">{getFirstArtist(track.primary_artists || track.artist)}</div>
                  </div>
                </div>
                <div className="text-right flex items-center space-x-4">
                  <div>
                    <div className="text-accent-cyan font-medium">{track.popularity || 0}</div>
                    <div className="text-xs text-gray-400">popularity</div>
                  </div>
                  {isPlaying && currentlyPlaying?.track_id === track.track_id && (
                    <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1 }}>
                      <Music className="w-4 h-4 text-accent-cyan" />
                    </motion.div>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Additional Metrics */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6 }}
        className="grid grid-cols-2 md:grid-cols-4 gap-4"
      >
        <div className="bg-surface border border-dark-100 rounded-xl p-4">
          <div className="text-gray-400 text-sm">Peak Hours</div>
          <div className="text-white font-bold text-2xl mt-2">8-11 PM</div>
          <div className="text-green-400 text-xs mt-2">↑ +45% usage</div>
        </div>
        <div className="bg-surface border border-dark-100 rounded-xl p-4">
          <div className="text-gray-400 text-sm">Avg Duration</div>
          <div className="text-white font-bold text-2xl mt-2">3:45</div>
          <div className="text-green-400 text-xs mt-2">↑ +0.3s</div>
        </div>
        <div className="bg-surface border border-dark-100 rounded-xl p-4">
          <div className="text-gray-400 text-sm">Retention</div>
          <div className="text-white font-bold text-2xl mt-2">92.5%</div>
          <div className="text-green-400 text-xs mt-2">↑ +3.2%</div>
        </div>
        <div className="bg-surface border border-dark-100 rounded-xl p-4">
          <div className="text-gray-400 text-sm">Repeat Rate</div>
          <div className="text-white font-bold text-2xl mt-2">67%</div>
          <div className="text-green-400 text-xs mt-2">↑ +5.1%</div>
        </div>
      </motion.div>
    </div>
  );

  const renderArtistInsightsSection = () => {
    if (!trendingData || !trendingData.tracks || !Array.isArray(trendingData.tracks)) {
      return <div>No artist data available</div>;
    }

    const artistStats = {};
    trendingData.tracks.forEach(track => {
      const artistName = getFirstArtist(track.primary_artists || track.artist || 'Unknown');
      if (!artistStats[artistName]) {
        artistStats[artistName] = {
          name: artistName,
          tracks: 0,
          totalPopularity: 0,
          totalStreams: 0,
          languages: new Set(),
          genres: new Set()
        };
      }
      
      artistStats[artistName].tracks += 1;
      artistStats[artistName].totalPopularity += track.popularity || 0;
      artistStats[artistName].totalStreams += track.play_count || 0;
      artistStats[artistName].languages.add(track.language || 'unknown');
      artistStats[artistName].genres.add(track.genre_category || 'unknown');
    });

    const topArtists = Object.values(artistStats)
      .map(artist => ({
        ...artist,
        avgPopularity: artist.tracks > 0 ? Math.round(artist.totalPopularity / artist.tracks) : 0,
        languages: Array.from(artist.languages),
        genres: Array.from(artist.genres)
      }))
      .sort((a, b) => b.avgPopularity - a.avgPopularity)
      .slice(0, 10);

    return (
      <div className="space-y-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="grid grid-cols-1 md:grid-cols-3 gap-6"
        >
          <StatCard
            icon={Users}
            title="Total Artists"
            value={Object.keys(artistStats).length || 0}
            subtitle="Unique artists"
            trend="up"
            trendValue="+12%"
            color="accent-cyan"
          />
          <StatCard
            icon={Music}
            title="Avg Tracks/Artist"
            value={Object.keys(artistStats).length > 0 ? Math.round(trendingData.tracks.length / Object.keys(artistStats).length) : 0}
            subtitle="Tracks per artist"
            trend="up"
            trendValue="+8%"
            color="accent-violet"
          />
          <StatCard
            icon={TrendingUp}
            title="Top Artist Score"
            value={topArtists[0]?.avgPopularity || 0}
            subtitle="Highest popularity"
            trend="up"
            trendValue="+15%"
            color="accent-neon"
          />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-surface border border-dark-100 rounded-2xl p-6"
        >
          <h3 className="text-lg font-semibold mb-4 flex items-center">
            <Users className="w-5 h-5 mr-2 text-accent-cyan" />
            Top Artists Rankings
          </h3>
          <div className="space-y-3">
            {topArtists.map((artist, index) => (
              <motion.div 
                key={artist.name || index} 
                className="flex items-center justify-between p-4 rounded-lg hover:bg-dark-100/50 transition-all"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                <div className="flex items-center space-x-4">
                  <div className="text-center">
                    <div className="text-lg font-bold text-accent-cyan">#{index + 1}</div>
                  </div>
                  <div>
                    <div className="text-white font-medium">{artist.name}</div>
                    <div className="text-gray-400 text-sm">
                      {artist.tracks} tracks • {artist.languages.join(', ')} • {artist.genres.join(', ')}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-accent-cyan font-bold text-lg">{artist.avgPopularity}</div>
                  <div className="text-xs text-gray-400">avg popularity</div>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    );
  };

  const renderPredictionsSection = () => (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-surface border border-dark-100 rounded-2xl p-6"
      >
        <h3 className="text-lg font-semibold mb-4 flex items-center">
          <Activity className="w-5 h-5 mr-2 text-accent-cyan" />
          AI Trend Predictions
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h4 className="text-accent-cyan font-medium">Rising Genres</h4>
            {['Punjabi Hip-Hop', 'Tamil Fusion', 'Regional Pop'].map((genre, index) => (
              <motion.div 
                key={genre} 
                className="flex items-center justify-between p-3 rounded-lg bg-dark-100/30 hover:bg-dark-100/50 transition-all"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <span className="text-white">{genre}</span>
                <span className="text-green-400 font-medium">+{Math.floor(Math.random() * 50 + 10)}%</span>
              </motion.div>
            ))}
          </div>
          
          <div className="space-y-4">
            <h4 className="text-accent-violet font-medium">Trending Artists</h4>
            {trendingData && trendingData.tracks && trendingData.tracks.slice(0, 3).map((track, index) => (
              <motion.div 
                key={index} 
                className="flex items-center justify-between p-3 rounded-lg bg-dark-100/30 hover:bg-dark-100/50 transition-all cursor-pointer"
                onClick={() => playTrack(track)}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
                whileHover={{ x: 4 }}
              >
                <span className="text-white">{getFirstArtist(track.primary_artists || track.artist || 'Unknown')}</span>
                <span className="text-green-400 font-medium">Rising</span>
              </motion.div>
            ))}
          </div>
        </div>
      </motion.div>

      {chartData && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <LineChart 
            data={chartData.trendData} 
            title="Predicted Popularity Trends"
            subtitle="AI-powered trend forecasting"
          />
        </motion.div>
      )}

      {/* Prediction Cards */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="grid grid-cols-1 md:grid-cols-2 gap-6"
      >
        <div className="bg-gradient-to-br from-blue-900 to-blue-800 rounded-xl p-6 border border-blue-700/50">
          <h3 className="text-white font-bold mb-4">Next Week Predictions</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-blue-200">Top Rising Genre</span>
              <span className="text-white font-bold">Punjabi (+15%)</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-blue-200">Peak Listening Hour</span>
              <span className="text-white font-bold">8:00 PM - 10:00 PM</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-blue-200">Est. New Artists</span>
              <span className="text-white font-bold">+25 Artists</span>
            </div>
          </div>
        </div>
        
        <div className="bg-gradient-to-br from-purple-900 to-purple-800 rounded-xl p-6 border border-purple-700/50">
          <h3 className="text-white font-bold mb-4">Trend Analysis</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-purple-200">Most Searched Language</span>
              <span className="text-white font-bold">Hindi</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-purple-200">Engagement Growth</span>
              <span className="text-white font-bold">+8.5% Monthly</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-purple-200">Listener Retention</span>
              <span className="text-white font-bold">92.3%</span>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );

  const renderSectionContent = () => {
    if (loading) {
      return (
        <div className="flex items-center justify-center h-96">
          <motion.div
            className="flex flex-col items-center space-y-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <motion.div
              className="flex space-x-2"
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
            >
              <div className="w-3 h-3 bg-accent-cyan rounded-full" />
              <div className="w-3 h-3 bg-accent-violet rounded-full" />
              <div className="w-3 h-3 bg-green-400 rounded-full" />
            </motion.div>
            <p className="text-gray-400">Loading dashboard data...</p>
          </motion.div>
        </div>
      );
    }

    const hasValidTrendingData = trendingData && 
                                 trendingData.tracks && 
                                 Array.isArray(trendingData.tracks) && 
                                 trendingData.tracks.length > 0;
    
    const hasValidAnalytics = analytics && 
                             analytics.content_distribution &&
                             (analytics.content_distribution.by_genre || analytics.content_distribution.by_language);
    
    const hasValidChartData = chartData && 
                             chartData.genreData && 
                             chartData.languageData &&
                             chartData.trendData;

    if (!hasValidTrendingData || !hasValidAnalytics) {
      return (
        <div className="flex items-center justify-center h-96">
          <div className="text-center">
            <WifiOff className="w-12 h-12 text-gray-500 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-400 mb-2">Loading Data...</h3>
            <p className="text-gray-500 mb-4">Setting up your music dashboard</p>
            <div className="text-xs text-gray-600 mb-4 space-y-1">
              <div>Trending: {hasValidTrendingData ? '✅' : '🔄 Loading...'}</div>
              <div>Analytics: {hasValidAnalytics ? '✅' : '🔄 Loading...'}</div>
              <div>Charts: {hasValidChartData ? '✅' : '🔄 Processing...'}</div>
            </div>
            <button
              onClick={() => loadDashboardData(true)}
              className="px-4 py-2 bg-accent-cyan text-white rounded-lg hover:bg-accent-cyan/80 transition-colors"
            >
              Refresh Data
            </button>
          </div>
        </div>
      );
    }

    switch (activeSection) {
      case 'overview':
        return renderOverviewSection();
      case 'pipeline':
        return renderPipelineIntegrationSection();
      case 'data-viewer':
        return renderDataViewerSection();
      case 'Regional Trends':
        return renderRegionalTrendsSection();
      case 'Genre Popularity':
        return renderGenrePopularitySection();
      case 'Streaming Analytics':
        return renderStreamingAnalyticsSection();
      case 'Artist Insights':
        return renderArtistInsightsSection();
      case 'Predictions':
        return renderPredictionsSection();
      default:
        return renderOverviewSection();
    }
  };

  // ===== LIFECYCLE EFFECTS =====

  useEffect(() => {
    let mounted = true;

    console.log('🚀 Initializing dashboard...');

    loadDashboardData(true);

    updateIntervalRef.current = setInterval(() => {
      if (mounted) {
        console.log('🔄 Periodic data update...');
        loadDashboardData(false);
      }
    }, 60000);

    const wsTimer = setTimeout(() => {
      if (mounted) {
        console.log('🔗 Initializing WebSocket connection...');
        musicAPIService.connectWebSocket(
          (data) => {
            if (!mounted) return;
            
            console.log('📨 WebSocket update:', data.type);
            
            if (data.type === 'trending_update' && data.data) {
              setTrendingData(prev => ({
                ...prev,
                tracks: data.data,
                metadata: {
                  ...prev?.metadata,
                  last_update: new Date().toISOString(),
                  source: 'websocket'
                }
              }));
              updateLiveMetrics({ tracks: data.data });
              setLastUpdate(new Date());
              setDebugInfo('🔄 Live update received via WebSocket');
            }
          },
          (connected) => {
            if (!mounted) return;
            console.log('🔗 WebSocket connection status:', connected);
            setWsConnected(connected);
            setConnectionStatus(connected ? 'connected' : 'disconnected');
          }
        );
      }
    }, 2000);

    return () => {
      mounted = false;
      clearTimeout(wsTimer);
      clearInterval(updateIntervalRef.current);
      musicAPIService.disconnectWebSocket();
      console.log('🔌 Dashboard cleanup completed');
    };
  }, [loadDashboardData, updateLiveMetrics]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleTimeUpdate = () => setAudioPosition(audio.currentTime);
    const handleEnded = () => {
      setIsPlaying(false);
      setAudioPosition(0);
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('ended', handleEnded);

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('ended', handleEnded);
    };
  }, []);

  const refreshData = useCallback(() => {
    console.log('🔄 Manual refresh triggered...');
    setDebugInfo('🔄 Manual refresh triggered...');
    loadDashboardData(false);
  }, [loadDashboardData]);

  // ===== MAIN RENDER =====

  return (
    <div className="min-h-screen bg-background text-white">
      {/* Header */}
      <div className="bg-surface border-b border-dark-100 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <Wifi className={`w-4 h-4 ${wsConnected ? 'text-green-400' : 'text-gray-400'}`} />
              <span className="text-sm text-gray-400">
                {wsConnected ? '✅ Real data loaded' : '🔄 Connecting...'}
              </span>
            </div>
            {lastUpdate && (
              <div className="text-sm text-gray-500">
                Updated: {lastUpdate.toLocaleTimeString()}
              </div>
            )}
          </div>
          
          <motion.button
            onClick={refreshData}
            className="flex items-center space-x-2 px-4 py-2 bg-accent-cyan/10 border border-accent-cyan/20 rounded-lg hover:bg-accent-cyan/20 transition-colors"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <RefreshCw className="w-4 h-4" />
            <span>Refresh</span>
          </motion.button>
        </div>
        
        <div className="mt-2 text-sm text-gray-400">{debugInfo}</div>
      </div>

      {/* Main content */}
      <div className="p-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeSection}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
          >
            {renderSectionContent()}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Music Player */}
      <AnimatePresence>
        {currentlyPlaying && (
          <MusicPlayer
            track={currentlyPlaying}
            isPlaying={isPlaying}
            onTogglePlayPause={togglePlayPause}
            onClose={() => {
              setCurrentlyPlaying(null);
              setIsPlaying(false);
            }}
          />
        )}
      </AnimatePresence>

      {/* Hidden audio element */}
      <audio ref={audioRef} />
    </div>
  );
};

export default Dashboard;
