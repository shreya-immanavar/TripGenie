import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  Map, Calendar, Wallet, Globe, 
  TrendingUp, Clock, ChevronRight, Star, PieChart,
  Heart, Bookmark, Sparkles, ThumbsUp
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import API_BASE_URL from '../config';
import { ExpenseDonutChart, DestinationPopularityChart } from '../components/ExpenseCharts';

export default function Dashboard() {
  const { user, token } = useAuth();
  const [trips, setTrips] = useState([]);
  const [allTrips, setAllTrips] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [popularityData, setPopularityData] = useState([]);
  
  // ML Recommendations States
  const [recommendations, setRecommendations] = useState([]);
  const [recLoading, setRecLoading] = useState(false);
  const [userInteractions, setUserInteractions] = useState({});

  const categories = ['Food', 'Transport', 'Stay', 'Activities', 'Shopping', 'Other'];
  
  const categoryColors = {
    Food: '#ff9f43',
    Transport: '#58a6ff',
    Stay: '#bb86fc',
    Activities: '#4cd137',
    Shopping: '#00d2d3',
    Other: '#ff7675',
  };

  useEffect(() => {
    const fetchRecentTrips = async () => {
      try {
        const res = await axios.get(`${API_BASE_URL}/trips/all`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setAllTrips(res.data);
        setTrips(res.data.slice(0, 3));
      } catch (e) {
        console.error(e);
      }
    };
    const fetchExpenses = async () => {
      try {
        const res = await axios.get(`${API_BASE_URL}/expenses/trip/latest`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setExpenses(res.data);
      } catch (e) {
        console.error(e);
      }
    };
    const fetchPopularity = async () => {
      try {
        const res = await axios.get(`${API_BASE_URL}/trips/global/popularity`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        
        const colors = ['#ff9f43', '#58a6ff', '#bb86fc', '#4cd137', '#00d2d3', '#ff7675'];
        const maxUsers = Math.max(...res.data.map(item => item.count), 1);
        
        const formatted = res.data.slice(0, 5).map((item, idx) => {
          const pct = Math.round((item.count / maxUsers) * 100);
          return {
            label: item.label,
            value: pct,
            growth: `${item.count} User${item.count > 1 ? 's' : ''}`,
            color: colors[idx % colors.length],
          };
        });
        setPopularityData(formatted);
      } catch (e) {
        console.error("Error loading popularity data:", e);
      }
    };

    if (token) {
      fetchRecentTrips();
      fetchExpenses();
      fetchPopularity();
    }
  }, [token]);

  // Load ML Recommendations dynamically
  useEffect(() => {
    const fetchRecommendations = async () => {
      setRecLoading(true);
      try {
        let dest = "Munnar";
        let interests = "Nature, Adventure, Spiritual";
        let travelType = "Solo";
        let budget = "Mid-range";

        if (allTrips.length > 0) {
          // Select most recent trip destination as context for personalized recommendations
          const latestTrip = allTrips[0];
          dest = latestTrip.destination ? latestTrip.destination.split(',')[0].trim() : "Munnar";
          if (latestTrip.form_details) {
            interests = latestTrip.form_details.interests || interests;
            travelType = latestTrip.form_details.travelType || travelType;
            budget = latestTrip.form_details.budget || budget;
          }
        }

        const res = await axios.post(`${API_BASE_URL}/ml/recommendations`, {
          destination: dest,
          interests: interests,
          travelType: travelType,
          budget: budget,
          limit: 3
        }, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setRecommendations(res.data);
      } catch (e) {
        console.error("Error loading recommendations:", e);
      }
      setRecLoading(false);
    };

    if (token && allTrips.length >= 0) {
      fetchRecommendations();
    }
  }, [token, allTrips]);

  // Interaction handlers
  const handleLike = async (placeName) => {
    const isLiked = userInteractions[placeName]?.liked;
    const nextVal = isLiked ? 0.0 : 1.0;
    
    setUserInteractions(prev => ({
      ...prev,
      [placeName]: { ...prev[placeName], liked: !isLiked }
    }));

    try {
      await axios.post(`${API_BASE_URL}/ml/interact`, {
        place_name: placeName,
        interaction_type: 'like',
        value: nextVal
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
    } catch (e) {
      console.error("Error logging like:", e);
      setUserInteractions(prev => ({
        ...prev,
        [placeName]: { ...prev[placeName], liked: isLiked }
      }));
    }
  };

  const handleSavePlace = async (placeName) => {
    const isSaved = userInteractions[placeName]?.saved;
    const nextVal = isSaved ? 0.0 : 1.0;

    setUserInteractions(prev => ({
      ...prev,
      [placeName]: { ...prev[placeName], saved: !isSaved }
    }));

    try {
      await axios.post(`${API_BASE_URL}/ml/interact`, {
        place_name: placeName,
        interaction_type: 'save',
        value: nextVal
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
    } catch (e) {
      console.error("Error logging save:", e);
      setUserInteractions(prev => ({
        ...prev,
        [placeName]: { ...prev[placeName], saved: isSaved }
      }));
    }
  };

  const handleRatePlace = async (placeName, ratingValue) => {
    setUserInteractions(prev => ({
      ...prev,
      [placeName]: { ...prev[placeName], rating: ratingValue }
    }));

    try {
      await axios.post(`${API_BASE_URL}/ml/interact`, {
        place_name: placeName,
        interaction_type: 'rate',
        value: ratingValue
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
    } catch (e) {
      console.error("Error logging rate:", e);
    }
  };

  // Total spent stat card value calculation
  const totalSpent = expenses.reduce((sum, e) => sum + e.amount, 0);

  // Donut data processing
  const isPreviewMode = expenses.length === 0;
  
  const donutData = isPreviewMode 
    ? [
      { label: 'Stay', value: 15000, color: '#bb86fc' },
      { label: 'Transport', value: 8000, color: '#58a6ff' },
      { label: 'Food', value: 4500, color: '#ff9f43' },
      { label: 'Activities', value: 3500, color: '#4cd137' },
      { label: 'Shopping', value: 2000, color: '#00d2d3' },
      { label: 'Other', value: 1500, color: '#ff7675' },
    ]
    : categories.map(cat => {
        const catTotal = expenses.filter(e => e.category === cat).reduce((s, e) => s + e.amount, 0);
        return {
          label: cat,
          value: catTotal,
          color: categoryColors[cat] || '#8b949e',
        };
      });

  // Group and count destinations for popularity bar chart
  const getPopularityData = () => {
    if (popularityData.length === 0) {
      return [
        { label: 'Kyoto', value: 92, growth: '12 Users', color: '#ff9f43' },
        { label: 'Bali', value: 85, growth: '8 Users', color: '#58a6ff' },
        { label: 'Lisbon', value: 74, growth: '6 Users', color: '#bb86fc' },
        { label: 'Paris', value: 68, growth: '5 Users', color: '#4cd137' },
        { label: 'Rome', value: 58, growth: '4 Users', color: '#00d2d3' },
      ];
    }
    return popularityData;
  };

  const chartPopularityData = getPopularityData();

  return (
    <div className="max-w-6xl mx-auto px-6 py-12">
      <div className="mb-12">
        <h1 className="text-4xl font-bold mb-2 text-white">Welcome back, {user?.name}! ✈️</h1>
        <p className="text-gray-400">Your next adventure is just a few clicks away.</p>
      </div>

      <div className="grid md:grid-cols-4 gap-6 mb-12">
        <StatCard icon={<Map className="text-accent" />} label="Trips Planned" value={allTrips.length} />
        <StatCard icon={<Globe className="text-accent-purple" />} label="Cities Explored" value="12" />
        <StatCard icon={<Wallet className="text-green-400" />} label="Total Spent" value={`₹${totalSpent.toLocaleString()}`} />
        <StatCard icon={<Star className="text-yellow-400" />} label="Experience Level" value="Pro" />
      </div>

      {/* ==========================================
          HYBRID ML RECOMMENDATIONS SECTION
         ========================================== */}
      <motion.div 
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="mb-12"
      >
        <div className="flex justify-between items-center mb-6">
          <div>
            <h2 className="text-2xl font-bold text-white flex items-center gap-2">
              <Sparkles className="w-6 h-6 text-yellow-400 animate-pulse" /> Places You May Like
            </h2>
            <p className="text-xs text-gray-400">AI-powered destinations personalized for your travel tastes.</p>
          </div>
        </div>

        {recLoading ? (
          <div className="glass-panel p-12 text-center flex flex-col items-center justify-center min-h-[220px]">
            <div className="w-10 h-10 border-4 border-accent border-t-transparent rounded-full animate-spin mb-4"></div>
            <p className="text-sm text-gray-400 italic">Curating your custom recommendations...</p>
          </div>
        ) : recommendations.length === 0 ? (
          <div className="glass-panel p-10 text-center flex flex-col justify-center min-h-[180px] bg-gradient-to-br from-accent/5 to-transparent">
            <p className="text-gray-400 italic mb-2">No personalized spots found yet.</p>
            <p className="text-xs text-gray-500 max-w-md mx-auto">Plan a trip using the generator above to kickstart the Hybrid recommendation system vector space!</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-3 gap-6">
            {recommendations.map((place, idx) => {
              const placeState = userInteractions[place.place_name] || {};
              const rating = placeState.rating || 0;
              const liked = placeState.liked;
              const saved = placeState.saved;

              return (
                <motion.div
                  key={place.place_name}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.1 }}
                  className="glass-panel p-5 relative overflow-hidden flex flex-col justify-between group hover:border-accent-purple/40 hover:shadow-lg hover:shadow-accent-purple/5 transition-all duration-300"
                >
                  <div>
                    {/* Header Action Row */}
                    <div className="flex justify-between items-start mb-3">
                      <span className="px-2.5 py-1 text-[10px] font-bold rounded-full bg-accent-purple/10 text-accent-purple tracking-wide uppercase">
                        {place.category}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleLike(place.place_name)}
                          className="p-1.5 rounded-full bg-white/5 hover:bg-red-500/10 text-gray-400 hover:text-red-500 transition-colors"
                          title="Like Place"
                        >
                          <Heart className={`w-4 h-4 ${liked ? "fill-red-500 text-red-500" : ""}`} />
                        </button>
                        <button
                          onClick={() => handleSavePlace(place.place_name)}
                          className="p-1.5 rounded-full bg-white/5 hover:bg-accent/10 text-gray-400 hover:text-accent transition-colors"
                          title="Save Place"
                        >
                          <Bookmark className={`w-4 h-4 ${saved ? "fill-accent text-accent" : ""}`} />
                        </button>
                      </div>
                    </div>

                    <h3 className="text-lg font-bold text-white mb-1.5 group-hover:text-accent transition-colors">
                      {place.place_name}
                    </h3>
                    <p className="text-xs text-gray-400 line-clamp-3 leading-relaxed mb-4">
                      {place.description}
                    </p>
                  </div>

                  {/* Rating Stars & Match Score Row */}
                  <div className="pt-4 border-t border-white/5 flex items-center justify-between mt-auto">
                    {/* Dynamic Rating Stars */}
                    <div className="flex flex-col gap-1">
                      <span className="text-[9px] text-gray-500 uppercase font-extrabold tracking-wider">Your Rating</span>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            onClick={() => handleRatePlace(place.place_name, star)}
                            className="text-gray-600 hover:text-yellow-400 transition-colors"
                          >
                            <Star className={`w-3.5 h-3.5 ${star <= (rating || Math.round(place.rating || 4)) ? "fill-yellow-400 text-yellow-400" : "text-gray-600"}`} />
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Hybrid Match Score Badge */}
                    <div className="text-right flex flex-col items-end">
                      <span className="text-[9px] text-gray-500 uppercase font-extrabold tracking-wider">AI Match</span>
                      <span className="text-sm font-black text-accent flex items-center gap-0.5">
                        {Math.round((place.match_score || 0.8) * 100)}%
                      </span>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </motion.div>

      {/* Main Grid: Recent Trips, Budget Overview, Smart Insights */}
      <div className="grid lg:grid-cols-3 md:grid-cols-2 grid-cols-1 gap-8">
        
        {/* Column 1: Recent Trips */}
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-2xl font-bold text-white">Recent Itineraries</h2>
            <Link to="/saved" className="text-accent text-sm font-medium hover:underline flex items-center gap-1">
              View All <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="space-y-4">
            {trips.length === 0 ? (
              <div className="glass-panel p-8 text-center flex flex-col justify-center min-h-[300px]">
                <p className="text-gray-500 mb-6">No trips planned yet.</p>
                <Link to="/plan" className="glass-btn-primary px-8 py-2.5">Create First Trip</Link>
              </div>
            ) : (
              trips.map((trip, idx) => (
                <motion.div 
                  key={trip._id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  className="glass-panel p-5 flex items-center justify-between group hover:border-accent/30 transition-all cursor-pointer"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-accent/10 flex items-center justify-center text-accent shrink-0">
                      <Calendar className="w-6 h-6" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base font-bold mb-0.5 truncate text-white">{trip.destination}</h3>
                      <p className="text-xs text-gray-400">{trip.form_details?.startDate} • {trip.form_details?.days} Days</p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-600 group-hover:text-accent transition-colors shrink-0" />
                </motion.div>
              ))
            )}
          </div>
        </div>

        {/* Column 2: Budget Overview Chart */}
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-2xl font-bold flex items-center gap-2 text-white">
              <PieChart className="w-5 h-5 text-accent-purple" /> Trip Budget
            </h2>
            <Link to="/expenses" className="text-accent-purple text-sm font-medium hover:underline flex items-center gap-1">
              Tracker <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="glass-panel p-6 flex flex-col items-center justify-center min-h-[300px] relative overflow-hidden bg-gradient-to-br from-accent-purple/5 to-transparent">
            {isPreviewMode && (
              <span className="absolute top-3 right-3 bg-amber-400/10 border border-amber-400/20 text-amber-400 px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-wider">
                Preview
              </span>
            )}
            <div className="w-full flex justify-center scale-90 -mt-2">
              <ExpenseDonutChart data={donutData} />
            </div>
            {isPreviewMode && (
              <p className="text-[9px] text-gray-500 italic text-center mt-2">
                Log real expenses in the tracker to view live sync.
              </p>
            )}
          </div>
        </div>

        {/* Column 3: Smart Insights */}
        <div className="space-y-6">
          <h2 className="text-2xl font-bold text-white">Smart Insights</h2>
          
          <div className="glass-panel p-6 bg-gradient-to-br from-accent/5 to-transparent">
            <h3 className="text-sm font-bold mb-4 flex items-center gap-2 text-accent">
              <TrendingUp className="w-4 h-4" /> Destination Popularity
            </h3>
            <DestinationPopularityChart data={chartPopularityData} />
          </div>

          <div className="glass-panel p-6">
            <h3 className="text-sm font-bold mb-3 flex items-center gap-2 text-accent-purple">
              <Clock className="w-4 h-4" /> Next Planning Tip
            </h3>
            <p className="text-xs text-gray-400 leading-normal italic">
              "Booking your Paris flights 3 months in advance can save you up to 25% on peak season costs."
            </p>
          </div>
        </div>

      </div>
    </div>
  );
}

function StatCard({ icon, label, value }) {
  return (
    <div className="glass-panel p-5">
      <div className="flex items-center gap-4">
        <div className="p-2.5 bg-white/5 rounded-xl text-white shrink-0">{icon}</div>
        <div className="min-w-0">
          <p className="text-[10px] text-gray-500 font-bold uppercase tracking-wider truncate">{label}</p>
          <p className="text-xl font-extrabold text-white truncate">{value}</p>
        </div>
      </div>
    </div>
  );
}
