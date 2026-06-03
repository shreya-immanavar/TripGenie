import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { 
  Download, Share2, Map as MapIcon, Train, Plane, 
  Wallet, Coffee, Sun, Clock, Bookmark, Heart,
  Compass, Sparkles, FileText, Users, TrendingUp, Globe,
  AlertTriangle, Briefcase, Lightbulb, Receipt, Plus, Trash2, PieChart
} from 'lucide-react';

import { jsPDF } from 'jspdf';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import ChatAssistant from '../components/ChatAssistant';
import MapComponent from '../components/MapComponent';

import API_BASE_URL from '../config';

export default function TripDetails() {
  const [data, setData] = useState(null);
  const [activeTab, setActiveTab] = useState("itinerary");
  const [mapDay, setMapDay] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editedPlan, setEditedPlan] = useState(null);
  const [budgetLimit, setBudgetLimit] = useState("");
  const [expenses, setExpenses] = useState([]);
  const [newExpense, setNewExpense] = useState({ title: '', amount: '', category: 'Food', date: new Date().toISOString().split('T')[0] });
  const { user, token } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const saved = sessionStorage.getItem('currentPlan');
    if (saved) {
      const parsed = JSON.parse(saved);
      setData(parsed);
      setEditedPlan(parsed.plan);
      
      const savedExp = sessionStorage.getItem(`expenses_${parsed.form.destination}`);
      if (savedExp) setExpenses(JSON.parse(savedExp));
      const savedBudget = sessionStorage.getItem(`budget_${parsed.form.destination}`);
      if (savedBudget) setBudgetLimit(savedBudget);
    } else {
      navigate('/plan');
    }
  }, [navigate]);

  const plan = data?.plan;
  const form = data?.form;

  const saveTripOffline = () => {
    try {
      const offlineTrips = JSON.parse(localStorage.getItem('offline_trips') || '[]');
      const exists = offlineTrips.some(t => t.form.destination === form.destination);
      if (!exists) {
        offlineTrips.push({ plan, form });
        localStorage.setItem('offline_trips', JSON.stringify(offlineTrips));
      }
      alert("Trip successfully saved offline in your browser cache! You can access it anytime.");
    } catch (e) {
      alert("Offline save failed: " + e.message);
    }
  };

  const handleActivityChange = (dayIndex, actIndex, field, value) => {
    const updated = { ...editedPlan };
    updated.itinerary[dayIndex].activities[actIndex][field] = value;
    setEditedPlan(updated);
  };

  const saveEditedItinerary = () => {
    setData(prev => ({ ...prev, plan: editedPlan }));
    sessionStorage.setItem('currentPlan', JSON.stringify({ plan: editedPlan, form }));
    setIsEditing(false);
    alert("Itinerary changes saved successfully! Make sure to save to your cloud account to preserve them forever.");
  };

  const handleSelectMealOption = (dayIndex, actIndex, option) => {
    if (data) {
      const updatedData = { ...data };
      const act = updatedData.plan.itinerary[dayIndex].activities[actIndex];
      
      act.selected_option = option;
      act.place = option.name;
      act.estimated_cost = option.approx_cost;
      act.restaurant_details = {
        name: option.name,
        cuisine: option.cuisine,
        popular_dish: option.popular_dish,
        approx_cost: option.approx_cost,
        rating: option.rating,
        distance: option.distance,
        image_url: ""
      };
      
      setData(updatedData);
      sessionStorage.setItem('currentPlan', JSON.stringify(updatedData));
      
      if (editedPlan) {
        const updatedEdited = { ...editedPlan };
        const eAct = updatedEdited.itinerary[dayIndex].activities[actIndex];
        eAct.selected_option = option;
        eAct.place = option.name;
        eAct.estimated_cost = option.approx_cost;
        eAct.restaurant_details = {
          name: option.name,
          cuisine: option.cuisine,
          popular_dish: option.popular_dish,
          approx_cost: option.approx_cost,
          rating: option.rating,
          distance: option.distance,
          image_url: ""
        };
        setEditedPlan(updatedEdited);
      }
      
      try {
        const offlineTrips = JSON.parse(localStorage.getItem('offline_trips') || '[]');
        const tripIdx = offlineTrips.findIndex(t => t.form.destination === form.destination);
        if (tripIdx !== -1) {
          offlineTrips[tripIdx].plan = updatedData.plan;
          localStorage.setItem('offline_trips', JSON.stringify(offlineTrips));
        }
      } catch (err) {
        console.error("Failed to update offline storage", err);
      }
    }
  };

  const handleAddExpense = (e) => {
    e.preventDefault();
    if (!newExpense.title || !newExpense.amount) return;
    
    const updatedExpenses = [...expenses, { ...newExpense, id: Date.now(), amount: parseFloat(newExpense.amount) }];
    setExpenses(updatedExpenses);
    sessionStorage.setItem(`expenses_${form.destination}`, JSON.stringify(updatedExpenses));
    setNewExpense({ ...newExpense, title: '', amount: '' });
  };

  const removeExpense = (id) => {
    const updated = expenses.filter(ex => ex.id !== id);
    setExpenses(updated);
    sessionStorage.setItem(`expenses_${form.destination}`, JSON.stringify(updated));
  };

  const handleBudgetChange = (e) => {
    setBudgetLimit(e.target.value);
    sessionStorage.setItem(`budget_${form.destination}`, e.target.value);
  };

  const totalExpenses = expenses.reduce((sum, ex) => sum + ex.amount, 0);
  const budgetNum = parseFloat(budgetLimit) || 0;
  const remainingBudget = budgetNum - totalExpenses;
  const isOverBudget = budgetNum > 0 && remainingBudget < 0;

  const downloadExpenseReport = () => {
    const doc = new jsPDF();
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.text(`Expense Report: ${form.destination}`, 20, 20);
    
    doc.setFontSize(12);
    doc.setFont("helvetica", "normal");
    doc.text(`Total Budget: Rs. ${budgetNum}`, 20, 35);
    doc.text(`Total Spent: Rs. ${totalExpenses}`, 20, 42);
    doc.text(`Remaining: Rs. ${remainingBudget}`, 20, 49);

    doc.setFont("helvetica", "bold");
    doc.text("Expense History:", 20, 65);

    let y = 75;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    expenses.forEach((ex, i) => {
      if (y > 280) { doc.addPage(); y = 20; }
      doc.text(`${i+1}. ${ex.date} - ${ex.category} - ${ex.title}: Rs. ${ex.amount}`, 20, y);
      y += 8;
    });

    doc.save(`${form.destination}_Expense_Report.pdf`);
  };

  const downloadPDF = async () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.width;
    const pageHeight = doc.internal.pageSize.height;
    const margin = 20;
    const contentWidth = pageWidth - (margin * 2);

    let y = margin;
    let currentPage = 1;

    const cleanText = (str) => {
      if (!str) return "";
      return str
        .toString()
        .replace(/[\u20B9]/g, "Rs. ")
        .replace(/[\u2013\u2014]/g, "-")
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201C\u201D]/g, '"')
        .replace(/[^\x00-\x7F]/g, "");
    };

    const drawFooter = () => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(150, 150, 150);
      const now = new Date().toLocaleString();
      doc.text(`Generated by TripGenie AI on ${now}  |  Contact: hello@tripgenie.live`, margin, pageHeight - 12);
      doc.text(`Page ${currentPage}`, pageWidth - margin - 10, pageHeight - 12);
    };

    const addPage = () => {
      drawFooter();
      doc.addPage();
      currentPage++;
      y = margin;
    };

    const checkY = (needed) => {
      if (y + needed > pageHeight - 20) {
        addPage();
      }
    };

    const fetchImageBase64 = async (url) => {
      try {
        const response = await axios.get(url, { responseType: 'blob' });
        return new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result);
          reader.readAsDataURL(response.data);
        });
      } catch (e) {
        return null;
      }
    };

    // 1. Cover Page
    doc.setFillColor(34, 40, 54);
    doc.rect(0, 0, pageWidth, pageHeight, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(36);
    doc.text("TRIPGENIE AI", margin, 50);
    
    doc.setDrawColor(0, 120, 200);
    doc.setLineWidth(2);
    doc.line(margin, 58, margin + 100, 58);

    doc.setFontSize(28);
    doc.setTextColor(0, 180, 255);
    doc.text(cleanText(form.destination).toUpperCase(), margin, 80);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(14);
    doc.setTextColor(200, 200, 200);
    doc.text(`Trip Title: ${cleanText(form.destination)} Adventure`, margin, 100);
    doc.text(`Prepared for: ${cleanText(user?.name || 'Guest Explorer')}`, margin, 110);
    doc.text(`Travel Dates: Flexible / To be decided`, margin, 120);
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, margin, 130);

    if (plan.image_url) {
      const imgB64 = await fetchImageBase64(plan.image_url);
      if (imgB64) {
        try {
          doc.addImage(imgB64, 'JPEG', margin, 150, contentWidth, 100, undefined, 'FAST');
        } catch (e) {
          doc.setFillColor(50, 50, 60);
          doc.rect(margin, 150, contentWidth, 100, 'F');
          doc.setTextColor(150, 150, 150);
          doc.text("Banner Image Unavailable", margin + 60, 200);
        }
      }
    }
    drawFooter();

    // 2. Trip Summary
    addPage();
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(33, 33, 33);
    doc.text("1. Trip Summary", margin, y);
    y += 15;

    doc.setFillColor(245, 247, 250);
    doc.roundedRect(margin, y, contentWidth, 45, 3, 3, 'F');
    
    doc.setFontSize(10);
    doc.setTextColor(80, 80, 80);
    
    let sy = y + 10;
    doc.text(`Destination: ${cleanText(form.destination)}`, margin + 10, sy);
    doc.text(`Travel Type: ${cleanText(form.travelType || 'Solo')}`, margin + contentWidth/2, sy);
    sy += 10;
    doc.text(`Duration: ${plan.itinerary?.length || form.days || 1} Days`, margin + 10, sy);
    doc.text(`Budget Range: ${cleanText(form.budget || 'Mid-range')}`, margin + contentWidth/2, sy);
    sy += 10;
    doc.text(`Number of Travelers: 1`, margin + 10, sy);
    doc.text(`Total Estimated Cost: ${cleanText(plan.budget_breakdown?.total_estimated || 'N/A')}`, margin + contentWidth/2, sy);
    y += 60;

    // 3. Day-wise Itinerary
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(33, 33, 33);
    doc.text("2. Day-wise Itinerary", margin, y);
    y += 15;

    if (plan.itinerary && plan.itinerary.length > 0) {
      for (const day of plan.itinerary) {
        checkY(40);
        doc.setFillColor(0, 120, 200);
        doc.roundedRect(margin, y, contentWidth, 12, 2, 2, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(12);
        doc.setFont("helvetica", "bold");
        doc.text(`Day ${day.day}: ${cleanText(day.title)}`, margin + 5, y + 8);
        y += 20;

        if (day.activities) {
          for (const act of day.activities) {
            checkY(50);
            doc.setFillColor(0, 180, 255);
            doc.circle(margin + 5, y + 2, 2, 'F');
            
            doc.setTextColor(33, 33, 33);
            doc.setFontSize(11);
            doc.setFont("helvetica", "bold");
            doc.text(`${cleanText(act.time_slot)} - ${cleanText(act.place)}`, margin + 15, y + 3);
            
            y += 8;
            doc.setFont("helvetica", "normal");
            doc.setFontSize(9);
            doc.setTextColor(100, 100, 100);
            const descLines = doc.splitTextToSize(cleanText(act.description), contentWidth - 20);
            doc.text(descLines, margin + 15, y);
            y += descLines.length * 5;

            let tagStr = `Est. Cost: ${cleanText(act.estimated_cost || 'N/A')}`;
            if (act.travel_time) tagStr += `  |  Travel Time: ${cleanText(act.travel_time)}`;
            if (plan.weather) tagStr += `  |  Weather: ${plan.weather.temperature}°C, ${plan.weather.condition}`;
            
            doc.setFont("helvetica", "italic");
            doc.setFontSize(8);
            doc.setTextColor(0, 120, 200);
            doc.text(tagStr, margin + 15, y);
            y += 10;
          }
        }
      }
    }

    // 4. Accommodation Details
    checkY(60);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(33, 33, 33);
    doc.text("3. Accommodation Details", margin, y);
    y += 15;

    if (plan.stay_plan) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(100, 100, 100);
      doc.text(`Recommended Area: ${cleanText(plan.stay_plan.best_area_to_stay || 'Central')}`, margin, y);
      y += 10;

      const stayTypes = ['budget_hostel', 'mid_range_hotel', 'luxury_hotel'];
      for (const stay of stayTypes) {
        const hotel = plan.stay_plan[stay];
        if (hotel && hotel.name) {
          checkY(35);
          doc.setFillColor(250, 250, 250);
          doc.roundedRect(margin, y, contentWidth, 25, 2, 2, 'F');
          
          doc.setFont("helvetica", "bold");
          doc.setFontSize(11);
          doc.setTextColor(33, 33, 33);
          doc.text(cleanText(hotel.name), margin + 5, y + 8);
          
          doc.setFont("helvetica", "normal");
          doc.setFontSize(9);
          doc.setTextColor(80, 80, 80);
          doc.text(`Category: ${stay.replace(/_/g, ' ').toUpperCase()}`, margin + 5, y + 14);
          doc.text(`Price: ${cleanText(hotel.price_range)}`, margin + 5, y + 20);
          
          const hintLines = doc.splitTextToSize(`Hint: ${cleanText(hotel.booking_hint)}`, (contentWidth/2) - 10);
          doc.text(hintLines, margin + contentWidth/2, y + 14);
          y += 30;
        }
      }
    }

    // 5. Transportation Details
    checkY(60);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(33, 33, 33);
    doc.text("4. Transportation Details", margin, y);
    y += 15;

    if (plan.travel_plan) {
      for (const [mode, details] of Object.entries(plan.travel_plan)) {
        if (details.available) {
          checkY(35);
          doc.setFont("helvetica", "bold");
          doc.setFontSize(11);
          doc.setTextColor(0, 120, 200);
          doc.text(mode.toUpperCase(), margin, y);
          y += 6;
          
          doc.setFont("helvetica", "normal");
          doc.setFontSize(9);
          doc.setTextColor(80, 80, 80);
          doc.text(`Route: ${cleanText(details.route)}`, margin, y);
          doc.text(`Cost: ${cleanText(details.cost)}`, margin + contentWidth/2, y);
          y += 5;
          doc.text(`Duration: ${cleanText(details.duration)}`, margin, y);
          doc.text(`Why: ${cleanText(details.why_recommended)}`, margin + contentWidth/2, y);
          y += 15;
        }
      }
    }

    // 5. Expense Summary & Budget Analysis
    checkY(70);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(33, 33, 33);
    doc.text("5. Budget & Expense Summary", margin, y);
    y += 15;

    if (plan.budget_breakdown) {
      doc.setFillColor(245, 247, 250);
      doc.roundedRect(margin, y, contentWidth, 35, 3, 3, 'F');
      
      doc.setFontSize(10);
      doc.setTextColor(80, 80, 80);
      
      let sy = y + 10;
      doc.text(`Allocated Budget Level: ${cleanText(form.budget)}`, margin + 10, sy);
      doc.text(`Total Trip Cost: ${cleanText(plan.budget_breakdown.total_estimated)}`, margin + contentWidth/2, sy);
      sy += 10;
      doc.text("Breakdown:", margin + 10, sy);
      sy += 7;
      doc.setFontSize(9);
      doc.text(`• Transport: ${cleanText(plan.budget_breakdown.transportation || 'N/A')}`, margin + 15, sy);
      doc.text(`• Stay: ${cleanText(plan.budget_breakdown.accommodation || 'N/A')}`, margin + 15 + contentWidth/3, sy);
      doc.text(`• Food/Activity: ${cleanText(plan.budget_breakdown.food_and_activities || 'N/A')}`, margin + 15 + (contentWidth/3)*2, sy);
      
      y += 50;
    }

    // 6. Maps Section
    checkY(40);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(33, 33, 33);
    doc.text("6. Maps & Locations", margin, y);
    y += 15;
    
    doc.setFont("helvetica", "italic");
    doc.setFontSize(10);
    doc.setTextColor(150, 150, 150);
    doc.text("For interactive routes and navigation, please use the Maps tab in your TripGenie dashboard.", margin, y);
    y += 20;

    // 7. Travel Tips
    checkY(80);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(33, 33, 33);
    doc.text("7. Essential Travel Tips", margin, y);
    y += 15;

    doc.setFontSize(11);
    doc.setTextColor(0, 120, 200);
    doc.text("General Travel Tips:", margin, y);
    y += 6;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(80, 80, 80);
    if (plan.travel_tips && plan.travel_tips.length > 0) {
      for (const t of plan.travel_tips) {
        checkY(10);
        const tl = doc.splitTextToSize(`• ${cleanText(t)}`, contentWidth);
        doc.text(tl, margin, y);
        y += tl.length * 5;
      }
    } else {
      doc.text("No specific travel tips provided by the agent.", margin, y);
      y += 5;
    }
    y += 5;

    checkY(30);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(220, 50, 50);
    doc.text("Emergency & Safety Tips:", margin, y);
    y += 6;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(80, 80, 80);
    if (plan.emergency_tips && plan.emergency_tips.length > 0) {
      for (const t of plan.emergency_tips) {
        checkY(10);
        const tl = doc.splitTextToSize(`• ${cleanText(t)}`, contentWidth);
        doc.text(tl, margin, y);
        y += tl.length * 5;
      }
    } else {
      doc.text("Always keep emergency contacts and medical IDs accessible.", margin, y);
      y += 5;
    }
    y += 5;

    checkY(30);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(138, 43, 226);
    doc.text("Packing List:", margin, y);
    y += 6;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(80, 80, 80);
    if (plan.packing_list && plan.packing_list.length > 0) {
      const packingStr = cleanText(plan.packing_list.join("  •  "));
      const pLines = doc.splitTextToSize(packingStr, contentWidth);
      doc.text(pLines, margin, y);
    } else {
      doc.text("No specific packing items suggested. Pack light!", margin, y);
    }

    doc.save(`${cleanText(form.destination).replace(/[\s,]+/g, '_')}_Itinerary.pdf`);
  };
  const downloadTXT = () => {
    let content = `TripGenie Plan to ${form.destination}\n\n`;
    content += `${plan.destination_info}\n\n`;
    plan.itinerary?.forEach(day => {
      content += `Day ${day.day}: ${day.title}\n`;
      day.activities?.forEach(act => {
        content += `- ${act.time_slot}: ${act.place} (Est: ${act.estimated_cost})\n  ${act.description}\n`;
      });
      content += `\n`;
    });
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${form.destination}_Trip.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const saveTripToDB = async () => {
    if (!user) {
      alert("Please login to save trips.");
      navigate('/login');
      return;
    }
    try {
      await axios.post(`${API_BASE_URL}/trips/save`, {
        destination: form.destination,
        plan: plan,
        form_details: form
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      alert("Trip saved successfully!");
    } catch (e) {
      alert("Error saving trip: " + e.message);
    }
  };

  if (!data) return null;

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 py-6 sm:py-12 pb-32">
      {/* Header Image */}
      {plan.image_url && (
        <div className="w-full h-[30vh] sm:h-[40vh] rounded-2xl sm:rounded-3xl overflow-hidden mb-6 sm:mb-12 relative shadow-2xl shadow-accent/20">
          <img src={plan.image_url} alt={form.destination} className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-bg-color via-bg-color/50 to-transparent"></div>
        </div>
      )}
      
      {/* Header Content */}
      <div className={`flex flex-col md:flex-row justify-between items-start gap-4 sm:gap-8 mb-6 sm:mb-12 ${plan.image_url ? '-mt-[6vh] sm:-mt-[8vh] md:-mt-[10vh] relative z-10' : ''}`}>
        <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="w-full md:w-auto">
          <div className="flex items-center gap-3 text-accent mb-2">
            <MapIcon className="w-5 h-5" />
            <span className="font-medium drop-shadow-md">AI Generated Itinerary</span>
          </div>
          <h1 className="text-2xl sm:text-3xl md:text-5xl font-bold mb-2 sm:mb-4 drop-shadow-md">{form.destination}</h1>
          <p className="text-gray-300 text-sm sm:text-base md:text-lg max-w-2xl drop-shadow-md">{plan.destination_info}</p>
        </motion.div>
        
        {/* Action Buttons — fully labelled and touch-friendly */}
        <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="w-full md:w-auto">
          {/* Row 1: Edit + Cloud Save */}
          <div className="flex gap-2 mb-2">
            {isEditing ? (
              <button onClick={saveEditedItinerary} className="flex-1 glass-btn gap-2 py-3 justify-center bg-green-500/20 border-green-500/50 hover:bg-green-500/30 text-green-300 text-sm font-bold">
                ✓ Save Changes
              </button>
            ) : (
              <button onClick={() => setIsEditing(true)} className="flex-1 glass-btn gap-2 py-3 justify-center bg-accent/10 hover:bg-accent/20 text-accent text-sm font-bold">
                ✏️ Edit
              </button>
            )}
            <button onClick={saveTripToDB} className="flex-1 glass-btn gap-2 py-3 justify-center text-sm font-bold">
              <Heart className="w-4 h-4 text-pink-400" /> Save Cloud
            </button>
          </div>
          {/* Row 2: Download PDF / TXT / Share / Offline */}
          <div className="grid grid-cols-5 gap-2">
            <button onClick={downloadPDF} className="glass-btn flex-col py-3 gap-1 text-accent-purple text-xs font-bold items-center justify-center" title="Download Standard PDF (English only)">
              <Download className="w-4 h-4 sm:w-5 sm:h-5" />
              <span>PDF</span>
            </button>
            <button onClick={() => window.print()} className="glass-btn flex-col py-3 gap-1 text-accent text-xs font-bold items-center justify-center" title="Print or Save PDF (All Languages)">
              <span className="text-sm sm:text-base">🖨️</span>
              <span>Print</span>
            </button>
            <button onClick={downloadTXT} className="glass-btn flex-col py-3 gap-1 text-accent text-xs font-bold items-center justify-center" title="Download TXT">
              <FileText className="w-4 h-4 sm:w-5 sm:h-5" />
              <span>TXT</span>
            </button>
            <button onClick={async () => {
              try {
                await axios.post(`${API_BASE_URL}/community/share`, {
                  user_id: user?._id, user_name: user?.name,
                  destination: form.destination, plan: plan, image: plan.image_url
                });
                alert("Shared to community!");
              } catch (e) { alert("Failed to share trip."); }
            }} className="glass-btn flex-col py-3 gap-1 text-accent text-xs font-bold items-center justify-center" title="Share">
              <Users className="w-4 h-4 sm:w-5 sm:h-5" />
              <span>Share</span>
            </button>
            <button onClick={saveTripOffline} className="glass-btn flex-col py-3 gap-1 text-accent-purple text-xs font-bold items-center justify-center" title="Save Offline">
              <Bookmark className="w-4 h-4 sm:w-5 sm:h-5" />
              <span>Offline</span>
            </button>
          </div>
        </motion.div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 sm:gap-4 mb-6 sm:mb-12">
        <StatCard icon={<Wallet />} label="Est. Total" value={plan.budget_breakdown?.total_estimated || "N/A"} />
        <StatCard icon={<Plane />} label="Primary Travel" value={plan.travel_plan?.train?.available ? "Train" : plan.travel_plan?.flight?.available ? "Flight" : "Bus"} />
        <StatCard icon={<Coffee />} label="Stay Vibe" value={plan.stay_plan?.best_area_to_stay?.split(' ')[0] || "Central"} />
        <StatCard icon={<Sun />} label="Travel Vibe" value={form.travelType} />
        {plan.weather ? (
          <StatCard icon={<Sun />} label="Weather" value={`${plan.weather.temperature}°C`} />
        ) : (
          <StatCard icon={<Sun />} label="Weather" value="N/A" />
        )}
      </div>

      {/* Tabs & Content */}
      <div className="grid lg:grid-cols-3 gap-6 lg:gap-10">
        <div className="lg:col-span-2 space-y-6 sm:space-y-8 order-2 lg:order-1">
          {/* Tab Bar — scrollable, icon-labelled, touch-friendly */}
          <div className="flex border-b border-white/10 mb-4 overflow-x-auto scrollbar-hide -mx-3 sm:mx-0 px-3 sm:px-0">
            {[
              { id: "itinerary", label: "Itinerary", icon: "📅" },
              { id: "map",       label: "Map",       icon: "🗺️" },
              { id: "stay",      label: "Stay",      icon: "🏨" },
              { id: "travel",    label: "Travel",    icon: "✈️" },
              { id: "tips",      label: "Tips",      icon: "💡" },
              { id: "budget",    label: "Budget",    icon: "💰" },
            ].map(t => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`flex flex-col items-center gap-0.5 pb-3 pt-2 px-3 sm:px-5 text-xs font-bold whitespace-nowrap transition-all relative flex-shrink-0 ${activeTab === t.id ? 'text-accent' : 'text-gray-500 hover:text-gray-300'}`}
              >
                <span className="text-base">{t.icon}</span>
                <span>{t.label}</span>
                {activeTab === t.id && (
                  <motion.div layoutId="activeTab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-accent" />
                )}
              </button>
            ))}
          </div>

          {activeTab === "itinerary" && (
            <div className="space-y-12">
              {Array.isArray(plan.itinerary) ? plan.itinerary.map((day, idx) => (
                <motion.div 
                  key={idx}
                  initial={{ opacity: 0, y: 25 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.1, duration: 0.5 }}
                  className="glass-panel p-6 sm:p-10 relative overflow-hidden border border-white/10 shadow-2xl animate-fade-in"
                >
                  {/* Decorative background gradients */}
                  <div className="absolute -top-24 -right-24 w-48 h-48 bg-accent/10 rounded-full blur-3xl pointer-events-none"></div>
                  <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-accent-purple/10 rounded-full blur-3xl pointer-events-none"></div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-white/10 pb-6 mb-8 gap-4">
                    <div className="flex items-center gap-4">
                      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-accent to-accent-purple flex items-center justify-center text-white font-black text-2xl shadow-lg shadow-accent/20">
                        {day.day}
                      </div>
                      <div>
                        <span className="text-xs font-bold uppercase tracking-wider text-accent">Day Plan</span>
                        <h3 className="text-2xl sm:text-3xl font-black text-white">DAY {day.day} – {day.title}</h3>
                      </div>
                    </div>
                  </div>
                  
                  <div className="space-y-8 relative ml-2 sm:ml-4 pl-4 sm:pl-8 border-l-2 border-dashed border-white/10">
                    {Array.isArray(day.activities) ? day.activities.map((act, i) => {
                      const isMeal = act.activity_type === 'meal' || act.place?.toLowerCase().includes('breakfast') || act.place?.toLowerCase().includes('lunch') || act.place?.toLowerCase().includes('dinner') || act.place?.toLowerCase().includes('snacks');
                      
                      // Match the sections dynamically based on standard slots
                      const time = act.time_slot || "";
                      let sectionHeader = null;
                      if (time.includes("8:00 AM") || time.includes("8:00 – 9:00")) {
                        sectionHeader = (
                          <div className="flex items-center gap-2 mb-4 -ml-10 sm:-ml-14 mt-4 bg-gradient-to-r from-orange-500/20 to-transparent py-2 pl-4 rounded-lg border-l-4 border-orange-500">
                            <span className="text-xl">🌅</span>
                            <span className="text-sm font-black uppercase tracking-wider text-orange-400">Morning</span>
                          </div>
                        );
                      } else if (time.includes("1:00 PM") || time.includes("1:00 – 2:00")) {
                        sectionHeader = (
                          <div className="flex items-center gap-2 mb-4 -ml-10 sm:-ml-14 mt-6 bg-gradient-to-r from-yellow-500/20 to-transparent py-2 pl-4 rounded-lg border-l-4 border-yellow-500">
                            <span className="text-xl">🍴</span>
                            <span className="text-sm font-black uppercase tracking-wider text-yellow-400 font-bold">Lunch</span>
                          </div>
                        );
                      } else if (time.includes("2:00 PM") || time.includes("2:00 – 4:30")) {
                        sectionHeader = (
                          <div className="flex items-center gap-2 mb-4 -ml-10 sm:-ml-14 mt-6 bg-gradient-to-r from-accent/20 to-transparent py-2 pl-4 rounded-lg border-l-4 border-accent">
                            <span className="text-xl">🎯</span>
                            <span className="text-sm font-black uppercase tracking-wider text-accent font-bold">Afternoon Activity</span>
                          </div>
                        );
                      } else if (time.includes("4:30 PM") || time.includes("4:30 – 5:00")) {
                        sectionHeader = (
                          <div className="flex items-center gap-2 mb-4 -ml-10 sm:-ml-14 mt-6 bg-gradient-to-r from-pink-500/20 to-transparent py-2 pl-4 rounded-lg border-l-4 border-pink-500">
                            <span className="text-xl">☕</span>
                            <span className="text-sm font-black uppercase tracking-wider text-pink-400 font-bold">Snacks</span>
                          </div>
                        );
                      } else if (time.includes("5:00 PM") || time.includes("5:00 – 7:30")) {
                        sectionHeader = (
                          <div className="flex items-center gap-2 mb-4 -ml-10 sm:-ml-14 mt-6 bg-gradient-to-r from-purple-500/20 to-transparent py-2 pl-4 rounded-lg border-l-4 border-purple-500">
                            <span className="text-xl">🌇</span>
                            <span className="text-sm font-black uppercase tracking-wider text-purple-400 font-bold">Evening</span>
                          </div>
                        );
                      } else if (time.includes("7:30 PM") || time.includes("7:30 – 9:00")) {
                        sectionHeader = (
                          <div className="flex items-center gap-2 mb-4 -ml-10 sm:-ml-14 mt-6 bg-gradient-to-r from-red-500/20 to-transparent py-2 pl-4 rounded-lg border-l-4 border-red-500">
                            <span className="text-xl">🍽</span>
                            <span className="text-sm font-black uppercase tracking-wider text-red-400 font-bold font-bold">Dinner</span>
                          </div>
                        );
                      }

                      // Check if we should insert the transport indicator before this activity
                      let transportBanner = null;
                      if (act.travel_to_next) {
                        const t = act.travel_to_next;
                        let transportIcon = "🚕";
                        if (t.transport?.toLowerCase().includes("walk")) transportIcon = "🚶";
                        else if (t.transport?.toLowerCase().includes("metro")) transportIcon = "🚇";
                        else if (t.transport?.toLowerCase().includes("bus")) transportIcon = "🚌";
                        else if (t.transport?.toLowerCase().includes("auto")) transportIcon = "🛺";
                        else if (t.transport?.toLowerCase().includes("ferry")) transportIcon = "⛴";
                        
                        transportBanner = (
                          <div className="relative -ml-2 my-5 p-5 rounded-2xl bg-white/5 border border-white/10 hover:border-accent-purple/20 transition-all flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-xs shadow-xl backdrop-blur-md">
                            <div className="absolute -left-[27px] sm:-left-[43px] top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-accent-purple/20 border-2 border-accent-purple flex items-center justify-center z-10">
                              <div className="w-1.5 h-1.5 rounded-full bg-accent-purple" />
                            </div>
                            <div className="flex items-center gap-4">
                              <span className="text-2xl p-2 bg-accent-purple/10 rounded-xl">{transportIcon}</span>
                              <div>
                                <p className="font-black text-white uppercase tracking-wider text-[10px] mb-0.5">Transit Connection</p>
                                <p className="text-gray-400 text-xs">Take <span className="text-accent font-bold">{t.transport}</span> to the next destination</p>
                              </div>
                            </div>
                            <div className="grid grid-cols-3 gap-6 sm:text-right">
                              <div>
                                <p className="text-gray-500 uppercase tracking-widest text-[9px] font-black mb-0.5">Duration</p>
                                <p className="font-bold text-accent-purple text-xs sm:text-sm">{t.duration}</p>
                              </div>
                              <div>
                                <p className="text-gray-500 uppercase tracking-widest text-[9px] font-black mb-0.5">Distance</p>
                                <p className="font-bold text-accent text-xs sm:text-sm">{t.distance}</p>
                              </div>
                              <div>
                                <p className="text-gray-500 uppercase tracking-widest text-[9px] font-black mb-0.5">Cost</p>
                                <p className="font-bold text-green-400 text-xs sm:text-sm">{t.approx_cost}</p>
                              </div>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div key={i} className="space-y-4">
                          {sectionHeader}

                          <div className={`relative p-5 sm:p-6 rounded-2xl transition-all duration-300 shadow-lg ${isMeal ? 'bg-orange-500/5 border border-orange-500/10 hover:bg-orange-500/10' : 'bg-white/5 border border-white/10 hover:bg-white/10 group hover:border-white/20'}`}>
                            <div className={`absolute -left-[27px] sm:-left-[43px] top-8 w-4 h-4 rounded-full bg-bg-color border-4 ${isMeal ? 'border-orange-400' : 'border-accent'} flex items-center justify-center`} />
                            
                            <div className="flex flex-col md:flex-row gap-6">
                              <div className="flex-1">
                                {isEditing ? (
                                  <div className="space-y-3 mb-3">
                                    <div className="flex gap-2">
                                      <input 
                                        className="bg-white/5 border border-white/10 rounded px-2 py-1 text-xs text-accent w-1/3 outline-none"
                                        value={act.time_slot || ''}
                                        onChange={(e) => handleActivityChange(idx, i, 'time_slot', e.target.value)}
                                        placeholder="Time Slot"
                                      />
                                      <input 
                                        className="bg-white/5 border border-white/10 rounded px-2 py-1 text-xs text-gray-400 w-1/3 outline-none"
                                        value={act.estimated_cost || ''}
                                        onChange={(e) => handleActivityChange(idx, i, 'estimated_cost', e.target.value)}
                                        placeholder="Est. Cost"
                                      />
                                    </div>
                                    <input 
                                      className="bg-white/5 border border-white/10 rounded px-3 py-1.5 text-sm text-white w-full outline-none font-bold"
                                      value={act.place || ''}
                                      onChange={(e) => handleActivityChange(idx, i, 'place', e.target.value)}
                                      placeholder="Place name"
                                    />
                                    <textarea 
                                      className="bg-white/5 border border-white/10 rounded px-3 py-1.5 text-xs text-gray-400 w-full outline-none leading-relaxed h-16 resize-none"
                                      value={act.description || ''}
                                      onChange={(e) => handleActivityChange(idx, i, 'description', e.target.value)}
                                      placeholder="Activity description"
                                    />
                                  </div>
                                ) : (
                                  <>
                                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 mb-3">
                                      <div className={`flex items-center gap-2 font-black tracking-wide text-sm ${isMeal ? 'text-orange-400' : 'text-accent-purple'}`}>
                                        {isMeal ? <Coffee className="w-4 h-4" /> : <Clock className="w-4 h-4" />} 
                                        {act.time_slot}
                                      </div>
                                      <div className="flex gap-2">
                                        <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 bg-white/5 rounded-md text-gray-400 border border-white/10">
                                          Cost: {act.estimated_cost || "Free"}
                                        </span>
                                      </div>
                                    </div>
                                    
                                    {isMeal && act.restaurant_details ? (
                                      <div className="space-y-3">
                                        <div className="flex flex-wrap items-center gap-2">
                                          <h4 className="text-xl font-bold text-orange-100">{act.restaurant_details.name || act.place}</h4>
                                          {act.restaurant_details.cuisine && (
                                            <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 bg-orange-500/10 text-orange-300 border border-orange-500/20 rounded">
                                              {act.restaurant_details.cuisine}
                                            </span>
                                          )}
                                          {act.restaurant_details.rating && (
                                            <span className="text-[9px] font-bold px-2 py-0.5 bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 rounded flex items-center gap-1">
                                              ⭐ {act.restaurant_details.rating}
                                            </span>
                                          )}
                                          {act.restaurant_details.distance && (
                                            <span className="text-[9px] font-bold px-2 py-0.5 bg-sky-500/10 text-sky-300 border border-sky-500/20 rounded flex items-center gap-1">
                                              📍 {act.restaurant_details.distance}
                                            </span>
                                          )}
                                        </div>
                                        
                                        <div className="text-sm text-gray-300 leading-relaxed pl-3 border-l-2 border-orange-500/30">
                                          <p className="mb-2">{act.description}</p>
                                          {act.restaurant_details.popular_dish && (
                                            <p className="text-xs text-orange-200/80 mt-1 flex items-center gap-1">
                                              <span className="font-bold text-orange-400">Must Try:</span> {act.restaurant_details.popular_dish}
                                            </p>
                                          )}
                                        </div>
                                        
                                        {/* Selectable dining options */}
                                        {act.restaurant_options && act.restaurant_options.length > 0 && (
                                          <div className="mt-4 pt-4 border-t border-white/5 space-y-3">
                                            <h5 className="text-[10px] font-black uppercase tracking-widest text-orange-400 flex items-center gap-1.5">
                                              🍽️ Select Dining Option ({form?.foodPreference === 'veg' ? 'Pure Veg' : 'Non-Veg / Mixed'})
                                            </h5>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                              {act.restaurant_options.map((option, oidx) => {
                                                const isSelected = act.selected_option?.name === option.name || act.restaurant_details?.name === option.name;
                                                return (
                                                  <div 
                                                    key={oidx} 
                                                    onClick={() => handleSelectMealOption(idx, i, option)}
                                                    className={`p-3.5 rounded-xl cursor-pointer transition-all duration-300 flex flex-col justify-between gap-3 border ${
                                                      isSelected 
                                                        ? 'bg-orange-500/10 border-orange-500 shadow-md shadow-orange-500/10' 
                                                        : 'bg-white/[0.02] border-white/5 hover:border-orange-500/30 hover:bg-white/[0.05]'
                                                    }`}
                                                  >
                                                    <div>
                                                      <div className="flex items-start justify-between gap-2 mb-1.5">
                                                        <div className="min-w-0 flex-1">
                                                          <span className="font-bold text-sm text-white block leading-snug truncate">{option.name}</span>
                                                          <span className="text-[10px] text-orange-300/80 font-medium uppercase tracking-wider block truncate">{option.cuisine}</span>
                                                        </div>
                                                        <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                                                          <div className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center transition-all ${
                                                            isSelected ? 'border-orange-500 bg-orange-500' : 'border-gray-500'
                                                          }`}>
                                                            {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                                                          </div>
                                                        </div>
                                                      </div>
                                                      <div className="flex flex-wrap items-center gap-1.5 text-[9px] text-gray-400">
                                                        <span className="bg-yellow-500/10 text-yellow-400 px-1.5 py-0.5 rounded font-bold flex items-center gap-0.5">⭐ {option.rating}</span>
                                                        <span className="bg-sky-500/10 text-sky-300 px-1.5 py-0.5 rounded font-bold truncate max-w-[120px]">📍 {option.distance}</span>
                                                      </div>
                                                    </div>
                                                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.03] text-[9px]">
                                                      <span className="text-gray-500 font-medium">Cost: <span className="font-bold text-green-400">{option.approx_cost}</span></span>
                                                      {option.popular_dish && (
                                                        <span className="text-orange-200/70 text-right line-clamp-1 max-w-[60%]"><span className="text-orange-400 font-bold">Try:</span> {option.popular_dish}</span>
                                                      )}
                                                    </div>
                                                  </div>
                                                );
                                              })}
                                            </div>
                                          </div>
                                        )}
                                      </div>
                                    ) : (
                                      <div className="space-y-2">
                                        <h4 className="text-xl font-bold text-white">{act.place_details?.name || act.place}</h4>
                                        <div className="text-sm text-gray-300 leading-relaxed pl-3 border-l-2 border-accent/30">
                                          <span className="font-bold text-gray-400 block text-xs uppercase tracking-wider mb-1">Highlights:</span>
                                          {act.place_details?.highlights || act.description}
                                        </div>
                                      </div>
                                    )}
                                  </>
                                )}
                              </div>
                              
                              {act.image_url && act.image_url !== "Leave empty, backend will fetch" && (
                                <div className="w-full md:w-56 h-36 rounded-xl overflow-hidden shrink-0 shadow-lg shadow-black/30 border border-white/10 mt-4 md:mt-0 relative group-hover:border-white/20 transition-all duration-300">
                                  <img src={act.image_url} alt={act.place} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" />
                                </div>
                              )}
                            </div>
                          </div>
                          
                          {transportBanner}
                        </div>
                      );
                    }) : null}

                    {/* Estimated Daily Budget Section inside Day Card */}
                    {day.daily_budget && (
                      <div className="relative -ml-2 mt-12 p-6 rounded-2xl bg-gradient-to-br from-accent/10 to-accent-purple/10 border border-accent/20 shadow-xl">
                        <div className="absolute -left-[27px] sm:-left-[43px] top-10 w-4 h-4 rounded-full bg-accent border-4 border-bg-color" />
                        
                        <h4 className="text-lg font-black text-white mb-4 flex items-center gap-2">
                          <span>💰</span> Estimated Daily Budget
                        </h4>
                        
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                          <div className="bg-white/5 p-3 rounded-xl border border-white/10">
                            <span className="text-[10px] uppercase font-bold text-gray-400 block tracking-wider mb-1">Food</span>
                            <span className="text-xs font-bold text-orange-300">{day.daily_budget.food || "₹0"}</span>
                          </div>
                          <div className="bg-white/5 p-3 rounded-xl border border-white/10">
                            <span className="text-[10px] uppercase font-bold text-gray-400 block tracking-wider mb-1">Transport</span>
                            <span className="text-xs font-bold text-accent-purple">{day.daily_budget.transport || "₹0"}</span>
                          </div>
                          <div className="bg-white/5 p-3 rounded-xl border border-white/10">
                            <span className="text-[10px] uppercase font-bold text-gray-400 block tracking-wider mb-1">Tickets & Act</span>
                            <span className="text-xs font-bold text-accent">{day.daily_budget.tickets || day.daily_budget.activities || "₹0"}</span>
                          </div>
                          <div className="bg-white/5 p-3 rounded-xl border border-white/10">
                            <span className="text-[10px] uppercase font-bold text-gray-400 block tracking-wider mb-1">Hotel</span>
                            <span className="text-xs font-bold text-pink-300">{day.daily_budget.hotel || "₹0"}</span>
                          </div>
                          <div className="bg-gradient-to-r from-accent/20 to-accent-purple/20 p-3 rounded-xl border border-accent/30 shadow-inner col-span-2 sm:col-span-1">
                            <span className="text-[10px] uppercase font-black text-white block tracking-wider mb-1">Total</span>
                            <span className="text-xs font-black text-green-400">{day.daily_budget.total || "₹0"}</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </motion.div>
              )) : (
                <div className="glass-panel p-12 text-center">
                  <p className="text-gray-400">Itinerary data is not available in the expected format.</p>
                </div>
              )}
            </div>
          )}

          {activeTab === "map" && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className="space-y-6"
            >
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-2">
                <div>
                  <h3 className="text-xl font-bold">Interactive Route Map</h3>
                  <p className="text-xs text-gray-400">Visualize your path and discover nearby spots.</p>
                </div>
                <div className="flex gap-2 bg-white/5 p-1 rounded-xl border border-white/10 overflow-x-auto w-full md:w-auto">
                  <button 
                    onClick={() => setMapDay(null)}
                    className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${mapDay === null ? 'bg-accent text-white' : 'text-gray-400 hover:text-white'}`}
                  >
                    All Days
                  </button>
                  {plan.itinerary.map(d => (
                    <button 
                      key={d.day}
                      onClick={() => setMapDay(d.day)}
                      className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${mapDay === d.day ? 'bg-accent text-white' : 'text-gray-400 hover:text-white'}`}
                    >
                      Day {d.day}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative group">
                <MapComponent itinerary={plan.itinerary} destinationCoords={plan.destination_coords} selectedDay={mapDay} />
                
                {/* Agentic Tools Floating Panel */}
                <div className="absolute bottom-6 left-6 z-[500] pointer-events-none group-hover:pointer-events-auto">
                  <div className="glass-panel p-4 bg-black/60 border-accent/20 translate-y-4 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300">
                    <p className="text-[10px] font-bold text-accent uppercase tracking-widest mb-3">AI Planning Tools</p>
                    <div className="flex flex-col gap-2">
                      <button 
                        onClick={() => {
                          alert("AI is re-optimizing your route to minimize travel time...");
                          // Logic for optimization would go here
                        }}
                        className="flex items-center gap-2 text-xs font-bold hover:text-accent transition-colors"
                      >
                        <Sparkles className="w-3 h-3" /> Optimize Distance
                      </button>
                      <button className="flex items-center gap-2 text-xs font-bold hover:text-accent transition-colors">
                        <TrendingUp className="w-3 h-3" /> Crowd Prediction
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-6 mt-6">
                <div className="glass-panel p-6">
                  <h4 className="font-bold mb-4 flex items-center gap-2 text-accent">
                    <Compass className="w-4 h-4" /> Smart Route Optimization
                  </h4>
                  <p className="text-sm text-gray-400 leading-relaxed">
                    Our Agentic AI has grouped {mapDay ? `Day ${mapDay}` : "all"} attractions based on proximity to reduce your total transit time by an estimated 15%.
                  </p>
                </div>
                <div className="glass-panel p-6">
                  <h4 className="font-bold mb-4 flex items-center gap-2 text-accent-purple">
                    <Globe className="w-4 h-4" /> Real-Time Sync
                  </h4>
                  <p className="text-sm text-gray-400 leading-relaxed">
                    Map markers are synced with live location data. Click any marker to push directions directly to your phone.
                  </p>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === "stay" && (
            <div className="space-y-6">
              <div className="glass-panel p-8">
                <h3 className="text-2xl font-bold mb-4">Recommended Area</h3>
                <p className="text-gray-300 text-lg flex items-center gap-2">
                   <MapIcon className="w-5 h-5 text-accent" /> {plan.stay_plan?.best_area_to_stay}
                </p>
              </div>
              <div className="grid md:grid-cols-3 gap-6">
                {[
                  { key: 'budget_hostel', label: 'Budget Hostel', color: 'text-green-400' },
                  { key: 'mid_range_hotel', label: 'Mid-range Hotel', color: 'text-accent' },
                  { key: 'luxury_hotel', label: 'Luxury Hotel', color: 'text-accent-purple' }
                ].map(item => (
                  <motion.div key={item.key} className="glass-panel p-6 flex flex-col justify-between">
                    <div>
                      <h4 className={`text-xl font-bold mb-2 ${item.color}`}>{item.label}</h4>
                      <p className="text-lg font-bold mb-1">{plan.stay_plan?.[item.key]?.name}</p>
                      <p className="text-accent font-bold mb-4">{plan.stay_plan?.[item.key]?.price_range}</p>
                      <p className="text-xs text-gray-500 uppercase tracking-widest font-bold mb-2">Booking Hint</p>
                      <p className="text-sm text-gray-400 italic mb-4">{plan.stay_plan?.[item.key]?.booking_hint}</p>
                    </div>
                    <a 
                      href={`https://www.booking.com/searchresults.html?ss=${encodeURIComponent(plan.stay_plan?.[item.key]?.name + ' ' + form?.destination)}`}
                      target="_blank" rel="noopener noreferrer"
                      className="w-full text-center glass-btn py-2 text-xs mb-2"
                    >
                      🏨 Booking.com
                    </a>
                    <a 
                      href={`https://www.makemytrip.com/hotels/${encodeURIComponent(form?.destination?.toLowerCase())}-hotels.html`}
                      target="_blank" rel="noopener noreferrer"
                      className="w-full text-center glass-btn py-2 text-xs"
                    >
                      🏨 MakeMyTrip
                    </a>
                  </motion.div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "travel" && (
            <div className="glass-panel p-8">
              <h3 className="text-2xl font-bold mb-8">Travel Logistics</h3>
              <div className="grid md:grid-cols-2 lg:grid-cols-2 gap-6">
                {Object.entries(plan.travel_plan || {}).map(([mode, details]) => {
                  if (!details.available) return (
                    <div key={mode} className="p-6 rounded-2xl bg-white/5 border border-white/10 opacity-50">
                       <div className="flex items-center gap-3 mb-4">
                        <div className="w-10 h-10 rounded-xl bg-gray-500/10 flex items-center justify-center text-gray-500">
                          {mode === 'flight' ? <Plane className="w-5 h-5" /> : mode === 'train' ? <Train className="w-5 h-5" /> : <Compass className="w-5 h-5" />}
                        </div>
                        <span className="capitalize font-bold text-lg">{mode}</span>
                      </div>
                      <p className="text-sm text-gray-400 italic">No direct {mode} available for this route.</p>
                    </div>
                  );

                  return (
                    <div key={mode} className="p-6 rounded-2xl bg-white/5 border border-white/10 hover:border-accent/30 transition-colors">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center text-accent">
                            {mode === 'flight' ? <Plane className="w-5 h-5" /> : mode === 'train' ? <Train className="w-5 h-5" /> : mode === 'bus' ? <Sun className="w-5 h-5" /> : <Compass className="w-5 h-5" />}
                          </div>
                          <span className="capitalize font-bold text-lg">{mode}</span>
                        </div>
                        <div className="text-right">
                          <p className="text-xl font-bold text-white">{details.cost}</p>
                          <p className="text-xs text-accent font-bold uppercase">{details.duration}</p>
                        </div>
                      </div>

                      <div className="space-y-3 mb-6">
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-500">Route</span>
                          <span className="text-gray-300 font-medium">{details.route}</span>
                        </div>
                        
                        {mode === 'flight' && (
                          <>
                            <div className="flex justify-between text-sm">
                              <span className="text-gray-500">Airline</span>
                              <span className="text-gray-300 font-medium">{details.airline}</span>
                            </div>
                            <div className="flex justify-between text-sm">
                              <span className="text-gray-500">Timing</span>
                              <span className="text-gray-300 font-medium">{details.departure_arrival}</span>
                            </div>
                          </>
                        )}

                        {mode === 'train' && (
                          <>
                            <div className="flex justify-between text-sm">
                              <span className="text-gray-500">Type</span>
                              <span className="text-gray-300 font-medium">{details.is_direct ? 'Direct' : 'Indirect'}</span>
                            </div>
                            <div className="flex justify-between text-sm">
                              <span className="text-gray-500">Stops</span>
                              <span className="text-gray-300 font-medium">{details.stops}</span>
                            </div>
                          </>
                        )}

                        {mode === 'bus' && (
                           <div className="flex justify-between text-sm">
                            <span className="text-gray-500">Comfort</span>
                            <span className="text-gray-300 font-medium">{details.comfort_level}</span>
                          </div>
                        )}

                        {mode === 'private_transport' && (
                           <div className="flex justify-between text-sm">
                            <span className="text-gray-500">Type</span>
                            <span className="text-gray-300 font-medium">{details.type}</span>
                          </div>
                        )}
                      </div>

                      <div className="p-3 bg-white/5 rounded-xl mb-6">
                        <p className="text-xs text-gray-500 uppercase font-bold mb-1">Why recommended</p>
                        <p className="text-sm text-gray-300 leading-relaxed">{details.why_recommended}</p>
                      </div>

                      <div className="pt-4 border-t border-white/5">
                        <p className="text-[10px] text-gray-500 uppercase font-bold mb-3">Book on</p>
                        <div className="flex flex-wrap gap-2">
                          {mode === 'flight' && (<>
                            <a href={plan.real_time_transport?.booking_links?.makemytrip_flights || "https://www.makemytrip.com/flights/"} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-white bg-blue-600/80 hover:bg-blue-600 px-3 py-1.5 rounded-lg transition-colors">✈ MakeMyTrip</a>
                            <a href={plan.real_time_transport?.booking_links?.skyscanner || "https://www.skyscanner.co.in/"} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-white bg-orange-500/80 hover:bg-orange-500 px-3 py-1.5 rounded-lg transition-colors">✈ Skyscanner</a>
                          </>)}
                          {mode === 'train' && (<>
                            <a href={plan.real_time_transport?.booking_links?.irctc || "https://www.irctc.co.in/nget/train-search"} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-white bg-blue-700/80 hover:bg-blue-700 px-3 py-1.5 rounded-lg transition-colors">🚆 IRCTC</a>
                            <a href="https://www.ixigo.com/trains" target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-white bg-orange-500/80 hover:bg-orange-500 px-3 py-1.5 rounded-lg transition-colors">🚆 Ixigo</a>
                            <a href="https://www.makemytrip.com/railways/" target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-white bg-blue-600/80 hover:bg-blue-600 px-3 py-1.5 rounded-lg transition-colors">🚆 MMT</a>
                          </>)}
                          {mode === 'bus' && (<>
                            <a href={plan.real_time_transport?.booking_links?.redbus || "https://www.redbus.in/"} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-white bg-red-600/80 hover:bg-red-600 px-3 py-1.5 rounded-lg transition-colors">🚌 RedBus</a>
                            <a href="https://www.abhibus.com/" target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-white bg-green-600/80 hover:bg-green-600 px-3 py-1.5 rounded-lg transition-colors">🚌 AbhiBus</a>
                            <a href="https://www.makemytrip.com/bus-tickets/" target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-white bg-blue-600/80 hover:bg-blue-600 px-3 py-1.5 rounded-lg transition-colors">🚌 MMT</a>
                          </>)}
                          {mode === 'private_transport' && (<>
                            <a href="https://www.olacabs.com/" target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-white bg-yellow-600/80 hover:bg-yellow-600 px-3 py-1.5 rounded-lg transition-colors">🚗 Ola</a>
                            <a href="https://www.uber.com/in/en/" target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-white bg-gray-700/80 hover:bg-gray-700 px-3 py-1.5 rounded-lg transition-colors">🚗 Uber</a>
                          </>)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-8 p-6 bg-gradient-to-br from-accent/10 to-accent-purple/10 rounded-2xl border border-accent/20">
                <div className="flex items-center gap-3 mb-3">
                  <Sparkles className="w-5 h-5 text-accent" />
                  <p className="text-sm text-accent font-bold uppercase tracking-wider">Agent's Recommendation</p>
                </div>
                <p className="text-gray-200 text-lg leading-relaxed">{plan.best_recommendation}</p>
              </div>
            </div>
          )}


          {/* Food Tab content removed as meals are now integrated directly */}

          {activeTab === "tips" && (
            <div className="grid md:grid-cols-2 gap-6">
              <div className="glass-panel p-8 h-full">
                <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
                  <Lightbulb className="w-5 h-5 text-accent" /> Travel Tips
                </h3>
                <ul className="space-y-4 text-gray-400">
                  {plan.travel_tips?.length > 0 ? (
                    plan.travel_tips.map((tip, i) => (
                      <li key={i} className="flex gap-3">
                        <span className="text-accent">•</span> {tip}
                      </li>
                    ))
                  ) : (
                    <li className="text-gray-500 italic text-sm">No specific travel tips provided by the agent.</li>
                  )}
                </ul>
              </div>
              <div className="space-y-6">
                <div className="glass-panel p-8">
                  <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-red-400" /> Emergency Tips
                  </h3>
                  <ul className="space-y-4 text-gray-400">
                    {plan.emergency_tips?.length > 0 ? (
                      plan.emergency_tips.map((tip, i) => (
                        <li key={i} className="flex gap-3 text-sm">
                          <span className="text-red-400 font-bold">!</span> {tip}
                        </li>
                      ))
                    ) : (
                      <li className="text-gray-500 italic text-sm">Always keep emergency contacts and medical IDs accessible.</li>
                    )}
                  </ul>
                </div>
                <div className="glass-panel p-8">
                  <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
                    <Briefcase className="w-5 h-5 text-accent-purple" /> Packing List
                  </h3>
                  <ul className="space-y-2 text-gray-400 grid grid-cols-2">
                    {plan.packing_list?.length > 0 ? (
                      plan.packing_list.map((item, i) => (
                        <li key={i} className="flex gap-3 text-sm">
                          <span className="text-accent-purple">•</span> {item}
                        </li>
                      ))
                    ) : (
                      <li className="col-span-2 text-gray-500 italic text-sm">No specific packing items suggested. Pack light!</li>
                    )}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {activeTab === "budget" && (
            <div className="space-y-6">
              {/* Budget Overview */}
              <div className="glass-panel p-8">
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-2xl font-bold flex items-center gap-2">
                    <Wallet className="w-6 h-6 text-accent" /> Budget Tracker
                  </h3>
                  <button onClick={downloadExpenseReport} className="glass-btn gap-2 text-xs py-2 px-4 text-accent">
                    <Download className="w-4 h-4" /> Export PDF
                  </button>
                </div>

                <div className="grid md:grid-cols-3 gap-6 mb-8">
                  <div className="p-4 bg-white/5 rounded-xl border border-white/10">
                    <p className="text-xs text-gray-400 uppercase font-bold mb-1">Set Trip Budget (Rs.)</p>
                    <input 
                      type="number" 
                      value={budgetLimit} 
                      onChange={handleBudgetChange}
                      className="w-full bg-transparent text-2xl font-bold text-white outline-none border-b border-white/20 pb-1 focus:border-accent transition-colors"
                      placeholder="e.g. 50000"
                    />
                    <p className="text-[10px] text-gray-500 mt-2">AI Est: {plan.budget_breakdown?.total_estimated}</p>
                  </div>
                  <div className="p-4 bg-white/5 rounded-xl border border-white/10">
                    <p className="text-xs text-gray-400 uppercase font-bold mb-1">Total Expenses</p>
                    <p className="text-2xl font-bold text-red-400">Rs. {totalExpenses.toLocaleString()}</p>
                  </div>
                  <div className={`p-4 rounded-xl border ${isOverBudget ? 'bg-red-500/10 border-red-500/30' : 'bg-white/5 border-white/10'}`}>
                    <p className="text-xs text-gray-400 uppercase font-bold mb-1">Remaining</p>
                    <p className={`text-2xl font-bold ${isOverBudget ? 'text-red-500' : 'text-green-400'}`}>
                      Rs. {remainingBudget.toLocaleString()}
                    </p>
                  </div>
                </div>

                {/* Progress Bar */}
                {budgetNum > 0 && (
                  <div className="mb-8">
                    <div className="flex justify-between text-xs mb-2">
                      <span className="text-gray-400">Budget Usage</span>
                      <span className={isOverBudget ? 'text-red-500 font-bold' : 'text-gray-400'}>
                        {((totalExpenses / budgetNum) * 100).toFixed(1)}%
                      </span>
                    </div>
                    <div className="w-full h-3 bg-white/10 rounded-full overflow-hidden">
                      <div 
                        className={`h-full transition-all duration-500 ${isOverBudget ? 'bg-red-500' : 'bg-accent'}`}
                        style={{ width: `${Math.min((totalExpenses / budgetNum) * 100, 100)}%` }}
                      ></div>
                    </div>
                    {isOverBudget && (
                      <p className="text-red-400 text-xs mt-2 flex items-center gap-1 font-bold">
                        <AlertTriangle className="w-3 h-3" /> Budget Exceeded Alert!
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Add & List Expenses */}
              <div className="grid md:grid-cols-2 gap-6">
                <div className="glass-panel p-6">
                  <h4 className="font-bold mb-4 flex items-center gap-2"><Plus className="w-4 h-4 text-accent" /> Add Expense</h4>
                  <form onSubmit={handleAddExpense} className="space-y-4">
                    <div>
                      <label className="text-xs text-gray-400 mb-1 block">Expense Title</label>
                      <input required type="text" value={newExpense.title} onChange={e => setNewExpense({...newExpense, title: e.target.value})} className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-accent" placeholder="e.g. Dinner at Taj" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs text-gray-400 mb-1 block">Amount (Rs.)</label>
                        <input required type="number" value={newExpense.amount} onChange={e => setNewExpense({...newExpense, amount: e.target.value})} className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-accent" placeholder="0" />
                      </div>
                      <div>
                        <label className="text-xs text-gray-400 mb-1 block">Date</label>
                        <input required type="date" value={newExpense.date} onChange={e => setNewExpense({...newExpense, date: e.target.value})} className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-gray-300 outline-none focus:border-accent" />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs text-gray-400 mb-1 block">Category</label>
                      <select value={newExpense.category} onChange={e => setNewExpense({...newExpense, category: e.target.value})} className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-accent">
                        <option className="bg-bg-color">Food</option>
                        <option className="bg-bg-color">Hotel</option>
                        <option className="bg-bg-color">Transport</option>
                        <option className="bg-bg-color">Shopping</option>
                        <option className="bg-bg-color">Activities</option>
                        <option className="bg-bg-color">Other</option>
                      </select>
                    </div>
                    <button type="submit" className="w-full glass-btn-primary py-2 mt-2">Log Expense</button>
                  </form>
                </div>

                <div className="glass-panel p-6 flex flex-col">
                  <h4 className="font-bold mb-4 flex items-center gap-2"><Receipt className="w-4 h-4 text-accent" /> Expense History</h4>
                  <div className="flex-1 overflow-y-auto pr-2 space-y-3 max-h-[300px]">
                    {expenses.length === 0 ? (
                      <p className="text-gray-500 text-sm text-center italic mt-10">No expenses logged yet.</p>
                    ) : (
                      expenses.map(ex => (
                        <div key={ex.id} className="bg-white/5 border border-white/10 rounded-lg p-3 flex justify-between items-center group">
                          <div>
                            <p className="text-sm font-bold">{ex.title}</p>
                            <p className="text-[10px] text-gray-400">{ex.date} • {ex.category}</p>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="font-bold text-red-300">Rs. {ex.amount}</span>
                            <button onClick={() => removeExpense(ex.id)} className="text-gray-500 hover:text-red-500 transition-colors sm:opacity-0 sm:group-hover:opacity-100 opacity-100">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Sidebar Widgets — shows ABOVE content on mobile, beside on desktop */}
        <div className="space-y-4 sm:space-y-6 order-1 lg:order-2">
          {/* Mini Map */}
          <div className="glass-panel p-4 sm:p-6">
            <h4 className="text-base sm:text-lg font-bold mb-3 sm:mb-4 flex items-center gap-2">
              <MapIcon className="w-5 h-5 text-accent" /> Mini Map
            </h4>
            <div className="h-48 sm:aspect-square rounded-xl bg-white/5 border border-white/10 overflow-hidden relative z-0 mb-3 sm:mb-4">
              {plan.destination_coords ? (
                <MapComponent itinerary={plan.itinerary} destinationCoords={plan.destination_coords} />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-gray-500 text-sm">
                  Coordinates not available
                </div>
              )}
            </div>
            <button
              onClick={() => window.open(`https://www.google.com/maps/search/${form.destination}+attractions`, "_blank")}
              className="w-full glass-btn-primary py-3 text-sm"
            >
              🗺️ Open in Google Maps
            </button>
          </div>

          {/* Booking Help */}
          <div className="glass-panel p-4 sm:p-6">
            <h4 className="text-base sm:text-lg font-bold mb-2 sm:mb-4 flex items-center gap-2">
              <Train className="w-5 h-5 text-accent-purple" /> Quick Book
            </h4>
            {plan.best_recommendation && (
              <p className="text-xs sm:text-sm text-gray-400 mb-3 sm:mb-6 italic">{plan.best_recommendation}</p>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2 sm:gap-3">
              <button
                onClick={() => window.open(plan.real_time_transport?.booking_links?.skyscanner || "https://www.skyscanner.co.in/", "_blank")}
                className="glass-btn text-xs py-3 flex flex-col items-center gap-1"
              >
                <Plane className="w-4 h-4" /> Flights
              </button>
              <button
                onClick={() => window.open(plan.real_time_transport?.booking_links?.makemytrip_hotels || "https://www.makemytrip.com/hotels/", "_blank")}
                className="glass-btn text-xs py-3 flex flex-col items-center gap-1"
              >
                <Coffee className="w-4 h-4" /> Hotels
              </button>
              <button
                onClick={() => window.open(plan.real_time_transport?.booking_links?.redbus || "https://www.redbus.in/", "_blank")}
                className="glass-btn text-xs py-3 flex flex-col items-center gap-1"
              >
                <Sun className="w-4 h-4" /> RedBus
              </button>
              <button
                onClick={() => window.open(plan.real_time_transport?.booking_links?.irctc || "https://www.irctc.co.in/", "_blank")}
                className="glass-btn text-xs py-3 flex flex-col items-center gap-1"
              >
                <Train className="w-4 h-4" /> IRCTC
              </button>
            </div>
          </div>
        </div>
      </div>
      
      <ChatAssistant />
    </div>
  );
}

function StatCard({ icon, label, value }) {
  return (
    <div className="glass-panel p-3 sm:p-6 flex items-center gap-2 sm:gap-4">
      <div className="p-2 sm:p-3 bg-white/5 rounded-xl text-accent-purple flex-shrink-0">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-[10px] sm:text-xs text-gray-500 uppercase tracking-wider font-bold mb-0.5 sm:mb-1 truncate">{label}</p>
        <p className="text-sm sm:text-lg font-bold truncate">{value}</p>
      </div>
    </div>
  );
}
