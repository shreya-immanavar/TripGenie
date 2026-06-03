# ✈️ TRIPGENIE: HYBRID AI + ML REAL-TIME TRAVEL PLANNER
### 📘 COMPLETE PROJECT ABSTRACT & TECHNICAL SPECIFICATION MANUAL

---

## 📝 1. PROJECT ABSTRACT
**TripGenie** is a state-of-the-art **Hybrid AI + ML Itinerary Travel Planner** that revolutionizes how individuals discover, plan, customize, and manage their trips. Traditional planners require tedious form filling and lack personalization, while standard LLM wrappers often suggest generic or geographically mismatched locations. 

TripGenie solves these limitations by combining a **Machine Learning Hybrid Recommendation Model** (combining Content-Based Filtering, Collaborative Filtering, and Popularity Indexing) with a **Generative AI Orchestration Engine** (Groq Llama-3-70B API) and a **Geographic Post-Processor**. It binds real-time data, accurate map coordinates, and transport availability (IRCTC/MakeMyTrip redirects) into a premium, responsive glassmorphic React dashboard. Advanced premium integrations such as **Voice Input Dictation**, **Multi-Language Generation**, **Direct Inline Schedule Customization**, and **Browser Cache Offline Save Mode** elevate it into an all-in-one personalized travel booking agent.

---

## 🎨 2. CORE SYSTEM ARCHITECTURE & FLOW

The following step-by-step description explains exactly how the system behaves when a user plans a trip:

```mermaid
sequenceDiagram
    autonumber
    actor Traveler as 🌍 Traveler
    participant FE as 💻 React Frontend
    participant BE as ⚙️ Flask API Server
    participant DB as 💾 MongoDB Database
    participant ML as 📊 Machine Learning Model
    participant AI as 🧠 Groq AI (Llama-3-70B)
    
    Traveler->>FE: Select Vibe (Mumbai to Goa, Budget, Couple, Hindi)
    FE->>BE: POST /ai/plan { destination, budget, travelType, language... }
    BE->>DB: Query past interaction history (Likes, saves, ratings)
    DB-->>BE: User ratings matrices
    BE->>ML: Run hybrid TF-IDF + Collaborative filtering scorer
    ML-->>BE: Prioritized recommended attractions list
    BE->>BE: Query Weather service & resolve default coordinates
    BE->>AI: Send prompt structured JSON instructions + ML recommendations
    AI-->>BE: Return structured day-wise itinerary JSON
    BE->>BE: Execute Geo post-processor (Bind Lat/Lng database matches)
    BE-->>FE: Return coordinates-validated premium JSON payload
    FE-->>Traveler: Render Itinerary, Leaflet OSM routing paths, & booking redirects
```

### 🛰️ Step-by-Step Data Flow:
1. **Input Collection**: The frontend form (`PlanTrip.jsx`) gathers source, destination, dates, budget constraint, traveler composition, user vibe interests, and preferred language.
2. **Hybrid ML Recommendation Layer**: The Flask backend pre-queries the destination spots. `recommender.py` uses content-based filtering (TF-IDF mapping user interest matching tags) and user ratings (Collaborative Filtering) to score places.
3. **Prompt Enrichment**: The top scored places are dynamically injected into the Groq LLM prompt block as prioritized itinerary recommendations.
4. **Generative AI Orchestration**: Groq Llama-3 generates daily timelines (08:00 AM - 09:00 PM), local dining venues, and custom travel plans matching the user's budget and language selection.
5. **Geographic Coordinate Post-Processor**: To ensure 100% route plotting accuracy, the backend searches the master database for coordinates (`lat`/`lng`) of AI-generated places and overwrites null values.
6. **Premium UI Display**: The React frontend (`TripDetails.jsx`) parses this JSON, rendering an interactive Leaflet route map, dynamic inline editing panels, offline bookmark caching, and direct transport redirects.

---

## 🚀 3. COMPREHENSIVE FEATURES AUDIT (35+ ITEMS)

### 🧠 A. Core AI Features
*   **Day-wise Itinerary Generator**: Generates clean time-slotted timelines.
*   **Smart Budget Optimizations**: Places, dining options, and accommodation levels are calibrated automatically to the traveler's budget limit.
*   **Vibe Matching**: Tailors trips depending on travel type (Solo, Student, Couple, Family).
*   **Weather Integration**: Pre-queries weather forecasts and prints summaries.
*   **Dynamic packing guides**: Generates clothing and gear checks matching weather patterns.
*   **Local Delicacy Suggestion**: Displays famous cuisines and locations to eat.
*   **Emergency & Advisories**: Generates specialized safety procedures and helpline tips.

### 🤖 B. Decision Agent Features
*   **Automated Logistics**: Requires no manual routing inputs.
*   **Real-time chat adjustment**: Chat Assistant utilizes real-time Socket.io connections for rolling adjustments.
*   **Contextual Chat Memory**: Backend tracks conversation history under `chat_memory['user']`.
*   **Priority Enforcements**: Model guarantees machine-learning-prioritized places are mapped first.

### 🚆 C. Booking & Exploration Features
*   **Leaflet Map Router**: Computes day-by-day travel paths and markers.
*   **Accommodation grids**: Categories cover budget, mid-range, and luxury stays.
*   **Real-time transit lists**: Pre-queries flight, train, or bus travel configurations.
*   **Affiliated Redirects**: Integrates direct redirects to IRCTC, RedBus, and MakeMyTrip.

### 📊 D. ML-Based Algorithms
*   **Content Filtering (TF-IDF)**: Matches user vibe tags with activity description strings.
*   **Collaborative Filtering**: Evaluates user profile ratings to suggest personalized places.
*   **Popularity Scoring**: Ranks spots based on database metrics.
*   **Ratings Feedback loop**: Live liking, ratings, and savings feed back into MongoDB.

### ⭐ E. Newly Integrated Premium Features
*   **Voice Recognition Dictation**: Speech mic button in the chat transcribes instructions instantly.
*   **Itinerary Translation**: Renders titles, activities, summaries, and advises in 5 languages (English, Hindi, Spanish, French, German).
*   **Local Storage Caching (Offline save)**: Saves itineraries straight into local browser cache.
*   **Inline Customizer**: Permits users to edit daily times, costs, titles, and descriptions dynamically.
*   **Branded PDF Export**: Generates professional multi-page vector timeline documents.

---

## 🛠 4. TECHNOLOGY STACK & CODEBASE ROLES

*   **Frontend**: React, React-Router, TailwindCSS, Framer-motion, Lucide-React.
*   **Mapping**: Leaflet, React-leaflet (OpenStreetMap).
*   **Backend**: Flask, PyMongo, Gevent Socket.IO (for streaming AI agent conversations).
*   **ML Engine**: Scikit-Learn (TF-IDF vectorizers & cosine similarity metrics).
*   **Database**: MongoDB (User collections, saved trips, rating interaction matrix).
*   **AI SDK**: Groq SDK (Llama-3-70b-versatile).
*   **PDF Compiler**: Client-side jsPDF with clean vector coordinate drawings.

---

## 💻 5. HOW TO RUN THE APPLICATION

The application features self-bootstrapping batch scripts that verify environment variables and start servers:

### 1️⃣ Start Flask Backend Server:
Run the `run_backend.bat` script or execute:
```powershell
cd backend
..\venv\Scripts\python app.py
```
*Backend listens on:* **`http://localhost:5000`**

### 2️⃣ Start React Frontend Server:
Run the `run_frontend.bat` script or execute:
```powershell
cd frontend
npm start
```
*Frontend loads on:* **`http://localhost:3000`**
