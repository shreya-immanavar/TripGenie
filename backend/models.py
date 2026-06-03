from pymongo import MongoClient
import os
from dotenv import load_dotenv

load_dotenv()

import certifi

try:
    ca = certifi.where()
    client = MongoClient(os.getenv("MONGODB_URI"), tlsCAFile=ca, serverSelectionTimeoutMS=5000)
    # Verify connection
    client.admin.command('ismaster')
    db = client.get_database() 
    print(f"SUCCESS: Connected to MongoDB Atlas - Database: {db.name}")
except Exception as e:
    print(f"CRITICAL ERROR: Could not connect to MongoDB Atlas: {e}")
    # Fallback to local MongoDB if available, otherwise fail
    try:
        client = MongoClient("mongodb://localhost:27017/", serverSelectionTimeoutMS=2000)
        client.admin.command('ismaster')
        db = client.get_database("TripGenie")
        print("WARNING: Using LOCAL MongoDB instead of Atlas.")
    except:
        import mongomock
        client = mongomock.MongoClient()
        db = client.get_database("TripGenie")
        print("WARNING: Using IN-MEMORY Database (mongomock). Data will NOT be persisted!")

# Collections
users_collection = db.users
trips_collection = db.trips
saved_trips_collection = db.saved_trips
interactions_collection = db.interactions  # Track likes, ratings, saves, searches, and visits

def get_user_by_email(email):
    return users_collection.find_one({"email": email})

def create_user(user_data):
    return users_collection.insert_one(user_data)

def save_trip(trip_data):
    return trips_collection.insert_one(trip_data)

def get_trips_by_user(user_id):
    return list(trips_collection.find({"user_id": user_id}))

def delete_trip(trip_id, user_id):
    from bson.objectid import ObjectId
    return trips_collection.delete_one({"_id": ObjectId(trip_id), "user_id": user_id})

# Interaction tracking database functions
def add_interaction(user_id, place_name, interaction_type, value=1.0):
    """
    Tracks and records user behavior for collaborative filtering.
    interaction_type can be: 'like', 'rate', 'save', 'search', 'visit'
    value: 1.0 for like/save/visit, or numeric rating value (1-5) for rate
    """
    from datetime import datetime
    # We upsert so that repeat interactions update the state
    return interactions_collection.update_one(
        {"user_id": user_id, "place_name": place_name, "interaction_type": interaction_type},
        {"$set": {
            "value": float(value),
            "timestamp": datetime.utcnow()
        }},
        upsert=True
    )

def get_user_interactions(user_id):
    return list(interactions_collection.find({"user_id": user_id}))

def get_all_interactions():
    return list(interactions_collection.find({}))

