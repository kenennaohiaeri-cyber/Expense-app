from fastapi import FastAPI, APIRouter, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime
import jwt
from bson import ObjectId

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Secret
JWT_SECRET = os.environ.get('JWT_SECRET', 'expense-tracker-secret-key-2025')
JWT_ALGORITHM = 'HS256'

# Create the main app
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Security
security = HTTPBearer(auto_error=False)

# Helper to convert ObjectId to string
def serialize_doc(doc):
    if doc is None:
        return None
    doc['_id'] = str(doc['_id'])
    return doc

# ============== MODELS ==============

class UserCreate(BaseModel):
    email: EmailStr
    name: str

class UserResponse(BaseModel):
    id: str
    email: str
    name: str
    workspace_id: str
    created_at: datetime

class CategoryCreate(BaseModel):
    name: str
    budget: float

class CategoryResponse(BaseModel):
    id: str
    name: str
    budget: float
    workspace_id: str
    created_at: datetime

class ExpenseCreate(BaseModel):
    amount: float
    category_id: str

class ExpenseResponse(BaseModel):
    id: str
    amount: float
    category_id: str
    category_name: str
    user_id: str
    user_name: str
    workspace_id: str
    date: datetime

class OverviewItem(BaseModel):
    category_id: str
    category_name: str
    budget: float
    total_spent: float
    status: str

class LoginRequest(BaseModel):
    email: EmailStr
    name: str

class TokenResponse(BaseModel):
    token: str
    user: UserResponse

# ============== AUTH HELPERS ==============

def create_token(user_id: str, email: str) -> str:
    payload = {
        'user_id': user_id,
        'email': email,
        'exp': datetime.utcnow().timestamp() + (30 * 24 * 60 * 60)  # 30 days
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def decode_token(token: str) -> dict:
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    if not credentials:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    payload = decode_token(credentials.credentials)
    user = await db.users.find_one({'_id': ObjectId(payload['user_id'])})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return serialize_doc(user)

# ============== WORKSPACE MANAGEMENT ==============

async def get_or_create_default_workspace():
    """Get or create the default shared workspace"""
    workspace = await db.workspaces.find_one({'name': 'Shared Household'})
    if not workspace:
        workspace = {
            '_id': ObjectId(),
            'name': 'Shared Household',
            'created_at': datetime.utcnow()
        }
        await db.workspaces.insert_one(workspace)
    return serialize_doc(workspace)

# ============== AUTH ROUTES ==============

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(request: LoginRequest):
    """Login or register user with email"""
    # Get or create default workspace
    workspace = await get_or_create_default_workspace()
    
    # Check if user exists
    user = await db.users.find_one({'email': request.email})
    
    if not user:
        # Create new user
        user = {
            '_id': ObjectId(),
            'email': request.email,
            'name': request.name,
            'workspace_id': workspace['_id'],
            'created_at': datetime.utcnow()
        }
        await db.users.insert_one(user)
    else:
        # Update name if different
        if user['name'] != request.name:
            await db.users.update_one(
                {'_id': user['_id']},
                {'$set': {'name': request.name}}
            )
            user['name'] = request.name
    
    user = serialize_doc(user)
    token = create_token(user['_id'], user['email'])
    
    return TokenResponse(
        token=token,
        user=UserResponse(
            id=user['_id'],
            email=user['email'],
            name=user['name'],
            workspace_id=str(user['workspace_id']),
            created_at=user['created_at']
        )
    )

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(user: dict = Depends(get_current_user)):
    """Get current user"""
    return UserResponse(
        id=user['_id'],
        email=user['email'],
        name=user['name'],
        workspace_id=str(user['workspace_id']),
        created_at=user['created_at']
    )

# ============== CATEGORY ROUTES ==============

@api_router.post("/categories", response_model=CategoryResponse)
async def create_category(category: CategoryCreate, user: dict = Depends(get_current_user)):
    """Create a new expense category with budget"""
    # Check for duplicate category name in workspace
    existing = await db.categories.find_one({
        'workspace_id': user['workspace_id'],
        'name': {'$regex': f'^{category.name}$', '$options': 'i'}
    })
    if existing:
        raise HTTPException(status_code=400, detail="Category with this name already exists")
    
    cat_doc = {
        '_id': ObjectId(),
        'name': category.name,
        'budget': category.budget,
        'workspace_id': user['workspace_id'],
        'created_at': datetime.utcnow()
    }
    await db.categories.insert_one(cat_doc)
    cat_doc = serialize_doc(cat_doc)
    
    return CategoryResponse(
        id=cat_doc['_id'],
        name=cat_doc['name'],
        budget=cat_doc['budget'],
        workspace_id=str(cat_doc['workspace_id']),
        created_at=cat_doc['created_at']
    )

@api_router.get("/categories", response_model=List[CategoryResponse])
async def get_categories(user: dict = Depends(get_current_user)):
    """Get all categories for the workspace"""
    categories = await db.categories.find({'workspace_id': user['workspace_id']}).to_list(1000)
    return [
        CategoryResponse(
            id=str(cat['_id']),
            name=cat['name'],
            budget=cat['budget'],
            workspace_id=str(cat['workspace_id']),
            created_at=cat['created_at']
        )
        for cat in categories
    ]

@api_router.delete("/categories/{category_id}")
async def delete_category(category_id: str, user: dict = Depends(get_current_user)):
    """Delete a category and all its expenses"""
    result = await db.categories.delete_one({
        '_id': ObjectId(category_id),
        'workspace_id': user['workspace_id']
    })
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Category not found")
    
    # Also delete all expenses in this category
    await db.expenses.delete_many({'category_id': ObjectId(category_id)})
    
    return {"message": "Category deleted"}

# ============== EXPENSE ROUTES ==============

@api_router.post("/expenses", response_model=ExpenseResponse)
async def create_expense(expense: ExpenseCreate, user: dict = Depends(get_current_user)):
    """Create a new expense"""
    # Validate category exists
    category = await db.categories.find_one({
        '_id': ObjectId(expense.category_id),
        'workspace_id': user['workspace_id']
    })
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    
    exp_doc = {
        '_id': ObjectId(),
        'amount': expense.amount,
        'category_id': ObjectId(expense.category_id),
        'user_id': ObjectId(user['_id']),
        'workspace_id': user['workspace_id'],
        'date': datetime.utcnow()
    }
    await db.expenses.insert_one(exp_doc)
    
    return ExpenseResponse(
        id=str(exp_doc['_id']),
        amount=exp_doc['amount'],
        category_id=str(exp_doc['category_id']),
        category_name=category['name'],
        user_id=str(exp_doc['user_id']),
        user_name=user['name'],
        workspace_id=str(exp_doc['workspace_id']),
        date=exp_doc['date']
    )

@api_router.get("/expenses", response_model=List[ExpenseResponse])
async def get_expenses(user: dict = Depends(get_current_user)):
    """Get all expenses for the workspace"""
    expenses = await db.expenses.find({'workspace_id': user['workspace_id']}).sort('date', -1).to_list(1000)
    
    result = []
    for exp in expenses:
        category = await db.categories.find_one({'_id': exp['category_id']})
        exp_user = await db.users.find_one({'_id': exp['user_id']})
        result.append(ExpenseResponse(
            id=str(exp['_id']),
            amount=exp['amount'],
            category_id=str(exp['category_id']),
            category_name=category['name'] if category else 'Unknown',
            user_id=str(exp['user_id']),
            user_name=exp_user['name'] if exp_user else 'Unknown',
            workspace_id=str(exp['workspace_id']),
            date=exp['date']
        ))
    return result

@api_router.get("/expenses/category/{category_id}", response_model=List[ExpenseResponse])
async def get_expenses_by_category(category_id: str, user: dict = Depends(get_current_user)):
    """Get all expenses for a specific category"""
    category = await db.categories.find_one({
        '_id': ObjectId(category_id),
        'workspace_id': user['workspace_id']
    })
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    
    expenses = await db.expenses.find({
        'category_id': ObjectId(category_id),
        'workspace_id': user['workspace_id']
    }).sort('date', -1).to_list(1000)
    
    result = []
    for exp in expenses:
        exp_user = await db.users.find_one({'_id': exp['user_id']})
        result.append(ExpenseResponse(
            id=str(exp['_id']),
            amount=exp['amount'],
            category_id=str(exp['category_id']),
            category_name=category['name'],
            user_id=str(exp['user_id']),
            user_name=exp_user['name'] if exp_user else 'Unknown',
            workspace_id=str(exp['workspace_id']),
            date=exp['date']
        ))
    return result

@api_router.delete("/expenses/{expense_id}")
async def delete_expense(expense_id: str, user: dict = Depends(get_current_user)):
    """Delete an expense"""
    result = await db.expenses.delete_one({
        '_id': ObjectId(expense_id),
        'workspace_id': user['workspace_id']
    })
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Expense not found")
    return {"message": "Expense deleted"}

# ============== OVERVIEW ROUTES ==============

@api_router.get("/overview", response_model=List[OverviewItem])
async def get_overview(user: dict = Depends(get_current_user)):
    """Get budget vs spending overview for all categories"""
    categories = await db.categories.find({'workspace_id': user['workspace_id']}).to_list(1000)
    
    result = []
    for cat in categories:
        # Calculate total spent for this category
        pipeline = [
            {'$match': {'category_id': cat['_id'], 'workspace_id': user['workspace_id']}},
            {'$group': {'_id': None, 'total': {'$sum': '$amount'}}}
        ]
        agg_result = await db.expenses.aggregate(pipeline).to_list(1)
        total_spent = agg_result[0]['total'] if agg_result else 0
        
        status = "Within budget" if total_spent <= cat['budget'] else "Above budget"
        
        result.append(OverviewItem(
            category_id=str(cat['_id']),
            category_name=cat['name'],
            budget=cat['budget'],
            total_spent=total_spent,
            status=status
        ))
    
    return result

# ============== HEALTH CHECK ==============

@api_router.get("/")
async def root():
    return {"message": "Expense Tracker API", "status": "running"}

@api_router.get("/health")
async def health():
    return {"status": "healthy"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
