// Define the backend URL explicitly so it works even if you use Live Server
const API_URL = "http://localhost:3000/api/auth"; 

const loginForm = document.getElementById('loginForm');
const signupForm = document.getElementById('signupForm');

// --- HANDLE SIGNUP ---
if (signupForm) {
    signupForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        // Safe Selectors: specifically looking for types instead of just index
        const role = document.getElementById('roleInput').value;
        const name = signupForm.querySelector('input[type="text"]').value;
        const email = signupForm.querySelector('input[type="email"]').value;
        const password = signupForm.querySelector('input[type="password"]').value;
        const btn = signupForm.querySelector('button');

        console.log("Attempting Signup:", { name, email, role }); // Debug log

        if(!name || !email || !password) {
            alert("Please fill in all fields");
            return;
        }

        try {
            btn.innerText = "Creating Account...";
            
            // 1. Send Data to Backend (Using Absolute URL)
            const res = await fetch(`${API_URL}/signup`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, email, password, role })
            });

            // 2. Handle Response
            const data = await res.json();

            if (res.ok) {
                // Save Token
                localStorage.setItem('token', data.token);
                localStorage.setItem('user', JSON.stringify(data.user));
                
                alert("Account Created! Redirecting...");
                
                // Redirect based on role
                if (data.user.role === 'chef') {
                    window.location.href = 'chef-onboarding.html';
                } else {
                    window.location.href = 'dashboard.html';
                }
            } else {
                alert(data.msg || "Signup Failed");
            }
        } catch (err) {
            console.error("Signup Error:", err);
            alert("Server Error. Check console (F12) for details.");
        } finally {
            btn.innerText = "Create Account";
        }
    });
}

// --- HANDLE LOGIN ---
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const email = loginForm.querySelector('input[type="email"]').value;
        const password = loginForm.querySelector('input[type="password"]').value;
        const btn = loginForm.querySelector('button');

        console.log("Attempting Login:", email); // Debug log

        try {
            btn.innerText = "Logging in...";

            const res = await fetch(`${API_URL}/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });

            const data = await res.json();

            if (res.ok) {
                localStorage.setItem('token', data.token);
                localStorage.setItem('user', JSON.stringify(data.user));

                // Redirect based on role
                if (data.user.role === 'admin') {
                    window.location.href = 'admin.html';
                } else if (data.user.role === 'chef') {
                    window.location.href = 'chef-dashboard.html';
                } else {
                    window.location.href = 'dashboard.html';
                }
            } else {
                alert(data.msg || "Login Failed");
            }
        } catch (err) {
            console.error("Login Error:", err);
            alert("Server Error. Check console (F12) for details.");
        } finally {
            btn.innerText = "Log In";
        }
    });
}