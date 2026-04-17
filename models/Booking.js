const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
    // ... existing fields (customer, chef, date, etc) ...
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    chef: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true },
    hours: { type: Number, required: true },
    guests: { type: Number, required: true },
    totalPrice: { type: Number, required: true },
    dishes: [{ name: String, price: Number }],
    status: { 
        type: String, 
        enum: ['pending', 'confirmed', 'cooking', 'completed', 'rejected'], 
        default: 'pending' 
    },
    includeIngredients: { type: Boolean, default: false },

    // NEW FIELD: Review Data
    review: {
        rating: { type: Number, min: 1, max: 5 },
        comment: { type: String },
        createdAt: { type: Date }
    },
    
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Booking', bookingSchema);