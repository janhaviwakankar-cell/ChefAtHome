// --- GLOBAL STATE ---
const socket = io('http://localhost:3000'); 
let currentBookingId = null;
let currentUser = null;
let allBookings = []; 

document.addEventListener('DOMContentLoaded', async () => {
    
    // 1. Auth & User Init
    const userStr = localStorage.getItem('user');
    if (!userStr) { window.location.href = 'login.html'; return; }
    currentUser = JSON.parse(userStr);

    // Set Navbar Avatar
    const avatarEl = document.getElementById('navUserAvatar');
    if(avatarEl) avatarEl.innerText = currentUser.name ? currentUser.name.charAt(0).toUpperCase() : 'U';

    // 2. ROLE-BASED NAVIGATION FIX
    if (currentUser.role === 'chef') {
        // Change "Back to Home" link to point to Chef Dashboard
        const backLink = document.querySelector('.back-link');
        if(backLink) {
            backLink.href = 'chef-dashboard.html';
            backLink.innerHTML = '<i class="fas fa-arrow-left"></i> <span>Back to Console</span>';
        }
        
        // Update Logo Link
        const logoLink = document.querySelector('.logo-center');
        // Optional: you can make the logo non-clickable or redirect to dashboard too
    }

    // 3. Load Bookings
    loadBookings();

    // 4. Chat Form Listener
    const chatForm = document.getElementById('chatForm');
    if(chatForm) {
        const newForm = chatForm.cloneNode(true);
        chatForm.parentNode.replaceChild(newForm, chatForm);
        newForm.addEventListener('submit', (e) => {
            e.preventDefault(); 
            sendMessage();
        });
    }

    // 5. Socket Listener for Live Chat
    socket.on('message', (msg) => {
        if(msg.booking === currentBookingId) {
            appendMessage(msg);
            scrollToBottom();
        }
    });
});

// --- LOGOUT ---
window.performLogout = function() {
    if(confirm("Are you sure you want to log out?")) {
        localStorage.removeItem('user');
        window.location.href = 'index.html';
    }
}

// --- LOAD & FILTER BOOKINGS ---
async function loadBookings() {
    const listContainer = document.getElementById('bookingsList');
    try {
        const res = await fetch(`http://localhost:3000/api/bookings/my?userId=${currentUser.id}&role=${currentUser.role}`);
        allBookings = await res.json();
        
        // Refresh current tab view
        const activeTab = document.querySelector('.tab-btn.active');
        const tabName = activeTab ? activeTab.innerText.toLowerCase() : 'upcoming';
        filterBookings(tabName);
    } catch(err) { 
        console.error(err); 
        listContainer.innerHTML = '<p style="text-align:center; color:#ef4444;">Failed to load bookings.</p>';
    }
}

window.switchTab = function(tabName) {
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    const buttons = document.querySelectorAll('.tab-btn');
    buttons.forEach(btn => {
        if(btn.innerText.toLowerCase() === tabName) btn.classList.add('active');
    });
    filterBookings(tabName);
}

// --- FILTER & RENDER BOOKINGS ---
function filterBookings(type) {
    const listContainer = document.getElementById('bookingsList');
    let filtered = [];

    // 1. Filter Logic
    if (type === 'upcoming') {
        filtered = allBookings.filter(b => 
            b.status === 'pending' || 
            b.status === 'confirmed' || 
            b.status === 'cooking'
        );
    } else {
        filtered = allBookings.filter(b => 
            b.status === 'completed' || 
            b.status === 'rejected'
        );
    }

    if (filtered.length === 0) {
        listContainer.innerHTML = `
            <div style="text-align:center; padding:50px; opacity:0.6;">
                <i class="fas fa-calendar-times" style="font-size:3rem; margin-bottom:15px;"></i>
                <p>No ${type} bookings found.</p>
            </div>`;
        return;
    }

    // 2. Render Cards
    listContainer.innerHTML = filtered.map(booking => {
        const otherPerson = currentUser.role === 'customer' ? booking.chef.name : booking.customer.name;
        const roleLabel = currentUser.role === 'customer' ? 'Chef' : 'Customer';
        
        // --- STATUS STYLING ---
        let statusClass = booking.status; 
        let statusText = booking.status;
        
        if (booking.status === 'cooking') { statusText = '🔥 Cooking Now'; } 

        // --- DYNAMIC ACTION BUTTONS ---
        let actionButtons = '';
        
        // --- LOGIC A: IF USER IS CHEF ---
        if (currentUser.role === 'chef') {
            if (booking.status === 'confirmed') {
                actionButtons = `<button class="btn-action start" onclick="updateBookingStatus('${booking._id}', 'cooking')"><i class="fas fa-fire"></i> Start Cooking</button>`;
            } else if (booking.status === 'cooking') {
                actionButtons = `<button class="btn-action complete" onclick="updateBookingStatus('${booking._id}', 'completed')"><i class="fas fa-check"></i> Complete</button>`;
            }
        } 
        
        // --- LOGIC B: IF USER IS CUSTOMER ---
        else if (currentUser.role === 'customer' && booking.status === 'completed') {
            if (booking.review && booking.review.rating) {
                actionButtons = `<span style="color:#fbbf24; font-size:0.85rem;"><i class="fas fa-star"></i> Rated ${booking.review.rating}/5</span>`;
            } else {
                actionButtons = `<button class="btn-action rate" onclick="openReviewModal('${booking._id}')"><i class="fas fa-star"></i> Rate</button>`;
            }
        }

        // Chat Button (Available to both if active)
        const chatBtn = (booking.status !== 'rejected' && booking.status !== 'pending')
            ? `<button class="btn-icon-text" onclick="openChat('${booking._id}', '${otherPerson}')"><i class="fas fa-comments"></i> Chat</button>` 
            : ``;

        return `
        <div class="booking-card">
            <div class="booking-left">
                <div class="date-box">
                    <span class="b-day">${new Date(booking.date).getDate()}</span>
                    <span class="b-month">${new Date(booking.date).toLocaleString('default', { month: 'short' })}</span>
                </div>
                <div class="details-box">
                    <h3>${otherPerson} <small>(${roleLabel})</small></h3>
                    <div class="meta-info">
                        <span><i class="fas fa-clock"></i> ${booking.hours} hrs</span>
                        <span><i class="fas fa-wallet"></i> ₹${booking.totalPrice}</span>
                        <span><i class="fas fa-users"></i> ${booking.guests}</span>
                    </div>
                </div>
            </div>
            
            <div class="booking-right">
                <span class="status-badge ${statusClass}">${statusText}</span>
                <div class="card-actions">
                    ${actionButtons}
                    ${chatBtn}
                    <button class="btn-icon-text" onclick="viewDetails('${booking._id}')"><i class="fas fa-info-circle"></i> Details</button>
                </div>
            </div>
        </div>
        `;
    }).join('');
}

// --- CHEF STATUS UPDATE FUNCTION ---
window.updateBookingStatus = async function(bookingId, newStatus) {
    const action = newStatus === 'cooking' ? "start cooking" : "complete this order";
    if(!confirm(`Are you sure you want to ${action}?`)) return;

    try {
        const res = await fetch(`http://localhost:3000/api/bookings/${bookingId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: newStatus })
        });

        if(res.ok) {
            loadBookings(); // Reload UI to show new status
        } else {
            alert("Failed to update status");
        }
    } catch(err) {
        console.error(err);
        alert("Server Error");
    }
}

// --- REVIEW SYSTEM ---
let currentReviewBookingId = null;
let currentRating = 0;

window.openReviewModal = function(bookingId) {
    currentReviewBookingId = bookingId;
    document.getElementById('reviewModal').classList.remove('hidden');
    setRating(0); 
    document.getElementById('reviewComment').value = '';
}

window.closeReviewModal = function() {
    document.getElementById('reviewModal').classList.add('hidden');
}

window.setRating = function(n) {
    currentRating = n;
    for(let i=1; i<=5; i++) {
        const star = document.getElementById(`star${i}`);
        if(i <= n) star.classList.add('active');
        else star.classList.remove('active');
    }
}

window.submitReview = async function() {
    if(currentRating === 0) { alert("Please select a star rating."); return; }
    
    const comment = document.getElementById('reviewComment').value;
    const btn = document.querySelector('#reviewModal .btn-primary');
    const originalText = btn.innerText;
    btn.innerText = "Submitting...";

    try {
        const res = await fetch(`http://localhost:3000/api/bookings/${currentReviewBookingId}/review`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ rating: currentRating, comment })
        });

        if(res.ok) {
            closeReviewModal();
            loadBookings(); 
        } else {
            alert("Failed to submit review");
        }
    } catch(err) {
        console.error(err);
    } finally {
        btn.innerText = originalText;
    }
}

// --- DETAILS MODAL ---
window.viewDetails = function(bookingId) {
    const booking = allBookings.find(b => b._id === bookingId);
    if(!booking) return;

    const modal = document.getElementById('detailsModal');
    const content = document.getElementById('modalContent');
    
    const dishesHtml = (booking.dishes && booking.dishes.length > 0)
        ? booking.dishes.map(d => `<li>${d.name}</li>`).join('')
        : '<li style="color:#64748b; font-style:italic;">No dishes selected</li>';

    content.innerHTML = `
        <div style="margin-bottom:20px;">
            <p><strong>Date:</strong> ${new Date(booking.date).toDateString()}</p>
            <p><strong>Time:</strong> Standard Shift (4 Hours)</p>
            <p><strong>Ingredients:</strong> ${booking.includeIngredients ? '<span style="color:#22c55e">Included</span>' : 'Not Included'}</p>
        </div>
        
        <div style="background:rgba(255,255,255,0.05); padding:15px; border-radius:8px; margin-bottom:20px;">
            <h4 style="margin-bottom:10px; color:var(--brand-orange);">Menu</h4>
            <ul style="padding-left:20px; color:#cbd5e1;">${dishesHtml}</ul>
        </div>

        <div style="display:flex; justify-content:space-between; font-size:1.1rem; border-top:1px solid rgba(255,255,255,0.1); padding-top:15px;">
            <span>Total Paid</span>
            <strong style="color:var(--brand-gold);">₹${booking.totalPrice}</strong>
        </div>
    `;

    modal.classList.remove('hidden');
}

window.closeDetails = () => document.getElementById('detailsModal').classList.add('hidden');


// --- CHAT LOGIC ---
window.openChat = async function(bookingId, otherPersonName) {
    currentBookingId = bookingId;
    
    document.getElementById('chatOverlay').classList.remove('hidden');
    document.getElementById('chatDrawer').classList.add('open');
    document.getElementById('chatChefName').innerText = otherPersonName;
    document.getElementById('chatAvatar').innerText = otherPersonName.charAt(0);
    
    const msgContainer = document.getElementById('chatMessages');
    msgContainer.innerHTML = '<div style="text-align:center; padding:20px; color:#666;">Loading chat...</div>';

    socket.emit('joinRoom', bookingId);

    try {
        const res = await fetch(`http://localhost:3000/api/messages/${bookingId}`);
        const messages = await res.json();
        msgContainer.innerHTML = '';
        messages.forEach(msg => appendMessage(msg));
        scrollToBottom();
    } catch (err) { console.error("Error loading chat:", err); }
}

window.closeChat = function() {
    document.getElementById('chatOverlay').classList.add('hidden');
    document.getElementById('chatDrawer').classList.remove('open');
    currentBookingId = null;
}

function sendMessage() {
    const input = document.getElementById('msgInput');
    const content = input.value.trim();
    if(!content || !currentBookingId) return;

    socket.emit('chatMessage', {
        bookingId: currentBookingId,
        senderId: currentUser.id,
        content: content
    });
    input.value = '';
}

function appendMessage(msg) {
    const container = document.getElementById('chatMessages');
    const senderId = msg.sender._id || msg.sender;
    const isMe = senderId === currentUser.id;
    
    const div = document.createElement('div');
    div.className = isMe ? 'message sent' : 'message received';
    div.innerText = msg.content;
    container.appendChild(div);
}

function scrollToBottom() {
    const container = document.getElementById('chatMessages');
    container.scrollTop = container.scrollHeight;
}