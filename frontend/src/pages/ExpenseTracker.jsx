import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Wallet, PieChart, Plus, Edit2, Check, TrendingUp, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import API_BASE_URL from '../config';
import { ExpenseDonutChart, ExpenseTrendChart } from '../components/ExpenseCharts';

export default function ExpenseTracker() {
  const { user, token } = useAuth();
  const [expenses, setExpenses] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ category: 'Food', amount: '', description: '' });
  
  // Dynamic Budget Settings
  const [budget, setBudget] = useState(() => {
    const stored = localStorage.getItem('trip_budget');
    return stored ? parseFloat(stored) : 50000;
  });
  const [showEditBudget, setShowEditBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState(budget);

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
    if (token) fetchExpenses();
  }, [token]);

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      const res = await axios.post(`${API_BASE_URL}/expenses/add`, {
        ...form,
        user_id: user.id,
        trip_id: 'latest' // Simplified
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setExpenses([...expenses, { ...form, _id: res.data.id, amount: parseFloat(form.amount), date: new Date().toISOString() }]);
      setShowAdd(false);
      setForm({ category: 'Food', amount: '', description: '' });
    } catch (e) {
      alert("Error adding expense");
    }
  };

  const saveBudget = () => {
    const val = parseFloat(budgetInput);
    if (!isNaN(val) && val > 0) {
      localStorage.setItem('trip_budget', val);
      setBudget(val);
      setShowEditBudget(false);
    }
  };

  const total = expenses.reduce((sum, exp) => sum + exp.amount, 0);
  const budgetPerc = total > 0 ? (total / budget) * 100 : 0;
  const isOverBudget = total > budget;

  // Process data for charts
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

  // Calculate cumulative trend data
  const getTrendData = () => {
    if (isPreviewMode) {
      return [
        { label: 'Day 1', value: 3000 },
        { label: 'Day 2', value: 8500 },
        { label: 'Day 3', value: 14000 },
        { label: 'Day 4', value: 22000 },
        { label: 'Day 5', value: 32500 },
      ];
    }

    const sorted = [...expenses].sort((a, b) => new Date(a.date) - new Date(b.date));
    const groupedDaily = {};
    sorted.forEach(exp => {
      const dateLabel = new Date(exp.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      groupedDaily[dateLabel] = (groupedDaily[dateLabel] || 0) + exp.amount;
    });

    const list = [];
    let runningTotal = 0;
    Object.entries(groupedDaily).forEach(([label, amount]) => {
      runningTotal += amount;
      list.push({ label, value: runningTotal });
    });
    return list;
  };

  const trendData = getTrendData();

  return (
    <div className="max-w-6xl mx-auto px-6 py-12">
      {/* Top Header */}
      <div className="flex justify-between items-end mb-12">
        <div>
          <h1 className="text-4xl font-bold mb-2 text-white">Expense Tracker</h1>
          <p className="text-gray-400">Keep your trip budget under control with real-time tracking.</p>
        </div>
        <button 
          onClick={() => setShowAdd(!showAdd)}
          className="glass-btn-primary px-6 py-3 flex items-center gap-2"
        >
          <Plus className="w-5 h-5" /> Add Expense
        </button>
      </div>

      {/* Analytics Dashboard Grid */}
      <div className="grid md:grid-cols-3 gap-6 mb-12">
        
        {/* Card 1: Budget and Balance Status */}
        <div className="glass-panel p-6 flex flex-col justify-between relative overflow-hidden bg-gradient-to-br from-accent/5 to-transparent">
          <div>
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-accent/10 rounded-xl text-accent">
                  <Wallet className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-[10px] text-gray-500 uppercase font-black tracking-wider">Total Spent</p>
                  <h3 className="text-3xl font-extrabold text-white">₹{total.toLocaleString()}</h3>
                </div>
              </div>
            </div>

            {/* Progress Bar Area */}
            <div className="space-y-2 mt-4">
              <div className="flex justify-between text-xs font-bold text-gray-400">
                <span>Trip Budget Progress</span>
                <span className={isOverBudget ? 'text-red-400' : 'text-accent'}>
                  {budgetPerc.toFixed(0)}%
                </span>
              </div>
              <div className="h-3 bg-white/5 rounded-full overflow-hidden p-0.5 border border-white/5">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(budgetPerc, 100)}%` }}
                  transition={{ duration: 0.8 }}
                  className={`h-full rounded-full ${isOverBudget ? 'bg-gradient-to-r from-red-500 to-rose-600' : 'bg-gradient-to-r from-accent to-accent-purple'}`} 
                />
              </div>
              <div className="flex items-center justify-between pt-1">
                {showEditBudget ? (
                  <div className="flex items-center gap-2 mt-1">
                    <input 
                      type="number"
                      value={budgetInput}
                      onChange={e => setBudgetInput(e.target.value)}
                      className="w-24 bg-black/40 border border-white/10 text-white text-xs px-2 py-1 rounded"
                    />
                    <button onClick={saveBudget} className="p-1 bg-green-500/20 text-green-400 rounded hover:bg-green-500/30">
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <p className="text-[11px] text-gray-500 font-semibold flex items-center gap-1.5 mt-1">
                    Budget Limit: <span className="text-gray-300 font-bold">₹{budget.toLocaleString()}</span>
                    <button onClick={() => { setBudgetInput(budget); setShowEditBudget(true); }} className="hover:text-white text-gray-500">
                      <Edit2 className="w-3 h-3 cursor-pointer" />
                    </button>
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Budget Limit Status Messages */}
          {isOverBudget ? (
            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-2.5 mt-6">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <p className="text-[10px] text-red-300 leading-normal font-semibold">
                Careful! You have exceeded your trip budget limit by ₹{(total - budget).toLocaleString()}!
              </p>
            </div>
          ) : (
            <div className="p-3 bg-green-500/5 border border-green-500/10 rounded-xl flex items-start gap-2.5 mt-6">
              <TrendingUp className="w-4 h-4 text-green-400 shrink-0 mt-0.5" />
              <p className="text-[10px] text-green-300 leading-normal font-semibold">
                Good job! You still have ₹{(budget - total).toLocaleString()} remaining to spend.
              </p>
            </div>
          )}
        </div>

        {/* Card 2: Interactive Donut Chart */}
        <div className="glass-panel p-6 flex flex-col items-center justify-between relative overflow-hidden">
          {isPreviewMode && (
            <div className="absolute top-4 right-4 z-10 flex items-center gap-1 bg-amber-400/10 border border-amber-400/20 text-amber-400 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider">
              Preview Mode
            </div>
          )}
          <div className="w-full flex items-center gap-2 mb-4">
            <PieChart className="w-4 h-4 text-accent-purple" />
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest">Category Distribution</h4>
          </div>
          <div className="w-full flex-1 flex items-center justify-center min-h-[220px]">
            <ExpenseDonutChart data={donutData} />
          </div>
          {isPreviewMode && (
            <p className="text-[9px] text-gray-500 italic text-center mt-2">
              Log your first expense to view your real category breakdown.
            </p>
          )}
        </div>

        {/* Card 3: Interactive Area Trend Chart */}
        <div className="glass-panel p-6 flex flex-col items-center justify-between relative overflow-hidden">
          {isPreviewMode && (
            <div className="absolute top-4 right-4 z-10 flex items-center gap-1 bg-amber-400/10 border border-amber-400/20 text-amber-400 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider">
              Preview Mode
            </div>
          )}
          <div className="w-full flex items-center gap-2 mb-4">
            <TrendingUp className="w-4 h-4 text-accent" />
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest">Spending Growth Timeline</h4>
          </div>
          <div className="w-full flex-1 flex items-center justify-center min-h-[220px]">
            <ExpenseTrendChart data={trendData} />
          </div>
          {isPreviewMode && (
            <p className="text-[9px] text-gray-500 italic text-center mt-2">
              Timeline will trace spending growth chronologically as logged.
            </p>
          )}
        </div>

      </div>

      {/* Adding & Listing Section */}
      <div className="space-y-6">
        {showAdd && (
          <motion.form 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            onSubmit={handleAdd}
            className="glass-panel p-6 grid grid-cols-1 md:grid-cols-4 gap-4 items-end border-accent/30"
          >
            <div className="space-y-2">
              <label className="text-xs font-bold text-gray-500 uppercase">Category</label>
              <select 
                className="input-field py-2"
                value={form.category}
                onChange={e => setForm({...form, category: e.target.value})}
              >
                {categories.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-gray-500 uppercase">Amount</label>
              <input 
                required type="number" 
                className="input-field py-2"
                value={form.amount}
                onChange={e => setForm({...form, amount: e.target.value})}
              />
            </div>
            <div className="space-y-2 md:col-span-1">
              <label className="text-xs font-bold text-gray-500 uppercase">Description</label>
              <input 
                className="input-field py-2"
                value={form.description}
                onChange={e => setForm({...form, description: e.target.value})}
              />
            </div>
            <button type="submit" className="glass-btn-primary py-2 px-4">Save</button>
          </motion.form>
        )}

        <div className="glass-panel overflow-hidden">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-white/5 bg-white/5">
                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Date</th>
                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Category</th>
                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Description</th>
                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {expenses.length === 0 ? (
                <tr>
                  <td colSpan="4" className="px-6 py-20 text-center text-gray-500 italic">No expenses logged yet.</td>
                </tr>
              ) : (
                expenses.map(exp => (
                  <tr key={exp._id} className="hover:bg-white/5 transition-colors">
                    <td className="px-6 py-4 text-sm text-gray-400">
                      {new Date(exp.date).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4">
                      <span 
                        className="px-2 py-1 text-[10px] font-bold rounded uppercase"
                        style={{
                          backgroundColor: `${categoryColors[exp.category]}15`,
                          color: categoryColors[exp.category],
                        }}
                      >
                        {exp.category}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-300">{exp.description}</td>
                    <td className="px-6 py-4 text-sm font-bold text-white text-right">₹{exp.amount.toLocaleString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

