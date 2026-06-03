from flask import Blueprint, request, jsonify
from werkzeug.security import generate_password_hash, check_password_hash
import jwt
import datetime
import os
from models import users_collection, get_user_by_email, create_user

auth_bp = Blueprint('auth', __name__)

JWT_SECRET = os.getenv("JWT_SECRET", "fallback-secret")

import re
def validate_password(password):
    if len(password) < 8: return False
    if not re.search(r"[a-z]", password): return False
    if not re.search(r"[A-Z]", password): return False
    if not re.search(r"\d", password): return False
    if not re.search(r"[@$!%*?&#]", password): return False
    return True

@auth_bp.route('/register', methods=['POST'])
def register():
    data = request.json
    name = data.get('name')
    email = data.get('email')
    password = data.get('password')

    if not email or not password:
        return jsonify({"error": "Missing email or password"}), 400

    if not validate_password(password):
        return jsonify({"error": "Password must be at least 8 characters long and contain a lowercase letter, an uppercase letter, a number, and a special character."}), 400

    if get_user_by_email(email):
        return jsonify({"error": "User already exists"}), 400

    hashed_password = generate_password_hash(password)
    user_id = create_user({
        "name": name,
        "email": email,
        "password": hashed_password,
        "created_at": datetime.datetime.utcnow()
    }).inserted_id

    return jsonify({"message": "User registered successfully", "user_id": str(user_id)}), 201

@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.json
    email = data.get('email')
    password = data.get('password')

    user = get_user_by_email(email)
    if not user or not check_password_hash(user['password'], password):
        return jsonify({"error": "Invalid credentials"}), 401

    token = jwt.encode({
        'user_id': str(user['_id']),
        'exp': datetime.datetime.utcnow() + datetime.timedelta(hours=24)
    }, JWT_SECRET, algorithm='HS256')

    return jsonify({
        "token": token,
        "user": {
            "id": str(user['_id']),
            "name": user.get('name'),
            "email": user.get('email'),
            "username": user.get('username'),
            "phone": user.get('phone'),
            "gender": user.get('gender'),
            "dob": user.get('dob'),
            "location": user.get('location'),
            "profile_photo": user.get('profile_photo')
        }
    })

@auth_bp.route('/update_profile', methods=['PUT'])
def update_profile():
    token = request.headers.get('Authorization')
    if not token:
        return jsonify({"error": "Unauthorized"}), 401
    
    try:
        token = token.split(" ")[1]
        decoded = jwt.decode(token, JWT_SECRET, algorithms=['HS256'])
        user_id = decoded['user_id']
    except Exception:
        return jsonify({"error": "Invalid token"}), 401
        
    data = request.json
    name = data.get('name')
    username = data.get('username')
    phone = data.get('phone')
    gender = data.get('gender')
    dob = data.get('dob')
    location = data.get('location')
    profile_photo = data.get('profile_photo')
    new_password = data.get('password')
    
    from bson.objectid import ObjectId
    update_data = {}
    
    # Update standard fields if provided
    if name: update_data['name'] = name
    if username: update_data['username'] = username
    if phone: update_data['phone'] = phone
    if gender: update_data['gender'] = gender
    if dob: update_data['dob'] = dob
    if location: update_data['location'] = location
    if profile_photo: update_data['profile_photo'] = profile_photo

    if new_password:
        if not validate_password(new_password):
            return jsonify({"error": "Password must be 8+ chars with uppercase, lowercase, number, and special character."}), 400
        update_data['password'] = generate_password_hash(new_password)
        
    if update_data:
        users_collection.update_one({"_id": ObjectId(user_id)}, {"$set": update_data})
        
    # Return updated user object so frontend can sync context
    updated_user = users_collection.find_one({"_id": ObjectId(user_id)})
    return jsonify({
        "message": "Profile updated successfully!", 
        "user": {
            "id": str(updated_user['_id']),
            "name": updated_user.get('name'),
            "email": updated_user.get('email'),
            "username": updated_user.get('username'),
            "phone": updated_user.get('phone'),
            "gender": updated_user.get('gender'),
            "dob": updated_user.get('dob'),
            "location": updated_user.get('location'),
            "profile_photo": updated_user.get('profile_photo')
        }
    }), 200
