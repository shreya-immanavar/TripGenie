from flask import Blueprint, request, jsonify
from groq import Groq
import os
import json
import jwt
import re
import random
import traceback
import concurrent.futures
from models import db, trips_collection
from utils.image_fetcher import get_place_image, get_unsplash_image
from utils.geo_weather import get_coordinates, get_weather
from utils.transport import get_real_transport_data

ai_bp = Blueprint('ai', __name__)
client = Groq(api_key=os.getenv("GROQ_API_KEY"))
JWT_SECRET = os.getenv("JWT_SECRET", "fallback-secret")


# ── helpers ────────────────────────────────────────────────────────────────────

def safe_str(val):
    if val is None:
        return ""
    return str(val).encode('ascii', errors='replace').decode('ascii')

def get_optional_user_id(req):
    token = req.headers.get('Authorization', '')
    if not token:
        return None
    try:
        if token.startswith("Bearer "):
            token = token[7:]
        payload = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
        return payload.get("user_id")
    except Exception:
        return None


def parse_cost(val):
    if not val:
        return 0
    digits = re.findall(r'\d+', str(val).replace(',', ''))
    return int(digits[0]) if digits else 0


def fetch_nearby_food_spots(destination, attractions, food_pref):
    """
    Calls Groq to get 4 nearby food spots per attraction.
    Has robust fallback to local generator to ensure it NEVER fails.
    """
    attractions = [a.strip() for a in attractions if a.strip()]
    if not attractions:
        return {}

    def get_fallback_spots(attraction):
        if food_pref == "veg":
            return [
                {
                    "name": f"Sri Krishna Sagar ({attraction})",
                    "meal_type": "Breakfast",
                    "type": "Tiffin Place",
                    "distance": "150m",
                    "rating": "4.4/5",
                    "approx_cost": "₹120",
                    "famous_dishes": "Idli, Masala Dosa"
                },
                {
                    "name": f"Kamat Vegetarian Garden",
                    "meal_type": "Lunch",
                    "type": "Family Dining",
                    "distance": "350m",
                    "rating": "4.2/5",
                    "approx_cost": "₹220",
                    "famous_dishes": "South Indian Thali"
                },
                {
                    "name": f"Sagar Chat Center",
                    "meal_type": "Snacks",
                    "type": "Street Food",
                    "distance": "100m",
                    "rating": "4.3/5",
                    "approx_cost": "₹80",
                    "famous_dishes": "Pav Bhaji, Samosa"
                },
                {
                    "name": f"Gokul Deluxe Veg",
                    "meal_type": "Dinner",
                    "type": "Restaurant",
                    "distance": "500m",
                    "rating": "4.5/5",
                    "approx_cost": "₹320",
                    "famous_dishes": "Paneer Butter Masala, Roti"
                }
            ]
        else:
            return [
                {
                    "name": f"Cafe Laziz ({attraction})",
                    "meal_type": "Breakfast",
                    "type": "Cafe",
                    "distance": "200m",
                    "rating": "4.3/5",
                    "approx_cost": "₹150",
                    "famous_dishes": "Omelette, Bun Maska"
                },
                {
                    "name": f"Sher-E-Punjab Dining",
                    "meal_type": "Lunch",
                    "type": "Family Dining",
                    "distance": "400m",
                    "rating": "4.4/5",
                    "approx_cost": "₹380",
                    "famous_dishes": "Butter Chicken, Naan"
                },
                {
                    "name": f"Local Street Kebab Corner",
                    "meal_type": "Snacks",
                    "type": "Street Food",
                    "distance": "120m",
                    "rating": "4.5/5",
                    "approx_cost": "₹100",
                    "famous_dishes": "Chicken Tikka Roll"
                },
                {
                    "name": f"Al-Hana Mughal Kitchen",
                    "meal_type": "Dinner",
                    "type": "Restaurant",
                    "distance": "600m",
                    "rating": "4.6/5",
                    "approx_cost": "₹450",
                    "famous_dishes": "Chicken Biryani"
                }
            ]

    # Pre-populate all with fallback first
    result = {a: get_fallback_spots(a) for a in attractions}

    prompt = f"""You are a professional local food expert. Suggest 4 nearby food spots (Breakfast, Lunch, Snacks, Dinner) for each attraction in {destination}.
FOOD PREFERENCE: {food_pref.upper()}
- If VEG: Suggest ONLY strictly 100% vegetarian spots.
- If NONVEG: Suggest spots offering delicious non-vegetarian options.

ATTRACTIONS:
{', '.join(attractions)}

Return ONLY a valid JSON object mapping each attraction exactly to a list of food spots:
{{
  "Attraction Name": [
    {{
      "name": "Name of place",
      "meal_type": "Breakfast" | "Lunch" | "Snacks" | "Dinner",
      "type": "Tiffin Place" | "Restaurant" | "Cafe" | "Street Food" | "Fast Food" | "Family Dining",
      "distance": "e.g. 150m or 400m",
      "rating": "e.g. 4.4/5",
      "approx_cost": "e.g. ₹150",
      "famous_dishes": "1-2 famous dishes"
    }}
  ]
}}
Do not write any think tag, markdown, or text. Just pure JSON.
"""
    try:
        response = client.chat.completions.create(
            model="meta-llama/llama-3.1-8b-instant",
            messages=[
                {"role": "system", "content": "You are a database. Return only minified JSON. No markdown, no conversational text."},
                {"role": "user", "content": prompt}
            ],
            max_tokens=2048,
            temperature=0.1
        )
        raw = response.choices[0].message.content or ""
        raw = re.sub(r'<think>.*?</think>', '', raw, flags=re.DOTALL | re.IGNORECASE)
        raw = re.sub(r'^\s*```(?:json)?\s*', '', raw, flags=re.IGNORECASE)
        raw = re.sub(r'\s*```\s*$', '', raw)
        raw = raw.strip()
        first = raw.find('{')
        last  = raw.rfind('}')
        if first != -1 and last > first:
            raw = raw[first:last + 1]
        
        parsed = json.loads(raw)
        if isinstance(parsed, dict):
            for attr in attractions:
                matched_key = None
                for k in parsed.keys():
                    if k.strip().lower() == attr.strip().lower():
                        matched_key = k
                        break
                if matched_key and isinstance(parsed[matched_key], list):
                    spots = parsed[matched_key]
                    if len(spots) > 0:
                        result[attr] = spots
            print("[TripGenie] Dynamic nearby food spots generated successfully via Groq!")
    except Exception as e:
        print(f"[TripGenie] Groq food spots suggestion failed or timed out: {e}. Using robust local fallbacks.")
    
    return result


def _source_unsplash(query: str) -> str:
    """
    Build a free source.unsplash.com featured URL — works in <img> tags
    without any API key or rate limit.
    Format: https://source.unsplash.com/featured/?Place+Name+India
    """
    safe = requests_quote(query.strip().replace(" ", "+"))
    return f"https://source.unsplash.com/featured/?{safe}"


def requests_quote(s: str) -> str:
    """URL-encode a string (no full requests import needed here)."""
    import urllib.parse
    return urllib.parse.quote_plus(s)


# ── /ai/plan ───────────────────────────────────────────────────────────────────

@ai_bp.route('/plan', methods=['POST'])
def plan_trip():
    data = request.json or {}
    destination = data.get('destination', '').strip()
    if not destination:
        return jsonify({"error": "destination is required"}), 400

    # Resolve days (cap 1–10)
    try:
        target_days = max(1, min(int(data.get('days', 3) or 3), 10))
    except Exception:
        target_days = 3

    # Budget tier
    budget_pref = "Mid-range"
    raw_budget  = data.get('budget', '')
    if isinstance(raw_budget, str):
        b = raw_budget.strip().lower()
        if b == 'budget':
            budget_pref = 'Budget'
        elif b == 'luxury':
            budget_pref = 'Luxury'
        else:
            budget_pref = 'Mid-range'
    elif isinstance(raw_budget, (int, float)):
        budget_pref = "Budget" if raw_budget < 20000 else ("Luxury" if raw_budget >= 80000 else "Mid-range")

    coords         = get_coordinates(destination)
    weather_info   = get_weather(coords["lat"], coords["lng"]) if coords else None
    image_url      = get_place_image(destination)
    transport_data = get_real_transport_data(
        data.get('fromLocation'), destination, data.get('startDate')
    )

    wx_text = ""
    if weather_info:
        wx_text = (
            f"Current Weather: {weather_info.get('temperature', '?')}°C, "
            f"wind {weather_info.get('windspeed', '?')} km/h. "
            "Adjust outdoor activities accordingly."
        )

    # Language preference (default English)
    language = data.get('language', 'English').strip() or 'English'

    # Food preference (veg or nonveg, default nonveg)
    food_pref = data.get('foodPreference', 'nonveg').strip().lower()
    if food_pref not in ['veg', 'nonveg']:
        food_pref = 'nonveg'
    food_desc = "VEGETARIAN ONLY" if food_pref == "veg" else "NON-VEGETARIAN / MULTI-CUISINE"
    food_hotel_rule = "Suggest ONLY strictly vegetarian-friendly hotels/hostels/stays." if food_pref == "veg" else "Suggest non-vegetarian friendly hotels/hostels/stays."
    food_rest_rule = "All breakfasts, lunches, snacks, and dinners MUST be strictly vegetarian food places." if food_pref == "veg" else "Recommend restaurants/food joints offering delicious non-vegetarian options."

    prompt = f"""You are an intelligent AI Travel Agent. Generate a realistic day-wise travel itinerary for: {destination}

TRIP CONTEXT:
- Source: {data.get('fromLocation', 'N/A')}
- Days: {target_days} day(s)
- Budget Preference: {budget_pref}
- Traveler: {data.get('travelType', 'Solo')}
- Interests: {data.get('interests', 'General')}
- Language: {language}
- Food Preference: {food_desc}
{wx_text}

🎯 RULES:
1. Itinerary runs 08:00 AM to 09:00 PM ONLY, exactly 8 slots per day. The itinerary MUST contain EXACTLY {target_days} day(s). Integrate meals directly into each day's itinerary. Do NOT create a separate food section.
2. Every place MUST be unique across the entire trip (zero repeats). Use real-world, specific locations with accurate lat/lng.
3. Keep all description, highlights, why_recommended, booking_hint, and tips fields strictly under 3 words.
4. Set all "image_url": "".
5. JSON keys must remain in English. Descriptive text MUST be in {language} (use proper native characters/scripts).
6. FOOD RULE: {food_hotel_rule} {food_rest_rule}
7. MEALS INTEGRATION: For every Breakfast, Lunch, Snacks, and Dinner slot, you MUST suggest 2 to 4 real, geographically local dining options matching the food preference, located within walking distance (less than 500 meters) of the CURRENT adjacent attraction being visited. You must explicitly reference that specific attraction by name in the distance field:
   - Breakfast (08:00 AM – 09:00 AM): Suggest 2 to 4 nearby breakfast/tiffin places located near the first attraction (visited at 09:00 AM – 11:30 AM). Distance must reference the first attraction by name (e.g., "150m from Nagarhole National Park").
   - Lunch (01:00 PM – 02:00 PM): Suggest 2 to 4 best nearby restaurants located near the second attraction (visited at 11:30 AM – 01:00 PM). Distance must reference the second attraction by name (e.g., "200m from Hubli Zoo").
   - Snacks (04:30 PM – 05:00 PM): Suggest 2 to 4 nearby snack/street food/cafes located near the third attraction (visited at 02:00 PM – 04:30 PM). Distance must reference the third attraction by name (e.g., "100m from Chalukya Sculpture Museum").
   - Dinner (07:30 PM – 09:00 PM): Suggest 2 to 4 best nearby restaurants located near the fourth attraction (visited at 05:00 PM – 07:30 PM). Distance must reference the fourth attraction by name (e.g., "300m from Shanti Bazaar").
   - Provide these options in a list under "restaurant_options". For each option, include: name, cuisine, distance (must be less than 500m and name the attraction, e.g. "150m from Nagarhole National Park"), rating, estimated_cost, famous_dishes.

⏰ DAILY SLOTS (activity_type must match exact slot type):
- 08:00 AM – 09:00 AM → Breakfast (type: "meal")
- 09:00 AM – 11:30 AM → Attraction 1 (type: "attraction")
- 11:30 AM – 01:00 PM → Attraction 2 (type: "attraction")
- 01:00 PM – 02:00 PM → Lunch (type: "meal")
- 02:00 PM – 04:30 PM → Attraction 3 (type: "attraction")
- 04:30 PM – 05:00 PM → Snacks (type: "meal")
- 05:00 PM – 07:30 PM → Attraction 4 (type: "attraction")
- 07:30 PM – 09:00 PM → Dinner (type: "meal")

Return ONLY valid JSON matching this flat schema structure:
{{
  "destination_info": "Short overview",
  "stay_plan": {{
    "best_area_to_stay": "Calangute",
    "budget_hostel": {{"name": "Zostel", "price_range": "₹800", "booking_hint": "Book early"}},
    "mid_range_hotel": {{"name": "Tito Hotel", "price_range": "₹2500", "booking_hint": "Check deals"}},
    "luxury_hotel": {{"name": "Marriott", "price_range": "₹8000", "booking_hint": "Pool views"}}
  }},
  "travel_plan": {{
    "flight": {{"available": true, "cost": "₹3500", "duration": "1h", "route": "BLR->GOI", "airline": "IndiGo", "departure_arrival": "06:15 AM - 07:30 AM", "why_recommended": "Fastest option"}},
    "train": {{"available": false, "cost": "N/A", "duration": "N/A", "route": "N/A", "is_direct": false, "stops": "N/A", "why_recommended": "Unavailable"}},
    "bus": {{"available": true, "cost": "₹450", "duration": "10h", "route": "BLR->GOI", "comfort_level": "AC Sleeper", "why_recommended": "Cheapest option"}},
    "private_transport": {{"available": true, "cost": "₹6000", "duration": "7h", "route": "BLR->GOI", "type": "Cab", "why_recommended": "Scenic drive"}}
  }},
  "best_recommendation": "Flight - fastest.",
  "food_plan": {{
    "must_try_dishes": ["Fish Curry"],
    "famous_restaurants": ["Britto's"]
  }},
  "itinerary": [
    {{
      "day": 1,
      "title": "Historical Day",
      "activities": [
        {{
          "time_slot": "08:00 AM – 09:00 AM",
          "activity_type": "meal",
          "place": "Dining Options",
          "description": "Local breakfast",
          "estimated_cost": "₹150",
          "travel_time": "N/A",
          "lat": 15.56,
          "lng": 73.67,
          "image_url": "",
          "restaurant_options": [
            {{
              "name": "Mambos",
              "cuisine": "Goan",
              "distance": "200m from Fort Aguada",
              "rating": "4.2/5",
              "estimated_cost": "₹150",
              "famous_dishes": "Fish Curry, Bhaji Pav"
            }},
            {{
              "name": "Cafe Aguada",
              "cuisine": "Continental",
              "distance": "150m from Fort Aguada",
              "rating": "4.5/5",
              "estimated_cost": "₹200",
              "famous_dishes": "Sandwiches, Coffee"
            }}
          ],
          "travel_to_next": {{"duration": "15 mins", "distance": "2 km", "transport": "Auto", "approx_cost": "₹50"}}
        }},
        {{
          "time_slot": "09:00 AM – 11:30 AM",
          "activity_type": "attraction",
          "place": "Fort Aguada",
          "description": "Historic fort",
          "estimated_cost": "₹100",
          "travel_time": "20 mins",
          "lat": 15.49,
          "lng": 73.78,
          "image_url": "",
          "travel_to_next": {{"duration": "20 mins", "distance": "3 km", "transport": "Walk", "approx_cost": "₹0"}}
        }}
      ],
      "daily_budget": {{"food": "₹1200", "transport": "₹400", "tickets": "₹600", "activities": "₹500", "hotel": "₹1500", "total": "₹4200"}}
    }}
  ],
  "travel_tips": ["Carry sunscreen"],
  "emergency_tips": ["Police: 112"],
  "packing_list": ["Hat", "Shades"]
}}

Generate ALL {target_days} days. Every day must have exactly 8 activities in chronological time slot order."""

    # Models that support json_object mode on Groq (guaranteed valid JSON output)
    JSON_MODE_MODELS = {"llama-3.1-8b-instant", "llama-3.3-70b-versatile"}

    models_to_try = [
        "llama-3.3-70b-versatile",        # PRIMARY: High quality, supports JSON mode
        "qwen/qwen3-32b",                 # FALLBACK 1: High capacity reasoning (8k output limit)
        "meta-llama/llama-4-scout-17b-16e-instruct",  # FALLBACK 2: High capacity (8k output limit)
        "llama-3.1-8b-instant",          # FALLBACK 3: Fast, but strict 4k TPM limit on free tier
    ]

    def _clean_raw(raw: str) -> str:
        """Strip think-tags, markdown fences, extract outermost JSON, and self-heal truncated strings."""
        raw = re.sub(r'<think>.*?</think>', '', raw, flags=re.DOTALL | re.IGNORECASE)
        raw = re.sub(r'^\s*```(?:json)?\s*', '', raw, flags=re.IGNORECASE)
        raw = re.sub(r'\s*```\s*$', '', raw)
        raw = raw.strip()
        first = raw.find('{')
        last  = raw.rfind('}')
        if first != -1 and last > first:
            raw = raw[first:last + 1]
        raw = re.sub(r',\s*([}\]])', r'\1', raw)
        raw = raw.strip()
        
        # Self-heal truncated JSON itinerary
        try:
            json.loads(raw)
            return raw
        except Exception:
            pass
            
        # 1. Search for last fully closed day block (which ends with a daily_budget brace)
        pattern = r'"daily_budget"\s*:\s*\{[^}]+\}\s*\}'
        matches = list(re.finditer(pattern, raw))
        if matches:
            last_match = matches[-1]
            end_idx = last_match.end()
            trimmed = raw[:end_idx]
            repaired = trimmed + "\n  ]\n}"
            try:
                json.loads(repaired)
                print("[TripGenie] Self-healed truncated JSON using day-trimming closure!")
                return repaired
            except Exception:
                pass
                
        # 2. General-purpose brace balancer
        brackets = []
        in_quote = False
        escaped = False
        raw_list = list(raw)
        
        for i, char in enumerate(raw_list):
            if char == '"' and not escaped:
                in_quote = not in_quote
            elif char == '\\' and in_quote:
                escaped = not escaped
                continue
            elif not in_quote:
                if char in ['{', '[']:
                    brackets.append(char)
                elif char in ['}', ']']:
                    if brackets:
                        brackets.pop()
            escaped = False
            
        if in_quote:
            raw += '"'
            
        while brackets:
            b = brackets.pop()
            if b == '{':
                raw += '}'
            elif b == '[':
                raw += ']'
                
        try:
            json.loads(raw)
            print("[TripGenie] Self-healed truncated JSON using general brace balancer!")
            return raw
        except Exception:
            pass
            
        return raw

    plan_json = None
    used_model = "unknown"
    last_err  = None

    for model_name in models_to_try:
        try:
            # Dynamically set max_tokens based on model capacity and Groq TPM limits
            if model_name == "llama-3.1-8b-instant":
                # Fast, but strict 4000 TPM limit on Groq free tier
                max_tokens = 3200
            elif model_name == "qwen/qwen3-32b":
                # Strict 6000 TPM limit on Groq free tier
                max_tokens = 5000
            elif "70b" in model_name:
                # 70b has 8k context cap, let's set it to 6500 to allow complete 7-day outputs
                max_tokens = 6500
            else:
                # Scout has a very high completion cap on Groq
                max_tokens = 8000

            call_kwargs = dict(
                model=model_name,
                messages=[
                    {
                        "role": "system",
                        "content": (
                            f"You are a professional travel planner. You MUST write all descriptive fields "
                            f"(descriptions, titles, highlights, why_recommended, tips) entirely in {language} "
                            f"(use script/characters of that language). Keep all descriptions, highlights, why_recommended, "
                            f"and tips strictly under 3 words (1-2 words is best!). ALWAYS set all 'image_url' fields to "
                            f"empty string \"\" as the backend resolves them. Return ONLY valid JSON. No markdown, no thinking tags."
                        )
                    },
                    {"role": "user", "content": prompt},
                ],
                max_tokens=max_tokens,
                temperature=0.2,
            )
            if model_name in JSON_MODE_MODELS:
                call_kwargs["response_format"] = {"type": "json_object"}
            
            response = client.chat.completions.create(**call_kwargs)
            raw_content = response.choices[0].message.content or ""
            raw_json = _clean_raw(raw_content)
            
            # Attempt to parse
            temp_json = json.loads(raw_json)
            
            # Verify basic structure
            if not isinstance(temp_json, dict) or "itinerary" not in temp_json:
                raise ValueError("JSON is missing required 'itinerary' key or has invalid structure")
                
            # Strictly enforce target_days day count
            itinerary = temp_json.get("itinerary", [])
            if not isinstance(itinerary, list):
                itinerary = []
                
            current_count = len(itinerary)
            
            if current_count > target_days:
                # Strictly truncate to the requested number of days
                itinerary = itinerary[:target_days]
                print(f"[TripGenie] Strictly truncated itinerary from {current_count} days to target {target_days} days.")
            elif current_count < target_days:
                # Strictly pad/clone to match the target number of days
                print(f"[TripGenie] Itinerary has fewer days ({current_count}) than target ({target_days}). Padding...")
                while len(itinerary) < target_days:
                    new_day_num = len(itinerary) + 1
                    if len(itinerary) > 0:
                        import copy
                        base_day = copy.deepcopy(itinerary[-1])
                        base_day["day"] = new_day_num
                        base_day["title"] = f"Explore More - Day {new_day_num}"
                        itinerary.append(base_day)
                    else:
                        itinerary.append({
                            "day": new_day_num,
                            "title": f"Explore Day {new_day_num}",
                            "activities": [
                                {
                                    "time_slot": "08:00 AM – 09:00 AM",
                                    "activity_type": "meal",
                                    "place": "Local Breakfast Cafe",
                                    "description": "Start day breakfast",
                                    "estimated_cost": "₹150",
                                    "lat": 12.97,
                                    "lng": 77.59,
                                    "image_url": "",
                                    "cuisine": "Indian",
                                    "rating": "4.3/5",
                                    "restaurant_options": []
                                },
                                {
                                    "time_slot": "09:00 AM – 11:30 AM",
                                    "activity_type": "attraction",
                                    "place": "City Center & Heritage Site",
                                    "description": "Historical monuments",
                                    "estimated_cost": "Free",
                                    "lat": 12.97,
                                    "lng": 77.59,
                                    "image_url": ""
                                }
                            ],
                            "daily_budget": {"food": "₹600", "transport": "₹300", "tickets": "₹200", "activities": "₹400", "hotel": "₹1500", "total": "₹3000"}
                        })
            
            # Ensure day numbers are correct chronologically (1, 2, 3, etc.)
            for idx, day in enumerate(itinerary):
                day["day"] = idx + 1
                if not day.get("title"):
                    day["title"] = f"Day {idx + 1}"
            
            temp_json["itinerary"] = itinerary
            
            # Reconstruct details structure dynamically to match frontend expectations
            for day in temp_json.get("itinerary", []):
                for activity in day.get("activities", []):
                    atype = activity.get("activity_type") or activity.get("type") or ""
                    # Ensure all activities have standard activity_type key
                    if "type" in activity and "activity_type" not in activity:
                        activity["activity_type"] = activity["type"]
                    
                    # Standardize time slot key
                    if "time" in activity and "time_slot" not in activity:
                        activity["time_slot"] = activity["time"]

                    # Ensure image_url key exists
                    if "image_url" not in activity:
                        activity["image_url"] = ""

                    place_name = activity.get("place", "")
                    is_meal = atype == "meal" or any(w in str(place_name).lower() for w in ["breakfast", "lunch", "dinner", "snack"])
                    
                    # Populate nested details if missing or standardizing
                    if is_meal:
                        # Re-build restaurant_options robustly
                        raw_options = activity.get("restaurant_options") or []
                        if not isinstance(raw_options, list) or len(raw_options) == 0:
                            # Create a default fallback list using the meal's top-level fields
                            raw_options = [
                                {
                                    "name": place_name if place_name and str(place_name).lower() not in ["breakfast", "lunch", "dinner", "snack", "dining options"] else "Local Culinary Spot",
                                    "cuisine": activity.get("cuisine") or "Local",
                                    "distance": activity.get("distance_from_attraction") or activity.get("distance") or "Nearby",
                                    "rating": activity.get("rating") or "4.3/5",
                                    "estimated_cost": activity.get("estimated_cost") or activity.get("approx_cost") or "₹150",
                                    "famous_dishes": activity.get("famous_dishes") or activity.get("popular_dish") or "Specialty"
                                }
                            ]
                            # Let's add 2 alternative choices dynamically based on the place name to fulfill "2-4 options" requirement
                            mtype = "Breakfast" if "breakfast" in str(place_name).lower() else "Lunch" if "lunch" in str(place_name).lower() else "Snack" if "snack" in str(place_name).lower() else "Dinner"
                            vtag = "Pure Veg" if food_pref == "veg" else "Delight"
                            raw_options.append({
                                "name": f"{raw_options[0]['name']} {vtag} Annex",
                                "cuisine": activity.get("cuisine") or "Local",
                                "distance": "250m from Attraction",
                                "rating": "4.5/5",
                                "estimated_cost": "₹120",
                                "famous_dishes": "Local Delicacies"
                            })
                            raw_options.append({
                                "name": f"Royal {mtype} Corner",
                                "cuisine": "Multi-cuisine",
                                "distance": "400m from Attraction",
                                "rating": "4.2/5",
                                "estimated_cost": "₹180",
                                "famous_dishes": "Signature Platter"
                            })
                        
                        # Standardize the options list
                        standardized_options = []
                        for opt in raw_options:
                            standardized_options.append({
                                "name": opt.get("name") or opt.get("place") or "Good Food Joint",
                                "cuisine": opt.get("cuisine") or "Local",
                                "distance": opt.get("distance") or opt.get("distance_from_attraction") or "Nearby",
                                "rating": opt.get("rating") or "4.3/5",
                                "approx_cost": opt.get("approx_cost") or opt.get("estimated_cost") or "₹150",
                                "popular_dish": opt.get("famous_dishes") or opt.get("popular_dish") or "Specialty"
                            })
                        
                        activity["restaurant_options"] = standardized_options
                        
                        # Set default selected_option to the first option
                        default_opt = standardized_options[0]
                        activity["selected_option"] = default_opt
                        activity["place"] = default_opt["name"]
                        activity["estimated_cost"] = default_opt["approx_cost"]
                        
                        # Re-build restaurant_details using the default/selected option to preserve compatibility with standard frontend layout
                        activity["restaurant_details"] = {
                            "name": default_opt["name"],
                            "cuisine": default_opt["cuisine"],
                            "popular_dish": default_opt["popular_dish"],
                            "approx_cost": default_opt["approx_cost"],
                            "rating": default_opt["rating"],
                            "distance": default_opt["distance"],
                            "image_url": ""
                        }
                        activity["place_details"] = None
                        activity["activity_type"] = "meal"
                    else:
                        activity["place_details"] = {
                            "name": place_name,
                            "highlights": activity.get("description") or activity.get("highlights") or "Sightseeing",
                            "estimated_cost": activity.get("estimated_cost") or "Free",
                            "image_url": ""
                        }
                        activity["restaurant_details"] = None
            
            # If everything parsed and post-processed successfully, save and break!
            plan_json = temp_json
            used_model = model_name
            print(f"[TripGenie] Plan successfully generated & parsed with model: {model_name}")
            break
            
        except Exception as e:
            print(f"[TripGenie] Model {model_name} failed or returned invalid JSON: {type(e).__name__} - {safe_str(e)[:200]}")
            # Log raw output for debug if it was an invalid JSON
            if "raw_content" in locals() and raw_content:
                try:
                    os.makedirs("scratch", exist_ok=True)
                    with open("scratch/failed_json.json", "w", encoding="utf-8") as f:
                        f.write(raw_content)
                except Exception:
                    pass
            last_err = e

    if plan_json is None:
        print(f"[TripGenie] All models failed or returned invalid JSON. Last error: {safe_str(last_err)}")
        return jsonify({"error": "All AI models are busy or returned invalid data. Please try again."}), 503

    # ── Resolve and inject nearby food spots ───────────────────────────────────
    # Removed separate food section injection as meals are now integrated directly into the day itinerary
    plan_json["food_plan"] = {"must_try_dishes": [], "famous_restaurants": []}

    # ── Enrich each activity with real images ─────────────────────────────────

    activities_list = [
        act
        for day in plan_json.get("itinerary", [])
        for act in day.get("activities", [])
    ]

    def fetch_image(activity):
        """
        Smart image resolver — Wikipedia/Wikimedia FIRST (free, unlimited),
        Unsplash LAST (quota-protected), curated fallback always available.

        Candidate cascade:
          Attractions → place name, place+destination, place+India (→ Wikipedia/Wikimedia/Unsplash)
          Meals       → popular dish, cuisine type, generic food (→ Unsplash/Wikimedia)
        """
        try:
            atype = activity.get("activity_type", "")
            place = activity.get("place", destination)

            # Strip common prefixes to isolate the real place/restaurant name
            for prefix in [
                "Breakfast at ", "Lunch at ", "Dinner at ", "Snacks at ",
                "Evening at ", "Visit ", "Explore ", "Snacks - ", "Trek at ",
                "Tour of ", "Stroll through ", "Walk to ",
            ]:
                place = place.replace(prefix, "")
            place_clean = place.strip()

            candidates = []

            if atype == "meal":
                # Max 2 specific query candidates for meals
                r_details = activity.get("restaurant_details") or {}
                pop_dish = r_details.get("popular_dish", "")
                cuisine  = r_details.get("cuisine", "")
                rest_name = r_details.get("name", place_clean)

                if pop_dish:
                    candidates.append(pop_dish)
                    candidates.append(f"{pop_dish} food")
                elif cuisine:
                    candidates.append(f"{cuisine} food")
                    candidates.append(f"{cuisine} restaurant")
                else:
                    candidates.append(rest_name)
                    candidates.append(f"Indian food {destination}")
            else:
                # Max 2 specific query candidates for attractions
                candidates.append(place_clean)
                candidates.append(f"{place_clean} {destination}")

            # Try each candidate until we get a real image
            img = None
            for q in candidates:
                img = get_place_image(q.strip(), atype, fallback=False)
                if img:
                    print(f"[Image] OK '{safe_str(place_clean)}' -> query='{safe_str(q[:50])}'")
                    break

            # Hard fallback -- always returns something
            if not img:
                img = get_place_image(place_clean or destination, atype, fallback=True)
                print(f"[Image] FALLBACK '{safe_str(place_clean)}' -> curated category")

            if img:
                activity["image_url"] = img
                if isinstance(activity.get("restaurant_details"), dict):
                    activity["restaurant_details"]["image_url"] = img
                if isinstance(activity.get("place_details"), dict):
                    activity["place_details"]["image_url"] = img

        except Exception as e:
            print(f"[TripGenie] Image fetch error for '{safe_str(activity.get('place'))}': {safe_str(e)}")

    if activities_list:
        with concurrent.futures.ThreadPoolExecutor(max_workers=35) as executor:
            list(executor.map(fetch_image, activities_list))

    # ── Coordinate resolution for zero-coord activities (parallel) ─────────────
    base_lat = (coords or {}).get("lat", 20.0)
    base_lng = (coords or {}).get("lng", 78.0)

    def resolve_coords(activity):
        try:
            lat_v = float(activity.get("lat") or 0.0)
            lng_v = float(activity.get("lng") or 0.0)
        except Exception:
            lat_v = lng_v = 0.0

        if lat_v == 0.0 or lng_v == 0.0:
            # Use jittered base coords — fast and accurate enough for map pins
            activity["lat"] = round(base_lat + random.uniform(-0.025, 0.025), 6)
            activity["lng"] = round(base_lng + random.uniform(-0.025, 0.025), 6)

    if activities_list:
        with concurrent.futures.ThreadPoolExecutor(max_workers=10) as executor:
            list(executor.map(resolve_coords, activities_list))

    # ── Overall budget breakdown ───────────────────────────────────────────────
    days_data   = plan_json.get("itinerary", [])
    total_food  = sum(parse_cost(d.get("daily_budget", {}).get("food",      "0")) for d in days_data)
    total_trans = sum(parse_cost(d.get("daily_budget", {}).get("transport", "0")) for d in days_data)
    hotel_rate  = {"Budget": 800, "Mid-range": 2500, "Luxury": 8000}.get(budget_pref, 2500)
    total_hotel = hotel_rate * target_days

    plan_json["budget_breakdown"] = {
        "class":               budget_pref,
        "food_and_activities": f"₹{total_food}",
        "transportation":      f"₹{total_trans}",
        "accommodation":       f"₹{total_hotel}",
        "total_estimated":     f"₹{total_food + total_trans + total_hotel}",
    }

    # ── Attach meta ────────────────────────────────────────────────────────────
    plan_json["weather"]             = weather_info
    plan_json["image_url"]           = image_url
    plan_json["destination_coords"]  = coords
    plan_json["real_time_transport"] = transport_data
    plan_json["foodPreference"]      = food_pref
    plan_json["_model_used"]         = used_model

    return jsonify(plan_json)


# ── /ai/chat ───────────────────────────────────────────────────────────────────

@ai_bp.route('/chat', methods=['POST'])
def chat():
    data        = request.json or {}
    user_msg    = data.get('message', '').strip()
    destination = data.get('destination', 'the destination')
    history     = data.get('history', [])

    if not user_msg:
        return jsonify({"error": "message is required"}), 400

    messages = [
        {"role": "system", "content": (
            f"You are TripGenie, an expert AI travel assistant specialising in {destination}. "
            "Give concise, practical, friendly travel advice. "
            "When asked about places, food, hotels, or transport, give specific real recommendations."
        )}
    ]
    for h in history[-10:]:   # keep last 10 turns for context
        if isinstance(h, dict) and h.get("role") and h.get("content"):
            messages.append({"role": h["role"], "content": h["content"]})
    messages.append({"role": "user", "content": user_msg})

    try:
        resp = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=messages,
            max_tokens=512,
            temperature=0.7,
        )
        reply = resp.choices[0].message.content
        return jsonify({"reply": reply})
    except Exception as e:
        safe = str(e).encode('ascii', errors='replace').decode('ascii')
        print("[TripGenie] Chat error:", safe)
        return jsonify({"error": "Chat failed.", "details": safe}), 500


# ── /ai/save_trip ──────────────────────────────────────────────────────────────

@ai_bp.route('/save_trip', methods=['POST'])
def save_trip():
    token = request.headers.get('Authorization', '')
    if not token:
        return jsonify({"error": "Unauthorised"}), 401
    try:
        if token.startswith("Bearer "):
            token = token[7:]
        payload = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
        user_id = payload.get("user_id")
    except Exception:
        return jsonify({"error": "Invalid token"}), 401

    data = request.json or {}
    import datetime
    trip_doc = {
        "user_id":     user_id,
        "destination": data.get("destination"),
        "days":        data.get("days"),
        "plan":        data.get("plan"),
        "created_at":  datetime.datetime.utcnow(),
    }
    trips_collection.insert_one(trip_doc)
    return jsonify({"message": "Trip saved successfully."})


# ── /ai/my_trips ───────────────────────────────────────────────────────────────

@ai_bp.route('/my_trips', methods=['GET'])
def my_trips():
    token = request.headers.get('Authorization', '')
    if not token:
        return jsonify({"error": "Unauthorised"}), 401
    try:
        if token.startswith("Bearer "):
            token = token[7:]
        payload = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
        user_id = payload.get("user_id")
    except Exception:
        return jsonify({"error": "Invalid token"}), 401

    trips = list(trips_collection.find({"user_id": user_id}, {"_id": 0}))
    return jsonify({"trips": trips})