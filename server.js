require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');
const multer = require('multer');
const fs = require('fs');
const http = require('http');
const { Server } = require("socket.io");

// --- MODELS ---
const User = require('./models/User');
const Booking = require('./models/Booking');
const Message = require('./models/Message');
const Contact = require('./models/Contact');

const app = express();
const server = http.createServer(app); // <--- WRAP EXPRESS
const io = new Server(server, { cors: { origin: "*" } }); // <--- INIT SOCKET
const PORT = 3000; // Using Port 3000

// --- MIDDLEWARE ---
app.use(cors());
app.use(express.json());

// Logging Middleware
app.use((req, res, next) => {
    console.log(`👉 Incoming: ${req.method} ${req.url}`);
    next();
});

// --- DATABASE CONNECTION ---
mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log('✅ MongoDB Connected'))
    .catch(err => console.error('❌ MongoDB Error:', err));

// --- FILE STORAGE CONFIG ---
if (!fs.existsSync('./uploads')) {
    fs.mkdirSync('./uploads');
}
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'uploads/'),
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    }
});
const upload = multer({ storage: storage });


// =========================================================
// API ROUTES
// =========================================================

// 1. AUTHENTICATION
app.post('/api/auth/signup', async (req, res) => {
    try {
        const { name, email, password, role } = req.body;
        let user = await User.findOne({ email });
        if (user) return res.status(400).json({ msg: 'User already exists' });

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        user = new User({ name, email, password: hashedPassword, role: role || 'customer' });
        await user.save();

        const token = jwt.sign({ userId: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
        res.status(201).json({ token, user: { id: user._id, name: user.name, role: user.role } });
    } catch (err) {
        console.error(err);
        res.status(500).json({ msg: 'Server Error' });
    }
});

app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const user = await User.findOne({ email });
        if (!user) return res.status(400).json({ msg: 'Invalid Credentials' });

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) return res.status(400).json({ msg: 'Invalid Credentials' });

        const token = jwt.sign({ userId: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
        res.json({ token, user: { id: user._id, name: user.name, role: user.role } });
    } catch (err) {
        console.error(err);
        res.status(500).send('Server Error');
    }
});

// 2. CHEF ONBOARDING
app.post('/api/chef/onboard', upload.single('idProof'), async (req, res) => {
    try {
        // Added 'ingredientsCost' to destructured variables
        const { userId, bio, experience, hourlyRate, menu, ingredientsCost } = req.body;

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ msg: "User not found" });

        user.chefProfile.bio = bio;
        user.chefProfile.experience = experience;
        user.chefProfile.hourlyRate = hourlyRate;

        // Save the new ingredients cost
        if(ingredientsCost) user.chefProfile.ingredientsCost = ingredientsCost;

        if (menu) user.chefProfile.menu = JSON.parse(menu);

        if (req.file) {
            user.chefProfile.documents.push({ docType: 'fssai', filePath: req.file.path });
        }

        user.chefProfile.isVerified = false; 
        await user.save();

        res.json({ msg: "Onboarding Complete", user });
    } catch (err) {
        console.error(err);
        res.status(500).json({ msg: "Server Error" });
    }
});


// 3. GET USER DETAILS (Check Status)
app.get('/api/user/:id', async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ msg: "User not found" });
        res.json(user);
    } catch (err) {
        console.error(err);
        res.status(500).send("Server Error");
    }
});

// 4. ADMIN ROUTES
app.get('/api/admin/pending', async (req, res) => {
    try {
        const chefs = await User.find({ role: 'chef', 'chefProfile.isVerified': false }).select('-password');
        res.json(chefs);
    } catch (err) {
        res.status(500).send("Server Error");
    }
});

app.put('/api/admin/approve/:id', async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ msg: "User not found" });
        user.chefProfile.isVerified = true;
        await user.save();
        res.json({ msg: "Chef Approved", user });
    } catch (err) {
        res.status(500).send("Server Error");
    }
});

app.delete('/api/admin/reject/:id', async (req, res) => {
    try {
        await User.findByIdAndDelete(req.params.id);
        res.json({ msg: "Chef Rejected" });
    } catch (err) {
        res.status(500).send("Server Error");
    }
});

// A. Handle Contact Form Submission
app.post('/api/contact', async (req, res) => {
    try {
        const { name, email, message } = req.body;
        const newContact = new Contact({ name, email, message });
        await newContact.save();
        res.json({ msg: "Message received!" });
    } catch (err) { res.status(500).send("Server Error"); }
});

// B. Admin: Get All Messages
app.get('/api/admin/messages', async (req, res) => {
    try {
        const messages = await Contact.find().sort({ date: -1 });
        res.json(messages);
    } catch (err) { res.status(500).send("Server Error"); }
});

// C. Admin: Get Dashboard Stats (Dynamic!)
app.get('/api/admin/stats', async (req, res) => {
    try {
        // 1. Total Revenue (Sum of all completed bookings)
        const completedBookings = await Booking.find({ status: 'completed' });
        const totalRevenue = completedBookings.reduce((sum, b) => sum + b.totalPrice, 0);

        // 2. Active Bookings (Pending/Confirmed/Cooking)
        const activeCount = await Booking.countDocuments({ status: { $in: ['pending', 'confirmed', 'cooking'] } });

        // 3. Verified Chefs
        const chefCount = await User.countDocuments({ role: 'chef', 'chefProfile.isVerified': true });

        res.json({ totalRevenue, activeCount, chefCount });
    } catch (err) { res.status(500).send("Server Error"); }
});

// D. Admin: Get All Users (User Base)
app.get('/api/admin/users', async (req, res) => {
    try {
        const users = await User.find().select('-password'); // Exclude passwords
        res.json(users);
    } catch (err) { res.status(500).send("Server Error"); }
});

// 5. PUBLIC CHEF ROUTES (Dashboard)
app.get('/api/chefs', async (req, res) => {
    try {
        const chefs = await User.find({ 
            role: 'chef', 
            'chefProfile.isVerified': true 
        }).select('-password -chefProfile.documents');
        res.json(chefs);
    } catch (err) {
        res.status(500).send("Server Error");
    }
});

// 6. BOOKING ROUTES (The missing part!)
// UPDATED POST: Create Booking (Now accepts dishes)
app.post('/api/bookings', async (req, res) => {
    try {
        const { customerId, chefId, date, hours, guests, totalPrice, dishes } = req.body;
        
        const newBooking = new Booking({
            customer: customerId,
            chef: chefId,
            date, 
            hours, 
            guests, 
            totalPrice,
            dishes: dishes || [] // Save the dishes
        });
        
        await newBooking.save();
        res.json({ msg: "Booking Request Sent!", booking: newBooking });
    } catch (err) {
        console.error(err);
        res.status(500).send("Server Error");
    }
});

// NEW ROUTE: Update Chef Menu
app.put('/api/chef/menu', async (req, res) => {
    try {
        const { userId, dish } = req.body; // dish = { name: "Pasta", price: 300 }
        
        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ msg: "User not found" });

        // Add to menu array
        user.chefProfile.menu.push(dish);
        await user.save();

        res.json(user.chefProfile.menu);
    } catch (err) {
        console.error(err);
        res.status(500).send("Server Error");
    }
});

app.get('/api/bookings/my', async (req, res) => {
    try {
        const { userId, role } = req.query;
        let query = {};
        
        if (role === 'chef') {
            query = { chef: userId };
        } else {
            query = { customer: userId };
        }

        const bookings = await Booking.find(query)
            .populate('chef', 'name')
            .populate('customer', 'name');
            
        res.json(bookings);
    } catch (err) {
        console.error(err);
        res.status(500).send("Server Error");
    }
});

// PUT: Update Booking Status (Accept/Reject)
app.put('/api/bookings/:id', async (req, res) => {
    try {
        const { status } = req.body; // 'confirmed' or 'rejected'
        
        // Update the booking status
        const booking = await Booking.findByIdAndUpdate(
            req.params.id, 
            { status: status }, 
            { new: true } // Return the updated document
        );

        if (!booking) return res.status(404).json({ msg: "Booking not found" });
        
        res.json({ msg: `Booking ${status}`, booking });
    } catch (err) {
        console.error(err);
        res.status(500).send("Server Error");
    }
});

// 7. CHAT HISTORY ROUTE
app.get('/api/messages/:bookingId', async (req, res) => {
    try {
        const messages = await Message.find({ booking: req.params.bookingId })
            .populate('sender', 'name')
            .sort({ createdAt: 1 }); // Oldest first
        res.json(messages);
    } catch (err) {
        res.status(500).send("Server Error");
    }
});

// PUT: Toggle Online/Offline
app.put('/api/chef/status', async (req, res) => {
    try {
        const { userId, isOnline } = req.body;
        const user = await User.findById(userId);
        if(!user) return res.status(404).json({msg: "User not found"});
        
        user.chefProfile.isOnline = isOnline;
        await user.save();
        res.json({ isOnline: user.chefProfile.isOnline });
    } catch(err) { res.status(500).send("Server Error"); }
});

// PUT: Update Chef Settings (Rate & Grocery Cost)
app.put('/api/chef/settings', async (req, res) => {
    try {
        const { userId, hourlyRate, ingredientsCost } = req.body;
        const user = await User.findById(userId);
        
        if(hourlyRate) user.chefProfile.hourlyRate = hourlyRate;
        if(ingredientsCost) user.chefProfile.ingredientsCost = ingredientsCost;
        
        await user.save();
        res.json(user);
    } catch(err) { res.status(500).send("Server Error"); }
});

// POST: Submit a Review
app.post('/api/bookings/:id/review', async (req, res) => {
    try {
        const { rating, comment } = req.body;
        const booking = await Booking.findById(req.params.id);
        
        if(!booking) return res.status(404).json({msg: "Booking not found"});
        
        // 1. Save Review to Booking
        booking.review = { rating, comment, createdAt: new Date() };
        await booking.save();

        // 2. Recalculate Chef's Average Rating
        const chefId = booking.chef;
        
        // Find all bookings for this chef that have a rating
        const ratedBookings = await Booking.find({ 
            chef: chefId, 
            'review.rating': { $exists: true } 
        });

        // Calculate Average
        const totalStars = ratedBookings.reduce((sum, b) => sum + b.review.rating, 0);
        const avgRating = (totalStars / ratedBookings.length).toFixed(1);

        // 3. Update Chef Profile
        await User.findByIdAndUpdate(chefId, {
            'chefProfile.rating': avgRating,
            'chefProfile.reviewCount': ratedBookings.length
        });

        res.json({ msg: "Review Submitted", avgRating });

    } catch(err) {
        console.error(err);
        res.status(500).send("Server Error");
    }
});

// GET: Fetch Reviews for a Chef (Public Profile)
app.get('/api/chefs/:id/reviews', async (req, res) => {
    try {
        // Find completed bookings for this chef that have reviews
        const reviews = await Booking.find({ 
            chef: req.params.id, 
            'review.rating': { $exists: true } 
        })
        .populate('customer', 'name') // Get customer name
        .select('review customer date') // Only send review data
        .sort({ 'review.createdAt': -1 }); // Newest first

        res.json(reviews);
    } catch(err) { res.status(500).send("Server Error"); }
});


// =========================================================
// STATIC FILES & CATCH-ALL
// =========================================================

app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static('uploads'));

app.use((req, res) => {
    // Return 404 JSON for API calls that don't match
    if (req.originalUrl.startsWith('/api')) {
        return res.status(404).json({ msg: 'API Route Not Found' });
    }
    // Return React/HTML app for everything else
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// =========================================================
// SOCKET.IO CHAT LOGIC (🔥 THIS WAS MISSING)
// =========================================================

io.on('connection', (socket) => {
    console.log('🔌 New socket connected:', socket.id);

    // 1. Join a booking-specific room
    socket.on('joinRoom', (bookingId) => {
        socket.join(bookingId);
        console.log(`👥 Socket ${socket.id} joined room ${bookingId}`);
    });

    // 2. Receive & broadcast chat messages
    socket.on('chatMessage', async ({ bookingId, senderId, content }) => {
        try {
            // Save message in DB
            const message = new Message({
                booking: bookingId,
                sender: senderId,
                content
            });

            await message.save();

            // Populate sender name before emitting
            const populatedMessage = await message.populate('sender', 'name');

            // Emit to everyone in this booking room
            io.to(bookingId).emit('message', populatedMessage);

            console.log('💬 Message sent:', content);
        } catch (err) {
            console.error('❌ Chat Error:', err);
        }
    });

    socket.on('disconnect', () => {
        console.log('❌ Socket disconnected:', socket.id);
    });
});

// --- START SERVER ---
// This starts the server that has BOTH Express and Socket.io
server.listen(PORT, () => {
    console.log(`🚀 Server (Socket+Express) running on PORT ${PORT}`);
});