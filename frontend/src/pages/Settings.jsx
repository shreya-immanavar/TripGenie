import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { User, Lock, Save, Loader2, Info, LogOut, Camera, Mail, Phone, MapPin, Calendar, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import API_BASE_URL from '../config';
import { useNavigate } from 'react-router-dom';

export default function Settings() {
  const { user, token, login, logout } = useAuth();
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: user?.name || '',
    username: user?.username || '',
    phone: user?.phone || '',
    gender: user?.gender || '',
    dob: user?.dob || '',
    location: user?.location || '',
    profile_photo: user?.profile_photo || '',
    password: ''
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await axios.put(`${API_BASE_URL}/auth/update_profile`, form, {
        headers: { Authorization: `Bearer ${token}` }
      });
      alert(res.data.message);
      login(res.data.user, token);
      setForm({ ...form, password: '' });
    } catch (e) {
      alert(e.response?.data?.error || 'Profile update failed.');
    }
    setLoading(false);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 py-6 sm:py-12">

      {/* Header */}
      <div className="flex justify-between items-center mb-6 sm:mb-10">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="text-2xl sm:text-3xl font-bold mb-1">User Profile</h1>
          <p className="text-gray-400 text-sm sm:text-base">Manage your details and security.</p>
        </motion.div>

        <motion.button
          initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
          onClick={handleLogout}
          className="flex items-center gap-2 px-3 sm:px-4 py-2 bg-red-500/10 text-red-400 hover:bg-red-500/20 rounded-xl font-bold transition-colors text-sm"
        >
          <LogOut className="w-4 h-4 sm:w-5 sm:h-5" />
          <span className="hidden sm:inline">Logout</span>
        </motion.button>
      </div>

      <motion.form
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        onSubmit={handleSubmit}
        className="glass-panel p-4 sm:p-8 space-y-6"
      >

        {/* Avatar + Email row — horizontal on all screens */}
        <div className="flex items-center gap-4 sm:gap-6 pb-6 border-b border-white/5">
          {/* Avatar */}
          <div className="w-20 h-20 sm:w-28 sm:h-28 rounded-full overflow-hidden bg-white/5 border-2 border-white/10 flex items-center justify-center flex-shrink-0">
            {form.profile_photo ? (
              <img src={form.profile_photo} alt="Profile" className="w-full h-full object-cover" />
            ) : (
              <User className="w-8 h-8 sm:w-12 sm:h-12 text-gray-500" />
            )}
          </div>

          {/* Name + email stack */}
          <div className="flex-1 min-w-0">
            <p className="font-bold text-lg truncate">{user?.name || 'Your Name'}</p>
            <p className="text-gray-400 text-sm truncate">{user?.email || ''}</p>
            <span className="inline-block mt-1 text-[10px] font-bold uppercase tracking-wider text-accent bg-accent/10 px-2 py-0.5 rounded-full">
              {user?.username ? `@${user.username}` : 'Set username below'}
            </span>
          </div>
        </div>

        {/* Avatar URL + Email (read-only) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-xs font-medium text-gray-400 uppercase tracking-wider flex items-center gap-2">
              <Camera className="w-3 h-3" /> Avatar Image URL
            </label>
            <input
              placeholder="https://..."
              className="input-field text-sm"
              value={form.profile_photo}
              onChange={e => setForm({ ...form, profile_photo: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-medium text-gray-400 uppercase tracking-wider flex items-center gap-2">
              <Mail className="w-3 h-3" /> Email (Read Only)
            </label>
            <input
              disabled
              value={user?.email || ''}
              className="input-field text-sm opacity-50 cursor-not-allowed"
            />
          </div>
        </div>

        {/* Profile Fields Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-400 flex items-center gap-2">
              <User className="w-4 h-4" /> Full Name
            </label>
            <input
              required
              placeholder="John Doe"
              className="input-field"
              value={form.name}
              onChange={e => setForm({ ...form, name: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-400 flex items-center gap-2">
              <User className="w-4 h-4" /> Username
            </label>
            <input
              placeholder="@johndoe"
              className="input-field"
              value={form.username}
              onChange={e => setForm({ ...form, username: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-400 flex items-center gap-2">
              <Phone className="w-4 h-4" /> Phone Number
            </label>
            <input
              placeholder="+1 234 567 890"
              className="input-field"
              value={form.phone}
              onChange={e => setForm({ ...form, phone: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-400 flex items-center gap-2">
              <Users className="w-4 h-4" /> Gender
            </label>
            <select
              className="input-field appearance-none"
              value={form.gender}
              onChange={e => setForm({ ...form, gender: e.target.value })}
            >
              <option value="">Select Gender</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
              <option value="Prefer not to say">Prefer not to say</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-400 flex items-center gap-2">
              <Calendar className="w-4 h-4" /> Date of Birth
            </label>
            <input
              type="date"
              className="input-field"
              value={form.dob}
              onChange={e => setForm({ ...form, dob: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-400 flex items-center gap-2">
              <MapPin className="w-4 h-4" /> Location
            </label>
            <input
              placeholder="City, Country"
              className="input-field"
              value={form.location}
              onChange={e => setForm({ ...form, location: e.target.value })}
            />
          </div>

          {/* Password — full width */}
          <div className="space-y-2 sm:col-span-2 pt-4 border-t border-white/5">
            <label className="text-sm font-medium text-gray-400 flex items-center gap-2">
              <Lock className="w-4 h-4" /> Change Password
            </label>
            <input
              type="password"
              placeholder="Leave blank to keep current password"
              className="input-field"
              value={form.password}
              onChange={e => setForm({ ...form, password: e.target.value })}
            />
            <p className="text-xs text-gray-500 flex items-start gap-1 mt-1">
              <Info className="w-3 h-3 mt-0.5 shrink-0" />
              Must be 8+ characters with uppercase, lowercase, numbers, and special characters.
            </p>
          </div>
        </div>

        {/* Save Button */}
        <div className="pt-2">
          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 bg-accent hover:bg-accent/90 text-white rounded-xl font-bold transition-all disabled:opacity-50 flex items-center justify-center gap-2 text-base"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <><Save className="w-5 h-5" /> Save Profile</>}
          </button>
        </div>
      </motion.form>
    </div>
  );
}
