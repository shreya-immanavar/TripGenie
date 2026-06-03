from flask import Blueprint, request, jsonify
from models import db
from bson.objectid import ObjectId
import datetime
import jwt
import os
from functools import wraps

expenses_bp = Blueprint('expenses', __name__)
expenses_collection = db.expenses

JWT_SECRET = os.getenv("JWT_SECRET", "fallback-secret")

def token_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        token = request.headers.get('Authorization')
        if not token:
            return jsonify({'message': 'Token is missing!'}), 401
        try:
            if token.startswith('Bearer '):
                token = token.split(' ')[1]
            data = jwt.decode(token, JWT_SECRET, algorithms=['HS256'])
            current_user_id = data['user_id']
        except Exception as e:
            return jsonify({'message': 'Token is invalid!', 'error': str(e)}), 401
        return f(current_user_id, *args, **kwargs)
    return decorated

@expenses_bp.route('/add', methods=['POST'])
@token_required
def add_expense(user_id):
    data = request.json
    expense = {
        "user_id": user_id,
        "trip_id": data.get('trip_id'),
        "category": data.get('category'),
        "amount": float(data.get('amount', 0)),
        "description": data.get('description', ''),
        "date": datetime.datetime.utcnow()
    }
    result = expenses_collection.insert_one(expense)
    return jsonify({"message": "Expense added", "id": str(result.inserted_id)}), 201

@expenses_bp.route('/trip/latest', methods=['GET'])
@token_required
def get_latest_expenses(user_id):
    """Return all expenses for the authenticated user (used by Dashboard & ExpenseTracker)."""
    try:
        expenses = list(
            expenses_collection
            .find({"user_id": user_id})
            .sort("date", -1)
            .limit(50)
        )
        for exp in expenses:
            exp['_id'] = str(exp['_id'])
            if isinstance(exp.get('date'), datetime.datetime):
                exp['date'] = exp['date'].isoformat()
        return jsonify(expenses), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@expenses_bp.route('/trip/<trip_id>', methods=['GET'])
@token_required
def get_trip_expenses(user_id, trip_id):
    expenses = list(expenses_collection.find({"trip_id": trip_id, "user_id": user_id}))
    for exp in expenses:
        exp['_id'] = str(exp['_id'])
        if isinstance(exp.get('date'), datetime.datetime):
            exp['date'] = exp['date'].isoformat()
    return jsonify(expenses)
