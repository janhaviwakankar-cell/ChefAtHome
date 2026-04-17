require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User'); // Adjust path if your model is elsewhere

const createAdmin = async () => {
    try {
        // 1. Connect to DB
        await mongoose.connect(process.env.MONGO_URI);
        console.log("✅ Connected to Database");

        // 2. Check if Admin already exists to prevent duplicates
        const existingAdmin = await User.findOne({ email: "admin@cloudchef.com" });
        if (existingAdmin) {
            console.log("⚠️ Admin account already exists!");
            process.exit();
        }

        // 3. Hash Password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash("admin123", salt); // Change "admin123" to your desired password

        // 4. Create User
        const adminUser = new User({
            name: "Super Admin",
            email: "admin@cloudchef.com",
            password: hashedPassword,
            role: "admin" // This is the key part!
        });

        await adminUser.save();
        console.log("🎉 Admin Account Created Successfully!");
        console.log("👉 Email: admin@cloudchef.com");
        console.log("👉 Pass: admin123");

    } catch (err) {
        console.error("❌ Error:", err);
    } finally {
        // 5. Close Connection
        mongoose.connection.close();
    }
};

createAdmin();