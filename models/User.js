const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['customer', 'chef', 'admin'], default: 'customer' },
    
    // Chef Specific Fields
    chefProfile: {
        bio: { type: String },
        experience: { type: Number },
        hourlyRate: { type: Number },
        isOnline: { type: Boolean, default: false },
        
        // NEW FIELD: Cost of groceries per guest
        ingredientsCost: { type: Number, default: 300 }, 
        // NEW FIELDS: Rating Stats
        rating: { type: Number, default: 0 }, // Average (e.g., 4.5)
        reviewCount: { type: Number, default: 0 }, // Total (e.g., 12 reviews)
        isVerified: { type: Boolean, default: false },
        documents: [{
            docType: String,
            filePath: String
        }],
        menu: [{
            name: String,
            price: Number // Note: We can keep price for "Extra dishes" or set to 0 if included in hourly rate
        }]
    },
    
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('User', UserSchema);