document.addEventListener('DOMContentLoaded', async () => {
    console.log("🚀 Chef Dashboard Script Loaded");

    // 1. Gatekeeper & User Info
    const userStr = localStorage.getItem('user');
    if (!userStr) { window.location.href = 'login.html'; return; }
    const user = JSON.parse(userStr);

    document.querySelector('.user-name strong').innerText = user.name;

    // 2. Fetch Full Chef Data (Profile, Rates, Status)
    await loadChefData(user.id);

    // 3. Fetch Bookings & Earnings
    fetchBookings(user.id);
});

// --- NEW: LOGOUT FUNCTIONALITY ---
window.logout = function() {
    if(confirm("Are you sure you want to log out?")) {
        localStorage.removeItem('user');
        window.location.href = 'index.html'; // Assuming you have an index or login page
    }
}

// --- LOAD CHEF PROFILE DATA ---
async function loadChefData(chefId) {
    try {
        const res = await fetch(`http://localhost:3000/api/user/${chefId}`);
        const user = await res.json();
        const profile = user.chefProfile;

        // --- SAFE UI UPDATES ---
        
        // 1. Hourly Rate
        const hourlyEl = document.getElementById('dispHourly');
        if (hourlyEl) hourlyEl.innerText = `₹${profile.hourlyRate || 0}`;
        
        // 2. Edit Modal Inputs
        const editHourlyInput = document.getElementById('editHourly');
        if (editHourlyInput) editHourlyInput.value = profile.hourlyRate || 0;

        const editGroceryInput = document.getElementById('editGrocery');
        if (editGroceryInput) editGroceryInput.value = profile.ingredientsCost || 0;

        // 3. Grocery Display
        const groceryEl = document.getElementById('dispGrocery');
        if (groceryEl) groceryEl.innerText = `₹${profile.ingredientsCost || 0}`;
        
        // 4. Update Online Status UI
        updateStatusUI(profile.isOnline);

        // 5. Render Menu
        renderMenu(profile.menu);

    } catch(err) { 
        console.error("Error loading profile:", err); 
    }
}

// --- FETCH BOOKINGS & EARNINGS ---
async function fetchBookings(chefId) {
    const container = document.getElementById('requestsContainer');

    try {
        const res = await fetch(`http://localhost:3000/api/bookings/my?userId=${chefId}&role=chef`);
        const bookings = await res.json();

        // 1. Calculate Earnings
        const earnings = bookings
            .filter(b => b.status === 'confirmed' || b.status === 'completed')
            .reduce((sum, b) => sum + b.totalPrice, 0);
        
        document.getElementById('weeklyEarnings').innerText = `₹${earnings.toLocaleString()}`;

        // 2. Render Pending Requests
        const pending = bookings.filter(b => b.status === 'pending');

        if (pending.length === 0) {
            container.innerHTML = `
                <div class="empty-state-box">
                    <div class="spinner" style="border-top-color: #333; animation: none; border-color: #333;">
                        <i class="fas fa-check" style="color: #666; padding-top:2px;"></i>
                    </div>
                    <h3>All Caught Up!</h3>
                    <p>No new requests pending approval.</p>
                </div>`;
            return;
        }

        container.innerHTML = pending.map(req => {
            const dishListHtml = req.dishes && req.dishes.length > 0 
                ? req.dishes.map(d => `<span class="dish-tag-small">${d.name}</span>`).join(' ')
                : "<span>No specific dishes</span>";

            return `
            <div class="request-card" id="req-${req._id}">
                <div class="req-header">
                    <div>
                        <h4>${req.customer ? req.customer.name : 'Customer'}</h4>
                        <div class="req-meta">
                            <i class="fas fa-map-marker-alt"></i> Pune &nbsp;&bull;&nbsp; 
                            <i class="fas fa-calendar"></i> ${req.date}
                        </div>
                    </div>
                    <div class="new-badge">NEW</div>
                </div>
                
                <div class="req-items">
                    <div class="req-items-row">
                        <span><i class="fas fa-users"></i> ${req.guests} Guests</span>
                        <span><i class="fas fa-clock"></i> 4 Hour Shift</span>
                    </div>
                    
                    <div style="border-top:1px solid rgba(255,255,255,0.05); padding-top:10px; margin-top:10px;">
                        <span style="font-size:0.8rem; color:#94a3b8; display:block; margin-bottom:5px;">Menu Requested:</span>
                        <div style="display:flex; flex-wrap:wrap; gap:5px;">
                            ${dishListHtml}
                        </div>
                    </div>
                </div>

                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:15px;">
                     <span style="color:#94a3b8; font-size:0.9rem;">Total Payout</span>
                     <span class="req-total">₹${req.totalPrice}</span>
                </div>

                <div class="req-actions">
                    <button class="btn-accept" onclick="updateStatus('${req._id}', 'confirmed')">Accept Order</button>
                    <button class="btn-reject" onclick="updateStatus('${req._id}', 'rejected')">Reject</button>
                </div>
            </div>
            `;
        }).join('');

    } catch (err) {
        console.error(err);
        container.innerHTML = '<p style="color:#ef4444; text-align:center;">Failed to load data.</p>';
    }
}

// --- ACTION: ACCEPT / REJECT ---
window.updateStatus = async function(bookingId, status) {
    const card = document.getElementById(`req-${bookingId}`);
    card.style.opacity = '0.5';
    card.style.pointerEvents = 'none';

    try {
        const res = await fetch(`http://localhost:3000/api/bookings/${bookingId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status })
        });

        if (res.ok) {
            card.innerHTML = `<div style="padding:40px; text-align:center; color:#22c55e; font-weight:bold;"><i class="fas fa-check-circle"></i> ${status}</div>`;
            setTimeout(() => {
                card.remove();
                const user = JSON.parse(localStorage.getItem('user'));
                fetchBookings(user.id);
            }, 1000);
        }
    } catch (err) {
        console.error(err);
        alert("Server Error");
        card.style.opacity = '1';
    }
}

// --- ONLINE / OFFLINE TOGGLE ---
window.toggleOnlineStatus = async function() {
    const user = JSON.parse(localStorage.getItem('user'));
    const pill = document.getElementById('statusPill');
    const currentlyOnline = pill.classList.contains('online');
    const newState = !currentlyOnline;

    // 1. Optimistic UI Update
    updateStatusUI(newState);

    // 2. API Call
    try {
        await fetch('http://localhost:3000/api/chef/status', {
            method: 'PUT',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ userId: user.id, isOnline: newState })
        });
    } catch(err) {
        console.error(err);
        updateStatusUI(!newState); // Revert UI on failure
    }
}

function updateStatusUI(isOnline) {
    const pill = document.getElementById('statusPill');
    const text = document.getElementById('statusText');
    const indicator = document.getElementById('liveIndicator');

    if (isOnline) {
        pill.classList.remove('offline');
        pill.classList.add('online');
        text.innerText = "You are Accepting Orders Now";
        if(indicator) indicator.classList.remove('hidden');
    } else {
        pill.classList.remove('online');
        pill.classList.add('offline');
        text.innerText = "Start Accepting Orders";
        if(indicator) indicator.classList.add('hidden');
    }
}

// --- MENU MANAGEMENT ---
function renderMenu(menu) {
    const list = document.getElementById('sidebarMenuList');
    if(!menu || menu.length === 0) {
        list.innerHTML = '<li style="color:#64748b; font-style:italic; padding:10px; text-align:center;">No dishes added yet.</li>';
        return;
    }
    list.innerHTML = menu.map(item => `
        <li>
            <span>${item.name}</span>
            ${item.price > 0 ? `<span class="price-badge">+₹${item.price}</span>` : ''}
        </li>
    `).join('');
}

window.addDish = async function() {
    const nameInput = document.getElementById('newDishName');
    const priceInput = document.getElementById('newDishPrice');
    const user = JSON.parse(localStorage.getItem('user'));

    if(!nameInput.value) { alert("Enter Dish Name"); return; }

    try {
        const res = await fetch('http://localhost:3000/api/chef/menu', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                userId: user.id,
                dish: { 
                    name: nameInput.value, 
                    price: priceInput.value ? parseInt(priceInput.value) : 0 
                }
            })
        });

        if(res.ok) {
            loadChefData(user.id);
            closeMenuModal();
            nameInput.value = '';
            priceInput.value = '';
        }
    } catch(err) { alert("Server Error"); }
}

// --- SETTINGS ---
window.saveSettings = async function() {
    const user = JSON.parse(localStorage.getItem('user'));
    const hourlyRate = document.getElementById('editHourly').value;
    const ingredientsCost = document.getElementById('editGrocery').value;

    try {
        const res = await fetch('http://localhost:3000/api/chef/settings', {
            method: 'PUT',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ userId: user.id, hourlyRate, ingredientsCost })
        });
        
        if(res.ok) {
            loadChefData(user.id);
            closeSettingsModal();
        }
    } catch(err) { alert("Failed to save settings"); }
}

// --- MODAL HELPERS ---
window.openMenuModal = () => document.getElementById('menuModal').classList.remove('hidden');
window.closeMenuModal = () => document.getElementById('menuModal').classList.add('hidden');
window.openSettingsModal = () => document.getElementById('settingsModal').classList.remove('hidden');
window.closeSettingsModal = () => document.getElementById('settingsModal').classList.add('hidden');