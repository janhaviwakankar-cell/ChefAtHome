const mongoose = require('mongoose');

const contactSchema = new mongoose.Schema({
    name: String,
    email: String,
    message: String,
    date: { type: Date, default: Date.now },
    read: { type: Boolean, default: false } // Admin can mark as read later
});

module.exports = mongoose.model('Contact', contactSchema);